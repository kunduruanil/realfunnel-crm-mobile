/** Site visit helpers shared by the list and the visit screen. */
import type { Visit } from '@/lib/types';

/** Short chip text for each attention flag from the API. */
export const ATTENTION_LABEL: Record<string, string> = {
  late: 'Buyer not here',
  driver: 'No driver',
  cab: 'No cab',
  confirm: 'Not confirmed',
};

/** True while it is too early to record the trip, check-in, completion or no-show. */
export function tooEarly(v: Pick<Visit, 'starts_from'>, now = Date.now()) {
  return !!v.starts_from && now < new Date(v.starts_from).getTime();
}
