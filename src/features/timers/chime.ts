/** The phone app's notification already plays a sound (see alarm.ts); the web needs its own. */

export function setUpChime() {}

/** Rings until the returned function is called. */
export function startChime(): () => void {
  return () => {};
}
