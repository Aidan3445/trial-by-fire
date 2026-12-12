import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLeagueActionDetails } from '~/hooks/leagues/enrich/useActionDetails';
import { isFinallyEliminated } from '~/hooks/leagues/mutation/useChangeCastaway';
import { useFetch } from '~/hooks/helpers/useFetch';

/**
 * The logged in member's survivor pick for the next episode: whether they're
 * without one and can still take one, who's on offer, and how to submit.
 * @param {string} overrideHash Optional hash to override the URL parameter.
 */
export function useSurvivorPick(overrideHash?: string) {
  const queryClient = useQueryClient();
  const postCastaway = useFetch('POST');
  const { league, actionDetails, keyEpisodes, leagueMembers, membersWithPicks } =
    useLeagueActionDetails(overrideHash);

  // Every castaway, with who has them, for the next episode
  const options = useMemo(() => Object.values(actionDetails ?? {})
    .flatMap(({ castaways }) => castaways.map(({ castaway, member }) => ({ ...castaway, pickedBy: member }))),
  [actionDetails]);

  const memberId = leagueMembers?.loggedIn?.memberId;
  const nextEpisode = keyEpisodes?.nextEpisode ?? null;
  const mine = membersWithPicks.find((mwp) => mwp.member.memberId === memberId);
  // No survivor going into the next episode: never picked, or theirs is out and they haven't swapped
  const needsPick = !!mine && (mine.castawayId === -1 || mine.out);
  const anyLeft = options.some((castaway) => !castaway.pickedBy && !isFinallyEliminated(castaway));
  const canPick = needsPick && anyLeft && !!nextEpisode && league?.status === 'Active';

  const submit = async (castawayId: number) => {
    if (!league) throw new Error('League not loaded');
    const response = await postCastaway(`/api/leagues/${league.hash}/chooseCastaway`, {
      body: { castawayId },
    });
    if (!response.ok) throw new Error('Failed to choose castaway');
  };

  // Held until the member has read the confirmation, so the button doesn't vanish under it
  const refresh = useCallback(async () => {
    if (!league) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['selectionTimeline', league.hash] }),
      queryClient.invalidateQueries({ queryKey: ['leagueMembers', league.hash] }),
    ]);
  }, [league, queryClient]);

  return { canPick, options, nextEpisode, submit, refresh };
}
