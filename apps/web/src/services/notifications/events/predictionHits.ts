import 'server-only';
import { db } from '~/server/db';
import { and, eq, inArray, lte, ne, or } from 'drizzle-orm';
import { type AnyPgColumn } from 'drizzle-orm/pg-core';
import { episodeSchema } from '~/server/db/schema/episodes';
import { leagueMemberSchema } from '~/server/db/schema/leagueMembers';
import { leagueSchema } from '~/server/db/schema/leagues';
import {
  baseEventPredictionRulesSchema,
  baseEventPredictionSchema,
  baseEventReferenceSchema,
  baseEventSchema,
} from '~/server/db/schema/baseEvents';
import {
  customEventPredictionSchema,
  customEventReferenceSchema,
  customEventRuleSchema,
  customEventSchema,
} from '~/server/db/schema/customEvents';
import { BaseEventFullName, BaseEventNames, scoringEventName } from '~/lib/events';
import { basePredictionRulesSchemaToObject } from '~/lib/utils';
import { type ReferenceType } from '~/types/events';
import { type PushMessage } from '~/types/notifications';

export type PredictionHit = {
  leagueId: number;
  leagueName: string;
  leagueHash: string;
  /** What was predicted, e.g. "Sole Survivor" */
  predictionName: string;
  predictionEpisodeNumber: number;
  /** Made for the event's own episode */
  thisWeek: boolean;
};
/** Hits by user id */
export type PredictionHits = Map<string, PredictionHit[]>;

/** A prediction the new event references */
export type HitCandidate = {
  userId: string;
  leagueId: number;
  leagueName: string;
  leagueHash: string;
  /** What was predicted: a base event name or a custom rule */
  ruleKey: string;
  predictionName: string;
  predictionEpisodeId: number;
  predictionEpisodeNumber: number;
  referenceType: ReferenceType;
  referenceId: number;
  /** Weekly predictions only resolve in the episode they were made for */
  weekly: boolean;
};

/** Another event, already logged, that could have resolved the same prediction */
export type EarlierEvent = {
  ruleKey: string;
  episodeId: number;
  episodeNumber: number;
  referenceType: ReferenceType;
  referenceId: number;
};

type EventReference = { type: ReferenceType; id: number };

/**
  * Which predictions the new event makes hit, by user. Mirrors scoring:
  * a weekly prediction only counts in its own episode, and a prediction only hits once,
  * so one an earlier event already resolved is left out. Each prediction stands alone,
  * so a user's draft, merge, and finale picks on the same castaway are three hits.
  * @param eventEpisodeId The episode the new event is in
  * @param candidates Scoring predictions on what the new event references, up to its episode
  * @param earlierEvents Other logged events of the same kind on the same references
  */
export function resolvePredictionHits(
  eventEpisodeId: number,
  candidates: HitCandidate[],
  earlierEvents: EarlierEvent[],
): PredictionHits {
  const hits: PredictionHits = new Map();
  for (const candidate of candidates) {
    if (candidate.weekly && candidate.predictionEpisodeId !== eventEpisodeId) continue;

    const alreadyHit = earlierEvents.some((earlier) =>
      earlier.ruleKey === candidate.ruleKey
      && earlier.referenceType === candidate.referenceType
      && earlier.referenceId === candidate.referenceId
      && (candidate.weekly
        ? earlier.episodeId === candidate.predictionEpisodeId
        : earlier.episodeNumber >= candidate.predictionEpisodeNumber));
    if (alreadyHit) continue;

    const userHits = hits.get(candidate.userId) ?? [];
    userHits.push({
      leagueId: candidate.leagueId,
      leagueName: candidate.leagueName,
      leagueHash: candidate.leagueHash,
      predictionName: candidate.predictionName,
      predictionEpisodeNumber: candidate.predictionEpisodeNumber,
      thisWeek: candidate.predictionEpisodeId === eventEpisodeId,
    });
    hits.set(candidate.userId, userHits);
  }
  return hits;
}

/**
  * The pushes for someone whose predictions the event made hit. Their copy of the
  * event push carries one league's hits; each other league gets a push of its own,
  * with no collapse id so the next event can't replace it. Each opens its league.
  * Hits on predictions made before this week name the episodes they were made in.
  * Points are left to the app; every push ends with the event push's own line.
  * @param hits The user's hits
  * @param eventMessage The event push everyone else gets
  */
export function predictionHitMessages(hits: PredictionHit[], eventMessage: PushMessage): PushMessage[] {
  const byLeague = new Map<number, PredictionHit[]>();
  for (const hit of hits) byLeague.set(hit.leagueId, [...byLeague.get(hit.leagueId) ?? [], hit]);

  // The league with the most hits rides on the event push
  const [first, ...rest] = [...byLeague.values()]
    .map((leagueHits) => ({
      ...leagueHits[0]!,
      count: leagueHits.length,
      detail: hitDetail(leagueHits),
    }))
    .sort((a, b) => b.count - a.count || a.leagueName.localeCompare(b.leagueName));
  if (!first) return [eventMessage];

  return [
    {
      ...eventMessage,
      body: `Your ${first.detail ?? 'prediction'} hit in ${first.leagueName}! ${eventMessage.body}`,
      data: { ...eventMessage.data, leagueHash: first.leagueHash },
    },
    ...rest.map((league) => ({
      title: `Your prediction${league.count > 1 ? 's' : ''} hit in ${league.leagueName}!`,
      body: `${league.detail ?? eventMessage.title}. ${eventMessage.body}`,
      data: { ...eventMessage.data, leagueHash: league.leagueHash },
    })),
  ];
}

/**
  * What hit and when, e.g. "Sole Survivor predictions from episodes 1, 8 and this week",
  * or null when it's just this week's prediction, which the event itself describes
  */
function hitDetail(leagueHits: PredictionHit[]) {
  const earlier = leagueHits
    .filter((hit) => !hit.thisWeek)
    .map((hit) => hit.predictionEpisodeNumber)
    .sort((a, b) => a - b);
  if (earlier.length === 0) return null;

  const when = [...earlier.map(String), ...leagueHits.some((hit) => hit.thisWeek) ? ['this week'] : []];
  const list = when.length > 1 ? `${when.slice(0, -1).join(', ')} and ${when.at(-1)}` : when[0];
  // Each event resolves one kind of prediction, so a league's hits share a name
  const name = leagueHits[0]!.predictionName;
  return `${name} prediction${leagueHits.length > 1 ? 's' : ''} from episode${earlier.length > 1 ? 's' : ''} ${list}`;
}

/**
  * Find whose base event predictions a newly logged base event makes hit
  * @param event The new event, with its id
  * @param userIds Who to check, the users being notified
  */
export async function findBasePredictionHits(
  event: { baseEventId: number; episodeId: number; eventName: string; references: EventReference[] },
  userIds: string[],
): Promise<PredictionHits> {
  // Predictions are on what the event scores as, e.g. a no-vote exit resolves elim predictions
  const predicted = scoringEventName(event.eventName);
  if (!predicted || userIds.length === 0 || event.references.length === 0) return new Map();

  const episode = await getEpisodeSpot(event.episodeId);
  if (!episode) return new Map();

  const predictions = await db
    .select({
      userId: leagueMemberSchema.userId,
      leagueId: leagueSchema.leagueId,
      leagueName: leagueSchema.name,
      leagueHash: leagueSchema.hash,
      predictionEpisodeId: baseEventPredictionSchema.episodeId,
      predictionEpisodeNumber: episodeSchema.episodeNumber,
      referenceType: baseEventPredictionSchema.referenceType,
      referenceId: baseEventPredictionSchema.referenceId,
    })
    .from(baseEventPredictionSchema)
    .innerJoin(episodeSchema, eq(episodeSchema.episodeId, baseEventPredictionSchema.episodeId))
    .innerJoin(leagueMemberSchema, eq(leagueMemberSchema.memberId, baseEventPredictionSchema.memberId))
    .innerJoin(leagueSchema, eq(leagueSchema.leagueId, leagueMemberSchema.leagueId))
    .where(and(
      inArray(leagueMemberSchema.userId, userIds),
      eq(baseEventPredictionSchema.baseEventName, predicted),
      matchesReferences(baseEventPredictionSchema, event.references),
      eq(episodeSchema.seasonId, episode.seasonId),
      lte(episodeSchema.episodeNumber, episode.episodeNumber),
      eq(leagueSchema.status, 'Active'),
    ));
  if (predictions.length === 0) return new Map();

  const leagueIds = [...new Set(predictions.map((p) => p.leagueId))];
  const resolvingNames = BaseEventNames.filter((name) => scoringEventName(name) === predicted);
  const [ruleRows, earlierEvents] = await Promise.all([
    db
      .select()
      .from(baseEventPredictionRulesSchema)
      .where(inArray(baseEventPredictionRulesSchema.leagueId, leagueIds)),
    db
      .select({
        episodeId: baseEventSchema.episodeId,
        episodeNumber: episodeSchema.episodeNumber,
        referenceType: baseEventReferenceSchema.referenceType,
        referenceId: baseEventReferenceSchema.referenceId,
      })
      .from(baseEventSchema)
      .innerJoin(baseEventReferenceSchema, eq(baseEventReferenceSchema.baseEventId, baseEventSchema.baseEventId))
      .innerJoin(episodeSchema, eq(episodeSchema.episodeId, baseEventSchema.episodeId))
      .where(and(
        ne(baseEventSchema.baseEventId, event.baseEventId),
        inArray(baseEventSchema.eventName, resolvingNames),
        matchesReferences(baseEventReferenceSchema, event.references),
        eq(episodeSchema.seasonId, episode.seasonId),
        lte(episodeSchema.episodeNumber, episode.episodeNumber),
      )),
  ]);

  const candidates = predictions.flatMap((prediction): HitCandidate[] => {
    const ruleRow = ruleRows.find((r) => r.leagueId === prediction.leagueId);
    const rule = ruleRow ? basePredictionRulesSchemaToObject(ruleRow)[predicted] : null;
    // Scoring skips predictions whose rule is off or worth nothing
    if (!rule?.enabled || !rule.points) return [];

    return [{
      ...prediction,
      ruleKey: predicted,
      predictionName: BaseEventFullName[predicted],
      weekly: rule.timing.some((timing) => timing.includes('Weekly')),
    }];
  });

  return resolvePredictionHits(
    event.episodeId,
    candidates,
    earlierEvents.map((earlier) => ({ ...earlier, ruleKey: predicted })),
  );
}

/**
  * Find whose predictions on a league's custom prediction event a newly logged one makes hit
  * @param event The new event, with its id
  * @param userIds Who to check, the users being notified
  */
export async function findCustomPredictionHits(
  event: { customEventId: number; customEventRuleId: number; episodeId: number; references: EventReference[] },
  userIds: string[],
): Promise<PredictionHits> {
  if (userIds.length === 0 || event.references.length === 0) return new Map();

  const [rule, episode] = await Promise.all([
    db
      .select({
        eventType: customEventRuleSchema.eventType,
        eventName: customEventRuleSchema.eventName,
        points: customEventRuleSchema.points,
        timing: customEventRuleSchema.timing,
        leagueId: leagueSchema.leagueId,
        leagueName: leagueSchema.name,
        leagueHash: leagueSchema.hash,
      })
      .from(customEventRuleSchema)
      .innerJoin(leagueSchema, eq(leagueSchema.leagueId, customEventRuleSchema.leagueId))
      .where(eq(customEventRuleSchema.customEventRuleId, event.customEventRuleId))
      .then((rows) => rows[0]),
    getEpisodeSpot(event.episodeId),
  ]);
  // Scoring skips predictions worth nothing
  if (rule?.eventType !== 'Prediction' || !rule.points || !episode) return new Map();

  const [predictions, earlierEvents] = await Promise.all([
    db
      .select({
        userId: leagueMemberSchema.userId,
        predictionEpisodeId: customEventPredictionSchema.episodeId,
        predictionEpisodeNumber: episodeSchema.episodeNumber,
        referenceType: customEventPredictionSchema.referenceType,
        referenceId: customEventPredictionSchema.referenceId,
      })
      .from(customEventPredictionSchema)
      .innerJoin(episodeSchema, eq(episodeSchema.episodeId, customEventPredictionSchema.episodeId))
      .innerJoin(leagueMemberSchema, eq(leagueMemberSchema.memberId, customEventPredictionSchema.memberId))
      .where(and(
        eq(customEventPredictionSchema.customEventRuleId, event.customEventRuleId),
        inArray(leagueMemberSchema.userId, userIds),
        matchesReferences(customEventPredictionSchema, event.references),
        eq(episodeSchema.seasonId, episode.seasonId),
        lte(episodeSchema.episodeNumber, episode.episodeNumber),
      )),
    db
      .select({
        episodeId: customEventSchema.episodeId,
        episodeNumber: episodeSchema.episodeNumber,
        referenceType: customEventReferenceSchema.referenceType,
        referenceId: customEventReferenceSchema.referenceId,
      })
      .from(customEventSchema)
      .innerJoin(customEventReferenceSchema, eq(customEventReferenceSchema.customEventId, customEventSchema.customEventId))
      .innerJoin(episodeSchema, eq(episodeSchema.episodeId, customEventSchema.episodeId))
      .where(and(
        eq(customEventSchema.customEventRuleId, event.customEventRuleId),
        ne(customEventSchema.customEventId, event.customEventId),
        matchesReferences(customEventReferenceSchema, event.references),
        eq(episodeSchema.seasonId, episode.seasonId),
        lte(episodeSchema.episodeNumber, episode.episodeNumber),
      )),
  ]);

  const ruleKey = `${event.customEventRuleId}`;
  const weekly = rule.timing.some((timing) => timing.includes('Weekly'));
  return resolvePredictionHits(
    event.episodeId,
    predictions.map((prediction) => ({
      ...prediction,
      leagueId: rule.leagueId,
      leagueName: rule.leagueName,
      leagueHash: rule.leagueHash,
      ruleKey,
      predictionName: rule.eventName,
      weekly,
    })),
    earlierEvents.map((earlier) => ({ ...earlier, ruleKey })),
  );
}

/** Where an episode falls in its season */
function getEpisodeSpot(episodeId: number) {
  return db
    .select({ seasonId: episodeSchema.seasonId, episodeNumber: episodeSchema.episodeNumber })
    .from(episodeSchema)
    .where(eq(episodeSchema.episodeId, episodeId))
    .then((rows) => rows[0]);
}

/** Rows referencing any of the event's castaways or tribes */
function matchesReferences(
  table: { referenceType: AnyPgColumn; referenceId: AnyPgColumn },
  references: EventReference[],
) {
  return or(...references.map((reference) => and(
    eq(table.referenceType, reference.type),
    eq(table.referenceId, reference.id),
  )))!;
}
