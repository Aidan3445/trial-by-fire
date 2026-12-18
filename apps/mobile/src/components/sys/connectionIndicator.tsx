import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useIsOffline } from '~/hooks/ui/useIsOffline';
import { cn } from '~/lib/utils';

// How long "Connection restored" stays up before fading
const RESTORED_MS = 3000;
const FADE_MS = 600;

// Alert only on the first lost connection each time the app launches
let hasAlerted = false;

/**
  * Sits in the free space under the tab bar: "No connection" while offline,
  * then "Connection restored" for a moment before fading out.
  */
export default function ConnectionIndicator() {
  const offline = useIsOffline();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'offline' | 'restored' | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const wasOffline = useRef(false);

  useEffect(() => {
    if (offline) {
      wasOffline.current = true;
      opacity.stopAnimation();
      opacity.setValue(1);
      setStatus('offline');
      if (!hasAlerted) {
        hasAlerted = true;
        Alert.alert(
          'No Connection',
          'You can still see what\'s already loaded, but nothing new will load or save until you\'re back online.'
        );
      }
      return;
    }

    if (!wasOffline.current) return;
    wasOffline.current = false;
    setStatus('restored');
    // Catch up whatever is on screen now that requests can get through
    void queryClient.refetchQueries({ type: 'active' });

    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true })
        .start(({ finished }) => {
          if (finished) setStatus(null);
        });
    }, RESTORED_MS);
    return () => clearTimeout(timer);
  }, [offline, opacity, queryClient]);

  if (!status) return null;

  return (
    <Animated.View
      pointerEvents='none'
      style={{ opacity, height: Math.max(insets.bottom, 16) }}
      className='absolute bottom-0 left-0 right-0 z-50 items-center justify-center'>
      <View
        className={cn(
          'flex-row items-center gap-1 rounded-full px-2 py-0.5',
          status === 'offline' ? 'bg-destructive' : 'bg-green-600'
        )}>
        <View className='h-1.5 w-1.5 rounded-full bg-white' />
        <Text allowFontScaling={false} className='text-xs font-semibold text-white'>
          {status === 'offline' ? 'No connection' : 'Connection restored'}
        </Text>
      </View>
    </Animated.View>
  );
}
