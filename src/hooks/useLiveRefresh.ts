import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export function useLiveRefresh(refresh: () => void | Promise<void>, intervalMs = 2000) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => {
      void refreshRef.current();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]));
}
