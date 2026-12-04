import { getT } from '@/i18n';
import { formatMinutes } from '@/lib/number';

/** 900 → "15 phút", 45 → "45 giây", 150 → "2 phút 30 giây". */
export function formatDuration(seconds: number): string {
  const t = getT().timers;
  if (seconds < 60) return t.seconds(seconds);
  const minutes = formatMinutes(Math.floor(seconds / 60));
  const rest = seconds % 60;
  return rest === 0 ? minutes : `${minutes} ${t.seconds(rest)}`;
}

/** Time left as a clock: "14:59", "1:02:03". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
