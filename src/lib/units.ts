/** Unit kinds the API sells on /plots: open plots, apartments and villas. */
import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

export type UnitKind = 'plot' | 'apartment' | 'villa';

export const UNIT_KINDS: { value: UnitKind; label: string }[] = [
  { value: 'plot', label: 'Plots' },
  { value: 'apartment', label: 'Apartments' },
  { value: 'villa', label: 'Villas' },
];

/** "Plots", "Apartments", "Villas" for a venture's type (plots when the server does not say). */
export const kindLabel = (k?: string | null) => UNIT_KINDS.find((x) => x.value === k)?.label ?? 'Plots';

/** Price unit of a venture's base rate: per square yard for plots, per square foot otherwise. */
export const rateUnit = (k?: string | null) => (k === 'apartment' || k === 'villa' ? 'sq ft' : 'sq yd');

/** Singular noun: "plot", "apartment", "villa". */
export const unitNoun = (k: UnitKind) => k;

/** "a plot", "an apartment", "a villa". */
export const aUnit = (k: UnitKind) => (k === 'apartment' ? 'an apartment' : `a ${k}`);

/** Plural noun: "plots", "apartments", "villas". */
export const unitsNoun = (k: UnitKind) => `${k}s`;

/** Icon for a unit kind. */
export function unitIcon(k: UnitKind): ComponentProps<typeof Ionicons>['name'] {
  return k === 'plot' ? 'grid-outline' : k === 'villa' ? 'home-outline' : 'business-outline';
}

/** Plots get a plot loan; apartments and villas get a home loan (longer tenures, typed price allowed). */
export const isHomeLoan = (k: UnitKind) => k !== 'plot';

/** Guess the unit kind from a lead's free-text property type ("Villa · 4 BHK", "3 BHK Flat", "Plot"). */
export function kindFromText(text?: string | null): UnitKind {
  const t = (text ?? '').toLowerCase();
  if (t.includes('villa')) return 'villa';
  if (/apartment|flat|bhk/.test(t)) return 'apartment';
  return 'plot';
}
