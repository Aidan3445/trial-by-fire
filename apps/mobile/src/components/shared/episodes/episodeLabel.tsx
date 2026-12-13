import { Text, View } from 'react-native';
import AirStatus from '~/components/shared/episodes/airStatus';
import { episodeTags } from '~/lib/episodes';
import { type Episode } from '~/types/episodes';

export interface EpisodeLabelProps {
  episode: Pick<Episode, 'episodeNumber' | 'title' | 'airDate' | 'airStatus' | 'isMerge' | 'isFinale'>;
  /** One line with the marks and air status pinned right, the title cut short when space runs out,
   * as in a closed select */
  singleLine?: boolean;
}

function Tag({ tag }: { tag: string }) {
  return (
    <View className='rounded-md bg-primary/20 px-1'>
      <Text className='text-xs font-bold uppercase text-primary leading-none py-0.5'>{tag}</Text>
    </View>
  );
}

/** An episode as "EP 7: Title" with its air status, marked when it's the merge or the finale */
export default function EpisodeLabel({ episode, singleLine = false }: EpisodeLabelProps) {
  const tags = episodeTags(episode);
  const status = (
    <AirStatus
      airDate={episode.airDate}
      airStatus={episode.airStatus}
      showTime={false}
      showDate={false} />
  );

  if (singleLine) {
    return (
      <View className='flex-1 flex-row items-center gap-1'>
        <Text className='flex-1 text-foreground' numberOfLines={1}>
          <Text className='font-bold'>EP {episode.episodeNumber}: </Text>
          {episode.title}
        </Text>
        {tags.map((tag) => <Tag key={tag} tag={tag} />)}
        {status}
      </View>
    );
  }

  return (
    <View className='flex-1'>
      <Text className='text-foreground'>
        <Text className='font-bold'>EP {episode.episodeNumber}: </Text>
        {episode.title}
        {tags.map((tag) => (
          <Text key={tag}>
            {' '}
            {/* Inline in the text like the air status pill */}
            <View style={{ transform: [{ translateY: 2 }] }}>
              <Tag tag={tag} />
            </View>
          </Text>
        ))}
        {'  '}
        <View style={{ transform: [{ translateY: 2 }] }}>
          {status}
        </View>
      </Text>
    </View>
  );
}
