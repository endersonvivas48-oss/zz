import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { SpecialHexRune, UnitData } from './types';
import { useViewportMetrics } from './utils';

export type BattleCameraMode = 'TACTICAL' | 'ISOMETRIC' | 'CINEMATIC';

export interface CombatCameraState {
  battleCameraMode: BattleCameraMode;
  boardRotation: number;
  manualHideHealthBars: boolean;
}

export interface CombatCameraActions {
  setBattleCameraMode: React.Dispatch<React.SetStateAction<BattleCameraMode>>;
  setBoardRotation: React.Dispatch<React.SetStateAction<number>>;
  setManualHideHealthBars: React.Dispatch<React.SetStateAction<boolean>>;
  rotateLeft: () => void;
  rotateRight: () => void;
  resetRotation: () => void;
  cycleCameraMode: () => void;
  toggleHealthBars: () => void;
}

export interface CombatHoverState {
  hoveredUnit: UnitData | null;
  hoveredSpecialRune: SpecialHexRune | null;
}

export interface CombatHoverActions {
  setHoveredUnit: React.Dispatch<React.SetStateAction<UnitData | null>>;
  setHoveredSpecialRune: React.Dispatch<React.SetStateAction<SpecialHexRune | null>>;
}

const CombatCameraStateContext: React.Context<CombatCameraState> =
  createContext<CombatCameraState>({
    battleCameraMode: 'TACTICAL',
    boardRotation: 0,
    manualHideHealthBars: false,
  });

const CombatCameraActionsContext: React.Context<CombatCameraActions | null> =
  createContext<CombatCameraActions | null>(null);

const CombatHoverStateContext: React.Context<CombatHoverState> = createContext<CombatHoverState>({
  hoveredUnit: null,
  hoveredSpecialRune: null,
});

const CombatHoverActionsContext: React.Context<CombatHoverActions | null> =
  createContext<CombatHoverActions | null>(null);

export const CombatUiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [battleCameraMode, setBattleCameraMode] = useState<BattleCameraMode>('TACTICAL');
  const [boardRotation, setBoardRotation] = useState<number>(0);
  const [manualHideHealthBars, setManualHideHealthBars] = useState<boolean>(false);

  const [hoveredUnit, setHoveredUnit] = useState<UnitData | null>(null);
  const [hoveredSpecialRune, setHoveredSpecialRune] = useState<SpecialHexRune | null>(null);

  const rotateLeft = useCallback(() => {
    setBoardRotation((prev) => prev - Math.PI / 3);
  }, []);

  const rotateRight = useCallback(() => {
    setBoardRotation((prev) => prev + Math.PI / 3);
  }, []);

  const resetRotation = useCallback(() => {
    setBoardRotation(0);
  }, []);

  const cycleCameraMode = useCallback(() => {
    setBattleCameraMode((prev) =>
      prev === 'TACTICAL' ? 'ISOMETRIC' : prev === 'ISOMETRIC' ? 'CINEMATIC' : 'TACTICAL'
    );
  }, []);

  const toggleHealthBars = useCallback(() => {
    setManualHideHealthBars((prev) => !prev);
  }, []);

  const cameraState = useMemo(
    () => ({ battleCameraMode, boardRotation, manualHideHealthBars }),
    [battleCameraMode, boardRotation, manualHideHealthBars]
  );

  const cameraActions = useMemo<CombatCameraActions>(
    () => ({
      setBattleCameraMode,
      setBoardRotation,
      setManualHideHealthBars,
      rotateLeft,
      rotateRight,
      resetRotation,
      cycleCameraMode,
      toggleHealthBars,
    }),
    [rotateLeft, rotateRight, resetRotation, cycleCameraMode, toggleHealthBars]
  );

  const hoverState = useMemo(
    () => ({ hoveredUnit, hoveredSpecialRune }),
    [hoveredUnit, hoveredSpecialRune]
  );

  const hoverActions = useMemo<CombatHoverActions>(
    () => ({ setHoveredUnit, setHoveredSpecialRune }),
    []
  );

  return (
    <CombatCameraActionsContext.Provider value={cameraActions}>
      <CombatCameraStateContext.Provider value={cameraState}>
        <CombatHoverActionsContext.Provider value={hoverActions}>
          <CombatHoverStateContext.Provider value={hoverState}>
            {children}
          </CombatHoverStateContext.Provider>
        </CombatHoverActionsContext.Provider>
      </CombatCameraStateContext.Provider>
    </CombatCameraActionsContext.Provider>
  );
};

export function useCombatCameraState(): CombatCameraState {
  return useContext(CombatCameraStateContext) as CombatCameraState;
}

export function useCombatCameraActions(): CombatCameraActions | null {
  return useContext(CombatCameraActionsContext) as CombatCameraActions | null;
}

export function useCombatHoverState(): CombatHoverState {
  return useContext(CombatHoverStateContext) as CombatHoverState;
}

export function useCombatHoverActions(): CombatHoverActions | null {
  return useContext(CombatHoverActionsContext) as CombatHoverActions | null;
}

export const COMMAND_WHEEL_BASE_W = 248;
export const COMMAND_WHEEL_BASE_H = 198;

export interface CombatHudLayoutMetrics {
  vw: number;
  vh: number;
  isCompactHud: boolean;
  topSafePx: number;
  bottomBarHeight: number;
  wheelScale: number;
  wheelLeftPx: number;
  wheelBottomPx: number;
  wheelVisualWidth: number;
  wheelVisualHeight: number;
  partyPortraitW: number;
  partyPortraitH: number;
  partyBarW: number;
  partyGapPx: number;
  partyShowName: boolean;
  partyRightPadPx: number;
  rightRailWidth: number;
  inspectRightPx: number;
  inspectWidth: number;
  inspectImgHeight: number;
  corridorLeftPx: number;
  corridorRightPx: number;
  corridorWidth: number;
}

export function computeCombatHudLayout(
  vw: number,
  vh: number,
  partyCount: number
): CombatHudLayoutMetrics {
  const safeW = Math.max(320, vw || 1280);
  const safeH = Math.max(260, vh || 720);
  const isCompactHud = safeW < 820 || safeH < 480;

  const topSafePx = safeH < 430 || safeW < 700 ? 48 : safeH < 560 ? 54 : 62;
  const bottomBarHeight = safeH < 430 || safeW < 700 ? 28 : 34;

  const usableH = Math.max(150, safeH - topSafePx - bottomBarHeight);
  const widthWheelScale = (safeW * 0.28) / COMMAND_WHEEL_BASE_W;
  const heightWheelScale = (usableH * 0.54) / COMMAND_WHEEL_BASE_H;
  const wheelScale = Math.min(1.06, Math.max(0.56, Math.min(widthWheelScale, heightWheelScale)));

  const wheelLeftPx = safeW < 640 ? 4 : 12;
  const wheelBottomPx = bottomBarHeight + (safeH < 430 ? 4 : 8);
  const wheelVisualWidth = Math.round(COMMAND_WHEEL_BASE_W * wheelScale);
  const wheelVisualHeight = Math.round(COMMAND_WHEEL_BASE_H * wheelScale);

  const count = Math.max(1, partyCount);
  const partyGapPx = count >= 5 || usableH < 270 ? 5 : usableH < 390 ? 7 : 10;
  const maxCardHeightFromStack = Math.floor((usableH - (count - 1) * partyGapPx - 8) / count);
  const targetPortraitH =
    safeH < 390 || safeW < 640 ? 42 : safeH < 520 || safeW < 920 ? 50 : 62;
  const partyPortraitH = Math.max(30, Math.min(64, Math.min(targetPortraitH, maxCardHeightFromStack)));
  const partyPortraitW = Math.round(partyPortraitH * 1.24);
  const partyBarW =
    safeW < 480 ? 44 : safeW < 680 ? 60 : safeW < 960 ? 76 : 102;
  const partyShowName = safeW >= 620 && partyPortraitH >= 40;
  const partyRightPadPx = safeW < 640 ? 6 : 12;
  const rightRailWidth = partyBarW + 8 + partyPortraitW + partyRightPadPx;

  const inspectRightPx = rightRailWidth + (safeW < 680 ? 6 : 12);
  const maxNonOverlappingW = Math.max(
    132,
    Math.floor(safeW - wheelLeftPx - wheelVisualWidth - inspectRightPx - 20)
  );
  const inspectWidth = Math.min(
    228,
    Math.max(134, Math.min(Math.round(safeW * 0.25), maxNonOverlappingW))
  );
  const inspectImgHeight =
    safeH < 370 ? 46 : safeH < 460 ? 58 : safeH < 600 ? 74 : 92;

  const corridorLeftPx = wheelLeftPx + wheelVisualWidth + 12;
  const corridorRightPx = rightRailWidth + 10;
  const corridorWidth = Math.max(0, safeW - corridorLeftPx - corridorRightPx);

  return {
    vw: safeW,
    vh: safeH,
    isCompactHud,
    topSafePx,
    bottomBarHeight,
    wheelScale,
    wheelLeftPx,
    wheelBottomPx,
    wheelVisualWidth,
    wheelVisualHeight,
    partyPortraitW,
    partyPortraitH,
    partyBarW,
    partyGapPx,
    partyShowName,
    partyRightPadPx,
    rightRailWidth,
    inspectRightPx,
    inspectWidth,
    inspectImgHeight,
    corridorLeftPx,
    corridorRightPx,
    corridorWidth,
  };
}

export function useCombatHudLayout(partyCount: number): CombatHudLayoutMetrics {
  const { width, height } = useViewportMetrics();
  return useMemo(
    () => computeCombatHudLayout(width, height, partyCount),
    [width, height, partyCount]
  );
}
