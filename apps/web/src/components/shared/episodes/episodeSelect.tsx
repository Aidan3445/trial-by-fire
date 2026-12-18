'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/common/select';
import EpisodeLabel from '~/components/shared/episodes/episodeLabel';
import { useIsMobile } from '~/hooks/ui/useMobile';
import { cn } from '~/lib/utils';
import { type Episode } from '~/types/episodes';

const NO_EPISODE = 'none';

interface EpisodeSelectProps {
  episodes: Episode[] | undefined;
  value: number | null | undefined;
  onChange: (_value: number | null) => void;
  /** The episode field the value holds */
  valueKey?: 'episodeId' | 'episodeNumber';
  /** Adds an option for no episode, with this label, e.g. "None" or "All Episodes" */
  noneLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Shows each episode's air status, and with showDate its air date (left out on narrow screens) */
  showAirStatus?: boolean;
  showDate?: boolean;
  triggerClassName?: string;
}

/** Picks an episode, with merge and finale episodes marked */
export default function EpisodeSelect({
  episodes,
  value,
  onChange,
  valueKey = 'episodeId',
  noneLabel,
  placeholder = 'Select an episode',
  disabled,
  showAirStatus = false,
  showDate = false,
  triggerClassName,
}: EpisodeSelectProps) {
  const isMobile = useIsMobile();
  const dateShown = showDate && !isMobile;
  const selected = value == null ? undefined : episodes?.find((episode) => episode[valueKey] === value);
  const selectValue = value == null ? (noneLabel ? NO_EPISODE : '') : `${value}`;

  return (
    <Select
      value={selectValue}
      onValueChange={(next) => onChange(next === NO_EPISODE ? null : Number(next))}
      disabled={disabled}>
      {/* SelectValue ignores className, so its span is styled from the trigger: it fills the button on
          one line, letting the title cut short with the air status at the right edge. flex! beats the
          trigger's line clamp, which would otherwise wrap the title. min-w-0 lets the whole button
          shrink to its container instead of growing to fit a long title */}
      <SelectTrigger
        className={cn(
          'min-w-0 [&>span]:flex! [&>span]:min-w-0 [&>span]:flex-1 [&>span]:text-left',
          triggerClassName
        )}>
        <SelectValue placeholder={placeholder}>
          {selected ? (
            <EpisodeLabel episode={selected} showAirStatus={showAirStatus} showDate={dateShown} pinned />
          ) : value == null && noneLabel ? noneLabel : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {noneLabel && <SelectItem value={NO_EPISODE}>{noneLabel}</SelectItem>}
        {episodes?.map((episode) => (
          <SelectItem key={episode.episodeId} value={`${episode[valueKey]}`}>
            <EpisodeLabel episode={episode} showAirStatus={showAirStatus} showDate={dateShown} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
