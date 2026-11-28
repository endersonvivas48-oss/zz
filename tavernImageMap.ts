/**
 * Mapeo de Ilustraciones y Fondos de la Taberna del Dragón Astral
 * Repositorio oficial unificado: https://github.com/endersonvivas48-oss/main
 */

import { buildCascadingAssetUrls } from './assetManager';
import { MAIN_CDN, MAIN_RAW } from './assetSources';

const REMOTE_TAVERN_URLS: string[] = [
  `${MAIN_CDN}/taberna.webp`,
  `${MAIN_RAW}/taberna.webp`,
  `${MAIN_CDN}/tavern.webp`,
  `${MAIN_RAW}/tavern.webp`,
  `${MAIN_CDN}/assets/taberna.webp`,
  `${MAIN_RAW}/assets/taberna.webp`,
];

export const TAVERN_BACKGROUND_CANDIDATES: string[] = buildCascadingAssetUrls(
  'backgrounds',
  'taberna.webp',
  REMOTE_TAVERN_URLS
);
