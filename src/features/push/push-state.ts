import { create } from 'zustand';

export type PushStatus =
  /** Not a thing here: the phone app has its own alarms, or this build has no push key. */
  | 'none'
  /** This browser cannot do it. On an iPhone: not opened from the Home Screen, or iOS too old. */
  | 'unsupported'
  /** Turned down before; only the phone's own settings can allow it again. */
  | 'blocked'
  | 'off'
  | 'on';

/** Whether this browser gets notifications while the app is closed. */
export const usePush = create<{ status: PushStatus; error: string | null }>(() => ({
  status: 'none',
  error: null,
}));
