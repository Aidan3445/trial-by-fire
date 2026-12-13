import { useNetworkState } from 'expo-network';

/**
  * True once the device reports no connection. An unknown state counts as online,
  * so nothing flashes "offline" while the first reading comes in.
  */
export function useIsOffline() {
  const { isConnected, isInternetReachable } = useNetworkState();
  return isConnected === false || isInternetReachable === false;
}
