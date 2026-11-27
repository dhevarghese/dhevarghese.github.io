// Build a quiet, looping water bed locally when the visitor enables sound.
export function createCanalSound(AudioContext) {
  const audio = new AudioContext();
  const master = audio.createGain();
  master.gain.value = 0.36;
  master.connect(audio.destination);

  const frames = audio.sampleRate * 6;
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < frames; i++) {
    previous = (previous + (Math.random() * 2 - 1) * 0.13) / 1.08;
    const lap = 0.55 + 0.22 * Math.sin(i / frames * Math.PI * 4) + 0.11 * Math.sin(i / frames * Math.PI * 6);
    const seam = Math.min(1, i / 1500, (frames - 1 - i) / 1500);
    samples[i] = previous * lap * seam;
  }
  const water = audio.createBufferSource();
  water.buffer = buffer;
  water.loop = true;
  const lowpass = audio.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 1150;
  water.connect(lowpass).connect(master);
  water.start();

  function bell() {
    const time = audio.currentTime;
    for (const [hz, level, duration] of [[1075, 0.055, 0.75], [2740, 0.018, 0.36]]) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.frequency.value = hz;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(level, time + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      oscillator.connect(envelope).connect(master);
      oscillator.start(time);
      oscillator.stop(time + duration);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    }
  }
  return {
    setOutdoors(outdoors) {
      // A doorway muffles the water. The bell can still ring above it.
      lowpass.frequency.setTargetAtTime(outdoors ? 1150 : 160, audio.currentTime, 0.18);
    },
    bell,
    resume: () => audio.resume(),
    suspend: () => audio.suspend()
  };
}
