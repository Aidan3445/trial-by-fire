import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Check, ChevronDown, Minus } from 'lucide-react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Collapsible from 'react-native-collapsible';
import Modal from '~/components/common/modal';
import Button from '~/components/common/button';
import { colors } from '~/lib/colors';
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
  const [visible, setVisible] = useState(false);
  const { height } = useWindowDimensions();
  const allSources = groups.flatMap((group) => group.options.map(({ source }) => source));
  const allChosen = allSources.every((source) => chosen.has(source));

  return (
    <>
      <Button
        onPress={() => setVisible(true)}
        className='flex-row items-center gap-2 rounded-md border-2 border-primary/20 bg-primary/5 px-3 py-1.5'>
        {/* "Overall" and "Nothing Selected" stand on their own; other picks say where the points come from */}
        {!allChosen && chosen.size > 0 && (
          <Text allowFontScaling={false} className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>
            Points From:
          </Text>
        )}
        <Text allowFontScaling={false} className='text-sm font-black uppercase tracking-wider text-primary'>
          {pointSourceSummary(groups, chosen)}
        </Text>
        <ChevronDown size={16} color={colors.primary} />
      </Button>

      <Modal visible={visible} onClose={() => setVisible(false)}>
        <Text className='text-xl font-black uppercase tracking-tight text-foreground text-center mb-2'>
          Podium Points
        </Text>
        {/* The title stays put while a long list of events scrolls under it. The list reaches into
            the modal's right and bottom padding, so its scroll bar sits near the card edge and rows
            scroll right down to the bottom; the padding moves inside the list so rows keep their place */}
        <ScrollView
          className='-mr-3 -mb-4'
          style={{ maxHeight: height * 0.6 }}
          contentContainerStyle={{ paddingRight: 12, paddingBottom: 16 }}
          nestedScrollEnabled>
          <OptionRow
            label='Overall'
            state={allChosen ? 'all' : chosen.size === 0 ? 'none' : 'some'}
            onToggle={() => onChange(toggleSources(chosen, allSources, !allChosen))}
            bold />
          {groups.map((group) => (
            <GroupRow key={group.key} group={group} chosen={chosen} onChange={onChange} />
          ))}
        </ScrollView>
      </Modal>
    </>
  );
}

function GroupRow({ group, chosen, onChange }: { group: PointSourceGroup } & Omit<PodiumFilterProps, 'groups'>) {
  const [open, setOpen] = useState(false);
  const openProgress = useSharedValue(0);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(openProgress.value, [0, 1], [0, 180])}deg` }],
  }));
  const toggleOpen = () => {
    openProgress.value = withTiming(open ? 0 : 1, { duration: 200 });
    setOpen(!open);
  };
  const state = groupSelection(group, chosen);
  const sources = group.options.map(({ source }) => source);
  const toggleGroup = () => onChange(toggleSources(chosen, sources, state !== 'all'));

  // Survival streaks and the secondary pick are one source each, with nothing to open
  const single = group.options.length === 1 && group.options[0]!.source === group.key;
  if (single) return <OptionRow label={group.label} state={state} onToggle={toggleGroup} />;

  return (
    <View>
      <View className='flex-row items-center'>
        <View className='flex-1'>
          <OptionRow label={group.label} state={state} onToggle={toggleGroup} />
        </View>
        <Pressable
          accessibilityLabel={`${open ? 'Hide' : 'Show'} ${group.label}`}
          hitSlop={8}
          onPress={toggleOpen}
          className='p-2'>
          <Animated.View style={chevronStyle}>
            <ChevronDown size={18} color={colors['muted-foreground']} />
          </Animated.View>
        </Pressable>
      </View>
      <Collapsible collapsed={!open} duration={200}>
        <View className='pl-6'>
          {group.options.map(({ source, label }) => (
            <OptionRow
              key={source}
              label={label}
              state={chosen.has(source) ? 'all' : 'none'}
              // Bets ride on base predictions, so they mean nothing without them
              disabled={source === 'bet' && !chosen.has('basePrediction')}
              onToggle={() => onChange(toggleSources(chosen, [source], !chosen.has(source)))} />
          ))}
        </View>
      </Collapsible>
    </View>
  );
}

interface OptionRowProps {
  label: string;
  state: 'all' | 'some' | 'none';
  onToggle: () => void;
  disabled?: boolean;
  bold?: boolean;
}

function OptionRow({ label, state, onToggle, disabled, bold }: OptionRowProps) {
  return (
    <Pressable
      accessibilityRole='checkbox'
      accessibilityState={{ checked: state === 'all' ? true : state === 'some' ? 'mixed' : false, disabled }}
      disabled={disabled}
      onPress={onToggle}
      className={cn('flex-row items-center gap-3 py-2 active:opacity-70', disabled && 'opacity-40')}>
      <View className={cn(
        'h-5 w-5 items-center justify-center rounded border-2 border-primary',
        state !== 'none' && 'bg-primary'
      )}>
        {state === 'all' && <Check size={14} strokeWidth={4} color={colors['primary-foreground']} />}
        {state === 'some' && <Minus size={14} strokeWidth={4} color={colors['primary-foreground']} />}
      </View>
      <Text className={cn('text-base text-foreground', bold && 'font-black')}>{label}</Text>
    </Pressable>
  );
}
