import type { UnitKind } from '@/lib/units';

/** Shapes of the FastAPI responses the app uses (see the API's /docs page). */

export interface User {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  selected_venture_id: number | null;
}

export interface Venture {
  id: number;
  name: string;
  location: string | null;
  rera_number: string | null;
  /** Planned units (admin). Show units_listed instead when the server sends it. */
  total_units: number;
  base_rate: number;
  /** Units in inventory: the number the Units tab lists. */
  units_listed?: number | null;
  units_available?: number | null;
  /** What the venture sells. Older servers do not send it (treat as plots). */
  property_type?: UnitKind;
}

export interface Lead {
  id: number;
  venture_id: number;
  name: string;
  phone: string;
  phone_masked: string;
  alt_phone?: string | null;
  email: string | null;
  source: string;
  channel: string | null;
  stage: string;
  summary: string | null;
  property_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  target_plot_id: number | null;
  intent_score: number | null;
  cibil_score: number | null;
  bot_status: string | null;
  dnd: boolean;
  phone_verified: boolean;
  created_at: string;
}

export interface Step {
  key?: string;
  label: string;
  state: 'done' | 'now' | 'todo' | 'skipped' | string;
}

/** A sellable unit: an open plot, an apartment or a villa (the API calls them all "plots"). */
export interface Unit {
  id: number;
  venture_id: number;
  kind: UnitKind;
  label: string;
  tower: string;
  floor: number | null;
  number: number;
  config: string | null;
  area_sqyd: number | null;
  area_sqft: number | null;
  area_label: string;
  facing: string;
  road_ft: number | null;
  status: 'available' | 'hold' | 'sold';
  base_rate: number;
  rate_unit: string;
  price: number;
}

export interface LeadIntel {
  lead: Lead;
  intent: { score: number | null; band: string };
  steps: Step[];
  target_plot: Unit | null;
  loan: {
    cibil_score: number | null;
    property_type: string | null;
    property_price: number | null;
    loan_amount: number | null;
    down_payment: number | null;
    bank: string | null;
  };
  /** Latest hold on the lead. `plot` and `amount` are missing on API servers older than 9 Dec 2026. */
  token_hold: { id: number; status: string; expires_at: string; amount?: number; plot?: Unit | null } | null;
}

export interface Message {
  id: number;
  direction: 'in' | 'out';
  channel: string;
  sender: string;
  body: string;
  created_at: string;
}

export interface Call {
  id: number;
  lead_id: number;
  mode: string;
  started_at: string;
  ended_at: string | null;
  duration_s: number | null;
  outcome: string | null;
  notes: string | null;
}

export interface LoanCheck {
  id: number;
  lead_id: number;
  property_type: UnitKind;
  plot_id: number | null;
  cibil_score: number | null;
  bank: string;
  property_price: number;
  ltv_percent: number;
  down_payment: number;
  loan_amount: number;
  rate: number;
  tenure_years: number;
  emi: number;
  gateway_link_sent: boolean;
  payment_link_id: string | null;
  payment_link_url: string | null;
  /** Why a loan fee link cannot be created yet (RealFunnel's account is not set up), or null. Missing from older servers. */
  payment_issue?: string | null;
  created_at: string;
}

export interface Bank {
  code: string;
  name: string;
  starting_rate: number;
  apf_linked: boolean;
}

export interface DocumentItem {
  id: number;
  name: string;
  meta: string | null;
  kind?: string;
  url?: string;
  /** Uploaded in the admin portal, so it can be sent. Missing (older API) means yes. */
  shareable?: boolean;
}

export interface Hold {
  id: number;
  status: string;
  amount: number;
  payment_mode: string;
  include_loan_link: boolean;
  payment_ref: string | null;
  receipt_no: string | null;
  created_at: string;
  expires_at: string;
  paid_at: string | null;
  plot: Unit;
  lead: { id: number; name: string };
  esign_id: number | null;
  /** Razorpay link for the token, once created. Missing from older servers. */
  payment_link_url?: string | null;
  /** Why a token link cannot be created yet (no Razorpay account for the builder), or null. Missing from older servers. */
  payment_issue?: string | null;
}

export interface Receipt {
  receipt_no: string;
  plot: string;
  buyer: string;
  token: string;
  hold_expires_at: string;
  allotment: string;
  payment: string;
  status: string;
}

export interface ESign {
  id: number;
  hold_id: number;
  document_name: string;
  status: string;
  auto_remind: boolean;
  signers: { id: number; name: string; role: string; status: string }[];
  steps: Step[];
}

export interface Pickup {
  pickup_location: string | null;
  pickup_at: string | null;
  drop_location: string | null;
  driver: { id: number; name: string; phone: string } | null;
  vehicle: { id: number; registration: string; model: string | null } | null;
  fare: string;
}

export interface Visit {
  id: number;
  lead_id: number;
  status: string;
  status_label: string;
  scheduled_at: string;
  note: string | null;
  checked_in_at: string | null;
  lead: { id: number; name: string; source: string };
  plot: { id: number; number: number; kind: string; label: string } | null;
  pickup: Pickup | null;
  steps: Step[];
  /** What the rep can do now (older servers do not send these). */
  can_reschedule?: boolean;
  can_edit_pickup?: boolean;
  can_undo?: boolean;
  /** Status the undo goes back to, e.g. "Driver on the way to buyer". */
  undo_label?: string | null;
  confirmed_at?: string | null;
  reschedule_count?: number;
  /** From when the trip, check-in, completion and no-show can be recorded. */
  starts_from?: string | null;
  /** `late`, or within 24 hours: `driver`, `cab`, `confirm`. */
  attention?: string[];
  /** Only after a move: `driver` / `cab` that were busy at the new time and were removed. */
  released?: string[];
}

export interface VisitDetail extends Visit {
  buyer_context: {
    intent: string;
    budget_min: number | null;
    budget_max: number | null;
    target_plot: number | null;
    cibil: number | null;
    loan_amount: number | null;
    source: string;
    phone_masked: string;
  };
  checklist: { label: string; state: string }[];
}

export interface Fleet {
  drivers: { id: number; name: string; phone: string; busy: boolean }[];
  vehicles: { id: number; registration: string; model: string | null; seats: number | null; busy: boolean }[];
}

export interface Notification {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  lead_id: number | null;
  read: boolean;
  created_at: string;
}

/** A lead that already has the typed phone number: GET /leads/by-phone, or the 409 from POST /leads. */
export interface DuplicateLead {
  id: number;
  name: string;
  stage: string;
  phone_masked: string;
  assigned_to_name: string | null;
}
