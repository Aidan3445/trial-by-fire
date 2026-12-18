'use client';

import { getContrastingColor } from '@uiw/color-convert';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '~/components/common/select';
import ColorRow from '~/components/shared/colorRow';
import { isFinallyEliminated } from '~/hooks/leagues/enrich/useSurvivorPick';
import { type EnrichedCastaway } from '~/types/castaways';
import { type LeagueMember } from '~/types/leagueMembers';

export type SurvivorOption = EnrichedCastaway & { pickedBy: LeagueMember | null };

interface SurvivorSelectProps {
  options: SurvivorOption[];
  value: string;
  onValueChange: (_value: string) => void;
  /** The member's own pick, which stays selectable even though it's taken */
  currentPickId?: number;
}

/** Castaways to pick a survivor from, with the ones taken or out shown but locked */
export default function SurvivorSelect({ options, value, onValueChange, currentPickId }: SurvivorSelectProps) {
  // Fall back to the current pick when the value hasn't synced yet
  const selectedCastaway = options.find((c) => `${c.castawayId}` === value)
    ?? options.find((c) => c.castawayId === currentPickId)
    ?? null;

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className='py-0 [&>span]:line-clamp-none'>
        {selectedCastaway ? (
          <span className='flex items-center justify-start gap-1 text-nowrap'>
            {selectedCastaway.tribe &&
              <ColorRow
                className='w-20 justify-center leading-tight mr-1'
                color={selectedCastaway.tribe.color}>
                {selectedCastaway.tribe.name}
              </ColorRow>
            }
            {selectedCastaway.fullName}
          </span>
        ) : (
          <SelectValue placeholder='Select new survivor' />
        )}
      </SelectTrigger>
      <SelectContent className='z-50'>
        <SelectGroup>
          {options.map((castaway) =>
            currentPickId !== castaway.castawayId &&
              (!!castaway.pickedBy || isFinallyEliminated(castaway))
              ? (
                <SelectLabel
                  key={castaway.castawayId}
                  className='cursor-not-allowed'
                  style={{ backgroundColor: castaway.pickedBy?.color ?? '#6b7280' }}>
                  <span
                    className='flex items-center gap-1 w-full text-nowrap'
                    style={{ color: getContrastingColor(castaway.pickedBy?.color ?? '#6b7280') }}>
                    {castaway.tribe &&
                      <ColorRow
                        className='w-20 justify-center leading-tight font-medium! tracking-normal! normal-case! text-sm'
                        color={castaway.tribe.color}>
                        {castaway.tribe.name}
                      </ColorRow>
                    }
                    {castaway.fullName} {castaway.pickedBy && `(${castaway.pickedBy.displayName})`}
                  </span>
                </SelectLabel>
              ) : (
                <SelectItem key={castaway.fullName} value={`${castaway.castawayId}`}>
                  <span className='flex items-center gap-1 w-full text-nowrap'>
                    {castaway.tribe &&
                      <ColorRow
                        className='w-20 justify-center leading-tight'
                        color={castaway.tribe.color}>
                        {castaway.tribe.name}
                      </ColorRow>
                    }
                    {castaway.fullName}
                  </span>
                </SelectItem>
              ))
          }
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
