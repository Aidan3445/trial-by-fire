import { describe, it, expect } from 'vitest';
import {
  availablePointSources,
  groupSelection,
  pointSourceGroups,
  pointSourceSummary,
  pointsFromSources,
  toggleSources,
} from '~/lib/scores';
import { type PointSource, type PointSources } from '~/types/events';

const pointSources: PointSources = {
  1: {
    'base:indivWin': 10,
    'base:elim': 0,
    'custom:Cried': 2,
    'basePrediction': 6,
    'bet': -4,
    'survivalStreak': 3,
    'secondaryPick': 2.5,
  },
  2: {
    'base:tribe1st': 4,
    'custom:Argument': 1,
    'customPrediction': 5,
    'bet': 8,
  },
};

describe('availablePointSources', () => {
  it('offers only sources someone earned points from', () => {
    const available = availablePointSources(pointSources);
    expect(available.has('base:indivWin')).toBe(true);
    expect(available.has('base:elim')).toBe(false);
    expect(available.has('customPrediction')).toBe(true);
    expect(available.has('base:advFound')).toBe(false);
  });

  it('offers base predictions whenever there are bets, even if every prediction missed', () => {
    const available = availablePointSources({ 1: { bet: -5 } });
    expect([...available]).toEqual(['bet', 'basePrediction']);
  });
});

describe('pointSourceGroups', () => {
  it('groups sources in order, with base events in scoring order and custom events by name', () => {
    const groups = pointSourceGroups(availablePointSources(pointSources));
    expect(groups.map((group) => group.key))
      .toEqual(['base', 'custom', 'predictions', 'survivalStreak', 'secondaryPick']);
    expect(groups[0]!.options.map((option) => option.label)).toEqual(['Tribe/Team 1st', 'Individual Immunity']);
    expect(groups[1]!.options.map((option) => option.label)).toEqual(['Argument', 'Cried']);
    expect(groups[2]!.options.map((option) => option.source)).toEqual(['basePrediction', 'customPrediction', 'bet']);
  });

  it('leaves out groups nobody scored in', () => {
    const groups = pointSourceGroups(new Set<PointSource>(['base:indivWin', 'basePrediction']));
    expect(groups.map((group) => group.key)).toEqual(['base', 'predictions']);
    expect(groups[1]!.options.map((option) => option.source)).toEqual(['basePrediction']);
  });
});

describe('pointsFromSources', () => {
  it('adds up every source when all are chosen', () => {
    const totals = pointsFromSources(pointSources, availablePointSources(pointSources));
    expect(totals).toEqual({ 1: 19.5, 2: 18 });
  });

  it('counts only the chosen sources', () => {
    const totals = pointsFromSources(pointSources, new Set<PointSource>(['base:indivWin', 'custom:Argument']));
    expect(totals).toEqual({ 1: 10, 2: 1 });
  });

  it('counts bets only alongside base predictions', () => {
    expect(pointsFromSources(pointSources, new Set<PointSource>(['bet']))).toEqual({ 1: 0, 2: 0 });
    expect(pointsFromSources(pointSources, new Set<PointSource>(['basePrediction', 'bet'])))
      .toEqual({ 1: 2, 2: 8 });
  });
});

describe('pointSourceSummary', () => {
  const groups = pointSourceGroups(availablePointSources(pointSources));
  const all = availablePointSources(pointSources);

  it('names what the podium is showing', () => {
    expect(pointSourceSummary(groups, all)).toBe('Overall');
    expect(pointSourceSummary(groups, new Set())).toBe('Nothing Selected');
    expect(pointSourceSummary(groups, new Set<PointSource>(['base:indivWin']))).toBe('Individual Immunity');
    expect(pointSourceSummary(groups, new Set<PointSource>(['basePrediction', 'customPrediction', 'bet'])))
      .toBe('Predictions');
    expect(pointSourceSummary(groups, new Set<PointSource>(['basePrediction', 'survivalStreak', 'base:indivWin'])))
      .toBe('3 Point Types');
  });
});

describe('groupSelection and toggleSources', () => {
  const [base] = pointSourceGroups(availablePointSources(pointSources));

  it('tells whether a group is fully, partly, or not chosen', () => {
    expect(groupSelection(base!, new Set<PointSource>(['base:indivWin', 'base:tribe1st']))).toBe('all');
    expect(groupSelection(base!, new Set<PointSource>(['base:indivWin']))).toBe('some');
    expect(groupSelection(base!, new Set<PointSource>(['bet']))).toBe('none');
  });

  it('turns a whole group on or off without touching the rest', () => {
    const chosen = new Set<PointSource>(['bet']);
    const on = toggleSources(chosen, base!.options.map(({ source }) => source), true);
    expect([...on].sort()).toEqual(['base:indivWin', 'base:tribe1st', 'bet']);
    expect([...toggleSources(on, ['base:indivWin'], false)].sort()).toEqual(['base:tribe1st', 'bet']);
    expect([...chosen]).toEqual(['bet']);
  });
});
