/** Property type picker shared by Add lead and Edit lead: Plot / Apartment / Villa, plus BHK for apartments. */
import { View } from 'react-native';

import { ChoiceChips, Segmented, Txt } from '@/components/ui';

export type Kind = 'Plot' | 'Apartment' | 'Villa';
export const BHKS = ['1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '4 BHK'];

/** "Apartment · 3 BHK" -> { kind: 'Apartment', bhk: '3 BHK' } (also understands "3 BHK Flat"). */
export function parsePropertyType(text?: string | null): { kind: Kind; bhk: string } {
  const t = (text ?? '').toLowerCase();
  const bhk = BHKS.find((b) => t.includes(b.toLowerCase())) ?? '';
  if (t.includes('villa')) return { kind: 'Villa', bhk: '' };
  if (t.includes('apartment') || t.includes('flat') || bhk) return { kind: 'Apartment', bhk };
  return { kind: 'Plot', bhk: '' };
}

export function propertyTypeText(kind: Kind, bhk: string): string {
  return kind === 'Apartment' && bhk ? `Apartment · ${bhk}` : kind;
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
      {kind === 'Apartment' ? (
        <>
          <Txt size={12} weight="bold">
            Configuration
          </Txt>
          <ChoiceChips options={BHKS.map((b) => ({ value: b, label: b }))} value={bhk} onChange={onBhk} />
        </>
      ) : null}
    </View>
  );
}
