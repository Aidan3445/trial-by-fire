import { mockDb } from '~/services/__mocks__/db';
import { describe, it, expect, vi } from 'vitest';

vi.mock('~/server/db', () => ({
  db: mockDb,
}));

import {
  predictionHitMessages,
  resolvePredictionHits,
  type EarlierEvent,
  type HitCandidate,
  type PredictionHit,
} from '~/services/notifications/events/predictionHits';
import { type PushMessage } from '~/types/notifications';

const EVENT_EPISODE_ID = 50;

function candidate(overrides: Partial<HitCandidate> = {}): HitCandidate {
  return {
    userId: 'user-1',
    leagueId: 1,
    leagueName: 'Tribal Council',
    leagueHash: 'hash-1',
    ruleKey: 'indivWin',
    predictionName: 'Individual Immunity',
    predictionEpisodeId: EVENT_EPISODE_ID,
    predictionEpisodeNumber: 5,
    referenceType: 'Castaway',
    referenceId: 7,
    weekly: true,
    ...overrides,
  };
}

function earlier(overrides: Partial<EarlierEvent> = {}): EarlierEvent {
  return {
    ruleKey: 'indivWin',
    episodeId: 40,
    episodeNumber: 4,
    referenceType: 'Castaway',
    referenceId: 7,
    ...overrides,
  };
}

describe('resolvePredictionHits', () => {
  it('counts a weekly prediction made for the event episode', () => {
    const hits = resolvePredictionHits(EVENT_EPISODE_ID, [candidate()], []);
    expect(hits.get('user-1')).toEqual([{
      leagueId: 1,
      leagueName: 'Tribal Council',
      leagueHash: 'hash-1',
      predictionName: 'Individual Immunity',
      predictionEpisodeNumber: 5,
      thisWeek: true,
    }]);
  });

  it('skips a weekly prediction made for another episode', () => {
    const hits = resolvePredictionHits(EVENT_EPISODE_ID, [candidate({ predictionEpisodeId: 40 })], []);
    expect(hits.size).toBe(0);
  });

  it('counts a season-long prediction made in an earlier episode', () => {
    const hits = resolvePredictionHits(
      EVENT_EPISODE_ID,
      [candidate({ weekly: false, predictionEpisodeId: 10, predictionEpisodeNumber: 1 })],
      [],
    );
    expect(hits.get('user-1')).toHaveLength(1);
  });

  it('skips a season-long prediction an earlier event already hit', () => {
    const hits = resolvePredictionHits(
      EVENT_EPISODE_ID,
      [candidate({ weekly: false, predictionEpisodeId: 10, predictionEpisodeNumber: 1 })],
      [earlier({ episodeNumber: 3 })],
    );
    expect(hits.size).toBe(0);
  });

  it('ignores earlier events from before a season-long prediction was made', () => {
    const hits = resolvePredictionHits(
      EVENT_EPISODE_ID,
      [candidate({ weekly: false, predictionEpisodeId: 30, predictionEpisodeNumber: 3 })],
      [earlier({ episodeNumber: 2 })],
    );
    expect(hits.get('user-1')).toHaveLength(1);
  });

  it('skips a weekly prediction already hit by another event that episode', () => {
    const hits = resolvePredictionHits(
      EVENT_EPISODE_ID,
      [candidate()],
      [earlier({ episodeId: EVENT_EPISODE_ID, episodeNumber: 5 })],
    );
    expect(hits.size).toBe(0);
  });

  it('only lets an earlier event on the same rule and reference count', () => {
    const hits = resolvePredictionHits(
      EVENT_EPISODE_ID,
      [candidate()],
      [
        earlier({ episodeId: EVENT_EPISODE_ID, ruleKey: 'indivReward' }),
        earlier({ episodeId: EVENT_EPISODE_ID, referenceId: 8 }),
        earlier({ episodeId: EVENT_EPISODE_ID, referenceType: 'Tribe' }),
      ],
    );
    expect(hits.get('user-1')).toHaveLength(1);
  });

  describe('season-long predictions made more than once, like sole survivor', () => {
    // Before premiere, after merge, and before finale picks; only ones naming the
    // event's castaway are candidates
    const finaleEpisodeId = 130;
    const soleSurvivor = { ruleKey: 'soleSurvivor', predictionName: 'Sole Survivor', weekly: false };
    const premiere = candidate({ ...soleSurvivor, predictionEpisodeId: 10, predictionEpisodeNumber: 1 });
    const merge = candidate({ ...soleSurvivor, predictionEpisodeId: 80, predictionEpisodeNumber: 8 });
    const finale = candidate({ ...soleSurvivor, predictionEpisodeId: finaleEpisodeId, predictionEpisodeNumber: 13 });

    it('counts one hit when one pick was right', () => {
      const hits = resolvePredictionHits(finaleEpisodeId, [merge], []);
      expect(hits.get('user-1')).toHaveLength(1);
    });

    it('counts every pick that was right as its own hit, marking this week\'s', () => {
      const hits = resolvePredictionHits(finaleEpisodeId, [premiere, merge, finale], []);
      expect(hits.get('user-1')?.map((hit) => [hit.predictionEpisodeNumber, hit.thisWeek]))
        .toEqual([[1, false], [8, false], [13, true]]);
    });

    it('counts nothing when no pick was right', () => {
      expect(resolvePredictionHits(finaleEpisodeId, [], []).size).toBe(0);
    });
  });

  it('groups hits by user', () => {
    const hits = resolvePredictionHits(EVENT_EPISODE_ID, [
      candidate(),
      candidate({ leagueId: 2, leagueName: 'Blindside', leagueHash: 'hash-2' }),
      candidate({ userId: 'user-2' }),
    ], []);
    expect(hits.get('user-1')).toHaveLength(2);
    expect(hits.get('user-2')).toHaveLength(1);
  });
});

describe('predictionHitMessages', () => {
  const eventMessage: PushMessage = {
    title: 'Jane is the Sole Survivor',
    body: 'Tap to check your scores!',
    data: { type: 'live_event', seasonId: 1 },
    collapseId: 'live-event-50',
  };

  function hit(overrides: Partial<PredictionHit> = {}): PredictionHit {
    return {
      leagueId: 1,
      leagueName: 'Tribal Council',
      leagueHash: 'hash-1',
      predictionName: 'Sole Survivor',
      predictionEpisodeNumber: 13,
      thisWeek: true,
      ...overrides,
    };
  }
  const blindside = { leagueId: 2, leagueName: 'Blindside', leagueHash: 'hash-2' };

  it('keeps it short for this week\'s prediction', () => {
    expect(predictionHitMessages([hit()], eventMessage)).toEqual([{
      ...eventMessage,
      body: 'Your prediction hit in Tribal Council! Tap to check your scores!',
      data: { ...eventMessage.data, leagueHash: 'hash-1' },
    }]);
  });

  it('names the episode of a prediction made before this week', () => {
    const [message] = predictionHitMessages([hit({ predictionEpisodeNumber: 8, thisWeek: false })], eventMessage);
    expect(message!.body)
      .toBe('Your Sole Survivor prediction from episode 8 hit in Tribal Council! Tap to check your scores!');
  });

  it('lists an earlier episode and this week', () => {
    const [message] = predictionHitMessages([
      hit(),
      hit({ predictionEpisodeNumber: 8, thisWeek: false }),
    ], eventMessage);
    expect(message!.body).toBe(
      'Your Sole Survivor predictions from episode 8 and this week hit in Tribal Council! Tap to check your scores!'
    );
  });

  it('lists every episode in order when all three hit', () => {
    const [message] = predictionHitMessages([
      hit(),
      hit({ predictionEpisodeNumber: 8, thisWeek: false }),
      hit({ predictionEpisodeNumber: 1, thisWeek: false }),
    ], eventMessage);
    expect(message!.body).toBe(
      'Your Sole Survivor predictions from episodes 1, 8 and this week hit in Tribal Council! Tap to check your scores!'
    );
  });

  it('lists earlier episodes without this week', () => {
    const [message] = predictionHitMessages([
      hit({ predictionEpisodeNumber: 8, thisWeek: false }),
      hit({ predictionEpisodeNumber: 1, thisWeek: false }),
    ], eventMessage);
    expect(message!.body).toBe(
      'Your Sole Survivor predictions from episodes 1 and 8 hit in Tribal Council! Tap to check your scores!'
    );
  });

  it('merges the league with the most hits and gives each other league its own push', () => {
    const messages = predictionHitMessages([
      hit(),
      hit({ ...blindside }),
      hit({ ...blindside, predictionEpisodeNumber: 8, thisWeek: false }),
    ], eventMessage);

    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({
      title: eventMessage.title,
      body: 'Your Sole Survivor predictions from episode 8 and this week hit in Blindside! Tap to check your scores!',
      collapseId: 'live-event-50',
      data: { leagueHash: 'hash-2' },
    });
    expect(messages[1]).toEqual({
      title: 'Your prediction hit in Tribal Council!',
      body: 'Jane is the Sole Survivor. Tap to check your scores!',
      data: { ...eventMessage.data, leagueHash: 'hash-1' },
    });
  });

  it('lists episodes in another league\'s own push', () => {
    const messages = predictionHitMessages([
      hit({ ...blindside }),
      hit({ predictionEpisodeNumber: 1, thisWeek: false }),
      hit({ predictionEpisodeNumber: 8, thisWeek: false }),
      hit(),
    ], eventMessage);
    expect(messages[0]!.body).toContain('in Tribal Council!');
    expect(messages[1]).toMatchObject({
      title: 'Your prediction hit in Blindside!',
      body: 'Jane is the Sole Survivor. Tap to check your scores!',
    });
  });

  it('keeps points out of every push', () => {
    const messages = predictionHitMessages([
      hit(),
      hit({ predictionEpisodeNumber: 8, thisWeek: false }),
      hit({ ...blindside, predictionEpisodeNumber: 1, thisWeek: false }),
    ], eventMessage);
    for (const message of messages) expect(`${message.title} ${message.body}`).not.toMatch(/[+-]\d/);
  });

  it('leaves the event push alone without hits', () => {
    expect(predictionHitMessages([], eventMessage)).toEqual([eventMessage]);
  });
});
