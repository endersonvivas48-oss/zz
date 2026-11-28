import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three-stdlib';
import { markAsSharedAsset, disposeObject3DResources } from './ThreeSceneCleanup';
import {
  getCachedVerifiedUrl,
  saveVerifiedUrl,
  invalidateVerifiedUrl,
  isUrlFailed,
  markUrlFailed,
} from './imageOptimizer';
import {
  optimizeGlbSceneAsync,
  GlbOptimizationProfile,
  resolveMobileGlbUrls,
  isPreoptimizedMobileGlbUrl,
  isMobileOptimizationTarget,
} from './glbRuntimeOptimizer';

const DRACO_DECODER_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;

function applyOptionalDecoders(loader: GLTFLoader): void {
  try {
    const rawDecoder: any = MeshoptDecoder;
    const dec = typeof rawDecoder === 'function' ? rawDecoder() : rawDecoder;
    if (dec && typeof dec === 'object' && 'supported' in dec) {
      loader.setMeshoptDecoder(dec);
    }
  } catch (_) {}
}

export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    const workerLimit = isMobileOptimizationTarget() ? 1 : 2;
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(DRACO_DECODER_PATH);
    sharedDracoLoader.setWorkerLimit(workerLimit);

    sharedGltfLoader = new GLTFLoader();
    sharedGltfLoader.setDRACOLoader(sharedDracoLoader);
    applyOptionalDecoders(sharedGltfLoader);
  }
  return sharedGltfLoader;
}

const DISK_CACHE_NAMES = ['torneo-campeones-disk-cache-v1', 'torneo-campeones-universal-v1'];
const PRIMARY_DISK_CACHE = 'torneo-campeones-disk-cache-v1';
const GLB_FETCH_TIMEOUT_MS = 14000;

// Cola global serializada para evitar saturar sockets WiFi en móvil cuando varios componentes solicitan GLBs
let activeNetworkDownloads = 0;
const networkQueue: Array<() => void> = [];

function acquireDownloadSlot(): Promise<void> {
  const maxConcurrent = isMobileOptimizationTarget() ? 1 : 2;
  if (activeNetworkDownloads < maxConcurrent) {
    activeNetworkDownloads += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    networkQueue.push(() => {
      activeNetworkDownloads += 1;
      resolve();
    });
  });
}

function releaseDownloadSlot(): void {
  activeNetworkDownloads = Math.max(0, activeNetworkDownloads - 1);
  const next = networkQueue.shift();
  if (next) next();
}

const GLB_MAGIC_UINT32 = 0x46546c67; // 'glTF' en little-endian (0x67, 0x6C, 0x54, 0x46)

function isValidGlbBuffer(buffer: ArrayBuffer | null | undefined): buffer is ArrayBuffer {
  if (!buffer || buffer.byteLength < 12) return false;
  try {
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== GLB_MAGIC_UINT32) return false;
    const version = view.getUint32(4, true);
    if (version !== 1 && version !== 2) return false;
    const declaredLength = view.getUint32(8, true);
    if (declaredLength < 12 || declaredLength > buffer.byteLength) return false;
    return true;
  } catch (_) {
    return false;
  }
}

async function deleteUrlFromDiskCaches(url: string): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window) || !/^https?:\/\//i.test(url)) {
    return;
  }
  for (const cName of DISK_CACHE_NAMES) {
    try {
      const cache = await window.caches.open(cName);
      await cache.delete(url);
    } catch (_) {}
  }
}

async function readBufferFromDiskCache(url: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !('caches' in window) || !/^https?:\/\//i.test(url)) {
    return null;
  }
  try {
    for (const cName of DISK_CACHE_NAMES) {
      const cache = await window.caches.open(cName);
      const cachedResp = await cache.match(url);
      if (cachedResp && cachedResp.ok) {
        const contentType = (cachedResp.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          await cache.delete(url).catch(() => {});
          continue;
        }
        const buffer = await cachedResp.arrayBuffer();
        if (isValidGlbBuffer(buffer)) {
          return buffer;
        }
        // Limpiar entrada truncada, HTML o corrupta envenenada previamente
        await cache.delete(url).catch(() => {});
      }
    }
  } catch (_) {}
  return null;
}

async function fetchGlbBufferWithTimeout(url: string): Promise<ArrayBuffer> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: no network connection');
  }

  await acquireDownloadSlot();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), GLB_FETCH_TIMEOUT_MS)
    : null;

  try {
    const response = await fetch(url, {
      mode: 'cors',
      cache: 'default',
      signal: controller ? controller.signal : undefined,
    });

    if (!response || !response.ok) {
      try {
        await response?.body?.cancel();
      } catch (_) {}
      throw new Error(`HTTP ${response?.status || 0} loading ${url}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml') ||
      contentType.includes('application/json')
    ) {
      try {
        await response.body?.cancel();
      } catch (_) {}
      throw new Error(`Invalid GLB Content-Type (${contentType}) from ${url}`);
    }

    const buffer = await response.arrayBuffer();
    if (!isValidGlbBuffer(buffer)) {
      throw new Error(`Invalid or truncated GLB magic header from ${url}`);
    }

    // Guardar en CacheStorage únicamente si el buffer superó la validación de cabecera GLB
    if (typeof window !== 'undefined' && 'caches' in window && /^https?:\/\//i.test(url)) {
      try {
        const cache = await window.caches.open(PRIMARY_DISK_CACHE);
        await cache.put(
          url,
          new Response(buffer, {
            status: 200,
            headers: { 'Content-Type': 'model/gltf-binary' },
          })
        );
      } catch (_) {}
    }

    return buffer;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    releaseDownloadSlot();
  }
}

async function parseGlbBuffer(loader: GLTFLoader, buffer: ArrayBuffer): Promise<any> {
  return await new Promise<any>((resolve, reject) => {
    // Clonar un slice mínimo en caso de que el worker transfiera el buffer en retry JS fallback
    loader.parse(buffer.slice(0), '', resolve, reject);
  });
}

/**
 * Carga un archivo GLB usando CacheStorage en disco primero (con validación de cabecera mágica),
 * o descarga HTTP acotada por timeout en cola serializada (1 a la vez en móvil para no saturar WiFi),
 * purgando automáticamente entradas corruptas si falla el parseo.
 */
export async function loadGltfFromUrl(url: string): Promise<any> {
  const primaryLoader = getSharedGltfLoader();
  const cachedBuffer = await readBufferFromDiskCache(url);

  if (cachedBuffer) {
    try {
      return await parseGlbBuffer(primaryLoader, cachedBuffer);
    } catch (_) {
      // Si el buffer cacheado falló al parsearse, purgar todas las cachés y reintentar por red
      await deleteUrlFromDiskCaches(url);
    }
  }

  const networkBuffer = await fetchGlbBufferWithTimeout(url);
  try {
    return await parseGlbBuffer(primaryLoader, networkBuffer);
  } catch (err) {
    await deleteUrlFromDiskCaches(url);
    throw err;
  }
}

export interface SharedGlbAssetHandle<T = THREE.Group> {
  load: () => Promise<T | null>;
  getCached: () => T | null;
  isSettled: () => boolean;
  disposeCachedAsset: () => void;
}

/**
 * Factoría única basada en promesas para carga perezosa, deduplicación de peticiones,
 * respaldo secuencial entre URLs candidatas, optimización de malla/texturas y caché compartida.
 */
function deriveGlbVerifiedCacheKey(urls: string[], logTag?: string): string {
  const first = urls.find(Boolean) || logTag || 'model';
  const filePart = first.split('/').pop()?.split('?')[0] || first;
  const mobileSuffix = isMobileOptimizationTarget() ? '_m' : '_d';
  return `glb_${logTag || filePart}${mobileSuffix}`;
}

export function getOrderedGlbUrlsForKey(urls: string[], cacheKey: string): string[] {
  const mobileResolved = resolveMobileGlbUrls(urls);
  const verified = getCachedVerifiedUrl(cacheKey);
  const ordered =
    verified && !verified.startsWith('blob:')
      ? [verified, ...mobileResolved.filter((u) => u !== verified)]
      : mobileResolved;
  const nonFailed = ordered.filter((u) => !isUrlFailed(u));
  return nonFailed.length > 0 ? nonFailed : ordered;
}

export function markGlbUrlResult(cacheKey: string, url: string, ok: boolean): void {
  if (ok) {
    saveVerifiedUrl(cacheKey, url);
  } else {
    invalidateVerifiedUrl(cacheKey, url);
    markUrlFailed(url);
  }
}

export function createSharedGlbAssetLoader<T = THREE.Group>(
  urls: string[],
  processScene: (rootScene: THREE.Group, url: string) => T | null,
  logTag?: string,
  optimizationProfile?: GlbOptimizationProfile
): SharedGlbAssetHandle<T> {
  let cachedAsset: T | null = null;
  let inFlightPromise: Promise<T | null> | null = null;
  let settled = false;

  const load = (): Promise<T | null> => {
    if (cachedAsset !== null) {
      settled = true;
      return Promise.resolve(cachedAsset);
    }
    if (inFlightPromise) {
      return inFlightPromise;
    }

    inFlightPromise = (async () => {
      try {
        const glbCacheKey = deriveGlbVerifiedCacheKey(urls, logTag);
        const effectiveUrls = getOrderedGlbUrlsForKey(urls, glbCacheKey);
        for (const url of effectiveUrls) {
          try {
            const gltf = await loadGltfFromUrl(url);

            if (gltf && gltf.scene) {
              const rawScene = gltf.scene as THREE.Group;
              const preparedScene = optimizationProfile
                ? await optimizeGlbSceneAsync(rawScene, optimizationProfile, {
                    preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
                  })
                : rawScene;

              const processed = processScene(preparedScene, url);
              if (processed !== null) {
                markAsSharedAsset(preparedScene);
                if (processed instanceof THREE.Object3D) {
                  markAsSharedAsset(processed);
                } else if ((processed as any)?.scene instanceof THREE.Object3D) {
                  markAsSharedAsset((processed as any).scene);
                }
                saveVerifiedUrl(glbCacheKey, url);
                cachedAsset = processed;
                settled = true;
                return processed;
              }
            }
          } catch (err) {
            invalidateVerifiedUrl(glbCacheKey, url);
            markUrlFailed(url);
            if (logTag) {
              console.warn(`[${logTag}] Error cargando modelo desde ${url}:`, err);
            }
          }
        }

        settled = false;
        return null;
      } finally {
        inFlightPromise = null;
      }
    })();

    return inFlightPromise;
  };

  const disposeCachedAsset = () => {
    if (cachedAsset instanceof THREE.Object3D) {
      disposeObject3DResources(cachedAsset, true);
    } else if ((cachedAsset as any)?.scene instanceof THREE.Object3D) {
      disposeObject3DResources((cachedAsset as any).scene, true);
    }
    cachedAsset = null;
    settled = false;
  };

  return {
    load,
    getCached: () => cachedAsset,
    isSettled: () => settled && cachedAsset !== null,
    disposeCachedAsset,
  };
}

/**
 * Hook seguro ante desmontaje para consumir un SharedGlbAssetHandle en componentes R3F.
 */
export function useSharedGlbAsset<T = THREE.Group>(
  handle: SharedGlbAssetHandle<T>,
  disabled = false
): T | null {
  const [asset, setAsset] = useState<T | null>(() => (disabled ? null : handle.getCached()));

  useEffect(() => {
    if (disabled) {
      setAsset(null);
      return;
    }

    const cached = handle.getCached();
    if (cached !== null) {
      setAsset(cached);
      return;
    }

    let isMounted = true;
    handle
      .load()
      .then((loaded) => {
        if (isMounted && loaded !== null) {
          setAsset(loaded);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [handle, disabled]);

  return asset;
}

const glbCache: Record<string, THREE.Group> = {};
const glbPromises = new Map<string, Promise<THREE.Group | null>>();

export function loadGlbModelLazy(
  urls: string[],
  targetSize?: number,
  optimizationProfile: GlbOptimizationProfile = 'PROP'
): Promise<THREE.Group | null> {
  const normalizedUrls = Array.isArray(urls) ? urls.filter(Boolean) : [];
  if (normalizedUrls.length === 0) {
    return Promise.resolve(null);
  }

  const sizeKey = targetSize !== undefined && targetSize > 0 ? String(targetSize) : 'auto';
  const cacheKey = `${normalizedUrls.join('|')}::size:${sizeKey}::prof:${optimizationProfile}`;

  if (glbCache[cacheKey]) {
    return Promise.resolve(glbCache[cacheKey].clone(true));
  }

  const existing = glbPromises.get(cacheKey);
  if (existing) {
    return existing.then((cachedRoot) => (cachedRoot ? cachedRoot.clone(true) : null));
  }

  const promise = (async (): Promise<THREE.Group | null> => {
    const glbCacheKey = deriveGlbVerifiedCacheKey(normalizedUrls);
    const effectiveUrls = getOrderedGlbUrlsForKey(normalizedUrls, glbCacheKey);
    for (const url of effectiveUrls) {
      try {
        const gltf = await loadGltfFromUrl(url);

        if (gltf && gltf.scene) {
          const root = await optimizeGlbSceneAsync(gltf.scene as THREE.Group, optimizationProfile, {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          if (targetSize && targetSize > 0) {
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = maxDim > 0 ? targetSize / maxDim : 1.0;
            root.scale.set(scale, scale, scale);
          }

          saveVerifiedUrl(glbCacheKey, url);
          markAsSharedAsset(root);
          glbCache[cacheKey] = root;
          return root;
        }
      } catch (_) {
        invalidateVerifiedUrl(glbCacheKey, url);
        markUrlFailed(url);
      }
    }
    return null;
  })().finally(() => {
    if (glbPromises.get(cacheKey) === promise) {
      glbPromises.delete(cacheKey);
    }
  });

  glbPromises.set(cacheKey, promise);
  return promise.then((cachedRoot) => (cachedRoot ? cachedRoot.clone(true) : null));
}

export function disposeLazyGlbCache(): void {
  Object.keys(glbCache).forEach((key) => {
    const asset = glbCache[key];
    if (asset) {
      disposeObject3DResources(asset, true);
    }
    delete glbCache[key];
  });
}
