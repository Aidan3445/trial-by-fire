import { useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useLeagueData } from '~/hooks/leagues/enrich/useLeagueData';
import { cn } from '~/lib/utils';
import Tier from '~/components/leagues/hub/scoreboard/podium/tier';
import PodiumFilter from '~/components/leagues/hub/scoreboard/podium/filter';
import { useSeasonSurvey } from '~/hooks/user/useSeasonSurvey';
import { availablePointSources, pointSourceGroups, pointsFromSources } from '~/lib/scores';
import { type PointSource } from '~/types/events';

const GAP_UNDER_FILTER = 24;
/** More room again at the base text size, growing with the system text size like the names do */
const TEXT_HEADROOM = 16;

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
  // Starts at the button's usual height so the first frame is already close
  const [filterHeight, setFilterHeight] = useState(36);
  const { fontScale } = useWindowDimensions();
  const headroom = GAP_UNDER_FILTER + TEXT_HEADROOM * fontScale;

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
  // 1st, 2nd, and 3rd place tie -> all gold
  const [first, second, third] = standings;
  const tieBetweenFirstAndSecond = !!second && second.points === first?.points;
  const tieBetweenSecondAndThird = !!third && third.points === second?.points;

  return (
    <View
      className={cn(
        'w-full items-center rounded-lg bg-card px-1',
        className
      )}>
      {/* The podium starts just under the filter button, so 1st place's name clears it and the blocks
          take what's left. Measured rather than fixed, so it holds at any text size */}
      <View
        className='flex-row items-end justify-center w-full h-full'
        style={{ paddingTop: (groups.length > 0 ? filterHeight : 0) + headroom }}>
        {/* While scores load there are no standings yet, so only a picked filter can come up empty */}
        {chosen && standings.length === 0 ? (
          <Text className='self-center text-base text-muted-foreground'>
            {chosen.size === 0 ? 'Pick some points to build the podium' : 'Nobody scored from these points'}
          </Text>
        ) : (
          <>
            {/* 2nd Place - Left */}
            <Tier
              member={second?.member}
              points={second?.points}
              place={tieBetweenFirstAndSecond ? 'Gold' : 'Silver'}
              position='left' />

            {/* 1st Place - Center */}
            <Tier
              member={first?.member}
              points={first?.points}
              place='Gold'
              position='center' />

            {/* 3rd Place - Right */}
            <Tier
              member={third?.member}
              points={third?.points}
              place={
                tieBetweenSecondAndThird
                  ? tieBetweenFirstAndSecond
                    ? 'Gold'
                    : 'Silver'
                  : 'Bronze'
              }
              position='right' />
          </>
        )}
      </View>
      {groups.length > 0 && (
        // Pinned top left, lined up with the tabs above
        <View
          className='absolute left-0 top-0 z-10'
          onLayout={(event) => setFilterHeight(event.nativeEvent.layout.height)}>
          <PodiumFilter
            groups={groups}
            chosen={chosen ?? available}
            // Choosing everything again goes back to the final standings
            onChange={(next) => setChosen(next.size === available.size ? null : next)} />
        </View>
      )}
    </View>
  );
}
