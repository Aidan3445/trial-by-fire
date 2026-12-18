import { Text, View } from 'react-native';

/** Shown beside the pull-to-refresh spinner while there's no connection */
export default function OfflineRefreshLabel() {
  return (
    <View className='flex-row items-center gap-1 rounded-full bg-destructive px-2 py-0.5'>
      <View className='h-1.5 w-1.5 rounded-full bg-white' />
      <Text allowFontScaling={false} numberOfLines={1} className='text-xs font-semibold text-white'>
        No connection
      </Text>
    </View>
  );
}
