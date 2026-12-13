import { Fragment, type ReactNode, type Ref } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, RefreshControl, View } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { colors } from '~/lib/colors';
import { useIsOffline } from '~/hooks/ui/useIsOffline';
import OfflineRefreshLabel from '~/components/common/refresh/offlineLabel';

// The native spinner (40dp) settles with its center about 44dp below the top of the scroll view
const SPINNER_CENTER_Y = 44;
const SPINNER_RADIUS = 20;

interface AndroidRefreshViewProps {
  disableScroll?: boolean;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  handleScroll?: (_event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  header?: ReactNode;
  children: ReactNode;
  scrollRef?: Ref<KeyboardAwareScrollViewRef>;
}

export function AndroidRefreshView({
  disableScroll,
  refreshing,
  onRefresh,
  handleScroll,
  header,
  children,
  scrollRef,
}: AndroidRefreshViewProps) {
  const offline = useIsOffline();
  return (
    <Fragment>
      {header}
      <View className='flex-1 w-full'>
        <KeyboardAwareScrollView
          ref={scrollRef}
          scrollEnabled={!disableScroll}
          className='w-full'
          showsVerticalScrollIndicator={false}
          bottomOffset={80}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary!]}
              progressBackgroundColor={colors.background} />
          }>
          {children}
        </KeyboardAwareScrollView>
        {/* Beside the native spinner, which can't hold anything itself */}
        {refreshing && offline && (
          <View
            pointerEvents='none'
            className='absolute z-10'
            style={{ top: SPINNER_CENTER_Y - 10, left: '50%', marginLeft: SPINNER_RADIUS + 8 }}>
            <OfflineRefreshLabel />
          </View>
        )}
      </View>
    </Fragment>
  );
}
