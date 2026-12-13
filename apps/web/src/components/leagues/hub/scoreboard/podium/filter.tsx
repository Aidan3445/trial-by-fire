'use client';

import { useState } from 'react';
import { Check, ChevronDown, Minus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '~/components/common/popover';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/components/common/collapsible';
import { ScrollArea, ScrollBar } from '~/components/common/scrollArea';
import { cn } from '~/lib/utils';
import {
  groupSelection,
  pointSourceSummary,
  toggleSources,
  type PointSourceGroup,
} from '~/lib/scores';
import { type PointSource } from '~/types/events';

interface PodiumFilterProps {
  groups: PointSourceGroup[];
  chosen: ReadonlySet<PointSource>;
  onChange: (_chosen: Set<PointSource>) => void;
}

/** Picks which points the podium counts: groups that open to their events, each a checkbox */
export default function PodiumFilter({ groups, chosen, onChange }: PodiumFilterProps) {
  const allSources = groups.flatMap((group) => group.options.map(({ source }) => source));
  const allChosen = allSources.every((source) => chosen.has(source));

  return (
    <Popover>
      <PopoverTrigger className='flex items-center gap-2 rounded-md border-2 border-primary/20 bg-primary/5 px-3 py-1.5 hover:bg-primary/10 transition-colors'>
        {/* "Overall" and "Nothing Selected" stand on their own; other picks say where the points come from */}
        {!allChosen && chosen.size > 0 && (
          <span className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Points From:</span>
        )}
        <span className='text-sm font-black uppercase tracking-wider text-primary'>
          {pointSourceSummary(groups, chosen)}
        </span>
        <ChevronDown className='w-4 h-4 stroke-primary' />
      </PopoverTrigger>
      <PopoverContent align='start' className='w-72 p-1 pr-0 flex flex-col'>
        {/* Same scrolling as the selection history popover: a thin bar in the brand color */}
        <ScrollArea className={cn(
          'min-h-0',
          '[&>[data-radix-scroll-area-viewport]]:max-h-[min(60vh,calc(var(--radix-popover-content-available-height)-1rem))]'
        )}>
          <div className='pr-2.5'>
            <OptionRow
              label='Overall'
              state={allChosen ? 'all' : chosen.size === 0 ? 'none' : 'some'}
              onToggle={() => onChange(toggleSources(chosen, allSources, !allChosen))}
              bold />
            {groups.map((group) => (
              <GroupRow key={group.key} group={group} chosen={chosen} onChange={onChange} />
            ))}
          </div>
          <ScrollBar orientation='vertical' />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function GroupRow({ group, chosen, onChange }: { group: PointSourceGroup } & Omit<PodiumFilterProps, 'groups'>) {
  const [open, setOpen] = useState(false);
  const state = groupSelection(group, chosen);
  const sources = group.options.map(({ source }) => source);
  const toggleGroup = () => onChange(toggleSources(chosen, sources, state !== 'all'));

  // Survival streaks and the secondary pick are one source each, with nothing to open
  const single = group.options.length === 1 && group.options[0]!.source === group.key;
  if (single) return <OptionRow label={group.label} state={state} onToggle={toggleGroup} />;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className='flex items-center'>
        <OptionRow label={group.label} state={state} onToggle={toggleGroup} className='flex-1' />
        <CollapsibleTrigger
          aria-label={`${open ? 'Hide' : 'Show'} ${group.label}`}
          className='p-1.5 rounded hover:bg-primary/10'>
          <ChevronDown className={cn('w-4 h-4 stroke-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className='pl-5 overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up'>
        {group.options.map(({ source, label }) => {
          // Bets ride on base predictions, so they mean nothing without them
          const disabled = source === 'bet' && !chosen.has('basePrediction');
          return (
            <OptionRow
              key={source}
              label={label}
              state={chosen.has(source) ? 'all' : 'none'}
              disabled={disabled}
              onToggle={() => onChange(toggleSources(chosen, [source], !chosen.has(source)))} />
          );
        })}
      </CollapsibleContent>
    </Collapsible>
  );
}

interface OptionRowProps {
  label: string;
  state: 'all' | 'some' | 'none';
  onToggle: () => void;
  disabled?: boolean;
  bold?: boolean;
  className?: string;
}

function OptionRow({ label, state, onToggle, disabled, bold, className }: OptionRowProps) {
  return (
    <button
      type='button'
      role='checkbox'
      aria-checked={state === 'all' ? true : state === 'some' ? 'mixed' : false}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-primary/10',
        'disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed',
        className
      )}>
      <span className={cn(
        'flex shrink-0 items-center justify-center w-4 h-4 rounded-sm border-2 border-primary',
        state !== 'none' && 'bg-primary'
      )}>
        {state === 'all' && <Check className='w-3 h-3 stroke-primary-foreground' strokeWidth={4} />}
        {state === 'some' && <Minus className='w-3 h-3 stroke-primary-foreground' strokeWidth={4} />}
      </span>
      <span className={cn('text-sm text-foreground', bold && 'font-black')}>
        {label}
      </span>
    </button>
  );
}
