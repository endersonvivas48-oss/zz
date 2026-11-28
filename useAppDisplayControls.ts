import React, { useEffect, useRef, useState, useCallback } from 'react';
import { gameAudio } from './utils';
import { getConfig } from './constants';
import { initImageDnsPreconnect } from './imageOptimizer';

export function useAppDisplayControls(
  isMobile: boolean,
  isAppMountedRef: React.MutableRefObject<boolean>
) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const isFullscreenPreferredRef = useRef<boolean>(false);
  const fullscreenResizeTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.getElementById('root');
      if (root) {
        root.style.height = '100dvh';
        root.style.width = '100vw';
        root.style.overflow = 'hidden';
        if (root.firstElementChild) {
          (root.firstElementChild as HTMLElement).style.height = '100dvh';
          (root.firstElementChild as HTMLElement).style.width = '100vw';
          (root.firstElementChild as HTMLElement).style.overflow = 'hidden';
        }
      }
    }

    try {
      window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
    } catch (_) {}

    const handleParentPing = (e: MessageEvent) => {
      if (
        e.data &&
        (e.data.type === 'PING' || e.data.type === 'CHECK_READY' || e.data.type === 'PREVIEW_PING')
      ) {
        try {
          window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
        } catch (_) {}
      }
    };
    window.addEventListener('message', handleParentPing);

    gameAudio.setVolume(getConfig('defaultSfxVolume'));
    initImageDnsPreconnect();

    return () => window.removeEventListener('message', handleParentPing);
  }, []);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window ||
          navigator.maxTouchPoints > 0 ||
          (navigator as any).msMaxTouchPoints > 0 ||
          /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent));
      setIsTouchDevice(Boolean(hasTouch || isMobile));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, [isMobile]);

  const requestAppFullscreen = useCallback(() => {
    isFullscreenPreferredRef.current = true;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dungeon_dice_fullscreen_pref', 'true');
      }
    } catch (_) {}

    try {
      const doc = document as any;
      const docEl = document.documentElement as any;
      const body = document.body as any;

      if (
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      ) {
        setIsFullscreen(true);
        return;
      }

      const targets = [docEl, body, document.getElementById('root')].filter(Boolean);
      const requestMethods = [
        'requestFullscreen',
        'webkitRequestFullscreen',
        'webkitRequestFullScreen',
        'mozRequestFullScreen',
        'msRequestFullscreen',
      ];

      let fullscreenRequested = false;
      outerFullscreenLoop: for (const target of targets) {
        for (const method of requestMethods) {
          if (typeof target[method] === 'function') {
            try {
              const res = target[method]({ navigationUI: 'hide' });
              if (res && typeof res.then === 'function') {
                res
                  .then(() => setIsFullscreen(true))
                  .catch(() => {
                    try {
                      const fallback = target[method]();
                      if (fallback && typeof fallback.then === 'function') {
                        fallback.then(() => setIsFullscreen(true)).catch(() => {});
                      }
                    } catch (_) {}
                  });
              } else {
                setIsFullscreen(true);
              }
              fullscreenRequested = true;
              break outerFullscreenLoop;
            } catch (_) {
              try {
                target[method]();
                setIsFullscreen(true);
                fullscreenRequested = true;
                break outerFullscreenLoop;
              } catch (_) {}
            }
          }
        }
      }

      if (fullscreenResizeTimeoutRef.current !== null) {
        clearTimeout(fullscreenResizeTimeoutRef.current);
      }
      if (fullscreenRequested) {
        fullscreenResizeTimeoutRef.current = window.setTimeout(() => {
          fullscreenResizeTimeoutRef.current = null;
          if (!isAppMountedRef.current) return;
          try {
            window.dispatchEvent(new Event('resize'));
          } catch (_) {}
        }, 150);
      }

      const winAny = window as any;
      if (winAny?.StatusBar?.hide) {
        try {
          winAny.StatusBar.hide();
        } catch (_) {}
      }
      if (winAny?.NavigationBar?.hide) {
        try {
          winAny.NavigationBar.hide();
        } catch (_) {}
      }

      try {
        window.parent.postMessage({ type: 'REQUEST_FULLSCREEN', navigationUI: 'hide' }, '*');
        window.parent.postMessage({ type: 'TOGGLE_FULLSCREEN', navigationUI: 'hide' }, '*');
        window.parent.postMessage({ type: 'HIDE_NAVIGATION_BAR' }, '*');
      } catch (_) {}

      try {
        const screenAny = window.screen as any;
        if (screenAny?.orientation?.lock) {
          screenAny.orientation.lock('landscape').catch(() => {});
        }
      } catch (_) {}
    } catch (_) {}
  }, [isAppMountedRef]);

  const exitAppFullscreen = useCallback(() => {
    isFullscreenPreferredRef.current = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dungeon_dice_fullscreen_pref', 'false');
      }
    } catch (_) {}

    try {
      const doc = document as any;
      const exit =
        doc.exitFullscreen ||
        doc.webkitExitFullscreen ||
        doc.webkitCancelFullScreen ||
        doc.mozCancelFullScreen ||
        doc.msExitFullscreen;

      if (exit) {
        const p = exit.call(doc);
        if (p && typeof p.then === 'function') {
          p.then(() => setIsFullscreen(false)).catch(() => {});
        } else {
          setIsFullscreen(false);
        }
      } else {
        setIsFullscreen(false);
      }

      try {
        window.parent.postMessage({ type: 'EXIT_FULLSCREEN' }, '*');
      } catch (_) {}
    } catch (_) {
      setIsFullscreen(false);
    }
  }, []);

  const toggleAppFullscreen = useCallback(() => {
    const doc = document as any;
    const isCurrentlyFs = Boolean(
      doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
    );

    if (isCurrentlyFs) {
      exitAppFullscreen();
    } else {
      requestAppFullscreen();
    }
  }, [exitAppFullscreen, requestAppFullscreen]);

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const savedPref = localStorage.getItem('dungeon_dice_fullscreen_pref');
        if (savedPref === 'true') {
          isFullscreenPreferredRef.current = true;
        }
      }
    } catch (_) {}

    const updateFsState = () => {
      const doc = document as any;
      const isFs = Boolean(
        doc.fullscreenElement ||
          doc.webkitFullscreenElement ||
          doc.mozFullScreenElement ||
          doc.msFullscreenElement
      );
      setIsFullscreen(isFs);
      if (isFs) {
        isFullscreenPreferredRef.current = true;
      }
    };

    const checkOrientation = () => {
      const isVertical = window.innerHeight > window.innerWidth;
      setIsPortrait(isVertical && (isMobile || window.innerWidth < 800));
      updateFsState();
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', updateFsState);
    document.addEventListener('webkitfullscreenchange', updateFsState);
    document.addEventListener('mozfullscreenchange', updateFsState);
    document.addEventListener('MSFullscreenChange', updateFsState);

    return () => {
      if (fullscreenResizeTimeoutRef.current !== null) {
        clearTimeout(fullscreenResizeTimeoutRef.current);
        fullscreenResizeTimeoutRef.current = null;
      }
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', updateFsState);
      document.removeEventListener('webkitfullscreenchange', updateFsState);
      document.removeEventListener('mozfullscreenchange', updateFsState);
      document.removeEventListener('MSFullscreenChange', updateFsState);
    };
  }, [isMobile]);

  return {
    isTouchDevice,
    isPortrait,
    isFullscreen,
    requestAppFullscreen,
    exitAppFullscreen,
    toggleAppFullscreen,
  };
}
