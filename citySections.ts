export type CitySectionId =
  | 'SOUTH'
  | 'CENTER'
  | 'NORTH'
  | 'WEST_SOUTH'
  | 'WEST_NORTH'
  | 'EAST_SOUTH'
  | 'EAST_NORTH';

export interface SectionBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CitySectionDef {
  id: CitySectionId;
  name: string;
  subtitle: string;
  accentColor: string;
  bounds: SectionBounds;
  floorBounds: SectionBounds;
}

export const CITY_HALF_EXTENT = 68;
export const CITY_PLAYER_LIMIT = 65.5;

export const CITY_SECTIONS: Record<CitySectionId, CitySectionDef> = {
  SOUTH: {
    id: 'SOUTH',
    name: 'Bulevar Sur y Santuario',
    subtitle: 'Capilla Astral y Primeros Retadores',
    accentColor: '#fbbf24',
    bounds: { minX: -17, maxX: 17, minZ: 15, maxZ: 66 },
    floorBounds: { minX: -23, maxX: 23, minZ: 13, maxZ: 69 },
  },
  CENTER: {
    id: 'CENTER',
    name: 'Gran Plaza del Mercado',
    subtitle: 'Fuente Central, Puestos y Bulevar',
    accentColor: '#38bdf8',
    bounds: { minX: -17, maxX: 17, minZ: -20, maxZ: 15 },
    floorBounds: { minX: -23, maxX: 23, minZ: -22, maxZ: 17 },
  },
  NORTH: {
    id: 'NORTH',
    name: 'Distrito Norte — Gran Arena',
    subtitle: 'Coliseo del Torneo y Puerta Norte',
    accentColor: '#f43f5e',
    bounds: { minX: -17, maxX: 17, minZ: -66, maxZ: -20 },
    floorBounds: { minX: -23, maxX: 23, minZ: -69, maxZ: -18 },
  },
  WEST_SOUTH: {
    id: 'WEST_SOUTH',
    name: 'Distrito Suroeste — Bazar',
    subtitle: 'Tienda Arcana de Solomon y Casas Sur',
    accentColor: '#c084fc',
    bounds: { minX: -66, maxX: -17, minZ: 4, maxZ: 66 },
    floorBounds: { minX: -69, maxX: -15, minZ: 2, maxZ: 69 },
  },
  WEST_NORTH: {
    id: 'WEST_NORTH',
    name: 'Distrito Noroeste — Maestros',
    subtitle: 'Residencias de Instructores del Oeste',
    accentColor: '#a855f7',
    bounds: { minX: -66, maxX: -17, minZ: -66, maxZ: 4 },
    floorBounds: { minX: -69, maxX: -15, minZ: -69, maxZ: 6 },
  },
  EAST_SOUTH: {
    id: 'EAST_SOUTH',
    name: 'Distrito Sureste — Taberna',
    subtitle: 'Taberna del Dragón Astral y Casas Sur',
    accentColor: '#f59e0b',
    bounds: { minX: 17, maxX: 66, minZ: 4, maxZ: 66 },
    floorBounds: { minX: 15, maxX: 69, minZ: 2, maxZ: 69 },
  },
  EAST_NORTH: {
    id: 'EAST_NORTH',
    name: 'Distrito Noreste — Gran Forja',
    subtitle: 'Taller de Dados y Casas del Este',
    accentColor: '#0ea5e9',
    bounds: { minX: 17, maxX: 66, minZ: -66, maxZ: 4 },
    floorBounds: { minX: 15, maxX: 69, minZ: -69, maxZ: 6 },
  },
};

export function getCitySectionAtPosition(x: number, z: number): CitySectionDef {
  if (x <= -17) {
    return z >= 4 ? CITY_SECTIONS.WEST_SOUTH : CITY_SECTIONS.WEST_NORTH;
  }
  if (x >= 17) {
    return z >= 4 ? CITY_SECTIONS.EAST_SOUTH : CITY_SECTIONS.EAST_NORTH;
  }
  if (z >= 15) return CITY_SECTIONS.SOUTH;
  if (z <= -20) return CITY_SECTIONS.NORTH;
  return CITY_SECTIONS.CENTER;
}

export function isPointInSection(x: number, z: number, sectionId: CitySectionId): boolean {
  const b = CITY_SECTIONS[sectionId].bounds;
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

export interface SectionTransitionResult {
  nextSection: CitySectionId;
  entryX: number;
  entryZ: number;
}

/**
 * Detecta cuando el jugador alcanza el límite de la sección actual y devuelve
 * la nueva sección vecina junto con la posición de entrada segura (con histéresis de 1.8m).
 */
export function resolveCitySectionLimitTransition(
  currentSectionId: CitySectionId,
  x: number,
  z: number
): SectionTransitionResult | null {
  const step = 1.8;
  const b = CITY_SECTIONS[currentSectionId].bounds;

  if (x < b.minX && b.minX > -66) {
    const target = getCitySectionAtPosition(b.minX - step, z);
    if (target.id !== currentSectionId) {
      return {
        nextSection: target.id,
        entryX: Math.min(target.bounds.maxX - step, x - step * 0.5),
        entryZ: Math.max(target.bounds.minZ + 1.2, Math.min(target.bounds.maxZ - 1.2, z)),
      };
    }
  }

  if (x > b.maxX && b.maxX < 66) {
    const target = getCitySectionAtPosition(b.maxX + step, z);
    if (target.id !== currentSectionId) {
      return {
        nextSection: target.id,
        entryX: Math.max(target.bounds.minX + step, x + step * 0.5),
        entryZ: Math.max(target.bounds.minZ + 1.2, Math.min(target.bounds.maxZ - 1.2, z)),
      };
    }
  }

  if (z < b.minZ && b.minZ > -66) {
    const target = getCitySectionAtPosition(x, b.minZ - step);
    if (target.id !== currentSectionId) {
      return {
        nextSection: target.id,
        entryX: Math.max(target.bounds.minX + 1.2, Math.min(target.bounds.maxX - 1.2, x)),
        entryZ: Math.min(target.bounds.maxZ - step, z - step * 0.5),
      };
    }
  }

  if (z > b.maxZ && b.maxZ < 66) {
    const target = getCitySectionAtPosition(x, b.maxZ + step);
    if (target.id !== currentSectionId) {
      return {
        nextSection: target.id,
        entryX: Math.max(target.bounds.minX + 1.2, Math.min(target.bounds.maxX - 1.2, x)),
        entryZ: Math.max(target.bounds.minZ + step, z + step * 0.5),
      };
    }
  }

  return null;
}
