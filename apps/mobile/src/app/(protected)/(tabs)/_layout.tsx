'use client';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { Animated, type ColorValue, Image, Platform, Text } from 'react-native';
import LoadingScreen from '~/components/auth/loadingScreen';
import { LeaguesIcon, PlaygroundIcon, SeasonsIcon, UserIcon } from '~/components/icons/generated';
import { useNotificationRouting } from '~/hooks/routing/useNotificationRouting';
import { useFinaleReviewPrompt } from '~/hooks/user/useFinaleReviewPrompt';
import useFadeLoading from '~/hooks/ui/useFadeLoading';
import { useLeagues } from '~/hooks/user/useLeagues';
import { colors } from '~/lib/colors';
import { LiveScoringProvider } from '~/context/liveScoringContext';
import ConnectionIndicator from '~/components/sys/connectionIndicator';
import { TAB_LABEL_MAX_SCALE } from '~/components/common/tabs';

const HomeImage = require('~/assets/LogoTorch.png');

/**
 * The tab bar's own label can't cap text scaling, so this stands in for it with the same look:
 * one line, centered, medium weight
 */
function TabLabel({ color, children }: { color?: ColorValue; children: string }) {
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
      style={{
        color,
        fontSize: 12,
        textAlign: 'center',
        fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-medium',
        fontWeight: Platform.OS === 'ios' ? '500' : 'normal',
      }}>
      {children}
    </Text>
  );
}

// Notification taps can open the live scoring prompt, so route them inside its provider
function NotificationRouting() {
  useNotificationRouting();
  return null;
}

function FinaleReviewPrompt() {
  useFinaleReviewPrompt();
  return null;
}

export default function TabLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading } = useLeagues();
  const { showLoading, fadeAnim } = useFadeLoading({ isLoading });

  const isLeaguesPath = pathname.startsWith('/leagues');
  const isOnLeaguesIndex = pathname === '/leagues';


  return (
    <LiveScoringProvider>
      <NotificationRouting />
      <FinaleReviewPrompt />
      <Tabs
        screenOptions={{
          lazy: false,
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.secondary,
          tabBarStyle: {
            backgroundColor: colors.navigation,
            height: Platform.OS === 'android' ? 60 : 80,
            paddingBottom: 0,
            paddingTop: Platform.OS === 'android' ? 4 : 0,
            shadowColor: 'transparent',
          },
          tabBarLabel: ({ color, children }) => <TabLabel color={color}>{children}</TabLabel>,
          tabBarAllowFontScaling: false,
        }}>
        <Tabs.Screen
          name='index'
          options={{
            title: 'Home',
            tabBarIcon: ({ color }) => (
              <Image
                className='h-9 w-9'
                resizeMode='contain'
                source={HomeImage}
                style={{ tintColor: color }} />
            ),
          }} />
        <Tabs.Screen
          name='leagues'
          listeners={{
            tabPress: (e) => {
              // If we're already on a leagues sub-page (not index), prevent default and navigate to index
              if (isLeaguesPath && !isOnLeaguesIndex) {
                e.preventDefault();
                router.dismissTo('/leagues');
              }
              // Otherwise, let default behavior handle it (preserve stack)
            },
          }}
          options={{
            title: 'Leagues',
            tabBarIcon: ({ color }) => (
              <LeaguesIcon color={isLeaguesPath ? colors!.primary : color as string} size={32} allowFontScaling={false} />
            ),
            tabBarLabel: ({ children }) => (
              <TabLabel color={isLeaguesPath ? colors!.primary : colors!.secondary}>{children}</TabLabel>
            ),
          }} />
        <Tabs.Screen
          name='seasons'
          options={{
            title: 'Seasons',
            tabBarIcon: ({ color }) => (
              <SeasonsIcon color={color as string} size={32} allowFontScaling={false} />
            ),
          }} />
        <Tabs.Screen
          name='playground'
          options={{
            title: 'Playground',
            tabBarIcon: ({ color }) => (
              <PlaygroundIcon color={color as string} size={32} allowFontScaling={false} />
            ),
          }} />
        <Tabs.Screen
          name='profile'
          options={{
            title: 'Profile',
            tabBarIcon: ({ color }) => (
              <UserIcon color={color as string} size={32} strokeWidth={0.5} allowFontScaling={false} />
            ),
          }} />
      </Tabs>

      <ConnectionIndicator />

      {showLoading && (
        <Animated.View
          style={{ opacity: fadeAnim }}
          className='absolute inset-0 z-50 bg-background'
          pointerEvents='auto'>
          <LoadingScreen />
        </Animated.View>
      )}
    </LiveScoringProvider>
  );
}
