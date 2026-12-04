/**
 * Finds cooking times written in a recipe step, in Vietnamese or English:
 *   "Nấu 15 phút" → 900 s, "hầm 1 giờ 30 phút" → 5400 s, "nửa tiếng" → 1800 s,
 *   "simmer for 10-12 minutes" → 600 s (the lower bound: check early rather than late),
 *   "bake 1.5 hours" → 5400 s.
 * Pure, no app imports, so it can be tested on its own.
 */

export type FoundDuration = {
  /** Whole seconds. */
  seconds: number;
  /** Where it was found in the text, so callers can keep the order. */
  index: number;
};

const UNIT_SECONDS: Record<string, number> = {
  giây: 1,
  phút: 60,
  giờ: 3600,
  tiếng: 3600,
  second: 1,
  seconds: 1,
  sec: 1,
  secs: 1,
  minute: 60,
  minutes: 60,
  min: 60,
  mins: 60,
  hour: 3600,
  hours: 3600,
  hr: 3600,
  hrs: 3600,
};

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
const UNIT = String.raw`giây|phút|giờ|tiếng|seconds?|secs?|minutes?|mins?|hours?|hrs?`;
// "1 giờ 30 phút", "10-15 phút", "10 to 12 minutes", "1 hour and 20 minutes".
const AMOUNT = new RegExp(
  String.raw`(${NUMBER})(?:\s*(?:-|–|to|đến|tới)\s*${NUMBER})?\s*(${UNIT})(?![\p{L}])` +
    String.raw`(?:\s*(?:and\s+|và\s+)?(${NUMBER})\s*(phút|minutes?|mins?|giây|seconds?|secs?)(?![\p{L}]))?`,
  'giu',
);
/** "nửa tiếng", "nửa giờ", "half an hour", "an hour", "một tiếng". */
const WORDS = /(nửa tiếng|nửa giờ|half an hour|an hour|một tiếng|một giờ)(?![\p{L}])/giu;
const WORD_SECONDS: Record<string, number> = {
  'nửa tiếng': 1800,
  'nửa giờ': 1800,
  'half an hour': 1800,
  'an hour': 3600,
  'một tiếng': 3600,
  'một giờ': 3600,
};

/** Longest timer offered; anything longer is not a stove timer (e.g. "ướp qua đêm 12 tiếng" still is). */
const MAX_SECONDS = 24 * 3600;

const toNumber = (s: string) => Number(s.replace(',', '.'));

export function findDurations(text: string): FoundDuration[] {
  const found: FoundDuration[] = [];
  const lower = text.toLowerCase();

  for (const m of lower.matchAll(AMOUNT)) {
    let seconds = toNumber(m[1]) * UNIT_SECONDS[m[2]];
    if (m[3] && m[4]) seconds += toNumber(m[3]) * UNIT_SECONDS[m[4]];
    found.push({ seconds: Math.round(seconds), index: m.index ?? 0 });
  }
  for (const m of lower.matchAll(WORDS)) {
    found.push({ seconds: WORD_SECONDS[m[1]], index: m.index ?? 0 });
  }

  // One button per length of time, in the order they appear.
  const seen = new Set<number>();
  return found
    .filter((d) => d.seconds > 0 && d.seconds <= MAX_SECONDS)
    .sort((a, b) => a.index - b.index)
    .filter((d) => (seen.has(d.seconds) ? false : (seen.add(d.seconds), true)));
}
