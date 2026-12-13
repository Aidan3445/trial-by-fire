'use client';

import { useEffect, useState } from 'react';
import { PopoverArrow } from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '~/components/common/popover';
import { Button } from '~/components/common/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '~/components/common/alertDialog';
import SurvivorSelect from '~/components/leagues/hub/picks/changeSurvivor/survivorSelect';
import { useSurvivorPick } from '~/hooks/leagues/enrich/useSurvivorPick';
import { cn } from '~/lib/utils';

interface PickSurvivorProps {
  overrideHash?: string;
  /** Text size and padding, to match the castaway label it stands in for */
  className?: string;
}

/**
 * Stands in for the logged in member's survivor when they have none and there
 * are castaways left to take: opens the survivor picker. Renders nothing otherwise.
 */
export default function PickSurvivor({ overrideHash, className }: PickSurvivorProps) {
  const { canPick, options, nextEpisode, submit, refresh } = useSurvivorPick(overrideHash);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{ name: string; episodeNumber: number } | null>(null);
  // Picked and confirmed; hidden until the refreshed timeline catches up
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!canPick) setDone(false);
  }, [canPick]);

  if (!confirmation && (!canPick || done)) return null;

  const handleSubmit = async () => {
    const castaway = options.find((c) => `${c.castawayId}` === selected);
    if (!castaway || !nextEpisode) return;
    setSubmitting(true);
    try {
      await submit(castaway.castawayId);
      setOpen(false);
      setSelected('');
      setConfirmation({ name: castaway.fullName, episodeNumber: nextEpisode.episodeNumber });
    } catch {
      alert('Failed to choose castaway');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmed = () => {
    setConfirmation(null);
    setDone(true);
    void refresh();
  };

  return (
    <>
      {!done && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type='button'
              aria-label='No survivor pick. Choose one'
              className={cn(
                'inline-flex items-center gap-1 rounded-md border border-dashed border-primary/60 bg-primary/5 px-1.5',
                'font-bold text-primary text-nowrap leading-tight hover:bg-primary/15 transition-colors',
                className
              )}>
              <span className='size-1.5 rounded-full bg-amber-400 shrink-0' />
              No pick
              <ChevronDown className='size-3.5 shrink-0' />
            </button>
          </PopoverTrigger>
          <PopoverContent
            className='flex flex-col w-fit min-w-64 gap-3 p-3 border-2 border-primary/20 shadow-lg shadow-primary/20'
            side='top'>
            <PopoverArrow className='fill-border' />
            <div>
              <h3 className='text-lg font-black uppercase tracking-tight'>Pick your survivor</h3>
              <p className='text-sm text-muted-foreground'>
                {nextEpisode ? `Starts scoring in episode ${nextEpisode.episodeNumber}` : 'Starts scoring next episode'}
              </p>
            </div>
            <SurvivorSelect options={options} value={selected} onValueChange={setSelected} />
            <Button
              className='w-full font-bold uppercase text-xs tracking-wider'
              disabled={!selected || submitting}
              onClick={() => void handleSubmit()}>
              {submitting ? 'Submitting...' : 'Submit'}
            </Button>
          </PopoverContent>
        </Popover>
      )}

      <AlertDialog open={!!confirmation} onOpenChange={(isOpen) => { if (!isOpen) handleConfirmed(); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className='text-center'>Survivor picked</AlertDialogTitle>
            <AlertDialogDescription className='text-left'>
              {confirmation?.name} becomes your survivor starting next episode
              {confirmation ? ` (episode ${confirmation.episodeNumber})` : ''}.
              Until then you have no survivor scoring for you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className='w-full'>
              Got it!
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
