import 'server-only';
import { type BaseEventInsert } from '~/types/events';
import { sendLiveScoringNotification } from '~/services/notifications/events/liveScoring';
import { formatEventTitle } from '~/lib/qStash';
import { scoringEventName } from '~/lib/events';
import { findBasePredictionHits } from '~/services/notifications/events/predictionHits';

/**
 * Send a push notification to users who have opted in for live scoring updates
 * when a new base event is created, with any prediction it made hit
 * @param event The base event data
 * @param baseEventId The id the event was created with
 */
export async function sendBaseEventNotification(event: BaseEventInsert, baseEventId: number) {
  const title = formatEventTitle(event.eventName, event.label);

  await sendLiveScoringNotification({
    episodeId: event.episodeId,
    title,
    body: scoringEventName(event.eventName)
      ? 'Tap to check your scores!'
      : 'Tap for details!',
    data: event,
  }, (userIds) => findBasePredictionHits({ ...event, baseEventId }, userIds));
}
