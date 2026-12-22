import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSync } from '@/features/sync/sync-controller';
import { useLanguage } from '@/i18n';

import { refreshPush } from './push';

/** Keeps the server's idea of this device (account, time zone, language) right. Renders nothing. */
export function PushSync() {
  const account = useSync((s) => s.email);
  const { locale } = useLanguage();

  useEffect(() => {
    refreshPush();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPush();
    });
    return () => sub.remove();
  }, [account, locale]);

  return null;
}
