import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { useAiringEpisode } from '~/hooks/seasons/useAiringEpisode';
import { getAirStatus } from '~/lib/episodes';

const ASKED_KEY = 'finale_review_asked_ep';
// Let the app settle after opening before the system sheet appears
const PROMPT_DELAY_MS = 1500;

/**
 * Asks for an App Store review when the app is opened, or brought back, while a season finale airs.
 * Asks once per finale; the system still decides whether the sheet actually shows.
 */
export function useFinaleReviewPrompt() {
  const { airingEpisode } = useAiringEpisode();
  const [activeAt, setActiveAt] = useState(() => Date.now());

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setActiveAt(Date.now());
    });
    return () => sub.remove();
  }, []);

  const finale = airingEpisode?.isFinale ? airingEpisode : null;

  useEffect(() => {
    if (!finale) return;
    let cancelled = false;
    const key = `${ASKED_KEY}_${finale.episodeId}`;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          // The airing episode can be stale after the app sat in the background
          if (getAirStatus(finale.airDate, finale.runtime) !== 'Airing') return;
          if (await AsyncStorage.getItem(key)) return;
          if (cancelled || !(await StoreReview.hasAction())) return;
          if (cancelled || AppState.currentState !== 'active') return;
          await AsyncStorage.setItem(key, 'true');
          await StoreReview.requestReview();
        } catch (error) {
          console.error(error);
        }
      })();
    }, PROMPT_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finale?.episodeId, activeAt]);
}
