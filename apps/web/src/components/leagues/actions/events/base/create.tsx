'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '~/components/common/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/common/select';
import { MultiSelect } from '~/components/common/multiSelect';
import { useEffect, useMemo, useState } from 'react';
import { Input } from '~/components/common/input';
import { Textarea } from '~/components/common/textarea';
import { Button } from '~/components/common/button';
import EpisodeEvents from '~/components/shared/eventTimeline/table/view';
import { useLeague } from '~/hooks/leagues/useLeague';
import { BaseEventInsertZod, type EventWithReferences, type BaseEventInsert } from '~/types/events';
import { useEpisodes } from '~/hooks/seasons/useEpisodes';
import { BaseEventLabelPrefixes, BaseEventLabels, BaseEventNames, NEW_TRIBE_COLOR, autoEventFormSubtype, autoEventLabel, tribeNameTaken } from '~/lib/events';
import createBaseEvent from '~/actions/createBaseEvent';
import { useQueryClient } from '@tanstack/react-query';
import { useEventOptions } from '~/hooks/seasons/enrich/useEventOptions';
import { cn } from '~/lib/utils';
import { useSeasonsData } from '~/hooks/seasons/useSeasonsData';
import { useAutoEventContext } from '~/context/autoEventContext';
import TribeFields from '~/components/leagues/actions/events/base/tribeFields';

export default function CreateBaseEvent() {
  const queryClient = useQueryClient();
  const { data: league } = useLeague();
  const { data: episodes } = useEpisodes(league?.seasonId ?? null);
  const { data: seasonsData } = useSeasonsData(true, league?.seasonId ?? undefined);
  const season = seasonsData?.[0];
  const { activeAutoEvent, clearAutoEvent } = useAutoEventContext();

  const defaultEpisodeId = episodes?.find(episode => episode.airStatus === 'Airing')?.episodeId ??
    episodes?.findLast(episode => episode.airStatus === 'Aired')?.episodeId ??
    episodes?.[0]?.episodeId;

  const reactForm = useForm<BaseEventInsert>({
    defaultValues: {
      episodeId: defaultEpisodeId,
      notes: null,
    },
    resolver: zodResolver(BaseEventInsertZod),
  });

  useEffect(() => {
    if (defaultEpisodeId === undefined || reactForm.getValues('episodeId')) return;
    reactForm.setValue('episodeId', defaultEpisodeId);
  }, [defaultEpisodeId, reactForm]);

  const selectedReferences = reactForm.watch('references');
  const selectedEvent = reactForm.watch('eventName');
  const selectedEpisodeId = reactForm.watch('episodeId');
  const selectedEpisode = useMemo(() => episodes?.find(episode =>
    episode.episodeId === Number(selectedEpisodeId))?.episodeNumber,
    [episodes, selectedEpisodeId]);
  const setLabel = reactForm.watch('label');
  const setNotes = reactForm.watch('notes');

  const { tribeOptions, combinedReferenceOptions, handleCombinedReferenceSelection, getDefaultStringValues } = useEventOptions(league?.seasonId ?? null, selectedEpisode ?? 1, selectedEvent);

  const [eventSubtype, setEventSubtype] = useState('');

  // A tribe update can create the tribe it moves castaways onto (a merge tribe, or a tribe added in a swap)
  const [newTribe, setNewTribe] = useState({ tribeName: '', tribeColor: NEW_TRIBE_COLOR });
  const newTribeTaken = tribeNameTaken(newTribe.tribeName, tribeOptions.map((tribe) => tribe.label));
  const updateNewTribe = (next: typeof newTribe) => {
    setNewTribe(next);
    reactForm.setValue('newTribe', next.tribeName.trim() ? { ...next, tribeName: next.tribeName.trim() } : null);
  };
  const resetNewTribe = () => updateNewTribe({ tribeName: '', tribeColor: NEW_TRIBE_COLOR });

  // Fill the form from an auto event accepted in the auto events panel
  useEffect(() => {
    if (!activeAutoEvent) return;
    reactForm.reset({
      episodeId: activeAutoEvent.episodeId,
      eventName: activeAutoEvent.eventName,
      label: autoEventLabel(activeAutoEvent.eventName, activeAutoEvent.subtype) ?? undefined,
      references: activeAutoEvent.references,
      notes: activeAutoEvent.notes,
    });
    setEventSubtype(autoEventFormSubtype(activeAutoEvent.eventName, activeAutoEvent.subtype));
    // A tribe the detector named that the season doesn't have yet
    const tribeName = activeAutoEvent.eventName === 'tribeUpdate' ? activeAutoEvent.unmatched[0]?.slice(0, 16) ?? '' : '';
    setNewTribe({ tribeName, tribeColor: NEW_TRIBE_COLOR });
    if (tribeName) reactForm.setValue('newTribe', { tribeName, tribeColor: NEW_TRIBE_COLOR });
  }, [activeAutoEvent, reactForm]);

  const discardAutoEvent = () => {
    clearAutoEvent();
    setEventSubtype('');
    resetNewTribe();
    reactForm.reset({
      episodeId: reactForm.getValues('episodeId'),
      notes: null,
    });
  };

  const labelHelper = (subtype: string) => {
    setEventSubtype(subtype);
    if (subtype === 'Custom') return '';
    reactForm.setValue('label', `${BaseEventLabelPrefixes[selectedEvent]} ${subtype}`);
  };

  const mockEvent = useMemo(() => {
    if (!selectedEvent) return null;
    return {
      eventSource: 'Base',
      eventType: 'Direct',
      eventName: selectedEvent,
      label: setLabel ?? `${BaseEventLabelPrefixes[selectedEvent]} ${BaseEventLabels[selectedEvent]?.[0] ?? selectedEvent}`,
      episodeNumber: selectedEpisode,
      references: selectedReferences ?? [],
      notes: setNotes
    } as EventWithReferences;
  }, [
    selectedEpisode,
    selectedEvent,
    selectedReferences,
    setLabel,
    setNotes,
  ]);

  const [eventClearer, setEventClearer] = useState(0);

  const clearReferences = () => {
    setEventClearer(eventClearer + 1);
    reactForm.resetField('references');
  };

  const handleSubmit = reactForm.handleSubmit(async (data) => {
    try {
      await createBaseEvent(data, activeAutoEvent?.autoEventId);
      alert('Base event created successfully');
      clearAutoEvent();
      setEventSubtype('');
      resetNewTribe();
      clearReferences();
      reactForm.reset({
        episodeId: data.episodeId,
        notes: null,
      });
      await queryClient.invalidateQueries({ queryKey: ['baseEvents', league?.seasonId] });
      await queryClient.invalidateQueries({ queryKey: ['seasons', league?.seasonId] });
      await queryClient.invalidateQueries({ queryKey: ['autoEvents', league?.seasonId] });
      if (data.newTribe) await queryClient.invalidateQueries({ queryKey: ['tribes', league?.seasonId] });
    } catch (e) {
      alert('Failed to create base event');
      console.error('Failed to create base event', e);
    }
  });

  return (
    <div className='w-full'>
      <section className='bg-card rounded-lg border-2 border-primary/20 shadow-lg shadow-primary/10'>
        <Form {...reactForm}>
          <span className='flex gap-8 flex-wrap justify-evenly'>
            <form
              className='flex flex-col gap-2 px-4 py-2 max-md:w-full grow'
              action={() => handleSubmit()}>
              <div className='flex items-center gap-3 h-8'>
                <span className='h-4 md:h-6 w-1 bg-primary rounded-full' />
                <h2 className='md:text-xl font-black uppercase tracking-tight leading-none text-nowrap'>
                  Score Base Event
                </h2>
              </div>
              {activeAutoEvent && (
                <div className='flex items-center justify-between gap-2 rounded-md border-2 border-primary/40 bg-primary/10 px-3 py-1.5 text-sm'>
                  <span>
                    Filled from an auto event
                    {activeAutoEvent.asks.length > 0 && (
                      <span className='text-muted-foreground'>
                        {' '}(check {[...new Set(activeAutoEvent.asks.map((ask) => ask.field.replace(/^ref:.*/, 'references')))].join(', ')})
                      </span>
                    )}
                  </span>
                  <Button type='button' size='sm' variant='ghost' onClick={discardAutoEvent}>Discard</Button>
                </div>
              )}
              <FormField
                name='episodeId'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Episode</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value as string}
                        onValueChange={(value) => {
                          field.onChange(Number(value));
                          clearReferences();
                        }}>
                        <SelectTrigger>
                          <SelectValue placeholder='Select Episode' />
                        </SelectTrigger>
                        <SelectContent>
                          {episodes?.map(episode => (
                            <SelectItem key={episode.episodeId} value={episode.episodeId as unknown as string}>
                              {episode.episodeNumber}: {episode.title} - {episode.airDate.toLocaleDateString()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <span className='flex gap-2'>
                <FormField
                  name='eventName'
                  render={({ field }) => (
                    <FormItem className='w-full'>
                      <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Event</FormLabel>
                      <FormControl>
                        <Select
                          disabled={!selectedEpisode}
                          // '' rather than undefined after a reset, or Select keeps showing the old choice
                          value={(field.value as string | undefined) ?? ''}
                          onValueChange={(value) => {
                            field.onChange(value);
                            reactForm.resetField('label');
                            setEventSubtype('');
                            resetNewTribe();
                            clearReferences();
                          }}>
                          <SelectTrigger>
                            <SelectValue placeholder='Select Event' />
                          </SelectTrigger>
                          <SelectContent>
                            {BaseEventNames.map(eventName => (
                              <SelectItem key={eventName} value={eventName}>
                                {eventName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                <div className='w-full'>
                  <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Type</FormLabel>
                  <Select
                    disabled={!selectedEvent}
                    value={eventSubtype}
                    onValueChange={labelHelper}>
                    <SelectTrigger>
                      <SelectValue placeholder='Event Subtype' />
                    </SelectTrigger>
                    <SelectContent>
                      {BaseEventLabels[selectedEvent]?.map(subtype => (
                        <SelectItem key={subtype} value={subtype}>
                          {subtype}
                        </SelectItem>
                      ))}
                      <SelectItem value='Custom'>Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <FormField
                  name='label'
                  render={({ field }) => (
                    <FormItem className='w-full'>
                      <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Label</FormLabel>
                      <FormControl>
                        <Input
                          disabled={eventSubtype === ''}
                          type='text'
                          placeholder='Label'
                          {...field}
                          value={field.value as string ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
              </span>
              <span className='flex gap-2'>
                <FormField
                  name='references'
                  render={() => (
                    <FormItem className={cn('w-full', eventSubtype === '' && 'pointer-events-none! cursor-not-allowed!')}>
                      <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>References</FormLabel>
                      <FormControl>
                        <MultiSelect
                          key={activeAutoEvent ? `autoEvent-${activeAutoEvent.autoEventId}` : 'manual'}
                          defaultValue={activeAutoEvent ? getDefaultStringValues(activeAutoEvent.references) : undefined}
                          className='h-full pt-1'
                          maxCount={7}
                          disabled={eventSubtype === ''}
                          options={combinedReferenceOptions}
                          onValueChange={(value) =>
                            reactForm.setValue('references', handleCombinedReferenceSelection(value))}
                          modalPopover
                          clear={eventClearer}
                          placeholder={'Select References'} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                <FormField
                  name='notes'
                  render={({ field }) => (
                    <FormItem className='w-full'>
                      <FormLabel className='text-sm font-bold uppercase tracking-wider text-muted-foreground'>Notes (line separated)</FormLabel>
                      <FormControl>
                        <Textarea
                          disabled={!selectedEvent}
                          className='w-full'
                          // '' rather than undefined after a reset, or the textarea keeps the old text
                          value={(field.value as string[] | null)?.join('\n') ?? ''}
                          onChange={(e) => reactForm.setValue('notes', e.target.value.split('\n'))}
                          placeholder='Notes' />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
              </span>
              {selectedEvent === 'tribeUpdate' && (
                <TribeFields
                  label='New Tribe (optional)'
                  placeholder='Tribe name, if it does not exist yet'
                  takenHint='select it in References instead'
                  value={newTribe}
                  onChange={updateNewTribe}
                  takenNames={tribeOptions.map((tribe) => tribe.label)}
                  disabled={eventSubtype === ''} />
              )}
              <Button
                className='mt-2 font-bold uppercase text-xs tracking-wider'
                disabled={
                  !selectedEvent ||
                  setLabel === '' ||
                  !selectedReferences ||
                  selectedReferences.length === 0 ||
                  (selectedEvent === 'tribeUpdate' && newTribeTaken)
                }
                type='submit'>
                Create
              </Button>
            </form>
            {/* Not loaded yet on pages that don't already show the season, like predraft */}
            {season && <div className='w-[calc(100svw-2rem)] md:w-[calc(100svw-3.25rem-var(--sidebar-width))]'>
              <EpisodeEvents
                episodeNumber={selectedEpisode ?? 1}
                seasonData={season}
                mockEvents={mockEvent ? [mockEvent] : []}
                edit
                filters={{
                  castaway: [],
                  tribe: [],
                  member: [],
                  event: []
                }} />
            </div>}
          </span>
        </Form>
      </section >
    </div >
  );
}
