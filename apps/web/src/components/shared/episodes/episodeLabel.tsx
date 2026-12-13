import AirStatus from '~/components/leagues/hub/shared/airStatus/view';
import { episodeTags } from '~/lib/episodes';
import { type Episode } from '~/types/episodes';

export interface EpisodeLabelProps {
  episode: Pick<Episode, 'episodeNumber' | 'title' | 'airDate' | 'airStatus' | 'isMerge' | 'isFinale'>;
  /** Shows the air status after the title, and with showDate the air date too */
  showAirStatus?: boolean;
  showDate?: boolean;
  /** One line with the marks and air status pinned right, the title cut short when space runs out */
  pinned?: boolean;
}

/** An episode as "EP 7: Title", marked when it's the merge or the finale */
export default function EpisodeLabel({
  episode, showAirStatus = false, showDate = false, pinned = false,
}: EpisodeLabelProps) {
  const title = (
    <>
      <span className='font-bold'>EP {episode.episodeNumber}:</span> {episode.title}
    </>
  );
  const tags = episodeTags(episode).map((tag) => (
    <span
      key={tag}
      className='inline-block rounded-full bg-primary/20 px-1.5 align-middle text-xs font-bold uppercase text-primary'>
      {tag}
    </span>
  ));
  const status = showAirStatus && (
    <AirStatus
      airDate={episode.airDate}
      airStatus={episode.airStatus}
      showTime={false}
      showDate={showDate} />
  );

  if (pinned) {
    return (
      <span className='flex w-full min-w-0 items-center gap-1'>
        {/* The button stays one line, cutting the title short; the open list wraps freely. The global
            text-wrap: pretty on every element makes the bold episode number wrappable again, which
            lets the line break after it, so everything inside is held to one line too */}
        <span className='min-w-0 truncate **:text-nowrap'>{title}</span>
        <span className='ml-auto flex shrink-0 items-center gap-1'>
          {tags}
          {status}
        </span>
      </span>
    );
  }

  return (
    <>
      {title}
      {tags.length > 0 && <span className='ml-1 inline-flex gap-1'>{tags}</span>}
      {status && <div className='inline ml-1'>{status}</div>}
    </>
  );
}
