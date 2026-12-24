/**
 * One place that talks to the FastAPI backend (realfunnel-crm-api, port 8000).
 *
 *   const leads = await api<Lead[]>('/leads', { query: { q: 'vikram' } });
 *   await api('/calls/3/outcome', { method: 'POST', body: { outcome: 'interested' } });
 *
 * The server address comes from EXPO_PUBLIC_API_URL in .env, and can be changed on the login screen.
 */

/**
 * Developer tools (server address on the login screen, demo login hint, server in errors) show only in development
 * (`npx expo start`) or when EXPO_PUBLIC_SHOW_SERVER=1. Builds for testers and the stores hide them.
 */
export const SHOW_DEV_TOOLS = __DEV__ || process.env.EXPO_PUBLIC_SHOW_SERVER === '1';

/** Default server: EXPO_PUBLIC_API_URL from .env, else the shared dev server on EC2. */
export const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://mobileapi.realfunnel.org').replace(/\/+$/, '');

let baseUrl = DEFAULT_API_URL;
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setBaseUrl(url: string) {
  baseUrl = url.trim().replace(/\/+$/, '');
}
export function getBaseUrl() {
  return baseUrl;
}
export function setToken(t: string | null) {
  token = t;
}
/** Called when the server answers 401 (token expired): the app logs out. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

/** An error from the server, with its HTTP status and readable message. */
export class ApiError extends Error {
  status: number;
  /** The server's `detail` as sent: a string, a list of field errors, or an object (e.g. a 409 with the existing lead). */
  detail: unknown;
  /** The whole error body, for answers with fields next to `detail` (login's 409 `organizations`). */
  body: unknown;
  constructor(status: number, message: string, detail?: unknown, body?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
    this.body = body;
  }
}

type QueryValue = string | number | boolean | null | undefined | (string | number)[];

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  timeoutMs?: number;
  /** Extra request headers, e.g. `X-Org` to log in to one organization. */
  headers?: Record<string, string>;
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const params: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return `${baseUrl}${path}${params.length ? `?${params.join('&')}` : ''}`;
}

/** A company the phone number can log in to (login's 409 answer when the number is in several). */
export interface OrgChoice {
  slug: string;
  name: string;
}

/** The companies listed by a login 409, or null for any other error. */
export function orgChoices(e: unknown): OrgChoice[] | null {
  if (!(e instanceof ApiError) || e.status !== 409) return null;
  const list = (e.body as { organizations?: unknown } | null)?.organizations;
  return Array.isArray(list) && list.length ? (list as OrgChoice[]) : null;
}

/** FastAPI errors are `{"detail": "text"}`, `{"detail": {"message": "text", ...}}` or `{"detail": [{"msg": ..., "loc": [...]}]}`. */
function readableError(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object' && typeof (detail as { message?: unknown }).message === 'string') return (detail as { message: string }).message;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d: { msg?: string; loc?: (string | number)[] }) => {
        const field = d.loc?.filter((x) => x !== 'body' && x !== 'query').join('.');
        // Pydantic prefixes custom messages with "Value error, "; the rep only needs the sentence.
        const msg = (d.msg ?? '').replace(/^Value error, /, '');
        return field ? `${field}: ${msg}` : msg;
      })
      .join('\n');
  }
  return `Request failed (HTTP ${status})`;
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        // FormData (file uploads) sets its own multipart Content-Type with the boundary.
        ...(opts.body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opts.headers,
      },
      body: isForm ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      0,
      SHOW_DEV_TOOLS
        ? `Can't reach the server at ${baseUrl}. Check that the API is running and the address is right.`
        : 'Could not connect. Check your internet connection and try again.',
    );
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, readableError(data, res.status), (data as { detail?: unknown } | null)?.detail, data);
  }
  return data as T;
}

/** Turn any thrown value into a sentence for the screen. */
export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
