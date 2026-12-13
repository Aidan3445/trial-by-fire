import { useEffect, useRef } from 'react';
import { useRouter, usePathname, useSegments, useRootNavigationState } from 'expo-router';
import { useAuth } from '@clerk/expo';
import * as Notifications from 'expo-notifications';
import {
  setPendingDeepLink,
  getPendingDeepLink,
  clearPendingDeepLink,
} from '~/lib/routing';
import { useLeagues } from '~/hooks/user/useLeagues';
import { LiveScoringOptInActions, type NotificationData } from '~/types/notifications';
import { useLiveScoring } from '~/context/liveScoringContext';
import { LIVE_EVENTS_ENABLED } from '~/lib/features';

/**
 * Handles notification tap routing
 * Place in the tabs layout alongside useDeepLinkHandler, inside LiveScoringProvider
 */
// Module-level so it persists across remounts from navigation
let lastHandledId: string | null = null;

export function useNotificationRouting() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: leagues } = useLeagues();
  const segments = useSegments() as string[];
  const navigationState = useRootNavigationState();
  const { isSignedIn, isLoaded } = useAuth();

  const pathnameRef = useRef(pathname);

  const isNavigationReady = !!navigationState?.key;
  const inProtectedGroup = segments[0] === '(protected)';
  const inTabsGroup = segments[1] === '(tabs)';

  const { openPrompt, turnOn } = useLiveScoring();
  const openPromptRef = useRef(openPrompt);
  const turnOnRef = useRef(turnOn);

  // Keep refs in sync
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    openPromptRef.current = openPrompt;
    turnOnRef.current = turnOn;
  }, [openPrompt, turnOn]);

  // Cold start: handle notification that launched the app
  useEffect(() => {
    if (!isLoaded || !isNavigationReady) return;

    const handleInitial = () => {
      const response = Notifications.getLastNotificationResponse();
      if (!response) return;

      const notifId = response.notification.request.identifier;
      if (notifId === lastHandledId) return;

      const data = response.notification.request.content.data as unknown as NotificationData;
      if (!data?.type) return;

      lastHandledId = notifId;
      const action = response.actionIdentifier;
      if (isDeclined(action)) return;

      if (!isSignedIn) {
        setPendingDeepLink({
          path: 'notification',
          params: { data: JSON.stringify(data), action },
        });
        return;
      }

      router.replace('/(protected)/(tabs)');
      // eslint-disable-next-line no-undef
      setTimeout(() => {
        void routeNotification(data, action);
      }, 150);
    };

    handleInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, isNavigationReady, router]);

  // Handle pending notification after auth
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !isNavigationReady) return;
    if (!inProtectedGroup || !inTabsGroup) return;

    const pending = getPendingDeepLink();
    if (!pending || pending.path !== 'notification') return;

    clearPendingDeepLink();

    try {
      if (!pending.params.data) return;
      const data = JSON.parse(pending.params.data) as NotificationData;
      // eslint-disable-next-line no-undef
      setTimeout(() => {
        void routeNotification(data, pending.params.action);
      }, 150);
    } catch {
      console.error('Failed to parse pending notification data');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, isNavigationReady, inProtectedGroup, inTabsGroup, router]);

  // Warm start: handle taps while app is open/backgrounded
  useEffect(() => {
    if (!isLoaded || !isNavigationReady) return;

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const notifId = response.notification.request.identifier;
      if (notifId === lastHandledId) return;

      const data = response.notification.request.content.data as unknown as NotificationData;
      if (!isSignedIn || !data?.type) return;

      lastHandledId = notifId;
      // Declining answers from the notification, so it changes nothing here
      if (isDeclined(response.actionIdentifier)) return;
      void routeNotification(data, response.actionIdentifier);
    });

    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, isNavigationReady]);

  function navigateToLeague(leagueHash: string, subPath?: string) {
    // Don't push if already on this league page
    if (pathnameRef.current.includes(`/leagues/${leagueHash}${subPath ? `/${subPath}` : ''}`)) return;
    router.navigate(`/(protected)/(tabs)/leagues/${leagueHash}${subPath ? `/${subPath}` : ''}`);
  }

  function navigateToLeagues() {
    if (pathnameRef.current.endsWith('/leagues')) return;
    router.navigate('/(protected)/(tabs)/leagues');
  }

  /**
    * Go where a tapped notification points
    * @param data The notification's data
    * @param action The button pressed, if one was rather than the notification itself
    */
  async function routeNotification(data: NotificationData, action?: string) {
    if (!data?.type) return;

    switch (data.type) {
      case 'league_admission':
        if (data.leagueHash) {
          navigateToLeague(data.leagueHash, 'predraft');
          // eslint-disable-next-line no-undef
          setTimeout(() => router.push('/tutorial?showCustomization=false'), 1000);
        }
        break;
      case 'member_joined':
      case 'draft_date_changed':
      case 'draft_date_changed_soon':
      case 'draft_reminder_1hr':
      case 'league_recreated':
        if (data.leagueHash) {
          navigateToLeague(data.leagueHash, 'predraft');
        }
        break;
      case 'draft_start':
        if (data.leagueHash) {
          navigateToLeague(data.leagueHash, 'draft');
        }
        break;
      case 'member_pending':
        if (data.leagueHash) {
          navigateToLeague(data.leagueHash, 'settings');
        }
        break;
      case 'selection_changed':
        if (data.leagueHash) {
          navigateToLeague(data.leagueHash);
        }
        break;

      case 'reminder':
      case 'reminder_secondary':
      case 'reminder_both':
      case 'episode_finished':
      case 'new_season':
        navigateToLeagues();
        break;

      case 'new_season_clone':
        // Straight to cloning their league for the new season
        if (data.leagueHash) {
          router.push({ pathname: '/(modals)/recreate', params: { hash: data.leagueHash } });
        } else {
          navigateToLeagues();
        }
        break;

      case 'live_scoring_optin':
        if (!data.episodeId) break;
        // The notification's button already answered; a plain tap asks first.
        // Either way the answer can be changed from the header bell.
        if (action === LiveScoringOptInActions.TurnOn) turnOnRef.current(data.episodeId);
        else openPromptRef.current(data.episodeId);
        break;
      case 'live_event':
        await handleLiveScoringTap(data);
        break;

      case 'live_prediction':
        if (LIVE_EVENTS_ENABLED && data.episodeId) router.navigate('/live');
        break;
      default:
        console.log('Unhandled notification type:', data.type);
    }
  }

  async function handleLiveScoringTap(data: NotificationData) {
    const currentPath = pathnameRef.current;

    // If already on a league page, stay there
    if (currentPath.includes('/leagues/') && !currentPath.endsWith('/leagues')) {
      return;
    }

    // League-specific notification (custom events), go directly
    if (data.leagueHash) {
      navigateToLeague(data.leagueHash);
      return;
    }

    // Global live scoring — check how many active leagues
    if (!data.seasonId) {
      navigateToLeagues();
      return;
    }

    try {
      const activeSeasonLeagues = leagues?.filter(league =>
        league.league.seasonId === data.seasonId &&
        league.league.status === 'Active' &&
        league.memberCount > 0,
      );
      if (activeSeasonLeagues?.length === 1) {
        navigateToLeague(activeSeasonLeagues[0]!.league.hash);
      } else {
        navigateToLeagues();
      }
    } catch (error) {
      console.error('Failed to fetch active leagues for notification routing:', error);
      navigateToLeagues();
    }
  }
}

/** The live scoring prompt's "No Thanks" button, which only dismisses */
function isDeclined(action?: string) {
  return action === LiveScoringOptInActions.Decline;
}
