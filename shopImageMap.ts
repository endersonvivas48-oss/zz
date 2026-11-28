/**
 * Mapeo de Ilustraciones y Fondos del Bazar Arcana de Solomon
 * Repositorio oficial unificado: https://github.com/endersonvivas48-oss/main
 */

import { buildCascadingAssetUrls } from './assetManager';
import { MAIN_CDN, MAIN_RAW } from './assetSources';

const REMOTE_SHOP_URLS: string[] = [
  `${MAIN_CDN}/tienda.webp`,
  `${MAIN_RAW}/tienda.webp`,
  `${MAIN_CDN}/shop.webp`,
  `${MAIN_RAW}/shop.webp`,
  `${MAIN_CDN}/solomon.webp`,
  `${MAIN_RAW}/solomon.webp`,
  `${MAIN_CDN}/assets/tienda.webp`,
  `${MAIN_RAW}/assets/tienda.webp`,
];

export const SHOP_BACKGROUND_CANDIDATES: string[] = buildCascadingAssetUrls(
  'backgrounds',
  'tienda.webp',
  REMOTE_SHOP_URLS
);

export function getShopBackgroundCandidateUrls(): string[] {
  return SHOP_BACKGROUND_CANDIDATES;
}
