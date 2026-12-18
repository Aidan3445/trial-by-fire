import { describe, it, expect } from 'vitest';
import { episodeLabelText, episodeTags } from '~/lib/episodes';

const episode = { episodeNumber: 7, title: 'Blindside', isMerge: false, isFinale: false };

describe('episodeTags', () => {
  it('marks nothing on an ordinary episode', () => {
    expect(episodeTags(episode)).toEqual([]);
  });

  it('marks the merge and the finale', () => {
    expect(episodeTags({ ...episode, isMerge: true })).toEqual(['Merge']);
    expect(episodeTags({ ...episode, isFinale: true })).toEqual(['Finale']);
  });

  it('treats missing flags as unmarked', () => {
    expect(episodeTags({})).toEqual([]);
  });
});

describe('episodeLabelText', () => {
  it('reads as the episode number and title', () => {
    expect(episodeLabelText(episode)).toBe('EP 7: Blindside');
  });

  it('adds the marks so search can find them', () => {
    expect(episodeLabelText({ ...episode, isMerge: true })).toBe('EP 7: Blindside · Merge');
    expect(episodeLabelText({ ...episode, isFinale: true })).toBe('EP 7: Blindside · Finale');
  });
});
