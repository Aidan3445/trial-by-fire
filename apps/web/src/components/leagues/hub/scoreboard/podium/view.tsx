'use client';

import { useMemo, useState } from 'react';
import { useLeagueData } from '~/hooks/leagues/enrich/useLeagueData';
import { cn } from '~/lib/utils';
import Tier from '~/components/leagues/hub/scoreboard/podium/tier';
import PodiumFilter from '~/components/leagues/hub/scoreboard/podium/filter';
import { useSeasonSurvey } from '~/hooks/user/useSeasonSurvey';
import { availablePointSources, pointSourceGroups, pointsFromSources } from '~/lib/scores';
import { type PointSource } from '~/types/events';

interface PodiumProps {
  overrideHash?: string;
  className?: string;
}

export default function Podium({ overrideHash, className }: PodiumProps) {
  const { sortedMemberScores, pointSources, season, league } = useLeagueData(overrideHash);
  useSeasonSurvey(season, league);

  const available = useMemo(() => availablePointSources(pointSources), [pointSources]);
  const groups = useMemo(() => pointSourceGroups(available), [available]);
  // null counts everything, so the podium is the final standings until something is picked
  const [chosen, setChosen] = useState<Set<PointSource> | null>(null);

  const standings = useMemo(() => {
    if (!chosen) {
      return sortedMemberScores.map(({ member, scores }) => ({ member, points: scores.at(-1) ?? 0 }));
    }
    const totals = pointsFromSources(pointSources, chosen);
    return sortedMemberScores
      .map(({ member }) => ({ member, points: totals[member.memberId] ?? 0 }))
      // Only members who earned something from these points take a place
      .filter(({ points }) => points !== 0)
      .sort((a, b) => b.points - a.points);
  }, [chosen, pointSources, sortedMemberScores]);

  // Handle ties:
  // 1st and 2nd place tie -> both gold, no silver, next is bronze
  // 2nd and 3rd place tie -> both silver, no bronze
  // 1st, 2nd, and 3rd place tie -> all gold, no silver or bronze
  const [first, second, third] = standings;
  const tieBetweenFirstAndSecond = !!second && second.points === first?.points;
  const tieBetweenSecondAndThird = !!third && third.points === second?.points;

  return (
    <div className={cn(
      'w-full h-full text-center bg-card rounded-lg flex flex-col place-items-center px-1',
      className
    )}>
      {groups.length > 0 && (
        // Tucked in the top left corner, lined up with the tabs above
        <div className='w-full flex justify-start px-1'>
          <PodiumFilter
            groups={groups}
            chosen={chosen ?? available}
            // Choosing everything again goes back to the final standings
            onChange={(next) => setChosen(next.size === available.size ? null : next)} />
        </div>
      )}
      <div className='flex items-end justify-center w-full min-h-0 grow pt-3'>
        {/* While scores load there are no standings yet, so only a picked filter can come up empty */}
        {chosen && standings.length === 0 ? (
          <p className='self-center text-muted-foreground'>
            {chosen.size === 0 ? 'Pick some points to build the podium' : 'Nobody scored from these points'}
          </p>
        ) : (
          <>
            <Tier
              member={second?.member}
              points={second?.points ?? 0}
              place={tieBetweenFirstAndSecond ? 'Gold' : 'Silver'}
              position='left'
              className='shimmer-1' />
            <Tier
              member={first?.member}
              points={first?.points ?? 0}
              place='Gold'
              position='center'
              className='shimmer-2' />
            <Tier
              member={third?.member}
              points={third?.points ?? 0}
              place={tieBetweenSecondAndThird
                ? (tieBetweenFirstAndSecond ? 'Gold' : 'Silver')
                : 'Bronze'}
              position='right'
              className='shimmer-3' />
          </>
        )}
      </div>
    </div>
  );
}
