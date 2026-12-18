import 'server-only';
import { db } from '~/server/db';
import { eq, and, isNotNull } from 'drizzle-orm';
import { liveScoringSessionSchema } from '~/server/db/schema/notifications';
import { episodeSchema } from '~/server/db/schema/episodes';
import { leagueMemberSchema } from '~/server/db/schema/leagueMembers';
import { sendPushToUser, sendPushToUsers } from '~/services/notifications/push';
import { predictionHitMessages, type PredictionHits } from '~/services/notifications/events/predictionHits';
import { type LiveScoringNotification, type PushMessage } from '~/types/notifications';
import { type LivePrediction, type CustomEventInsert } from '~/types/events';

/**
 * Send a live scoring notification to users who have opted in for the episode
 * @param notification The notification content and metadata
 * @param findPredictionHits Finds who among those users the event made a prediction hit for;
 * they get the hit in their copy of the push
 */
export async function sendLiveScoringNotification(
  notification: LiveScoringNotification,
  findPredictionHits?: (_userIds: string[]) => Promise<PredictionHits>,
) {
  const { episodeId, title, body, data, leagueId } = notification;

  let seasonId: number | undefined;
  let isPrediction = false;
  if ((data as LivePrediction).seasonId) {
    seasonId = (data as LivePrediction).seasonId;
    isPrediction = true;
  } else {
    if (!!leagueId && !(data as CustomEventInsert).customEventRuleId) {
      console.error('League ID provided for non-custom event live scoring notification:', {
        notification,
      });
      return;
    } else if (!leagueId && (data as CustomEventInsert).customEventRuleId) {
      console.error('Missing league ID for custom event live scoring notification:', {
        notification,
      });
      return;
    }

    // Get episode info for seasonId
    const episode = await db
      .select({ seasonId: episodeSchema.seasonId })
      .from(episodeSchema)
      .where(eq(episodeSchema.episodeId, episodeId))
      .then((res) => res[0]);

    if (!episode) {
      console.error('Episode not found for live scoring notification:', episodeId);
      return;
    }

    seasonId = episode.seasonId;
  }

  // Get users who opted in for this episode
  let userIds: string[];
  if (leagueId) {
    // League-specific: only users in this league who opted in
    const optedInMembers = await db
      .select({ userId: liveScoringSessionSchema.userId })
      .from(liveScoringSessionSchema)
      .innerJoin(
        leagueMemberSchema,
        eq(liveScoringSessionSchema.userId, leagueMemberSchema.userId),
      )
      .where(and(
        eq(liveScoringSessionSchema.episodeId, episodeId),
        eq(leagueMemberSchema.leagueId, leagueId),
        isNotNull(leagueMemberSchema.draftOrder),
      ));
    userIds = optedInMembers.map((u) => u.userId);
  } else {
    // Global: all users who opted in for this episode
    const optedInUsers = await db
      .select({ userId: liveScoringSessionSchema.userId })
      .from(liveScoringSessionSchema)
      .where(eq(liveScoringSessionSchema.episodeId, episodeId));
    userIds = optedInUsers.map((u) => u.userId);
  }

  if (userIds.length === 0) return;

  const message: PushMessage = {
    title,
    body,
    data: {
      type: isPrediction ? 'live_prediction' : 'live_event',
      seasonId: seasonId,
      leagueId,
      ...data,
    },
    collapseId: `live-${isPrediction ? 'prediction' : 'event'}-${episodeId}`,
  };

  // A failed lookup shouldn't cost anyone the event push
  const hits = findPredictionHits
    ? await findPredictionHits(userIds).catch((error) => {
      console.error('Failed to find prediction hits for live scoring notification:', error);
      return new Map() as PredictionHits;
    })
    : new Map() as PredictionHits;
  const others = userIds.filter((userId) => !hits.has(userId));

  await Promise.all([
    others.length > 0 ? sendPushToUsers(others, message) : null,
    ...[...hits].flatMap(([userId, userHits]) =>
      predictionHitMessages(userHits, message).map((userMessage) => sendPushToUser(userId, userMessage))),
  ]);
}
