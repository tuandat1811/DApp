/**
 * The alarm sound on the web, made with Web Audio so there is no file to load. An iPhone has no
 * vibration on the web, so this is what makes an alarm noticed while the app is open. Like all
 * web sound, it is silent when the phone's ring switch is off.
 */

let context: AudioContext | null = null;

/** Browsers only allow sound after a tap, and an iPhone stops it again on leaving the app. */
export function setUpChime() {
  const unlock = () => {
    context ??= new AudioContext();
    if (context.state !== 'running') context.resume().catch(() => {});
  };
  window.addEventListener('pointerup', unlock);
  window.addEventListener('keydown', unlock);
}

/** Two short bell notes. */
function ding(audio: AudioContext) {
  [880, 1174.7].forEach((frequency, i) => {
    const at = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.65);
  });
}

/** Rings until the returned function is called. */
export function startChime(): () => void {
  const play = () => {
    if (context?.state === 'running') ding(context);
  };
  play();
  const id = setInterval(play, 1500);
  return () => clearInterval(id);
}
