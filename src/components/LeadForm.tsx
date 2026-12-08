/** Property type picker shared by Add lead and Edit lead: Plot / Apartment / Villa, plus BHK for apartments and villas. */
import { View } from 'react-native';

import { ChoiceChips, Segmented, Txt } from '@/components/ui';
import type { UnitKind } from '@/lib/units';

export type Kind = 'Plot' | 'Apartment' | 'Villa';
export const BHKS = ['1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '4 BHK'];
export const VILLA_BHKS = ['3 BHK', '4 BHK', '5 BHK'];

/** Lead property type -> unit kind of the inventory: 'Plot' -> 'plot', 'Villa' -> 'villa'. */
export const unitKindOf = (k: Kind): UnitKind => k.toLowerCase() as UnitKind;

/** "Apartment · 3 BHK" -> { kind: 'Apartment', bhk: '3 BHK' } (also understands "3 BHK Flat" and "Villa · 4 BHK"). */
export function parsePropertyType(text?: string | null): { kind: Kind; bhk: string } {
  const t = (text ?? '').toLowerCase();
  const bhk = [...BHKS, ...VILLA_BHKS].find((b) => t.includes(b.toLowerCase())) ?? '';
  if (t.includes('villa')) return { kind: 'Villa', bhk: VILLA_BHKS.includes(bhk) ? bhk : '' };
  if (t.includes('apartment') || t.includes('flat') || bhk) return { kind: 'Apartment', bhk };
  return { kind: 'Plot', bhk: '' };
}

export function propertyTypeText(kind: Kind, bhk: string): string {
  return kind !== 'Plot' && bhk ? `${kind} · ${bhk}` : kind;
}

export function PropertyTypePicker({ kind, bhk, onKind, onBhk }: { kind: Kind; bhk: string; onKind: (k: Kind) => void; onBhk: (b: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt size={12} weight="bold">
        Property type
      </Txt>
      <Segmented
        options={[
          { value: 'Plot', label: 'Plot' },
          { value: 'Apartment', label: 'Apartment' },
          { value: 'Villa', label: 'Villa' },
        ]}
        value={kind}
        onChange={onKind}
      />
      {kind !== 'Plot' ? (
        <>
          <Txt size={12} weight="bold">
            Configuration
          </Txt>
          <ChoiceChips options={(kind === 'Villa' ? VILLA_BHKS : BHKS).map((b) => ({ value: b, label: b }))} value={bhk} onChange={onBhk} />
        </>
      ) : null}
    </View>
  );
}
