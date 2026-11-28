import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { markAsSharedAsset, disposeObject3DResources } from './ThreeSceneCleanup';
import { MAIN_CDN, MAIN_RAW } from './assetSources';
import { loadGltfFromUrl, getOrderedGlbUrlsForKey, markGlbUrlResult } from './gltfLoaderSingleton';
import {
  optimizeGlbSceneAsync,
  isMobileOptimizationTarget,
  isPreoptimizedMobileGlbUrl,
} from './glbRuntimeOptimizer';

// URLs candidatas oficiales del modelo 3D GLB del suelo
const FLOOR_GLB_URLS = [
  `${MAIN_CDN}/floor.glb`,
  `${MAIN_RAW}/floor.glb`,
];

interface FloorMeshAsset {
  scene: THREE.Group;
  baseWidth: number;
  baseDepth: number;
}

let cachedFloorAsset: FloorMeshAsset | null = null;
let isFloorLoading = false;
let hasFloorLoadSettled = false;
const floorListeners: Array<(asset: FloorMeshAsset | null) => void> = [];

export function isCityFloorGlbSettled(): boolean {
  return hasFloorLoadSettled && cachedFloorAsset !== null;
}

export function preloadCityFloorGlb(): Promise<FloorMeshAsset | null> {
  if (cachedFloorAsset) {
    hasFloorLoadSettled = true;
    return Promise.resolve(cachedFloorAsset);
  }
  return new Promise((resolve) => {
    loadFloorModel((asset) => resolve(asset));
  });
}

function loadFloorModel(onLoaded: (asset: FloorMeshAsset | null) => void) {
  if (cachedFloorAsset) {
    hasFloorLoadSettled = true;
    onLoaded(cachedFloorAsset);
    return;
  }

  floorListeners.push(onLoaded);
  if (isFloorLoading) return;
  isFloorLoading = true;

  const glbCacheKey = `glb_floor_${isMobileOptimizationTarget() ? 'm' : 'd'}`;
  const effectiveUrls = getOrderedGlbUrlsForKey(FLOOR_GLB_URLS, glbCacheKey);

  const tryUrl = (idx: number) => {
    if (idx >= effectiveUrls.length) {
      isFloorLoading = false;
      hasFloorLoadSettled = false;
      floorListeners.forEach((l) => l(null));
      floorListeners.length = 0;
      return;
    }

    const url = effectiveUrls[idx];
    loadGltfFromUrl(url)
      .then(async (gltf) => {
        if (gltf && gltf.scene) {
          markGlbUrlResult(glbCacheKey, url, true);
          const root = await optimizeGlbSceneAsync(gltf.scene as THREE.Group, 'FLOOR', {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          root.traverse((child: any) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((mat: any) => {
                if (!mat) return;
                if (typeof mat.roughness === 'number') {
                  mat.roughness = Math.max(0.8, mat.roughness);
                }
                if ('envMapIntensity' in mat) {
                  mat.envMapIntensity = Math.min(0.4, mat.envMapIntensity ?? 0.4);
                }
              });
            }
          });

          const bbox = new THREE.Box3().setFromObject(root);
          const size = bbox.getSize(new THREE.Vector3());
          const center = bbox.getCenter(new THREE.Vector3());

          root.position.set(-center.x, -bbox.min.y, -center.z);

          const wrapper = new THREE.Group();
          wrapper.add(root);
          markAsSharedAsset(wrapper);

          const width = size.x > 0.5 ? size.x : 20;
          const depth = size.z > 0.5 ? size.z : 20;

          cachedFloorAsset = {
            scene: wrapper,
            baseWidth: width,
            baseDepth: depth,
          };

          isFloorLoading = false;
          hasFloorLoadSettled = true;
          floorListeners.forEach((l) => l(cachedFloorAsset));
          floorListeners.length = 0;
        } else {
          tryUrl(idx + 1);
        }
      })
      .catch(() => {
        markGlbUrlResult(glbCacheKey, url, false);
        tryUrl(idx + 1);
      });
  };

  tryUrl(0);
}

export function disposeCityFloorGlbAsset(): void {
  if (cachedFloorAsset) {
    disposeObject3DResources(cachedFloorAsset.scene, true);
    cachedFloorAsset = null;
  }
  isFloorLoading = false;
  hasFloorLoadSettled = false;
  floorListeners.length = 0;
}

interface TileTransform {
  pos: [number, number, number];
  scale: [number, number, number];
}

function InstancedFloorSubmesh({
  geometry,
  material,
  localMatrix,
  tiles,
  receiveShadow,
  onPointerDown,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  localMatrix: THREE.Matrix4;
  tiles: TileTransform[];
  receiveShadow: boolean;
  onPointerDown?: (e: any) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const finalMatrix = useMemo(() => new THREE.Matrix4(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    tiles.forEach((t, i) => {
      dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
      dummy.scale.set(t.scale[0], t.scale[1], t.scale[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      finalMatrix.multiplyMatrices(dummy.matrix, localMatrix);
      mesh.setMatrixAt(i, finalMatrix);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [tiles, dummy, finalMatrix, localMatrix]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, tiles.length]}
      receiveShadow={receiveShadow}
      frustumCulled={true}
      onPointerDown={onPointerDown}
    />
  );
}

export interface CityFloorBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function CityFloor3D({
  extent = 270,
  bounds,
  sectionKey = 'all',
  fallbackMap,
  fallbackColor = '#52433d',
  onPointerDown,
}: {
  extent?: number;
  bounds?: CityFloorBounds;
  sectionKey?: string;
  fallbackMap?: THREE.Texture;
  fallbackColor?: string;
  onPointerDown?: (e: any) => void;
}) {
  const [floorAsset, setFloorAsset] = useState<FloorMeshAsset | null>(() => cachedFloorAsset);

  useEffect(() => {
    let isMounted = true;
    loadFloorModel((asset) => {
      if (isMounted && asset) {
        setFloorAsset(asset);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const tiles: TileTransform[] = useMemo(() => {
    if (!floorAsset) return [];

    const isMobileDevice = isMobileOptimizationTarget();

    const targetTileSize = isMobileDevice ? 22.0 : 14.0;
    const scaleX = targetTileSize / floorAsset.baseWidth;
    const scaleZ = targetTileSize / floorAsset.baseDepth;
    const avgScale = (scaleX + scaleZ) / 2;

    const effectiveTileSize = targetTileSize;
    const halfExtent = extent / 2;
    const countX = Math.ceil(extent / effectiveTileSize);
    const countZ = Math.ceil(extent / effectiveTileSize);

    const startX = -halfExtent + effectiveTileSize / 2;
    const startZ = -halfExtent + effectiveTileSize / 2;

    const list: TileTransform[] = [];

    const halfTile = effectiveTileSize * 0.5;
    for (let ix = 0; ix < countX; ix++) {
      for (let iz = 0; iz < countZ; iz++) {
        const x = startX + ix * effectiveTileSize;
        const z = startZ + iz * effectiveTileSize;
        if (bounds) {
          if (
            x + halfTile < bounds.minX ||
            x - halfTile > bounds.maxX ||
            z + halfTile < bounds.minZ ||
            z - halfTile > bounds.maxZ
          ) {
            continue;
          }
        }
        list.push({
          pos: [x, -0.02, z],
          scale: [avgScale, avgScale, avgScale],
        });
      }
    }
    return list;
  }, [floorAsset, extent, bounds]);

  const submeshes = useMemo(() => {
    if (!floorAsset) return [];
    floorAsset.scene.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(floorAsset.scene.matrixWorld).invert();
    const list: Array<{
      id: string;
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      localMatrix: THREE.Matrix4;
    }> = [];
    let counter = 0;
    floorAsset.scene.traverse((child: any) => {
      if (child.isMesh && child.geometry && child.material) {
        const localMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, child.matrixWorld);
        list.push({
          id: `floor_mesh_${counter++}`,
          geometry: child.geometry,
          material: child.material,
          localMatrix,
        });
      }
    });
    return list;
  }, [floorAsset]);

  const isMobile = isMobileOptimizationTarget();
  const hasInstancedFloor = tiles.length > 0 && submeshes.length > 0;

  const fallbackCenterX = bounds ? (bounds.minX + bounds.maxX) * 0.5 : 0;
  const fallbackCenterZ = bounds ? (bounds.minZ + bounds.maxZ) * 0.5 : 0;
  const fallbackW = bounds ? Math.max(20, bounds.maxX - bounds.minX) : extent;
  const fallbackD = bounds ? Math.max(20, bounds.maxZ - bounds.minZ) : extent;

  return (
    <group>
      {!hasInstancedFloor && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[fallbackCenterX, 0, fallbackCenterZ]}
          receiveShadow={!isMobile}
          onPointerDown={onPointerDown}
        >
          <planeGeometry args={[fallbackW, fallbackD]} />
          <meshStandardMaterial
            color={fallbackColor}
            map={fallbackMap}
            roughness={0.8}
          />
        </mesh>
      )}

      {hasInstancedFloor &&
        submeshes.map((sub) => (
          <InstancedFloorSubmesh
            key={`${sub.id}_${sectionKey}_${tiles.length}`}
            geometry={sub.geometry}
            material={sub.material}
            localMatrix={sub.localMatrix}
            tiles={tiles}
            receiveShadow={!isMobile}
            onPointerDown={onPointerDown}
          />
        ))}
    </group>
  );
}
