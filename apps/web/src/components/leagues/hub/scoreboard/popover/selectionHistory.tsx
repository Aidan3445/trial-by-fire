import { MoveRight, History, ShieldCheck, Dices } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '~/components/common/popover';
import { Separator } from '~/components/common/separator';
import { type EnrichedCastaway } from '~/types/castaways';
import ColorRow from '~/components/shared/colorRow';
import { useMemo } from 'react';
import { cn } from '~/lib/utils';
import { ScrollArea, ScrollBar } from '~/components/common/scrollArea';

interface SelectionHistoryProps {
  selectionList: (EnrichedCastaway | null)[] | undefined;
  secondaryPickList: (EnrichedCastaway | null)[] | undefined;
  /** First episode secondaries were in play; earlier episodes are left out */
  secondaryPickStart?: number;
  shotInTheDarkStatus?: { episodeNumber: number, status: 'pending' | 'saved' | 'wasted' } | null;
}

export default function SelectionHistory({
  selectionList, secondaryPickList, secondaryPickStart, shotInTheDarkStatus
}: SelectionHistoryProps) {
  const condensedTimeline = useMemo(() => (selectionList ?? [])
    .reduce((acc, castaway, index) => {
      if (castaway === null) return acc;
      const prev = acc[acc.length - 1];
      if (prev) {
        acc[acc.length - 1] = { ...prev, end: index - 1 };
      }
      if (acc[acc.length - 1]?.castaway?.fullName === castaway.fullName) {
        acc[acc.length - 1]!.end = index;
        return acc;
      }

      const start = acc.length === 0 ? 'Draft' : index;
      const isReEntry = typeof start === 'number'
        && castaway.eliminatedEpisode !== null
        && start >= castaway.eliminatedEpisode;

      let end: number | null;
      if (isReEntry && castaway.redemption?.length) {
        // Find the most recent redemption that applies to this selection
        const relevantRedemption = [...castaway.redemption]
          .sort((a, b) => b.reentryEpisode - a.reentryEpisode)
          .find(r => typeof start === 'number' && r.reentryEpisode <= start);
        end = relevantRedemption?.secondEliminationEpisode ?? null;
      } else {
        end = castaway.eliminatedEpisode ?? null;
      }

      return [...acc, { castaway, start, end }];
    }, [] as { castaway: EnrichedCastaway, start: number | string, end: number | null }[]),
    [selectionList]);

  const secondaryTimeline = useMemo(() => {
    if (secondaryPickStart === undefined) return [];
    return Array.from(secondaryPickList ?? [], (castaway, episode) => ({ castaway, episode }))
      .filter(({ episode }) => episode >= secondaryPickStart);
  }, [secondaryPickList, secondaryPickStart]);

  return (
    <Popover>
      <PopoverTrigger className='ml-1'>
        <History
          size={18}
          className='cursor-pointer stroke-muted-foreground hover:stroke-primary transition-colors' />
      </PopoverTrigger>
      <PopoverContent
        className='p-3 pb-0 flex flex-col border-2 border-primary/30 shadow-lg shadow-primary/20 bg-card w-full'
        align='end'>
        <div className='text-sm font-bold uppercase tracking-wider text-center'>Selection History</div>
        <Separator className='mt-2 bg-primary/20 shrink-0' />
        <ScrollArea className={cn(
          '-mr-2.5 min-h-0',
          '[&>[data-radix-scroll-area-viewport]]:max-h-[min(20rem,calc(var(--radix-popover-content-available-height)-5rem))]'
        )}>
          <div className='space-y-2 pr-2.5 pt-2 pb-3'>
            <div className='grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-sm'>
              {condensedTimeline.map(({ castaway, start, end }, index) => (
                <span key={index} className='grid col-span-2 grid-cols-subgrid'>
                  <ColorRow
                  className='justify-center font-medium text-sm'
                  color={castaway.tribe?.color ?? '#AAAAAA'}>
                    {castaway.fullName}
                  </ColorRow>
                  <div className='flex gap-1 items-center text-nowrap font-medium'>
                    {start}
                    <MoveRight className='w-4 h-4 shrink-0' />
                    {end ? `${end}` : 'Present'}
                  </div>
                </span>
            ))}
            </div>
            {secondaryTimeline.length > 0 && (
            <>
              <Separator className='mt-2 bg-primary/20' />
              <div className='text-sm font-semibold uppercase tracking-wide text-center'>Secondaries</div>
              <div className='grid grid-cols-[max-content_1fr] gap-x-1 gap-y-1 text-sm'>
                {secondaryTimeline.map(({ castaway, episode }) => (
                  <span key={episode} className='grid col-span-2 grid-cols-subgrid'>
                    <ColorRow
                      className='justify-center font-medium text-sm'
                      color={castaway?.tribe?.color ?? '#AAAAAA'}>
                      {castaway?.fullName ?? 'No Pick'}
                    </ColorRow>
                    <div className='flex gap-1 items-center text-nowrap font-medium'>
                      <MoveRight className='w-4 h-4 shrink-0' />
                      {episode}
                    </div>
                  </span>
                ))}
              </div>
            </>
          )}
            {shotInTheDarkStatus && (
            <>
              <Separator className='mt-2 bg-primary/20' />
              <div className='text-xs flex items-center gap-1 justify-center'>
                {shotInTheDarkStatus.status === 'saved' ? (
                  <>
                    <ShieldCheck className='w-3 h-3 stroke-green-600' />
                    <span className='text-green-600 font-semibold'>
                      Shot in the Dark saved their streak in episode {shotInTheDarkStatus.episodeNumber}
                    </span>
                  </>
                ) : shotInTheDarkStatus.status === 'wasted' ? (
                  <>
                    <Dices className='w-3 h-3 stroke-muted-foreground' />
                    <span className='text-muted-foreground font-semibold'>
                      Shot in the Dark used in episode {shotInTheDarkStatus.episodeNumber} — no effect
                    </span>
                  </>
                ) : (
                  <>
                    <Dices className='w-3 h-3 stroke-primary' />
                    <span className='text-primary font-semibold'>
                      Shot in the Dark active for upcoming episode
                    </span>
                  </>
                )}
              </div>
            </>
          )}
          </div>
          <ScrollBar orientation='vertical' />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
