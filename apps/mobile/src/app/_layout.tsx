import '~/global.css';
import { Slot, useRouter, useSegments } from 'expo-router';
import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { resourceCache } from '@clerk/expo/resource-cache';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import LoadingScreen from '~/components/auth/loadingScreen';
import { useDeepLinkHandler } from '~/hooks/routing/useDeepLinkHandler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useRequestPushPermission } from '~/hooks/user/useRequestPushPermissions';
import UpdateGate from '~/components/sys/updateGate';

// Suppress specific warning from react-native-reanimated-carousel
const originalWarn = console.warn;
console.warn = (...args) => {
  if (args[0]?.includes?.('`value` during component render')) {
    return;
  }
  originalWarn(...args);
};

function InitialLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  useRequestPushPermission();
  const segments = useSegments();
  const router = useRouter();
  useDeepLinkHandler();

  useEffect(() => {
    if (!isLoaded) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inProtectedGroup = segments[0] === '(protected)';

    if (!isSignedIn && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (isSignedIn && !inProtectedGroup) {
      router.replace('/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, isLoaded, segments]);

  // Clerk normally loads from its cache, even offline, so a long wait means it can't get through
  const [slowToLoad, setSlowToLoad] = useState(false);
  useEffect(() => {
    if (isLoaded) return;
    const timer = setTimeout(() => setSlowToLoad(true), 8000);
    return () => clearTimeout(timer);
  }, [isLoaded]);

  if (!isLoaded) {
    return (
      <LoadingScreen noBounce>
        {slowToLoad && (
          <Text className='text-center text-base text-muted-foreground'>
            Having trouble connecting. Check your connection; we&apos;ll keep trying.
          </Text>
        )}
      </LoadingScreen>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
    .catch(() => console.warn('Screen Orientation lock failed'));

  // Wraps every screen, auth included: the shared Modal uses GestureDetector
  return (
    <GestureHandlerRootView>
      <ClerkProvider
        publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
        tokenCache={tokenCache}
        // Restores the last session offline instead of waiting on Clerk's servers
        __experimental_resourceCache={resourceCache}
        telemetry={false}>
        {/* InitialLayout shows the loading screen until Clerk is ready */}
        <KeyboardProvider>
          <InitialLayout />
          <UpdateGate />
        </KeyboardProvider>
      </ClerkProvider>
    </GestureHandlerRootView>
  );
}
