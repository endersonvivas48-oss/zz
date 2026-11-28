import React, { useEffect, useRef, useState } from 'react';
import BackgroundMusic, {
  BackgroundMusicProps,
  createSeamlessLoopBuffer,
  SeamlessLoopResult,
} from './utils/BackgroundMusic';
import {
  extractProceduralTrackId,
  isProceduralMusicUrl,
  synthesizeProceduralMusicBuffer,
} from './melancholicMusicSynth';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const DEFAULT_VOLUME = 0.15;
const FADE_IN_SEC = 0.16;
const VOLUME_TIME_CONSTANT_SEC = 0.02;

export const MelancholicMusicPlayer: React.FC<BackgroundMusicProps> = ({
  url,
  isPlaying,
  isMuted = false,
  volume = DEFAULT_VOLUME,
}) => {
  const isProcedural = isProceduralMusicUrl(url);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const trackGainRef = useRef<GainNode | null>(null);
  const loopResultRef = useRef<SeamlessLoopResult | null>(null);
  const cacheRef = useRef<Map<string, SeamlessLoopResult>>(new Map());
  const isPlayingRef = useRef(isPlaying);
  const [platformMuted, setPlatformMuted] = useState(false);

  const effectiveMuted = isMuted || platformMuted;
  const effectiveMutedRef = useRef(effectiveMuted);
  effectiveMutedRef.current = effectiveMuted;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const handlePlatformMute = (e: Event) => {
      const customEvent = e as CustomEvent<{ muted?: boolean }>;
      if (typeof customEvent.detail?.muted === 'boolean') {
        setPlatformMuted(customEvent.detail.muted);
      }
    };
    window.addEventListener('playground-mute', handlePlatformMute);
    return () => {
      window.removeEventListener('playground-mute', handlePlatformMute);
    };
  }, []);

  const getOrCreateContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      return audioCtxRef.current;
    }

    const AudioContextClass =
      window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      const ctx = new AudioContextClass();
      const masterGain = ctx.createGain();
      const targetGain = effectiveMutedRef.current
        ? 0
        : Math.max(0, Math.min(1, volumeRef.current));
      masterGain.gain.setValueAtTime(targetGain, ctx.currentTime);
      masterGain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;
      return ctx;
    } catch {
      return null;
    }
  };

  const stopSource = (): void => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch (_) {}
      sourceNodeRef.current = null;
    }
    if (trackGainRef.current) {
      try {
        trackGainRef.current.disconnect();
      } catch (_) {}
      trackGainRef.current = null;
    }
  };

  const startLoop = (): void => {
    const ctx = getOrCreateContext();
    const loopResult = loopResultRef.current;
    const masterGain = masterGainRef.current;
    if (!ctx || !loopResult || !masterGain) return;

    stopSource();

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const source = ctx.createBufferSource();
    source.buffer = loopResult.buffer;
    source.loop = true;
    source.loopStart = loopResult.loopStartSec;
    source.loopEnd = loopResult.loopEndSec;

    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0, ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN_SEC);

    source.connect(trackGain);
    trackGain.connect(masterGain);

    source.onended = () => {
      try {
        source.disconnect();
        trackGain.disconnect();
      } catch (_) {}
    };

    source.start(0);
    sourceNodeRef.current = source;
    trackGainRef.current = trackGain;
  };

  // Pre-armar desbloqueo de AudioContext desde la primera interacción (p. ej. clic en Splash)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      const ctx = getOrCreateContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (isPlayingRef.current && loopResultRef.current && !sourceNodeRef.current) {
              startLoop();
            }
          })
          .catch(() => {});
      }
      if (ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('click', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };
  }, []);

  // Sintetizar y preparar pista procedural cuando cambie URL
  useEffect(() => {
    stopSource();
    loopResultRef.current = null;

    if (!isProcedural || !url) return;

    const ctx = getOrCreateContext();
    if (!ctx) return;

    let loopResult = cacheRef.current.get(url);
    if (!loopResult) {
      const trackId = extractProceduralTrackId(url);
      const synthesized = synthesizeProceduralMusicBuffer(ctx, trackId);
      loopResult = createSeamlessLoopBuffer(
        ctx,
        synthesized,
        { startSample: 0, endSample: synthesized.length },
        0.5
      );
      cacheRef.current.set(url, loopResult);
    }

    loopResultRef.current = loopResult;
    if (isPlayingRef.current) {
      startLoop();
    }

    return () => {
      stopSource();
      loopResultRef.current = null;
    };
  }, [url, isProcedural]);

  // Manejar pausa / reanudación real
  useEffect(() => {
    if (!isProcedural) {
      stopSource();
      return;
    }
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (isPlaying) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (!sourceNodeRef.current && loopResultRef.current) {
        startLoop();
      }
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => {});
    }
  }, [isPlaying, isProcedural]);

  // Pausar al ocultar pestaña y reanudar al volver
  useEffect(() => {
    const handleVisibility = () => {
      const ctx = audioCtxRef.current;
      if (!ctx || !isProcedural) return;
      if (document.hidden) {
        if (ctx.state === 'running') {
          void ctx.suspend().catch(() => {});
        }
      } else if (isPlayingRef.current && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isProcedural]);

  // Sincronizar volumen y silencio
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const masterGain = masterGainRef.current;
    if (ctx && masterGain && ctx.state !== 'closed') {
      const targetGain = effectiveMuted ? 0 : Math.max(0, Math.min(1, volume));
      masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, VOLUME_TIME_CONSTANT_SEC);
    }
  }, [effectiveMuted, volume]);

  useEffect(() => {
    return () => {
      stopSource();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        masterGainRef.current = null;
      }
      cacheRef.current.clear();
      loopResultRef.current = null;
    };
  }, []);

  if (!isProcedural) {
    return (
      <BackgroundMusic
        url={url}
        isPlaying={isPlaying}
        isMuted={isMuted}
        volume={volume}
      />
    );
  }

  return null;
};

export default MelancholicMusicPlayer;
