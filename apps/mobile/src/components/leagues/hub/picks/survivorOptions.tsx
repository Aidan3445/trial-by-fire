import { View, Text } from 'react-native';
import { getContrastingColor } from '@uiw/color-convert';
import { colors } from '~/lib/colors';
import ColorRow from '~/components/shared/colorRow';
import { isFinallyEliminated } from '~/hooks/leagues/mutation/useChangeCastaway';
import { type SearchableOption } from '~/hooks/ui/useSearchableSelect';
import { type EnrichedCastaway } from '~/types/castaways';
import { type LeagueMember } from '~/types/leagueMembers';

export type SurvivorOption = EnrichedCastaway & { pickedBy: LeagueMember | null };

/**
 * Castaways to pick a survivor from, with the ones taken or out shown but locked
 * @param castaways Every castaway for the next episode, with who has them
 * @param keepId The member's current selection, which stays selectable even though it's taken
 */
export function survivorOptions(castaways: SurvivorOption[], keepId?: number): SearchableOption<number>[] {
  return castaways.map((castaway) => {
    const isDisabled = castaway.castawayId !== keepId && !!(castaway.pickedBy || isFinallyEliminated(castaway));
    return {
      value: castaway.castawayId,
      label: castaway.fullName,
      disabled: isDisabled,
      renderLabel: () => (
        <View
          className='flex-1 flex-row items-center gap-2 rounded-md p-1'
          style={isDisabled ? { backgroundColor: castaway.pickedBy?.color ?? colors.neutral } : undefined}>
          {castaway.tribe && (
            <ColorRow className='w-min' color={castaway.tribe.color}>
              <Text
                className='text-base font-medium'
                style={isDisabled ? { color: getContrastingColor(castaway.pickedBy?.color ?? colors.neutral!) } : undefined}>
                {castaway.tribe.name}
              </Text>
            </ColorRow>
          )}
          <Text
            className='text-base'
            style={isDisabled ? { color: getContrastingColor(castaway.pickedBy?.color ?? colors.neutral!) } : undefined}>
            {castaway.fullName}
            {isDisabled && castaway.pickedBy && ` (${castaway.pickedBy.displayName})`}
          </Text>
        </View>
      ),
    };
  });
}
