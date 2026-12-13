import { useMemo } from 'react';
import SearchableSelect from '~/components/common/searchableSelect';
import EpisodeLabel from '~/components/shared/episodes/episodeLabel';
import { episodeLabelText } from '~/lib/episodes';
import { type SearchableOption } from '~/hooks/ui/useSearchableSelect';
import { type Episode } from '~/types/episodes';

// Episode ids and numbers are never negative, so this can stand for no episode
const NO_EPISODE = -1;

interface EpisodeSelectProps {
  episodes: Episode[] | undefined;
  value: number | null | undefined;
  onChange: (_value: number | null) => void;
  /** The episode field the value holds */
  valueKey?: 'episodeId' | 'episodeNumber';
  /** Adds an option for no episode, with this label, e.g. "All Episodes" */
  noneLabel?: string;
  placeholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
}

/** Picks an episode, with merge and finale episodes marked and searchable */
export default function EpisodeSelect({
  episodes,
  value,
  onChange,
  valueKey = 'episodeId',
  noneLabel,
  placeholder = 'Select Episode',
  emptyMessage,
  disabled,
}: EpisodeSelectProps) {
  const options = useMemo<SearchableOption<number>[]>(() => [
    ...(noneLabel ? [{ value: NO_EPISODE, label: noneLabel }] : []),
    ...(episodes ?? []).map((episode) => ({
      value: episode[valueKey],
      // The text is what search matches, marks included
      label: episodeLabelText(episode),
      renderLabel: (context?: { inTrigger: boolean }) => (
        <EpisodeLabel episode={episode} singleLine={context?.inTrigger} />
      ),
    })),
  ], [episodes, valueKey, noneLabel]);

  return (
    <SearchableSelect
      options={options}
      selectedValue={value ?? (noneLabel ? NO_EPISODE : undefined)}
      onSelect={(next) => onChange(next === NO_EPISODE ? null : next)}
      placeholder={placeholder}
      emptyMessage={emptyMessage}
      disabled={disabled} />
  );
}
