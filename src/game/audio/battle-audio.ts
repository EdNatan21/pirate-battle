import cannon from '../../../reference/assets/sounds/cannon_fire_1.wav';
import broadside from '../../../reference/assets/sounds/cannon_broadside.wav';
import impact from '../../../reference/assets/sounds/ship_wood_hit_1.wav';
import explosion from '../../../reference/assets/sounds/ship_explosion_1.wav';
import start from '../../../reference/assets/sounds/game_start.wav';
import type { BattleSound } from '../simulation/battle';

const files = { cannon, broadside, impact, explosion, start };
type Sound = keyof typeof files;

export function createBattleAudio() {
  let context: AudioContext | undefined;
  const buffers = new Map<Sound, AudioBuffer>();
  const voices = new Set<AudioBufferSourceNode>();
  const nextSound = new Map<Sound, number>();
  const loading = new AbortController();
  let startPending = false;

  function silence() {
    startPending = false;
    for (const voice of voices) voice.stop();
    voices.clear();
    nextSound.clear();
  }

  function playStart() {
    if (startPending && context?.state === 'running' && buffers.has('start')) {
      startPending = false;
      play('start');
    }
  }

  function play(sound: Sound) {
    const buffer = buffers.get(sound);
    if (!context || context.state !== 'running' || !buffer || voices.size >= 10) return;
    if (context.currentTime < (nextSound.get(sound) ?? 0)) return;
    nextSound.set(sound, context.currentTime + 0.12);
    const voice = context.createBufferSource();
    const volume = context.createGain();
    volume.gain.value = sound === 'explosion' ? 0.38 : 0.26;
    voice.buffer = buffer;
    voice.connect(volume).connect(context.destination);
    voices.add(voice);
    voice.onended = () => {
      voices.delete(voice);
      voice.disconnect();
      volume.disconnect();
    };
    voice.start();
  }

  return {
    unlock() {
      try {
        if (!context) {
          const created = new AudioContext();
          context = created;
          for (const sound of Object.keys(files) as Sound[]) {
            void fetch(files[sound], { signal: loading.signal })
              .then((response) => {
                if (!response.ok) throw new Error('Audio could not load.');
                return response.arrayBuffer();
              })
              .then((data) => created.decodeAudioData(data))
              .then((buffer) => {
                if (context !== created) return;
                buffers.set(sound, buffer);
                if (sound === 'start') playStart();
              })
              .catch(() => {});
          }
        }
        if (context.state === 'suspended') void context.resume().then(playStart).catch(() => {});
      } catch {
        // The game remains playable without audio support.
      }
    },
    play(sound: BattleSound) { play(sound); },
    playStart() {
      startPending = true;
      playStart();
    },
    silence,
    dispose() {
      loading.abort();
      silence();
      if (context) void context.close().catch(() => {});
      context = undefined;
      buffers.clear();
    },
  };
}
