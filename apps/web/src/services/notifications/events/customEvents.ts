import 'server-only';
import { type CustomEventInsert } from '~/types/events';
import { sendLiveScoringNotification } from '~/services/notifications/events/liveScoring';
import { formatEventTitle } from '~/lib/qStash';
import { findCustomPredictionHits } from '~/services/notifications/events/predictionHits';

/**
 * Send a push notification to users who have opted in for live scoring updates
 * when a new custom event is created, with any prediction it made hit
 * @param event The custom event data
 * @param eventName The name of the custom event (for formatting the title)
 * @param leagueId The league the event is in
 * @param customEventId The id the event was created with
 */
export async function sendCustomEventNotification(
  event: CustomEventInsert,
  eventName: string,
  leagueId: number,
  customEventId: number,
) {
  const title = formatEventTitle(eventName, event.label);

  await sendLiveScoringNotification({
    episodeId: event.episodeId,
    title,
    body: 'Tap to check your scores!',
    data: event,
    leagueId,
  }, (userIds) => findCustomPredictionHits({ ...event, customEventId }, userIds));
}

