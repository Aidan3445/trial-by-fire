import { type PointSource, type PointSources } from '@survivor/types';
import { BaseEventFullName, ScoringBaseEventNames } from './events';

export type PointSourceOption = { source: PointSource; label: string };
/** A group of point sources the podium can be filtered by; one with a single source has no sub-options */
export type PointSourceGroup = { key: string; label: string; options: PointSourceOption[] };

/**
  * The sources anyone in the league earned points from, so empty ones aren't offered
  * @param pointSources Where each member's points came from
  */
export function availablePointSources(pointSources: PointSources) {
  const available = new Set<PointSource>();
  for (const sources of Object.values(pointSources)) {
    for (const [source, points] of Object.entries(sources) as [PointSource, number][]) {
      if (points) available.add(source);
    }
  }
  // Bets only count alongside base predictions, so offer those even if every one missed
  if (available.has('bet')) available.add('basePrediction');
  return available;
}

/**
  * The groups the podium filter shows: base events and custom events by event, predictions
  * split into base, custom, and bets, then survival streaks and the secondary pick.
  * Groups with nothing available are left out.
  * @param available The sources anyone earned points from
  */
export function pointSourceGroups(available: ReadonlySet<PointSource>): PointSourceGroup[] {
  const base = ScoringBaseEventNames
    .filter((eventName) => available.has(`base:${eventName}`))
    .map((eventName) => ({ source: `base:${eventName}` as const, label: BaseEventFullName[eventName] }));

  const custom = [...available]
    .filter((source): source is `custom:${string}` => source.startsWith('custom:'))
    .map((source) => ({ source, label: source.slice('custom:'.length) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const predictionOptions: PointSourceOption[] = [
    { source: 'basePrediction', label: 'Base Predictions' },
    { source: 'customPrediction', label: 'Custom Predictions' },
    // Only base predictions take bets
    { source: 'bet', label: 'Bets' },
  ];
  const predictions = predictionOptions.filter(({ source }) => available.has(source));

  const groups: PointSourceGroup[] = [
    { key: 'base', label: 'Base Events', options: base },
    { key: 'custom', label: 'Custom Events', options: custom },
    { key: 'predictions', label: 'Predictions', options: predictions },
    { key: 'survivalStreak', label: 'Survival Streaks', options: available.has('survivalStreak')
      ? [{ source: 'survivalStreak', label: 'Survival Streaks' }]
      : [] },
    { key: 'secondaryPick', label: 'Secondary Pick', options: available.has('secondaryPick')
      ? [{ source: 'secondaryPick', label: 'Secondary Pick' }]
      : [] },
  ];
  return groups.filter((group) => group.options.length > 0);
}

/**
  * Each member's points from the chosen sources. Bets only count alongside base
  * predictions, since they ride on them.
  * @param pointSources Where each member's points came from
  * @param chosen The sources to count
  * @returns Record<memberId, points>
  */
export function pointsFromSources(pointSources: PointSources, chosen: ReadonlySet<PointSource>) {
  const totals: Record<number, number> = {};
  for (const [memberId, sources] of Object.entries(pointSources)) {
    totals[Number(memberId)] = (Object.entries(sources) as [PointSource, number][])
      .reduce((total, [source, points]) => {
        if (!chosen.has(source)) return total;
        if (source === 'bet' && !chosen.has('basePrediction')) return total;
        return total + points;
      }, 0);
  }
  return totals;
}

/** Whether a group's options are all, some, or none of the chosen sources */
export function groupSelection(group: PointSourceGroup, chosen: ReadonlySet<PointSource>) {
  const count = group.options.filter(({ source }) => chosen.has(source)).length;
  if (count === 0) return 'none';
  return count === group.options.length ? 'all' : 'some';
}

/**
  * Turn sources on or off, e.g. a whole group or one event
  * @returns a new set
  */
export function toggleSources(chosen: ReadonlySet<PointSource>, sources: PointSource[], on: boolean) {
  const next = new Set(chosen);
  for (const source of sources) {
    if (on) next.add(source);
    else next.delete(source);
  }
  return next;
}

/**
  * A short label for what the podium is showing, e.g. "Overall", "Predictions",
  * "Individual Immunity", or "3 Point Types"
  */
export function pointSourceSummary(groups: PointSourceGroup[], chosen: ReadonlySet<PointSource>) {
  const options = groups.flatMap((group) => group.options);
  const chosenOptions = options.filter(({ source }) => chosen.has(source));
  if (chosenOptions.length === options.length) return 'Overall';
  if (chosenOptions.length === 0) return 'Nothing Selected';
  if (chosenOptions.length === 1) return chosenOptions[0]!.label;

  const fullGroups = groups.filter((group) => groupSelection(group, chosen) === 'all');
  const onlyFullGroups = fullGroups.reduce((count, group) => count + group.options.length, 0) === chosenOptions.length;
  if (onlyFullGroups && fullGroups.length === 1) return fullGroups[0]!.label;
  return `${chosenOptions.length} Point Types`;
}
