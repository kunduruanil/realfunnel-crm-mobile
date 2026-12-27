/** One of the rep's ventures (name and what it sells) from the cached venture list. GET /ventures */
import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { Venture } from '@/lib/types';

/**
 * `venture`: the venture with this id (undefined while loading or when it is not one of the rep's).
 * `settled`: the list has loaded or failed, so a missing venture really is missing.
 */
export function useVenture(id: number | null | undefined) {
  const q = useQuery({ queryKey: ['ventures'], queryFn: () => api<Venture[]>('/ventures'), enabled: id != null });
  return { venture: id == null ? undefined : q.data?.find((v) => v.id === id), settled: q.isFetched || q.isError };
}
