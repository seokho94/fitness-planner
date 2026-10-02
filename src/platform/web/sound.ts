import type { SoundPort } from '../types';

const BEEP_HZ = 880;
const BEEP_SEC = 0.3;

export interface WebSound extends SoundPort {
  /**
   * 첫 사용자 제스처 때 AudioContext를 만들고 resume()해 둔다(자동 재생 정책 대응).
   * platform.init()에서 한 번 부른다. 반환값은 리스너 해제 함수.
   */
  unlockOnFirstGesture(): () => void;
}

/** Web Audio(AudioContext)로 0.3초 짧은 비프를 낸다(PI 4.4절). 막히면 조용히 넘어간다. */
export function createWebSound(win: Window & typeof globalThis = window): WebSound {
  let ctx: AudioContext | null = null;

  const getContext = (): AudioContext | null => {
    if (ctx) return ctx;
    const Ctor = win.AudioContext as typeof AudioContext | undefined;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  };

  const resume = async (audio: AudioContext) => {
    if (audio.state === 'suspended') await audio.resume();
  };

  return {
    async playAlert() {
      try {
        const audio = getContext();
        if (!audio) return;
        await resume(audio);
        if (audio.state !== 'running') return;

        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime;
        osc.frequency.value = BEEP_HZ;
        gain.gain.setValueAtTime(0.2, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + BEEP_SEC);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + BEEP_SEC);
      } catch (error) {
        console.error('[platform] 알림음 재생 실패', error);
      }
    },

    unlockOnFirstGesture() {
      const events = ['pointerdown', 'keydown'] as const;
      const unlock = () => {
        detach();
        try {
          const audio = getContext();
          if (audio) void resume(audio).catch(() => {});
        } catch (error) {
          console.error('[platform] AudioContext 준비 실패', error);
        }
      };
      const detach = () => {
        for (const type of events) win.removeEventListener(type, unlock, true);
      };
      for (const type of events) win.addEventListener(type, unlock, true);
      return detach;
    },
  };
}
