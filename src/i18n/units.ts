import { foldText } from '@/lib/text';

import { getLocale, type Locale } from './index';

/**
 * Units are stored as typed (Vietnamese from the person, English from imported pages).
 * For display they are shown in the app's language where a common equivalent exists;
 * anything else, and metric units, are shown as stored.
 */
const TO_EN: Record<string, string> = {
  qua: 'pcs',
  trai: 'pcs',
  cai: 'pcs',
  cu: 'pcs',
  con: 'pcs',
  goi: 'pack',
  hop: 'box',
  bo: 'bunch',
  chai: 'bottle',
  lon: 'can',
  nhanh: 'clove',
  tep: 'clove',
  lat: 'slice',
  mieng: 'piece',
  cay: 'stalk',
  nam: 'handful',
  chen: 'bowl',
  bat: 'bowl',
  'muong canh': 'tbsp',
  'thia canh': 'tbsp',
  'muong ca phe': 'tsp',
  'thia ca phe': 'tsp',
  muong: 'spoon',
  thia: 'spoon',
  lit: 'l',
};

const TO_VI: Record<string, string> = {
  tablespoon: 'muỗng canh',
  tablespoons: 'muỗng canh',
  tbsp: 'muỗng canh',
  tbs: 'muỗng canh',
  teaspoon: 'muỗng cà phê',
  teaspoons: 'muỗng cà phê',
  tsp: 'muỗng cà phê',
  cup: 'chén',
  cups: 'chén',
  clove: 'tép',
  cloves: 'tép',
  slice: 'lát',
  slices: 'lát',
  piece: 'miếng',
  pieces: 'miếng',
  pcs: 'cái',
  can: 'lon',
  cans: 'lon',
  bunch: 'bó',
  pinch: 'nhúm',
  stalk: 'cây',
  stalks: 'cây',
};

export function unitLabel(unit: string, locale: Locale = getLocale()): string {
  const key = foldText(unit);
  const mapped = locale === 'en' ? TO_EN[key] : TO_VI[unit.trim().toLowerCase()];
  return mapped ?? unit;
}
