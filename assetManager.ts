import { optimizeCandidateUrls } from './imageOptimizer';
import { MAIN_CDN, MAIN_RAW } from './assetSources';

/**
 * Gestor Unificado de Assets Remotos (Asset Manager)
 * Resuelve exclusivamente archivos .webp desde https://github.com/endersonvivas48-oss/main
 */

export function buildCascadingAssetUrls(
  subfolder: 'backgrounds' | 'avatars' | 'halos' | 'dice' | 'orbs' | 'materials',
  filename: string,
  remoteUrls: string[] = []
): string[] {
  const cleanName = filename.trim().toLowerCase().replace(/\.[^/.]+$/, '.webp');
  const fallbackMain = [`${MAIN_CDN}/${cleanName}`, `${MAIN_RAW}/${cleanName}`];
  const candidates = remoteUrls.length > 0 ? remoteUrls : fallbackMain;
  return optimizeCandidateUrls(`asset_${subfolder}_${cleanName}`, candidates);
}
