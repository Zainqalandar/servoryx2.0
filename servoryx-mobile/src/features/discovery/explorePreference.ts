import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../services/session';
import { preferences } from '../../services/storage';
import { exploreLocation, type ExploreLocation } from './discoveryApi';

export function useExplorePreference() {
  const accountId = useSession(state =>
    state.session.state === 'active' && state.session.role === 'CUSTOMER'
      ? state.session.accountId
      : null,
  );
  const queryKey = ['discovery', 'explore-preference', accountId] as const;
  const client = useQueryClient();
  const query = useQuery({
    queryKey,
    enabled: Boolean(accountId),
    networkMode: 'always',
    staleTime: Infinity,
    queryFn: async () => {
      const saved = await preferences.exploreLocation(accountId!);
      if (!saved) return null;
      try {
        return exploreLocation.parse(JSON.parse(saved));
      } catch {
        return null;
      }
    },
  });
  async function save(location: ExploreLocation | null) {
    if (!accountId) return;
    await preferences.saveExploreLocation(accountId, JSON.stringify(location));
    const session = useSession.getState().session;
    if (session.state === 'active' && session.accountId === accountId)
      client.setQueryData(queryKey, location);
  }
  return { ...query, save };
}
