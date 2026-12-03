import { getLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { en } from './en';
import { vi, type Messages } from './vi';

export type { Messages };
export type Locale = 'vi' | 'en';
/** What the person picked: follow the phone, or a fixed language. */
export type LanguagePreference = 'system' | Locale;

const STORAGE_KEY = 'language';
const CATALOGS: Record<Locale, Messages> = { vi, en };

/** Vietnamese when the phone's first language is Vietnamese, English otherwise. */
export function systemLocale(): Locale {
  return getLocales()[0]?.languageCode === 'vi' ? 'vi' : 'en';
}

const resolve = (pref: LanguagePreference): Locale => (pref === 'system' ? systemLocale() : pref);

type LanguageState = { preference: LanguagePreference; locale: Locale };

const useLanguageStore = create<LanguageState>(() => ({
  preference: 'system',
  locale: systemLocale(),
}));

/** Reads the saved choice. Called once at startup, before the first screen shows. */
export async function loadLanguagePreference() {
  try {
    const saved = await Storage.getItemAsync(STORAGE_KEY);
    if (saved === 'system' || saved === 'vi' || saved === 'en') {
      useLanguageStore.setState({ preference: saved, locale: resolve(saved) });
    }
  } catch {
    // Keep following the phone.
  }
}

export function setLanguagePreference(preference: LanguagePreference) {
  useLanguageStore.setState({ preference, locale: resolve(preference) });
  Storage.setItemAsync(STORAGE_KEY, preference).catch(() => {});
}

/** Follows a change of the phone's language while the app is set to "system". */
export function refreshSystemLocale() {
  const { preference } = useLanguageStore.getState();
  if (preference === 'system') useLanguageStore.setState({ locale: systemLocale() });
}

export function useLanguage(): LanguageState {
  const preference = useLanguageStore((s) => s.preference);
  const locale = useLanguageStore((s) => s.locale);
  return { preference, locale };
}

/** The interface text in the current language; re-renders the component when it changes. */
export function useT(): Messages {
  return CATALOGS[useLanguageStore((s) => s.locale)];
}

/** For plain functions (date and number formatting). Components call `useT()` so they re-render. */
export function getLocale(): Locale {
  return useLanguageStore.getState().locale;
}

export function getT(): Messages {
  return CATALOGS[getLocale()];
}
