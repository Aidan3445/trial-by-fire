'use client';

import PredictionCards from '~/components/leagues/actions/events/predictions/cards';
import AirStatus from '~/components/leagues/hub/shared/airStatus/view';
import { useLeagueActionDetails } from '~/hooks/leagues/enrich/useLeagueActionDetails';
import { useMemo, useState } from 'react';
import { useLeagueData } from '~/hooks/leagues/enrich/useLeagueData';
import { cn } from '~/lib/utils';
import { Card, CardContent, CardHeader } from '~/components/common/card';
import PointsTotal from '~/components/shared/pointsTotal';
import { useSecondaryPick } from '~/hooks/leagues/enrich/useSecondaryPick';

export default function MakePredictions() {
  const { scores, leagueMembers } = useLeagueData();
  const {
    actionDetails,
    predictionRuleCount,
    keyEpisodes,
    predictionsMade,
    rules
  } = useLeagueActionDetails();
  const { active: secondaryActive } = useSecondaryPick();

  const castaways = useMemo(() =>
    Object.values(actionDetails ?? {})
      .flatMap(({ castaways }) => castaways.map(c => c.castaway)), [actionDetails]);
  const tribes = useMemo(() =>
    Object.values(actionDetails ?? {}).map(({ tribe }) => tribe), [actionDetails]);

  const [formBets, setFormBets] = useState<Record<string, number>>({});
  // Bets on predictions that haven't resolved yet, by event name
  const submittedBets = useMemo(() =>
    Object.fromEntries(predictionsMade
      .filter((p) => p.eventId === null)
      .map((p) => [p.eventName, p.bet ?? 0])),
  [predictionsMade]);
  const submittedBetTotal = Object.values(submittedBets).reduce((total, bet) => total + bet, 0);
  // Edits laid over what's saved, worked out in the same render so saved bets
  // never show as pending while the form catches up
  const formBetTotal = Object.values({ ...submittedBets, ...formBets }).reduce((total, bet) => total + bet, 0);
  const balance = useMemo(() =>
    (scores?.Member[leagueMembers?.loggedIn?.memberId ?? -1]?.slice().pop() ?? 0) - submittedBetTotal,
    [scores?.Member, leagueMembers?.loggedIn?.memberId, submittedBetTotal]);

  const pendingBalance = balance + submittedBetTotal - formBetTotal;

  if ((predictionRuleCount === 0 && !secondaryActive) || !keyEpisodes?.nextEpisode) return null;
  // Locked while an episode airs; the episode tracker shows those predictions
  if (keyEpisodes.previousEpisode?.airStatus === 'Airing') return null;

  return (
    <Card id='weekly-picks' className='p-0 pt-3 border-2 border-primary/20 w-full relative overflow-clip rounded-lg scroll-mt-4'>
      <CardHeader className='px-4!'>
        <div className='flex items-start justify-between gap-x-4'>
          {/* Card centers text by default */}
          <div className='flex flex-col gap-1 min-w-0 pb-1 text-left'>
            <div className='flex items-center gap-3 h-8'>
              <span className='h-4 md:h-6 w-1 bg-primary rounded-full' />
              <h2 className='md:text-xl font-black uppercase tracking-tight leading-none text-nowrap'>
                {secondaryActive
                  ? 'This Week\'s Picks'
                  : `This Week's Prediction${predictionRuleCount > 1 ? 's' : ''}`}
              </h2>
            </div>
            {/* Lined up with the heading text past its accent bar */}
            <div className='pl-4'>
              <h3 className='text-lg md:text-2xl lg:text-3xl font-bold leading-tight text-foreground'>
                <span className='font-black text-primary'>EP {keyEpisodes.nextEpisode.episodeNumber}:</span> {keyEpisodes.nextEpisode.title}
              </h3>
              <AirStatus airDate={new Date(keyEpisodes.nextEpisode.airDate)} airStatus={keyEpisodes.nextEpisode.airStatus} />
            </div>
          </div>
          {rules?.shauhinMode?.enabled && rules.shauhinMode.enabledBets.length > 0 &&
            <div className='shrink-0 pt-1 flex flex-col items-end gap-1'>
              <div className='flex items-center gap-1 text-sm md:text-base italic text-muted-foreground text-nowrap'>
                Bet Balance:
                <PointsTotal
                  points={balance}
                  textClassName='text-muted-foreground'
                  borderClassName='border-muted-foreground'
                  iconClassName='fill-muted-foreground' />
              </div>
              {formBetTotal !== submittedBetTotal && (
                <div className={cn('flex items-center gap-1 text-xs italic rounded-sm px-1 py-0.5 text-nowrap text-muted-foreground bg-amber-400', {
                  'bg-red-400': pendingBalance < 0,
                  'bg-green-400': formBetTotal < submittedBetTotal
                })}>
                  Pending Balance:
                  <PointsTotal
                    points={pendingBalance}
                    textClassName='text-muted-foreground'
                    borderClassName='border-muted-foreground'
                    iconClassName='fill-muted-foreground' />
                </div>
              )}
            </div>
          }
        </div>
      </CardHeader>
      <CardContent className='p-0'>
        {keyEpisodes.nextEpisode.airStatus === 'Upcoming' && (
        <PredictionCards
              predictionRuleCount={predictionRuleCount}
              rules={rules}
              predictionsMade={predictionsMade}
              castaways={castaways}
              tribes={tribes}
              wallet={balance + submittedBetTotal}
              totalBet={formBetTotal}
              setFormBets={setFormBets}
              includeSecondary />
          )}
      </CardContent>
    </Card>
  );
}
