import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import Modal from '~/components/common/modal';
import Button from '~/components/common/button';
import SearchableSelect from '~/components/common/searchableSelect';
import { survivorOptions } from '~/components/leagues/hub/picks/survivorOptions';
import { useSurvivorPick } from '~/hooks/leagues/mutation/useSurvivorPick';
import { colors } from '~/lib/colors';
import { cn } from '~/lib/utils';

interface PickSurvivorProps {
  overrideHash?: string;
  /** Padding and layout, to match the castaway label it stands in for */
  className?: string;
  /** Text size, to match the castaway label it stands in for */
  textClassName?: string;
}

/**
 * Stands in for the logged in member's survivor when they have none and there
 * are castaways left to take: opens the survivor picker. Renders nothing otherwise.
 */
export default function PickSurvivor({ overrideHash, className, textClassName }: PickSurvivorProps) {
  const { canPick, options, nextEpisode, submit, refresh } = useSurvivorPick(overrideHash);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [submitting, setSubmitting] = useState(false);
  // Picked and confirmed; hidden until the refreshed timeline catches up
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!canPick) setDone(false);
  }, [canPick]);

  if (!canPick || done) return null;

  const handleSubmit = async () => {
    const castaway = options.find((c) => c.castawayId === selected);
    if (!castaway || !nextEpisode) return;
    setSubmitting(true);
    try {
      await submit(castaway.castawayId);
    } catch {
      Alert.alert('Error', 'Failed to choose castaway');
      return;
    } finally {
      setSubmitting(false);
    }
    setOpen(false);
    setSelected(undefined);

    const episodeNumber = nextEpisode.episodeNumber;
    const confirmed = () => {
      setDone(true);
      void refresh();
    };
    // Let the sheet finish closing first; iOS drops an alert raised over a modal on its way out
    // eslint-disable-next-line no-undef
    setTimeout(() => Alert.alert(
      'Survivor picked',
      `${castaway.fullName} becomes your survivor starting next episode (episode ${episodeNumber}). `
      + 'Until then you have no survivor scoring for you.',
      [{ text: 'Got it!', onPress: confirmed }],
      { cancelable: true, onDismiss: confirmed },
    ), 350);
  };

  const canSubmit = selected !== undefined && !submitting;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole='button'
        accessibilityLabel='No survivor pick. Choose one'
        hitSlop={6}
        className={cn(
          'self-start flex-row items-center gap-1 rounded-md border border-dashed border-primary/60 bg-primary/5 px-1 active:bg-primary/15',
          className
        )}>
        <Text allowFontScaling={false} className={cn('font-bold text-primary', textClassName)} numberOfLines={1}>
          No pick
        </Text>
        <ChevronDown size={12} color={colors.primary} />
      </Pressable>
      <Modal visible={open} onClose={() => setOpen(false)}>
        <View className='gap-3'>
          <View>
            <Text
              allowFontScaling={false}
              className='text-lg font-black uppercase tracking-tight text-card-foreground'>
              Pick your survivor
            </Text>
            <Text className='text-sm text-muted-foreground'>
              {nextEpisode ? `Starts scoring in episode ${nextEpisode.episodeNumber}` : 'Starts scoring next episode'}
            </Text>
          </View>
          <SearchableSelect
            options={survivorOptions(options)}
            selectedValue={selected}
            onSelect={setSelected}
            placeholder='Select new survivor' />
          <Button
            onPress={() => void handleSubmit()}
            disabled={!canSubmit}
            className={cn('rounded-lg bg-primary p-3 active:opacity-80', !canSubmit && 'opacity-50')}>
            <Text className='text-center text-base font-bold uppercase tracking-wider text-white'>
              {submitting ? 'Submitting...' : 'Submit'}
            </Text>
          </Button>
        </View>
      </Modal>
    </>
  );
}
