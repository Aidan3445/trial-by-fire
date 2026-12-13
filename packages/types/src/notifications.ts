import { type LivePrediction, type BaseEventInsert, type CustomEventInsert } from './events';

export type Notifications = {
  token: string;
  platform: 'ios' | 'android';
  enabled?: boolean;
  preferences: NotificationPreferences;
};

export type NotificationPreferences = {
  reminders: boolean;
  leagueActivity: boolean;
  episodeUpdates: boolean;
};

export type PushMessage = {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  collapseId?: string;
  /** A category the app registered, which gives the notification its action buttons */
  categoryId?: string;
}

export type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  data?: Record<string, unknown>;
  collapseId?: string;
  categoryId?: string;
}

/** The "episode starting" push's category, with buttons to turn live scoring on or decline */
export const LIVE_SCORING_OPTIN_CATEGORY = 'live_scoring_optin';
export const LiveScoringOptInActions = {
  /** Opens the app and turns alerts on, skipping the prompt */
  TurnOn: 'live_scoring_turn_on',
  /** Dismisses without opening the app */
  Decline: 'live_scoring_decline',
} as const;

export type NotificationType =
  | 'reminder_midweek'
  | 'reminder_8hr'
  | 'reminder_15min'
  | 'episode_starting'
  | 'episode_finished'
  | 'draft_date_changed'
  | 'draft_reminder_1hr'
  | 'draft_date_changed_soon'
  | 'selection_changed'

export type LiveScoringNotification = {
  episodeId: number;
  title: string;
  body: string;
  data: BaseEventInsert | CustomEventInsert | LivePrediction;
  leagueId?: number; // If provided, only notify users in this league
}

export type ScheduledDraftData = {
  leagueId: number;
  leagueHash: string;
  leagueName: string;
  /** null means manual start */
  draftDate: string | null;
}

export type ScheduledSelectionData = {
  leagueId: number;
  leagueHash: string;
  leagueName: string;
  userId: string;
  memberId: number;
  memberName: string;
  castawayId: number;
  castawayName: string;
  episodeId: number;
}

// From mobile
export interface NotificationData {
  type: string;
  leagueHash?: string;
  seasonId?: number;
  leagueId?: number;
  episodeId?: number;
}
