import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  useIsMobile,
  gameAudio,
  GameState,
} from './utils';
import { getConfig } from './constants';
import { usePlayground, usePlaygroundGameLifecycle } from './utils/usePlayground';
import MelancholicMusicPlayer from './MelancholicMusicPlayer';
import { HEX_MAP } from './hexGrid';
import {
  disposeCombatBoardAsset,
  disposeCombatTransientResources,
  isCombatEnvironmentLoadSettled,
} from './Game';
import { disposeCityTextures } from './cityTextures';
import { disposeCharacterSpriteResources } from './spriteCharacterRenderer';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { ResidentialHouseData, getHouseSafeExitPos } from './MedievalHouse';
import { TavernDialogueData } from './TavernInterior';
import { ShopDialogueData } from './ShopInterior';
import { WorkshopDialogueData } from './WorkshopInterior';
import { ColiseumDialogueData } from './ColiseumInterior';
import { HouseTutorialLesson } from './houseTutorialsData';
import { OrbThumbnail } from './OrbThumbnail';
import { ShopView } from './ShopView';
import { CodexView } from './CodexView';
import { GrimoireView } from './GrimoireView';
import { ColiseumDifficultyModal } from './ColiseumDifficultyModal';
import { ColiseumView } from './ColiseumView';
import { WorkshopView } from './WorkshopView';
import { ForgeView } from './ForgeView';
import { CampaignSelectorModal } from './CampaignSelectorModal';
import { CampaignLoadingScreen } from './CampaignLoadingScreen';
import { isCityEnvironmentLoadSettled, disposeUnusedCityAssets } from './cityEnvironmentPreloader';
import { CombatPreloaderScreen } from './CombatPreloaderScreen';
import { createInitialMasters } from './useCombatController';
import { CombatArenaView } from './CombatArenaView';
import { CampaignHubView } from './CampaignHubView';
import { TitleView } from './TitleView';
import { GoldCoinIcon } from './GoldCoinIcon';
import {
  UnitData,
  FloatingText,
  SpellVFX,
  ColiseumDifficulty,
  SpecialHexRune,
  BattleRewardModalData,
  BattleCombatStats,
  CityDialogueData,
  AchievementProgression,
} from './types';
import {
  AlleyOpponent,
  TournamentContender,
  GladiatorDuelHandicap,
} from './campaignData';
import { Achievement } from './TrophyModal';
import { GladiatorDuelModal } from './GladiatorDuelModal';
import { MasterPieceModal } from './MasterPieceModal';
import { LevelUpChoiceModal } from './LevelUpChoiceModal';
import { NewCampaignModal } from './NewCampaignModal';
import { DiskCacheModal } from './DiskCacheModal';
import { UniversalAssetCache } from './UniversalAssetCache';
import { ErrorBoundary } from './ErrorBoundary';
import { useTacticalBattleState } from './tacticalStateModules';
import { INITIAL_TIERED_ACHIEVEMENTS } from './AchievementsModal';
import { AchievementsManager } from './AchievementsManager';
import { TavernInteriorView } from './TavernInteriorView';
import { ShopInteriorView } from './ShopInteriorView';
import { WorkshopInteriorView } from './WorkshopInteriorView';
import { HouseInteriorView } from './HouseInteriorView';
import { BattleEndOverlays } from './BattleEndOverlays';
import { CityExplorationView } from './CityExplorationView';
import { ConfirmationModals } from './ConfirmationModals';
import { SecondaryModals, InspectedCreatureData } from './SecondaryModals';
import { CampaignProgressData } from './playerPersistenceStore';
import {
  CATALOG_CREATURES_J1,
  CATALOG_GRIMOIRE_SPELLS,
  CATALOG_ELEMENT_ORBS,
  calculateCreatureStats,
  RARIDADES,
} from './gameCatalogData';
import { EmergentGladiatorBark } from './useCombatResolution';
import { evaluateSovereignUnlocks } from './sovereignPassives';
import {
  MUTUAL_ACHIEVEMENT_LINKS,
  evaluateClassicAchievements,
  evaluateTieredAchievements,
  ClassicAchievementSnapshot,
  TieredAchievementSnapshot,
} from './achievementEvaluator';
import { GameMenuModal } from './GameMenuModal';
import { StatsModal } from './StatsModal';
import {
  getTodayDateKey,
  getOrRotateDailyContracts,
  MASTER_CONTRACTS_POOL,
} from './dailyContractSystem';
import {
  MAIN_RAW_BASE,
  MAIN_CDN_BASE,
  FullscreenCodexBackground,
  FullscreenLibroBackground,
  FullscreenShopBackground,
  FullscreenGameLogo,
  FullscreenWorkshopBackground,
  FullscreenForgeBackground,
  FullscreenMenuBackground,
  buildCampaignLoadingMeta,
} from './ScreenBackgrounds';
import { useAppDisplayControls } from './useAppDisplayControls';
import {
  useCampaignPersistence,
  createInitialForgeInventory,
  createDefaultDeckPresets,
  createInitialCampaignRng,
  createInitialCampaignsProgress,
  generateNewCampaignDeck,
  CampaignExecutionStatus,
} from './useCampaignPersistence';
import { useDiceAndSummoning, BankedCrestItem } from './useDiceAndSummoning';
import {
  AppScreen,
  INITIAL_BATTLE_COMBAT_STATS,
  INITIAL_CLASSIC_ACHIEVEMENTS,
} from './classicAchievementsData';
import { CityExplorationHud } from './CityExplorationHud';
import {
  PortraitOrientationOverlay,
  SplashScreenOverlay,
  AscendedCutsceneOverlay,
  DevTestingPanel,
  GlobalBattleToastSlot,
} from './AppOverlaysAndNotifications';
import { BattleFeedbackProvider } from './BattleFeedbackContext';
import { useStableCallback } from './useStableCallback';
import { useGameAudioAndClock } from './useGameAudioAndClock';
import { useAppKeyboardShortcuts } from './useAppKeyboardShortcuts';
import {
  useCombatFlow,
  getTournamentRosterForCampaign,
} from './useCombatFlow';

if (typeof window !== 'undefined' && window.parent) {
  try {
    window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
  } catch (_) {}
}

export type { BattleRewardModalData } from './types';

export default function App() {
  return (
    <BattleFeedbackProvider>
      <AppContent />
    </BattleFeedbackProvider>
  );
}

function AppContent() {
  const [isTopHudVisible, setIsTopHudVisible] = useState<boolean>(true);
  const [descFontSize, setDescFontSize] = useState<number>(12);
  const { sdk } = usePlayground();
  const isMobile = useIsMobile();
  const isAppMountedRef = useRef(true);

  const { isPortrait, isFullscreen, requestAppFullscreen, toggleAppFullscreen } =
    useAppDisplayControls(isMobile, isAppMountedRef);

  const [currentScreen, setCurrentScreen] = useState<AppScreen>('SPLASH');
  const currentScreenRef = useRef(currentScreen);
  currentScreenRef.current = currentScreen;

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: 0,
    level: 1,
  });
  const gameStatusRef = useRef<GameState['status']>(gameState.status);
  gameStatusRef.current = gameState.status;
  const victoryHandledRef = useRef<boolean>(false);
  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      if (!hasAutoplayed.current) {
        hasAutoplayed.current = true;
        setCurrentScreen('CITY_EXPLORATION');
        setGameState((prev) => ({ ...prev, status: 'PLAYING', score: 0, level: 1 }));
      }
      if (sdk && typeof sdk.startGame === 'function') {
        try {
          sdk.startGame();
        } catch (_) {}
      }
      try {
        window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
      } catch (_) {}
    }
  }, [sdk]);

  const prevScreenRef = useRef(currentScreen);
  useEffect(() => {
    const prevScreen = prevScreenRef.current;
    if (prevScreen !== currentScreen) {
      const isMobileClient = isMobileOptimizationTarget();

      if (prevScreen === 'COMBAT' && currentScreen !== 'COMBAT') {
        disposeCombatTransientResources({ disposeBoardGlb: isMobileClient });
      }
      if (prevScreen === 'CITY_EXPLORATION' && currentScreen !== 'CITY_EXPLORATION') {
        disposeCityTextures();
      }
      if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
        UniversalAssetCache.releaseMemory();
        disposeCityTextures();
        disposeCharacterSpriteResources();
        disposeUnusedCityAssets(true);
        disposeCombatTransientResources({ disposeBoardGlb: true });
        disposeCombatBoardAsset(true);
        setIsCityModelsReady(false);
        setIsCitySceneReady(false);
        setIsCombatBoardReady(false);
      }
      prevScreenRef.current = currentScreen;
    }
  }, [currentScreen]);

  // Estados elevados para Interiores 3D y tutoriales
  const [tavernActiveDialogue, setTavernActiveDialogue] = useState<TavernDialogueData | null>(null);
  const [isTavernContractBoardOpen, setIsTavernContractBoardOpen] = useState(false);
  const [isHouseDialogueOpen, setIsHouseDialogueOpen] = useState(false);
  const [shopActiveDialogue, setShopActiveDialogue] = useState<ShopDialogueData | null>(null);
  const [workshopActiveDialogue, setWorkshopActiveDialogue] =
    useState<WorkshopDialogueData | null>(null);
  const [coliseumActiveDialogue, setColiseumActiveDialogue] =
    useState<ColiseumDialogueData | null>(null);
  const [currentVisitedHouse, setCurrentVisitedHouse] = useState<ResidentialHouseData | null>(null);
  const [tutorialCompletionModal, setTutorialCompletionModal] = useState<{
    lessonTitle: string;
    residentName: string;
    residentTopic: string;
    residentColor: string;
    residentIcon: string;
    totalCompleted: number;
    exitPos: [number, number, number] | null;
  } | null>(null);

  const isTutorialBattleActiveRef = useRef<boolean>(false);
  const [activeHouseTutorial, setActiveHouseTutorial] = useState<HouseTutorialLesson | null>(null);
  const activeHouseTutorialRef = useRef<HouseTutorialLesson | null>(null);
  activeHouseTutorialRef.current = activeHouseTutorial;
  const [tutorialCurrentStep, setTutorialCurrentStep] = useState<number>(1);
  const tutorialSavedEquippedSpellsRef = useRef<string[] | null>(null);

  const {
    setCombatLog,
    triggerHapticFeedback,
    triggerBattleMessage,
    setIsActionLocked: setTacticalActionLock,
    setIsAnimating: setCombatAnimating,
  } = useTacticalBattleState();

  const [isCombatActionLocked, setIsCombatActionLocked] = useState<boolean>(false);
  const isCombatActionLockedRef = useRef<boolean>(false);
  const setCombatLock = useCallback(
    (locked: boolean) => {
      isCombatActionLockedRef.current = locked;
      setIsCombatActionLocked(locked);
      setTacticalActionLock(locked);
      setCombatAnimating(locked);
    },
    [setTacticalActionLock, setCombatAnimating]
  );

  // Estado de unidades, fichas y maná
  const [units, setUnits] = useState<UnitData[]>(() => createInitialMasters());
  const unitsRef = useRef<UnitData[]>(createInitialMasters());
  unitsRef.current = units;
  const playerKingTookDamageRef = useRef<boolean>(false);

  const updateUnitsSync = useCallback(
    (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])): UnitData[] => {
      const prevPlayerKing = unitsRef.current.find((u) => u.dueño === 1 && u.esMaestra);
      const nextUnits = typeof updater === 'function' ? updater(unitsRef.current) : updater;
      const nextPlayerKing = nextUnits.find((u) => u.dueño === 1 && u.esMaestra);
      if (prevPlayerKing && nextPlayerKing && nextPlayerKing.hpActual < prevPlayerKing.hpActual) {
        playerKingTookDamageRef.current = true;
      }
      unitsRef.current = nextUnits;
      setUnits(nextUnits);
      return nextUnits;
    },
    []
  );

  const [fichas, setFichas] = useState<{ J1: Record<number, number>; J2: Record<number, number> }>({
    J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
  });
  const fichasRef = useRef(fichas);
  fichasRef.current = fichas;
  const [mana, setMana] = useState({ J1: 0, J2: 0 });
  const manaRef = useRef(mana);
  manaRef.current = mana;

  const updateManaSync = useCallback(
    (
      updater:
        | { J1: number; J2: number }
        | ((prev: { J1: number; J2: number }) => { J1: number; J2: number })
    ): { J1: number; J2: number } => {
      const nextMana = typeof updater === 'function' ? updater(manaRef.current) : updater;
      manaRef.current = nextMana;
      setMana(nextMana);
      return nextMana;
    },
    []
  );

  const [jugadorActivo, setJugadorActivo] = useState<1 | 2>(1);
  const jugadorActivoRef = useRef<1 | 2>(1);
  jugadorActivoRef.current = jugadorActivo;
  const isAiRunningRef = useRef(false);

  // Modos Coliseo / Torneo activos
  const [isSurvivalMode, setIsSurvivalMode] = useState<boolean>(false);
  const isSurvivalModeRef = useRef<boolean>(isSurvivalMode);
  isSurvivalModeRef.current = isSurvivalMode;
  const [survivalOriginScreen, setSurvivalOriginScreen] = useState<
    'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR'
  >('COLISEUM_INTERIOR');
  const combatOriginScreenRef = useRef<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'COLISEUM_INTERIOR'>(
    'CAMPAIGN_HUB'
  );
  const [survivalDifficulty, setSurvivalDifficulty] = useState<ColiseumDifficulty>('NORMAL');
  const survivalDifficultyRef = useRef<ColiseumDifficulty>(survivalDifficulty);
  survivalDifficultyRef.current = survivalDifficulty;
  const lastPlayedSurvivalDifficultyRef = useRef<ColiseumDifficulty>('NORMAL');
  const [survivalWave, setSurvivalWave] = useState<number>(1);
  const survivalWaveRef = useRef<number>(survivalWave);
  survivalWaveRef.current = survivalWave;

  const [isGladiatorDuelMode, setIsGladiatorDuelMode] = useState<boolean>(false);
  const [gladiatorDuelRival, setGladiatorDuelRival] = useState<TournamentContender | null>(null);
  const [gladiatorDuelHandicap, setGladiatorDuelHandicap] =
    useState<GladiatorDuelHandicap>('NORMAL');
  const [justCrownedChampion, setJustCrownedChampion] = useState(false);
  const [activeTournamentContender, setActiveTournamentContender] =
    useState<TournamentContender | null>(null);
  const [pendingTournamentContender, setPendingTournamentContender] =
    useState<TournamentContender | null>(null);
  const [activeAlleyOpponent, setActiveAlleyOpponent] = useState<AlleyOpponent | null>(null);
  const activeAlleyOpponentRef = useRef<AlleyOpponent | null>(null);
  activeAlleyOpponentRef.current = activeAlleyOpponent;

  // Logros clásicos y escalonados
  const [achievements, setAchievementsInternal] =
    useState<Achievement[]>(INITIAL_CLASSIC_ACHIEVEMENTS);
  const setAchievements: React.Dispatch<React.SetStateAction<Achievement[]>> = useCallback(
    (action) => {
      if (isTutorialBattleActiveRef.current) {
        setAchievementsInternal((prev) => {
          const nextList = typeof action === 'function' ? action(prev) : action;
          return nextList.map((a) => {
            if (a.id === 'ach_all_tutorials') return a;
            const prevAch = prev.find((p) => p.id === a.id);
            return prevAch || a;
          });
        });
        return;
      }
      setAchievementsInternal(action);
    },
    []
  );

  const [tieredAchievements, setTieredAchievements] = useState<AchievementProgression[]>(
    INITIAL_TIERED_ACHIEVEMENTS
  );
  const tieredAchievementsRef = useRef<AchievementProgression[]>(tieredAchievements);
  tieredAchievementsRef.current = tieredAchievements;
  const claimingTierKeysRef = useRef<Set<string>>(new Set());
  const claimingTrophyIdsRef = useRef<Set<string>>(new Set());

  const persistence = useCampaignPersistence({
    isAppMountedRef,
    currentScreenRef,
    isTutorialBattleActiveRef,
    tutorialSavedEquippedSpellsRef,
    achievements,
    setAchievements,
    setAchievementsInternal,
    tieredAchievements,
    setTieredAchievements,
    tieredAchievementsRef,
    claimingTierKeysRef,
    claimingTrophyIdsRef,
    units,
    unitsRef,
    fichas,
    setFichas,
    manaRef,
    isSurvivalMode,
    setIsSurvivalMode,
    survivalWave,
    survivalDifficulty,
    lastPlayedSurvivalDifficultyRef,
    isGladiatorDuelMode,
    setIsGladiatorDuelMode,
    setGladiatorDuelRival,
    setPendingTournamentContender,
    activeTournamentContender,
    activeAlleyOpponent,
    activeHouseTutorial,
    currentScreen,
    justCrownedChampion,
    triggerBattleMessage,
    triggerHapticFeedback,
    onNavigateScreen: (screen) => setCurrentScreen(screen),
  });

  const {
    forgeInventory,
    setForgeInventory,
    forgeInventoryRef,
    activeDeckPresetIndex,
    setActiveDeckPresetIndex,
    deckPresets,
    setDeckPresets,
    playerDeck,
    setPlayerDeck,
    playerDeckRef,
    orbBank,
    setOrbBank,
    orbBankRef,
    unlockedSpells,
    setUnlockedSpells,
    unlockedSpellsRef,
    maxSpellSlots,
    setMaxSpellSlots,
    maxSpellSlotsRef,
    equippedSpells,
    setEquippedSpells,
    forgeMasteryLevel,
    setForgeMasteryLevel,
    forgeMasteryLevelRef,
    forgeMasteryExp,
    setForgeMasteryExp,
    forgeTotalAttempts,
    setForgeTotalAttempts,
    forgeTotalSuccesses,
    setForgeTotalSuccesses,
    playerName,
    setPlayerName,
    playerGold,
    setPlayerGold,
    playerExp,
    setPlayerExp,
    playerLevel,
    setPlayerLevel,
    maxPlayerHp,
    setMaxPlayerHp,
    masterAtkBonus,
    setMasterAtkBonus,
    masterStartingManaBonus,
    setMasterStartingManaBonus,
    masterShieldChargeLevel,
    setMasterShieldChargeLevel,
    masterCustomization,
    setMasterCustomization,
    masterCustomizationRef,
    activeCampaignIndex,
    setActiveCampaignIndex,
    selectedCampaignIndex,
    setSelectedCampaignIndex,
    unlockedCampaigns,
    setUnlockedCampaigns,
    unlockedCampaignsRef,
    campaignsProgress,
    setCampaignsProgress,
    campaignsProgressRef,
    campaignRngRef,
    nextCampaignRandom,
    rollDieWithCampaignRng,
    syncCampaignRngToProgress,
    campaignPhase,
    setCampaignPhase,
    alleyCurrentFight,
    setAlleyCurrentFight,
    tournamentRound,
    setTournamentRound,
    defeatedAlleyOpponents,
    setDefeatedAlleyOpponents,
    defeatedAlleyOpponentsRef,
    defeatedTournamentContenders,
    setDefeatedTournamentContenders,
    campaign1LossCount,
    setCampaign1LossCount,
    tournamentSavedSnapshot,
    setTournamentSavedSnapshot,
    statsWon,
    setStatsWon,
    statsWonRef,
    statsCampaignLosses,
    setStatsCampaignLosses,
    statsColiseumLosses,
    setStatsColiseumLosses,
    statsMinionsSummoned,
    setStatsMinionsSummoned,
    statsTitansAwakened,
    setStatsTitansAwakened,
    survivalHighScore,
    setSurvivalHighScore,
    survivalHighScoreRef,
    survivalHighScoresByDifficulty,
    setSurvivalHighScoresByDifficulty,
    survivalHighScoresByDifficultyRef,
    completedHouseTutorials,
    setCompletedHouseTutorials,
    completedHouseTutorialsRef,
    dailyContracts,
    dailyContractsRef,
    dailyContractsDateRef,
    setDailyContracts,
    setDailyContractsInternal,
    syncDailyContractsForToday,
    levelUpChoiceModal,
    setLevelUpChoiceModal,
    pendingLevelUpQueue,
    setPendingLevelUpQueue,
    applyHeroExpAndComputeLevelUps,
    enqueueLevelUps,
    advanceLevelUpModal,
    hasStartedAnyCampaign,
    setHasStartedAnyCampaign,
    hasSavedGame,
    setHasSavedGame,
    hasEnteredCampaignSession,
    setHasEnteredCampaignSession,
    loadProgressEpochRef,
    checkHasActualSavedGame,
    showSaveConfirmModal,
    setShowSaveConfirmModal,
    saveCurrentDeckToPreset,
    loadDeckFromPreset,
    fuseDice,
    isUnresolvedTournament,
    isSaveBlockedByTournament,
    saveProgress,
    executeSaveGame,
    loadSavedProgress,
  } = persistence;

  const restoreTutorialEquippedSpells = useCallback(() => {
    if (tutorialSavedEquippedSpellsRef.current !== null) {
      const savedSpells = tutorialSavedEquippedSpellsRef.current;
      tutorialSavedEquippedSpellsRef.current = null;
      setEquippedSpells(savedSpells);
    }
  }, [setEquippedSpells]);

  // Estados de navegación y modales globales
  const [previousScreenBeforeShop, setPreviousScreenBeforeShop] = useState<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'SHOP_INTERIOR' | 'SPELLBOOK'
  >('CAMPAIGN_HUB');
  const [previousScreenBeforeWorkshop, setPreviousScreenBeforeWorkshop] = useState<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'WORKSHOP_INTERIOR'
  >('CAMPAIGN_HUB');
  const [previousScreenBeforeSpellbook, setPreviousScreenBeforeSpellbook] = useState<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'TAVERN_INTERIOR'
  >('CAMPAIGN_HUB');
  const [previousScreenBeforeForge, setPreviousScreenBeforeForge] = useState<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'WORKSHOP_INTERIOR'
  >('CAMPAIGN_HUB');
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isCampaignSelectorOpen, setIsCampaignSelectorOpen] = useState(false);
  const [isCampaignLoadingActive, setIsCampaignLoadingActive] = useState(false);
  const [isCityModelsReady, setIsCityModelsReady] = useState<boolean>(() =>
    isCityEnvironmentLoadSettled()
  );
  const [isCitySceneReady, setIsCitySceneReady] = useState(false);
  const [loadingCampaignMeta, setLoadingCampaignMeta] = useState<{
    num: number;
    title: string;
    accent: string;
    bgUrl?: string;
  } | null>(null);

  const [isCombatLoadingActive, setIsCombatLoadingActive] = useState(false);
  const [isCombatBoardReady, setIsCombatBoardReady] = useState<boolean>(() =>
    isCombatEnvironmentLoadSettled()
  );
  const [combatLoadingMeta, setCombatLoadingMeta] = useState<{
    title: string;
    subtitle: string;
    accent: string;
    bgUrl?: string;
    bgCandidates?: string[];
  } | null>(null);

  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);
  const [showReturnTitleConfirmModal, setShowReturnTitleConfirmModal] = useState(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [lockedCampaignAlertModal, setLockedCampaignAlertModal] = useState<{
    campaignTitle: string;
    description: string;
    requirement: string;
    accentColor: string;
  } | null>(null);
  const [isCodexOpen, setIsCodexOpen] = useState(false);
  const [titleSelectedIndex, setTitleSelectedIndex] = useState(0);
  const [inspectedCreature, setInspectedCreature] = useState<InspectedCreatureData | null>(null);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState<number>(0.15);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const showNameModalRef = useRef(showNameModal);
  showNameModalRef.current = showNameModal;
  const [nameInput, setNameInput] = useState('');
  const [secretCodeActivatedModal, setSecretCodeActivatedModal] = useState<boolean>(false);
  const [assignedSummary, setAssignedSummary] = useState<{
    name: string;
    hasEpic: boolean;
    hasLegendary: boolean;
    slots: number;
  } | null>(null);

  const [victoryAchievementModal, setVictoryAchievementModal] = useState<{
    campaignIndex: number;
    title: string;
    badge: string;
    goldReward: number;
    specialBonus: string;
  } | null>(null);
  const [pendingRewardModal, setPendingRewardModal] = useState<BattleRewardModalData | null>(null);
  const [lastVictoryGoldReward, setLastVictoryGoldReward] = useState<number | null>(null);
  const [lastVictoryExpReward, setLastVictoryExpReward] = useState<number | null>(null);
  const [isTrophyModalOpen, setIsTrophyModalOpen] = useState(false);
  const [trophyCategory, setTrophyCategory] = useState<
    'ALL' | 'CONTRACTS' | 'COMBAT' | 'CAMPAIGN' | 'FORGE' | 'SPELLS' | 'COLISEUM'
  >('ALL');
  const [isTieredModalOpen, setIsTieredModalOpen] = useState(false);
  const [isColiseumDifficultyModalOpen, setIsColiseumDifficultyModalOpen] =
    useState<boolean>(false);
  const [isMasterPieceModalOpen, setIsMasterPieceModalOpen] = useState<boolean>(false);
  const [isAssetDownloaderOpen, setIsAssetDownloaderOpen] = useState<boolean>(false);
  const [isGladiatorDuelModalOpen, setIsGladiatorDuelModalOpen] = useState<boolean>(false);
  const [lastPlayerMoveAction, setLastPlayerMoveAction] = useState<{
    unitId: string;
    fromHex: number;
    toHex: number;
  } | null>(null);
  const [deckIncompleteModal, setDeckIncompleteModal] = useState<{
    count: number;
    needed: number;
    destinationName: string;
  } | null>(null);
  const [deckFullModal, setDeckFullModal] = useState<boolean>(false);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const selectedUnitIdRef = useRef<string | null>(null);
  selectedUnitIdRef.current = selectedUnitId;
  const [cellMov, setCellMov] = useState<number[]>([]);
  const cellMovRef = useRef<number[]>([]);
  cellMovRef.current = cellMov;
  const [cellAtq, setCellAtq] = useState<number[]>([]);
  const cellAtqRef = useRef<number[]>([]);
  cellAtqRef.current = cellAtq;
  const [specialRunes, setSpecialRunes] = useState<SpecialHexRune[]>([]);
  const [hechizoEnEspera, setHechizoEnEspera] = useState<string | null>(null);
  const [battleCombatStats, setBattleCombatStats] = useState<BattleCombatStats>(
    INITIAL_BATTLE_COMBAT_STATS
  );
  const battleCombatStatsRef = useRef<BattleCombatStats>(INITIAL_BATTLE_COMBAT_STATS);

  const recordBattleCombatStat = useCallback((delta: Partial<BattleCombatStats>) => {
    const prev = battleCombatStatsRef.current;
    const next: BattleCombatStats = {
      damageDealt: prev.damageDealt + (delta.damageDealt || 0),
      minionsSummoned: prev.minionsSummoned + (delta.minionsSummoned || 0),
      spellsCast: prev.spellsCast + (delta.spellsCast || 0),
      enemiesDefeated: prev.enemiesDefeated + (delta.enemiesDefeated || 0),
      turnsPlayed: prev.turnsPlayed + (delta.turnsPlayed || 0),
    };
    battleCombatStatsRef.current = next;
    setBattleCombatStats(next);
  }, []);

  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [spellVFXList, setSpellVFXList] = useState<SpellVFX[]>([]);
  const [showRetireConfirm, setShowRetireConfirm] = useState(false);
  const [isStatsModalOpen, setIsStatsModalOpen] = useState<boolean>(false);
  const [showDefeatResultModal, setShowDefeatResultModal] = useState<boolean>(false);
  const [showDrawResultModal, setShowDrawResultModal] = useState<boolean>(false);
  const [showSecretUnlockModal, setShowSecretUnlockModal] = useState<boolean>(false);
  const [showColiseumUnlockedHub, setShowColiseumUnlockedHub] = useState<boolean>(false);
  const [cityCameraAngle, setCityCameraAngle] = useState<number>(0);
  const [cityZoomLevel, setCityZoomLevel] = useState<number>(1.0);
  const [emergentGladiatorBark, setEmergentGladiatorBark] =
    useState<EmergentGladiatorBark | null>(null);
  const hasTriggeredGladiatorBarkRef = useRef<boolean>(false);
  const [lastCityPlayerPos, setLastCityPlayerPos] = useState<[number, number, number]>([0, 0, 12]);
  const [activeCityDialogue, setActiveCityDialogue] = useState<CityDialogueData | null>(null);
  const pendingPostRewardCityExitRef = useRef<boolean>(false);
  const [currentOpponentId, setCurrentOpponentId] = useState<string>('default');
  const lastChallengedNpcCoordRef = useRef<[number, number, number] | null>(null);

  useEffect(() => {
    setGameState((prev) => (prev.level === playerLevel ? prev : { ...prev, level: playerLevel }));
  }, [playerLevel]);

  useEffect(() => {
    if (
      !levelUpChoiceModal &&
      pendingPostRewardCityExitRef.current &&
      !pendingRewardModal &&
      !showColiseumUnlockedHub &&
      !victoryAchievementModal
    ) {
      pendingPostRewardCityExitRef.current = false;
      setLastVictoryGoldReward(null);
      setLastVictoryExpReward(null);
      setCurrentScreen('CITY_EXPLORATION');
      setGameState((prev) => ({ ...prev, status: 'START' }));
    }
  }, [
    levelUpChoiceModal,
    pendingRewardModal,
    showColiseumUnlockedHub,
    victoryAchievementModal,
  ]);

  const aiTimeoutsRef = useRef<number[]>([]);
  const clearAiTimeouts = useCallback(() => {
    aiTimeoutsRef.current.forEach((t) => clearTimeout(t));
    aiTimeoutsRef.current = [];
    isAiRunningRef.current = false;
  }, []);

  const combatFxTimeoutsRef = useRef<number[]>([]);
  const clearCombatFxTimeouts = useCallback(() => {
    combatFxTimeoutsRef.current.forEach((t) => clearTimeout(t));
    combatFxTimeoutsRef.current = [];
  }, []);

  const scheduleCombatFxTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      combatFxTimeoutsRef.current = combatFxTimeoutsRef.current.filter((t) => t !== id);
      if (!isAppMountedRef.current) return;
      fn();
    }, delayMs);
    combatFxTimeoutsRef.current.push(id);
  }, []);

  const floatingSpawnTrackerRef = useRef<Map<number, { count: number; lastAt: number }>>(new Map());
  const spawnFloatingText = useCallback(
    (text: string, hexId: number, color = '#f87171') => {
      const coord = HEX_MAP[hexId];
      if (!coord) return;
      const now = Date.now();
      const prevTrack = floatingSpawnTrackerRef.current.get(hexId);
      const slot = prevTrack && now - prevTrack.lastAt < 750 ? prevTrack.count + 1 : 0;
      floatingSpawnTrackerRef.current.set(hexId, { count: slot, lastAt: now });
      const stackLevel = slot % 5;
      const xOffset = stackLevel === 0 ? 0 : stackLevel % 2 === 1 ? 0.32 : -0.32;
      const yOffset = stackLevel * 0.56;
      const item: FloatingText = {
        id: Math.random().toString(),
        text,
        color,
        position: [coord.worldX + xOffset, 1.8 + yOffset, coord.worldZ],
        life: 1.5,
      };
      setFloatingTexts((prev) => [...prev, item]);
      scheduleCombatFxTimeout(() => {
        setFloatingTexts((prev) => prev.filter((t) => t.id !== item.id));
      }, 1200);
    },
    [scheduleCombatFxTimeout]
  );

  const triggerSpellVFX = useCallback(
    (type: SpellVFX['type'], hexId: number, color = '#38bdf8') => {
      const c = HEX_MAP[hexId];
      if (!c) return;
      const vfx: SpellVFX = {
        id: Math.random().toString(),
        type,
        origin: [c.worldX, 0.1, c.worldZ],
        color,
        startTime: Date.now() / 1000,
      };
      setSpellVFXList((prev) => [...prev, vfx]);
      scheduleCombatFxTimeout(() => {
        setSpellVFXList((prev) => prev.filter((item) => item.id !== vfx.id));
      }, 900);
    },
    [scheduleCombatFxTimeout]
  );

  const statsTitansAwakenedRef = useRef<number>(statsTitansAwakened);
  statsTitansAwakenedRef.current = statsTitansAwakened;
  const achievementsRef = useRef<Achievement[]>(achievements);
  achievementsRef.current = achievements;

  const syncSovereignUnlocksNow = useCallback(
    (overrides?: {
      campaignsProgress?: Record<number, CampaignProgressData>;
      completedHouseTutorialsCount?: number;
      statsTitansAwakened?: number;
      survivalHighScore?: number;
      survivalHighScoresByDifficulty?: Record<ColiseumDifficulty, number>;
      unlockedSpellsCount?: number;
      hasUntouchableKingWin?: boolean;
      hasGladiatorDuelWin?: boolean;
    }) => {
      const currentCustom = masterCustomizationRef.current;
      const achUntouchable = achievementsRef.current.some(
        (a) => a.id === 'ach_untouchable_king' && (a.isUnlocked || a.isClaimed)
      );
      const res = evaluateSovereignUnlocks({
        campaignsProgress: overrides?.campaignsProgress ?? campaignsProgressRef.current,
        completedHouseTutorialsCount:
          overrides?.completedHouseTutorialsCount ?? completedHouseTutorialsRef.current.length,
        statsTitansAwakened: overrides?.statsTitansAwakened ?? statsTitansAwakenedRef.current,
        survivalHighScore: overrides?.survivalHighScore ?? survivalHighScoreRef.current,
        survivalHighScoresByDifficulty:
          overrides?.survivalHighScoresByDifficulty ?? survivalHighScoresByDifficultyRef.current,
        unlockedSpellsCount:
          overrides?.unlockedSpellsCount ?? unlockedSpellsRef.current.length,
        hasUntouchableKingWin: Boolean(overrides?.hasUntouchableKingWin || achUntouchable),
        hasGladiatorDuelWin: Boolean(overrides?.hasGladiatorDuelWin),
        existingUnlockedTitles: currentCustom.unlockedTitles || [],
        existingUnlockedHalos: currentCustom.unlockedHalos || [],
      });

      const prevTitles = currentCustom.unlockedTitles || [];
      const prevHalos = currentCustom.unlockedHalos || [];
      const sanitizedTitle =
        currentCustom.title && res.unlockedTitles.includes(currentCustom.title)
          ? currentCustom.title
          : '';
      const sanitizedHalo =
        currentCustom.avatarColor &&
        res.unlockedHalos.some(
          (h) => h.toLowerCase() === currentCustom.avatarColor.toLowerCase()
        )
          ? currentCustom.avatarColor
          : '';

      const listChanged =
        res.unlockedTitles.length !== prevTitles.length ||
        res.unlockedHalos.length !== prevHalos.length ||
        sanitizedTitle !== currentCustom.title ||
        sanitizedHalo !== currentCustom.avatarColor;

      if (!listChanged) return;

      const nextCustom = {
        ...currentCustom,
        title: sanitizedTitle,
        avatarColor: sanitizedHalo,
        unlockedTitles: res.unlockedTitles,
        unlockedHalos: res.unlockedHalos,
      };
      masterCustomizationRef.current = nextCustom;
      setMasterCustomization(nextCustom);

      if (res.newlyUnlockedTitles.length > 0 || res.newlyUnlockedHalos.length > 0) {
        const titleLabels = res.newlyUnlockedTitles.map((t) => `${t.icon} Título "${t.name}"`);
        const haloLabels = res.newlyUnlockedHalos.map((h) => `${h.icon} Aureola "${h.label}"`);
        const combined = [...titleLabels, ...haloLabels].join(' • ');
        scheduleCombatFxTimeout(() => {
          gameAudio.playPowerupChime();
          triggerBattleMessage(
            `👑 ¡NUEVO DESBLOQUEO EN FICHA MAESTRA! ${combined} (Equípalos en Menú > Ficha Maestra)`,
            '#fbbf24'
          );
        }, 900);
      }
    },
    [
      campaignsProgressRef,
      completedHouseTutorialsRef,
      masterCustomizationRef,
      scheduleCombatFxTimeout,
      setMasterCustomization,
      survivalHighScoreRef,
      survivalHighScoresByDifficultyRef,
      triggerBattleMessage,
      unlockedSpellsRef,
    ]
  );

  const syncAchievementsNow = useCallback(
    (
      classicOverrides?: Partial<ClassicAchievementSnapshot>,
      tieredOverrides?: Partial<TieredAchievementSnapshot>
    ) => {
      const liveUnits = unitsRef.current;
      const liveMinionsCount = liveUnits.filter((u) => u.dueño === 1 && !u.esMaestra).length;
      const liveBankedCount = Object.values(fichasRef.current.J1).reduce((acc, c) => acc + c, 0);
      const liveIsSurvival = isSurvivalModeRef.current;

      const classicSnapshot: ClassicAchievementSnapshot = {
        completedHouseTutorialsCount: completedHouseTutorialsRef.current.length,
        defeatedAlleyOpponentsCount: defeatedAlleyOpponentsRef.current.length,
        campaignsProgress: campaignsProgressRef.current,
        playerDeck: playerDeckRef.current,
        maxSpellSlots: maxSpellSlotsRef.current,
        unlockedSpells: unlockedSpellsRef.current,
        survivalHighScore: survivalHighScoreRef.current,
        survivalWave: survivalWaveRef.current,
        isSurvivalMode: liveIsSurvival,
        orbBank: orbBankRef.current,
        masterOrbs: masterCustomizationRef.current.attachedOrbs || [],
        forgeInventory: forgeInventoryRef.current,
        manaJ1: manaRef.current.J1,
        myMinionsCount: liveMinionsCount,
        totalBankedCount: liveBankedCount,
        isTutorialBattleActive: isTutorialBattleActiveRef.current,
        ...classicOverrides,
      };

      const tieredSnapshot: TieredAchievementSnapshot = {
        statsWon: statsWonRef.current,
        survivalHighScore: survivalHighScoreRef.current,
        survivalHighScoresByDifficulty: survivalHighScoresByDifficultyRef.current,
        survivalWave: survivalWaveRef.current,
        isSurvivalMode: liveIsSurvival,
        survivalDifficulty: liveIsSurvival
          ? survivalDifficultyRef.current
          : lastPlayedSurvivalDifficultyRef.current,
        campaignsProgress: campaignsProgressRef.current,
        unlockedSpells: unlockedSpellsRef.current,
        maxSpellSlots: maxSpellSlotsRef.current,
        playerDeck: playerDeckRef.current,
        forgeMasteryLevel: forgeMasteryLevelRef.current,
        ...tieredOverrides,
      };

      setAchievements((prev) => evaluateClassicAchievements(prev, classicSnapshot));
      setTieredAchievements((prev) => evaluateTieredAchievements(prev, tieredSnapshot));
    },
    [
      campaignsProgressRef,
      completedHouseTutorialsRef,
      defeatedAlleyOpponentsRef,
      forgeInventoryRef,
      forgeMasteryLevelRef,
      masterCustomizationRef,
      maxSpellSlotsRef,
      orbBankRef,
      playerDeckRef,
      setAchievements,
      setTieredAchievements,
      statsWonRef,
      survivalHighScoreRef,
      survivalHighScoresByDifficultyRef,
      unlockedSpellsRef,
    ]
  );

  useEffect(() => {
    if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
      return;
    }
    if (isTutorialBattleActiveRef.current) {
      syncSovereignUnlocksNow();
      return;
    }
    syncAchievementsNow();
    syncSovereignUnlocksNow();
  }, [
    currentScreen,
    completedHouseTutorials,
    defeatedAlleyOpponents,
    campaignsProgress,
    playerDeck,
    maxSpellSlots,
    unlockedSpells,
    survivalHighScore,
    survivalHighScoresByDifficulty,
    statsTitansAwakened,
    orbBank,
    masterCustomization,
    forgeInventory,
    statsWon,
    forgeMasteryLevel,
    fichas.J1,
    syncAchievementsNow,
    syncSovereignUnlocksNow,
  ]);

  const checkTutorialStepProgressionRef = useRef<(actionDone: any) => void>(() => {});

  const diceAndSummoning = useDiceAndSummoning({
    playerName,
    activeCampaignIndex,
    nextCampaignRandom,
    rollDieWithCampaignRng,
    playerDeck,
    playerDeckRef,
    units,
    unitsRef,
    fichas,
    setFichas,
    fichasRef,
    manaRef,
    updateManaSync,
    jugadorActivoRef,
    isCombatActionLockedRef,
    isAiRunningRef,
    setCombatLock,
    activeHouseTutorial,
    activeHouseTutorialRef,
    checkTutorialStepProgression: (action) => checkTutorialStepProgressionRef.current(action),
    syncAchievementsNow,
    triggerBattleMessage,
    triggerHapticFeedback,
    spawnFloatingText,
    currentScreen,
    gameStatus: gameState.status,
    showDefeatResultModal,
    showDrawResultModal,
    hasBlockingRewardModal: Boolean(
      pendingRewardModal || victoryAchievementModal || tutorialCompletionModal
    ),
  });

  const {
    setDrawPile,
    drawPileRef,
    setUsedPile,
    usedPileRef,
    aiDrawPile,
    setAiDrawPile,
    aiDrawPileRef,
    aiUsedPile,
    setAiUsedPile,
    aiUsedPileRef,
    dadosLanzados,
    setDadosLanzados,
    rollingDiceAnimation,
    resultadoDados,
    setResultadoDados,
    cellInv,
    setCellInv,
    cellInvRef,
    invocacionPendiente,
    setInvocacionPendiente,
    invocacionPendienteRef,
    nivelPendiente,
    nivelPendienteRef,
    setNivelPendiente,
    maestriaPendiente,
    maestriaPendienteRef,
    setMaestriaPendiente,
    modalEleccionDoble,
    setModalEleccionDoble,
    modalEleccionDobleRef,
    modalEscalera,
    setModalEscalera,
    modalEscaleraRef,
    modalLimiteCriaturas,
    setModalLimiteCriaturas,
    modalLimiteCriaturasRef,
    ascendedCutscene,
    setAscendedCutscene,
    registerAscendedCutsceneCloseCallback,
    setBankedCrestsJ1,
    bankedCrestsJ1Ref,
    aiBankedCrestsRef,
    selectBankedCrestModal,
    setSelectBankedCrestModal,
    isBankedSummonPending,
    setIsBankedSummonPending,
    pendingBankedCrestRef,
    esTransmutacionDirecta,
    pendingSummonOrbsRef,
    catalystBonusesRef,
    clearRollDiceTimeout,
    markInvocationZones,
    rollTurnDice,
    bankLevelCrest,
    cancelInvocation,
    handleChooseInvocar,
    handleChooseGuardar,
    summonBankedCrest,
    executeSummonFromBank,
    summonWithMana,
    resetDiceAndSummonState,
  } = diceAndSummoning;

  const { cityTimeOfDay, isMusicPlaying, resolvedBgmUrl } = useGameAudioAndClock({
    currentScreen,
    gameStatus: gameState.status,
    isCampaignLoadingActive,
    isCombatLoadingActive,
    activeCampaignIndex,
    campaignPhase,
    tournamentRound,
    isSurvivalMode,
    survivalWave,
    isGladiatorDuelMode,
    gladiatorDuelHandicap,
    isMusicMuted,
    setIsMusicMuted,
    setIsSfxMuted,
    syncDailyContractsForToday,
  });

  const checkDeckComplete = (destinationName = 'combatir'): boolean => {
    const liveDeck = playerDeckRef.current.length > 0 ? playerDeckRef.current : playerDeck;
    const activeCount = liveDeck.filter((d) => d.enMazo).length;
    if (activeCount !== 24) {
      gameAudio.playErrorBuzz();
      setDeckIncompleteModal({
        count: activeCount,
        needed: 24 - activeCount,
        destinationName,
      });
      triggerBattleMessage(
        activeCount > 24
          ? `⚠️ ¡Exceso en el mazo! Llevas ${activeCount}/24 dados equipados.`
          : `⚠️ ¡Mazo incompleto! Llevas ${activeCount}/24 dados equipados.`,
        '#f59e0b'
      );
      return false;
    }
    return true;
  };

  const combatFlow = useCombatFlow({
    sdk,
    currentScreen,
    currentScreenRef,
    setCurrentScreen,
    setGameState,
    gameStatusRef,
    victoryHandledRef,
    cityTimeOfDay,
    setLastCityPlayerPos,
    currentVisitedHouse,
    activeHouseTutorial,
    setActiveHouseTutorial,
    tutorialCurrentStep,
    setTutorialCurrentStep,
    isTutorialBattleActiveRef,
    tutorialSavedEquippedSpellsRef,
    restoreTutorialEquippedSpells,
    setTutorialCompletionModal,
    units,
    setUnits,
    unitsRef,
    updateUnitsSync,
    playerKingTookDamageRef,
    fichas,
    setFichas,
    fichasRef,
    manaRef,
    setMana,
    updateManaSync,
    jugadorActivoRef,
    setJugadorActivo,
    isAiRunningRef,
    isCombatActionLockedRef,
    setCombatLock,
    isSurvivalMode,
    setIsSurvivalMode,
    survivalOriginScreen,
    combatOriginScreenRef,
    survivalDifficulty,
    setSurvivalDifficulty,
    lastPlayedSurvivalDifficultyRef,
    survivalWave,
    setSurvivalWave,
    isGladiatorDuelMode,
    setIsGladiatorDuelMode,
    gladiatorDuelRival,
    setGladiatorDuelRival,
    gladiatorDuelHandicap,
    setGladiatorDuelHandicap,
    justCrownedChampion,
    setJustCrownedChampion,
    activeTournamentContender,
    setActiveTournamentContender,
    pendingTournamentContender,
    setPendingTournamentContender,
    activeAlleyOpponent,
    setActiveAlleyOpponent,
    activeAlleyOpponentRef,
    currentOpponentId,
    setCurrentOpponentId,
    lastChallengedNpcCoordRef,
    playerDeck,
    setPlayerDeck,
    playerDeckRef,
    orbBank,
    setOrbBank,
    orbBankRef,
    playerName,
    playerGold,
    setPlayerGold,
    playerExp,
    setPlayerExp,
    playerLevel,
    setPlayerLevel,
    maxPlayerHp,
    setMaxPlayerHp,
    masterAtkBonus,
    setMasterAtkBonus,
    masterStartingManaBonus,
    setMasterStartingManaBonus,
    masterShieldChargeLevel,
    setMasterShieldChargeLevel,
    masterCustomization,
    setMasterCustomization,
    unlockedSpells,
    setUnlockedSpells,
    unlockedSpellsRef,
    maxSpellSlots,
    setMaxSpellSlots,
    maxSpellSlotsRef,
    equippedSpells,
    setEquippedSpells,
    forgeInventory,
    setForgeInventory,
    forgeInventoryRef,
    forgeMasteryLevel,
    setForgeMasteryLevel,
    forgeMasteryLevelRef,
    forgeMasteryExp,
    setForgeMasteryExp,
    forgeTotalAttempts,
    setForgeTotalAttempts,
    forgeTotalSuccesses,
    setForgeTotalSuccesses,
    deckPresets,
    setDeckPresets,
    activeDeckPresetIndex,
    setActiveDeckPresetIndex,
    activeCampaignIndex,
    unlockedCampaigns,
    setUnlockedCampaigns,
    campaignsProgress,
    setCampaignsProgress,
    campaignsProgressRef,
    campaignRngRef,
    nextCampaignRandom,
    rollDieWithCampaignRng,
    syncCampaignRngToProgress,
    campaignPhase,
    setCampaignPhase,
    alleyCurrentFight,
    setAlleyCurrentFight,
    tournamentRound,
    setTournamentRound,
    defeatedAlleyOpponents,
    setDefeatedAlleyOpponents,
    defeatedTournamentContenders,
    setDefeatedTournamentContenders,
    campaign1LossCount,
    setCampaign1LossCount,
    tournamentSavedSnapshot,
    setTournamentSavedSnapshot,
    statsWon,
    setStatsWon,
    statsWonRef,
    setStatsCampaignLosses,
    setStatsColiseumLosses,
    statsMinionsSummoned,
    setStatsMinionsSummoned,
    statsTitansAwakened,
    setStatsTitansAwakened,
    statsTitansAwakenedRef,
    survivalHighScore,
    setSurvivalHighScore,
    survivalHighScoreRef,
    survivalHighScoresByDifficultyRef,
    setSurvivalHighScoresByDifficulty,
    statsColiseumLosses,
    completedHouseTutorials,
    setCompletedHouseTutorials,
    completedHouseTutorialsRef,
    dailyContracts,
    dailyContractsRef,
    setDailyContracts,
    setDailyContractsInternal,
    achievements,
    setAchievements,
    setAchievementsInternal,
    tieredAchievements,
    setTieredAchievements,
    tieredAchievementsRef,
    claimingTierKeysRef,
    claimingTrophyIdsRef,
    applyHeroExpAndComputeLevelUps,
    enqueueLevelUps,
    setPendingLevelUpQueue,
    setLevelUpChoiceModal,
    syncSovereignUnlocksNow,
    syncAchievementsNow,
    checkDeckComplete,
    setIsCombatBoardReady,
    setIsCombatLoadingActive,
    setCombatLoadingMeta,
    setVictoryAchievementModal,
    setPendingRewardModal,
    setLastVictoryGoldReward,
    setLastVictoryExpReward,
    setShowColiseumUnlockedHub,
    setShowSecretUnlockModal,
    setShowDefeatResultModal,
    setShowDrawResultModal,
    setShowRetireConfirm,
    lastPlayerMoveAction,
    setLastPlayerMoveAction,
    selectedUnitIdRef,
    setSelectedUnitId,
    cellMovRef,
    setCellMov,
    cellAtqRef,
    setCellAtq,
    specialRunes,
    setSpecialRunes,
    hechizoEnEspera,
    setHechizoEnEspera,
    battleCombatStatsRef,
    setBattleCombatStats,
    recordBattleCombatStat,
    emergentGladiatorBark,
    setEmergentGladiatorBark,
    hasTriggeredGladiatorBarkRef,
    aiTimeoutsRef,
    clearAiTimeouts,
    clearCombatFxTimeouts,
    scheduleCombatFxTimeout,
    triggerHapticFeedback,
    triggerBattleMessage,
    setCombatLog,
    spawnFloatingText,
    triggerSpellVFX,
    setDrawPile,
    drawPileRef,
    setUsedPile,
    usedPileRef,
    aiDrawPile,
    setAiDrawPile,
    aiDrawPileRef,
    aiUsedPile,
    setAiUsedPile,
    aiUsedPileRef,
    setDadosLanzados,
    setResultadoDados,
    cellInvRef,
    setCellInv,
    invocacionPendienteRef,
    setInvocacionPendiente,
    nivelPendiente,
    nivelPendienteRef,
    maestriaPendiente,
    maestriaPendienteRef,
    setModalEleccionDoble,
    setModalEscalera,
    setModalLimiteCriaturas,
    setAscendedCutscene,
    registerAscendedCutsceneCloseCallback,
    setBankedCrestsJ1,
    bankedCrestsJ1Ref,
    aiBankedCrestsRef,
    setSelectBankedCrestModal,
    pendingBankedCrestRef,
    setIsBankedSummonPending,
    pendingSummonOrbsRef,
    catalystBonusesRef,
    clearRollDiceTimeout,
    cancelInvocation,
    resetDiceAndSummonState,
    checkTutorialStepProgressionRef,
    initialBattleCombatStats: INITIAL_BATTLE_COMBAT_STATS,
  });

  const {
    spellToConfirm,
    setSpellToConfirm,
    selectSpell,
    confirmSpellCast,
    cancelSpellCast,
    clearCombatResolutionTimeouts,
    resetCombatSessionState,
    startHouseTutorialCombat,
    checkTutorialStepProgression,
    startCampaignEncounter,
    enterCombat,
    handleMasterDefeated,
    undoLastPlayerMove,
    handleUnitClick,
    handleTileClick,
    passTurn,
  } = combatFlow;

  const handleOpenGameMenuModal = useCallback(() => setIsGameMenuOpen(true), []);
  const handleCloseBankedCrestModal = useCallback(
    () => setSelectBankedCrestModal(null),
    [setSelectBankedCrestModal]
  );
  const handleCloseModalLimiteCriaturas = useCallback(() => {}, []);
  const handleCloseRetireConfirm = useCallback(() => setShowRetireConfirm(false), []);
  const handleExecuteRetire = useStableCallback(() => {
    setShowRetireConfirm(false);
    handleMasterDefeated(2);
  });
  const handleCloseModalEleccionDoble = useCallback(
    () => cancelInvocation(),
    [cancelInvocation]
  );
  const handleCloseModalEscalera = useCallback(
    () => setModalEscalera(null),
    [setModalEscalera]
  );
  const handleCombatRetireClick = useStableCallback(() => {
    if (
      !activeHouseTutorial &&
      !activeAlleyOpponentRef.current &&
      campaignPhase === 'TOURNAMENT' &&
      !isSurvivalMode &&
      !isGladiatorDuelMode
    ) {
      triggerBattleMessage('¡NO PUEDES RETIRARTE DEL GRAN TORNEO!', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playCrispClick();
    setShowRetireConfirm(true);
  });
  const handleBankCrestFromLimit = useStableCallback((lvl: number) => {
    if (!modalLimiteCriaturasRef.current) return;
    const limitSnapshot = modalLimiteCriaturasRef.current;
    setModalLimiteCriaturas(null);
    if (lvl > 0 && lvl < 7) {
      const maestriaVal = limitSnapshot.maestria || 1;
      const stats = calculateCreatureStats(lvl, maestriaVal);
      const catalogEntry = CATALOG_CREATURES_J1.find((c) => c.nivel === lvl);
      const creatureTitle = catalogEntry ? catalogEntry.nombre : `Guardián L${lvl}`;
      const newBankedItem: BankedCrestItem = {
        id: 'bcrest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        level: lvl,
        maestria: maestriaVal,
        rangoNombre: stats.rangoNombre,
        orbs: [...pendingSummonOrbsRef.current],
        name: creatureTitle,
        catalystHp: catalystBonusesRef.current.hp,
        catalystAtk: catalystBonusesRef.current.atk,
      };
      bankedCrestsJ1Ref.current = [...bankedCrestsJ1Ref.current, newBankedItem];
      setBankedCrestsJ1(bankedCrestsJ1Ref.current);
      const nextFichasState = {
        ...fichasRef.current,
        J1: {
          ...fichasRef.current.J1,
          [lvl]: (fichasRef.current.J1[lvl] || 0) + 1,
        },
      };
      fichasRef.current = nextFichasState;
      setFichas(nextFichasState);
      const nextBankedCount = Object.values(nextFichasState.J1).reduce((acc, c) => acc + c, 0);
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 1),
      }));
      if (nextBankedCount >= 5 || nextMana.J1 >= 10) {
        syncAchievementsNow({
          totalBankedCount: nextBankedCount,
          manaJ1: nextMana.J1,
        });
      }
      triggerBattleMessage(`Ficha Lv.${lvl} guardada en tu reserva (+1 Maná)`, '#10b981');
    } else {
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 3),
      }));
      if (nextMana.J1 >= 10) {
        syncAchievementsNow({ manaJ1: nextMana.J1 });
      }
      triggerBattleMessage(`¡Poder del Titán canalizado (+3 Maná)!`, '#fbbf24');
    }
    gameAudio.playCoinPickup();
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });
  const handleConvertCrestToMana = useStableCallback(() => {
    if (!modalLimiteCriaturasRef.current) return;
    setModalLimiteCriaturas(null);
    const nextMana = updateManaSync((prev) => ({
      ...prev,
      J1: Math.min(10, prev.J1 + 3),
    }));
    if (nextMana.J1 >= 10) {
      syncAchievementsNow({ manaJ1: nextMana.J1 });
    }
    gameAudio.playPowerupChime();
    triggerBattleMessage(`¡Tirada convertida en +3 Maná Astral!`, '#38bdf8');
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });
  const handleChooseLadderBuff = useStableCallback((choice: 'HP' | 'MANA' | 'ATK') => {
    if (!modalEscaleraRef.current) return;
    setModalEscalera(null);
    const liveUnits = unitsRef.current.length > 0 ? unitsRef.current : units;
    const king = liveUnits.find((u) => u.dueño === 1 && u.esMaestra);
    if (choice === 'HP') {
      if (king) spawnFloatingText('💧 +3 HP & 🛡️ ESCUDO', king.posicion, '#10b981');
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.dueño === 1 && u.esMaestra) {
            const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
            return {
              ...u,
              hpActual: Math.min(u.hpMax, u.hpActual + 3),
              hasShield: true,
              shieldCharges: nextCharges,
            };
          }
          return u;
        })
      );
      gameAudio.playPowerupChime();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '🛡️ ¡BÁLSAMO REAL! El Soberano recupera +3 HP y activa Escudo Arcano.',
        '#10b981'
      );
    } else if (choice === 'MANA') {
      if (king) spawnFloatingText('⚡ +2 MANÁ', king.posicion, '#38bdf8');
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 2),
      }));
      if (nextMana.J1 >= 10) {
        syncAchievementsNow({ manaJ1: nextMana.J1 });
      }
      gameAudio.playCoinPickup();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '⚡ ¡SOBRECARGA ARCANA! Has obtenido +2 de Maná inmediato.',
        '#38bdf8'
      );
    } else if (choice === 'ATK') {
      const updatedUnits = updateUnitsSync((prev) =>
        prev.map((u) => (u.dueño === 1 ? { ...u, daño: u.daño + 1 } : u))
      );
      updatedUnits
        .filter((u) => u.dueño === 1)
        .forEach((u) => {
          spawnFloatingText('⚔️ +1 ATK', u.posicion, '#f43f5e');
        });
      gameAudio.playSwordClash();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '⚔️ ¡FERVOR MARCIAL! Todas tus piezas aliadas ganan +1 de Ataque.',
        '#f43f5e'
      );
    }
    checkTutorialStepProgression('LADDER_CHOICE');
  });
  const handleFinishTutorialEarly = useStableCallback(() => {
    const exitPos = currentVisitedHouse ? getHouseSafeExitPos(currentVisitedHouse) : null;
    if (exitPos) {
      setLastCityPlayerPos(exitPos);
    }
    if (
      activeHouseTutorial &&
      !completedHouseTutorials.includes(activeHouseTutorial.houseId)
    ) {
      const updated = [...completedHouseTutorials, activeHouseTutorial.houseId];
      setCompletedHouseTutorials(updated);
      setAchievementsInternal((prev) =>
        prev.map((a) =>
          a.id === 'ach_all_tutorials'
            ? { ...a, progress: Math.min(12, updated.length), isUnlocked: updated.length >= 12 }
            : a
        )
      );
      if (updated.length >= 12) {
        syncSovereignUnlocksNow({ completedHouseTutorialsCount: updated.length });
      }
    }
    resetCombatSessionState();
    setFloatingTexts([]);
    setSpellVFXList([]);
    updateManaSync({ J1: 0, J2: 0 });
    const resetMasters = createInitialMasters();
    unitsRef.current = resetMasters;
    setUnits(resetMasters);
    setActiveHouseTutorial(null);
    isTutorialBattleActiveRef.current = false;
    restoreTutorialEquippedSpells();
    setCurrentScreen('CITY_EXPLORATION');
    setGameState((prev) => ({ ...prev, status: 'START' }));
    gameAudio.playVictoryFanfare();
  });

  useEffect(() => {
    if (currentScreen !== 'CITY_EXPLORATION') {
      setIsCitySceneReady(false);
      return;
    }
    const settled = isCityEnvironmentLoadSettled();
    setIsCityModelsReady(settled);
    if (!settled) {
      setLoadingCampaignMeta(buildCampaignLoadingMeta(activeCampaignIndex));
      setIsCitySceneReady(false);
      setIsCampaignLoadingActive(true);
    } else {
      setIsCampaignLoadingActive(false);
    }
  }, [currentScreen, activeCampaignIndex]);

  useEffect(() => {
    isAppMountedRef.current = true;
    return () => {
      isAppMountedRef.current = false;
      clearAiTimeouts();
      clearRollDiceTimeout();
      clearCombatFxTimeouts();
    };
  }, [clearAiTimeouts, clearRollDiceTimeout, clearCombatFxTimeouts]);

  useEffect(() => {
    if (currentScreen !== 'COMBAT') {
      clearAiTimeouts();
      clearRollDiceTimeout();
      clearCombatFxTimeouts();
      clearCombatResolutionTimeouts();
      setIsSurvivalMode(false);
      setIsGladiatorDuelMode(false);
      setGladiatorDuelRival(null);
      activeAlleyOpponentRef.current = null;
      setActiveAlleyOpponent(null);
      isTutorialBattleActiveRef.current = false;
      setActiveHouseTutorial(null);
      restoreTutorialEquippedSpells();
    }
  }, [
    currentScreen,
    clearAiTimeouts,
    clearRollDiceTimeout,
    clearCombatFxTimeouts,
    clearCombatResolutionTimeouts,
    setIsSurvivalMode,
    setIsGladiatorDuelMode,
    restoreTutorialEquippedSpells,
  ]);

  const handleClaimTieredReward = (achId: string, levelNumber: number) => {
    if (isTutorialBattleActiveRef.current) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ Finaliza o sal de la lección tutorial antes de reclamar recompensas de logros.',
        '#f59e0b'
      );
      return;
    }
    const claimKey = `${achId}:${levelNumber}`;
    if (claimingTierKeysRef.current.has(claimKey)) return;

    const currentAch = tieredAchievementsRef.current.find((a) => a.id === achId);
    const targetTier = currentAch?.tiers.find((t) => t.levelNumber === levelNumber);
    if (
      !currentAch ||
      !targetTier ||
      currentAch.unlockedLevel < levelNumber ||
      currentAch.claimedLevels.includes(levelNumber)
    ) {
      return;
    }

    claimingTierKeysRef.current.add(claimKey);
    tieredAchievementsRef.current = tieredAchievementsRef.current.map((ach) =>
      ach.id === achId && !ach.claimedLevels.includes(levelNumber)
        ? { ...ach, claimedLevels: [...ach.claimedLevels, levelNumber] }
        : ach
    );

    const materialAwards = targetTier.materialAwards || {};
    if (Object.keys(materialAwards).length > 0) {
      setForgeInventory((prev) => {
        const next = { ...prev };
        Object.entries(materialAwards).forEach(([matId, qty]) => {
          next[matId] = (next[matId] || 0) + qty;
        });
        return next;
      });
    }

    setPlayerGold((g) => g + targetTier.rewardGold);

    setTieredAchievements((prev) =>
      prev.map((ach) => {
        if (ach.id !== achId) return ach;
        if (ach.claimedLevels.includes(levelNumber)) return ach;
        return { ...ach, claimedLevels: [...ach.claimedLevels, levelNumber] };
      })
    );

    const linkedClassicIds = Object.entries(MUTUAL_ACHIEVEMENT_LINKS)
      .filter(([, link]) => link.tieredId === achId && link.levelNumber === levelNumber)
      .map(([classicId]) => classicId);
    if (linkedClassicIds.length > 0) {
      linkedClassicIds.forEach((cid) => claimingTrophyIdsRef.current.add(cid));
      setAchievements((prev) =>
        prev.map((a) => (linkedClassicIds.includes(a.id) ? { ...a, isClaimed: true } : a))
      );
    }

    gameAudio.playVictoryFanfare();
    triggerBattleMessage(
      `🏆 ¡NIVEL ${targetTier.tierName.toUpperCase()} RECLAMADO! +${targetTier.rewardGold} ORO Y ${targetTier.rewardMaterials.toUpperCase()} AÑADIDOS A LA FORJA`,
      targetTier.badgeColor
    );
  };

  const handleClaimTrophyReward = (achId: string) => {
    if (isTutorialBattleActiveRef.current) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ Finaliza o sal de la lección tutorial antes de reclamar recompensas de logros.',
        '#f59e0b'
      );
      return;
    }
    if (claimingTrophyIdsRef.current.has(achId)) return;
    const target = achievements.find((a) => a.id === achId);
    if (!target || !target.isUnlocked || target.isClaimed) return;

    const linkedTier = MUTUAL_ACHIEVEMENT_LINKS[achId];
    if (linkedTier) {
      const claimKey = `${linkedTier.tieredId}:${linkedTier.levelNumber}`;
      const advancedAch = tieredAchievementsRef.current.find(
        (ta) => ta.id === linkedTier.tieredId
      );
      if (
        claimingTierKeysRef.current.has(claimKey) ||
        (advancedAch && advancedAch.claimedLevels.includes(linkedTier.levelNumber))
      ) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage(
          `⚠️ Este logro ya fue cobrado en la Sala de Logros Avanzados (Nivel ${linkedTier.levelNumber}). No se puede duplicar.`,
          '#ef4444'
        );
        return;
      }
      claimingTierKeysRef.current.add(claimKey);
      tieredAchievementsRef.current = tieredAchievementsRef.current.map((ta) =>
        ta.id === linkedTier.tieredId && !ta.claimedLevels.includes(linkedTier.levelNumber)
          ? { ...ta, claimedLevels: [...ta.claimedLevels, linkedTier.levelNumber] }
          : ta
      );
    }

    claimingTrophyIdsRef.current.add(achId);

    if (target.rewardType === 'GOLD') {
      setPlayerGold((g) => g + target.rewardAmount);
    } else if (target.rewardType === 'HP') {
      const goldPart = target.rewardGold ?? 0;
      if (goldPart > 0) {
        setPlayerGold((g) => g + goldPart);
      }
      setMaxPlayerHp((h) => h + target.rewardAmount);
    }

    setAchievements((prev) => prev.map((a) => (a.id === achId ? { ...a, isClaimed: true } : a)));

    if (linkedTier) {
      setTieredAchievements((prev) =>
        prev.map((ta) => {
          if (ta.id !== linkedTier.tieredId) return ta;
          if (ta.claimedLevels.includes(linkedTier.levelNumber)) return ta;
          return { ...ta, claimedLevels: [...ta.claimedLevels, linkedTier.levelNumber] };
        })
      );
    }

    gameAudio.playPowerupChime();
    triggerBattleMessage(`🏆 ¡RECOMPENSA RECLAMADA: ${target.name}!`, '#fbbf24');
  };

  const returnToMenuAfterModalRef = useRef<boolean>(false);

  const handleReturnToHub = useCallback(() => {
    returnToMenuAfterModalRef.current = false;
    setIsGameMenuOpen(false);
    setActiveCityDialogue(null);
    setTavernActiveDialogue(null);
    setIsTavernContractBoardOpen(false);
    setShopActiveDialogue(null);
    setWorkshopActiveDialogue(null);
    setColiseumActiveDialogue(null);
    setIsHouseDialogueOpen(false);
    setCurrentScreen('CAMPAIGN_HUB');
    gameAudio.playCrispClick();
  }, []);

  const handleOpenMasterPiece = useCallback(() => {
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsMasterPieceModalOpen(true);
  }, []);

  const handleOpenStats = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsStatsModalOpen(true);
  }, [syncAchievementsNow]);

  const handleOpenTrophies = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsTrophyModalOpen(true);
  }, [syncAchievementsNow]);

  const handleOpenTieredAchievements = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsTieredModalOpen(true);
  }, [syncAchievementsNow]);

  const handleEnterArena = useCallback(() => {
    setLastCityPlayerPos([0, 0, -32.0]);
    setColiseumActiveDialogue(null);
    setCurrentScreen('COLISEUM_INTERIOR');
    triggerBattleMessage('Has entrado al Coliseo de la Gran Arena', '#ef4444');
  }, [triggerBattleMessage]);

  const handleEnterShop = useCallback(() => {
    setPreviousScreenBeforeShop('CITY_EXPLORATION');
    setLastCityPlayerPos([-20.4, 0, 18]);
    setShopActiveDialogue(null);
    setCurrentScreen('SHOP_INTERIOR');
    triggerBattleMessage('Has entrado al Bazar de Dados de Solomon', '#c084fc');
  }, [triggerBattleMessage]);

  const handleEnterWorkshop = useCallback(() => {
    setPreviousScreenBeforeWorkshop('CITY_EXPLORATION');
    setLastCityPlayerPos([20.6, 0, -18]);
    setWorkshopActiveDialogue(null);
    setCurrentScreen('WORKSHOP_INTERIOR');
    triggerBattleMessage('Has entrado a la Forja y Taller de Vulkan', '#f97316');
  }, [triggerBattleMessage]);

  const handleEnterTavern = useCallback(() => {
    syncDailyContractsForToday();
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos([20.4, 0, 18]);
    setTavernActiveDialogue(null);
    setIsTavernContractBoardOpen(false);
    setCurrentScreen('TAVERN_INTERIOR');
    triggerBattleMessage('Has entrado a la Taberna del Dragón Astral', '#f59e0b');
  }, [syncDailyContractsForToday, triggerBattleMessage]);

  const handleOpenCodex = useCallback(() => {
    setIsCodexOpen(true);
  }, []);

  const handleOpenSpellbook = useCallback(() => {
    setPreviousScreenBeforeSpellbook('CITY_EXPLORATION');
    setCurrentScreen('SPELLBOOK');
  }, []);

  const handleEnterHouse = useCallback(
    (house: ResidentialHouseData) => {
      gameAudio.playConfirmSelect();
      setLastCityPlayerPos(getHouseSafeExitPos(house));
      setCurrentVisitedHouse(house);
      setIsHouseDialogueOpen(false);
      setCurrentScreen('HOUSE_INTERIOR');
      triggerBattleMessage(`Has entrado a ${house.houseName}`, house.resident.color);
    },
    [triggerBattleMessage]
  );

  const handleExitShop = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos([-20.4, 0, 18]);
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitWorkshop = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos([20.6, 0, -18]);
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitColiseum = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos([0, 0, -32.0]);
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitTavern = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos([20.4, 0, 18]);
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).canHandleBackKey = [
      'PLAYING',
      'PAUSED',
    ].includes(gameState.status);
  }, [gameState.status]);

  useEffect(() => {
    if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
      returnToMenuAfterModalRef.current = false;
      setIsCodexOpen(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsTrophyModalOpen(false);
      setIsTieredModalOpen(false);
      setIsStatsModalOpen(false);
      setIsMasterPieceModalOpen(false);
      setIsAssetDownloaderOpen(false);
      setIsColiseumDifficultyModalOpen(false);
      setIsGladiatorDuelModalOpen(false);
      setIsCampaignSelectorOpen(false);
      setShowSaveConfirmModal(false);
      setShowExitConfirmModal(false);
      setShowReturnTitleConfirmModal(false);
      setShowResetConfirmModal(false);
      setShowNameModal(false);
      setLockedCampaignAlertModal(null);
      setDeckIncompleteModal(null);
      setDeckFullModal(false);
      setVictoryAchievementModal(null);
      setPendingRewardModal(null);
      setTutorialCompletionModal(null);
      setPendingLevelUpQueue([]);
      setLevelUpChoiceModal(null);
      setShowColiseumUnlockedHub(false);
      setSecretCodeActivatedModal(false);
      setAssignedSummary(null);
      setAscendedCutscene(null);
      setSelectBankedCrestModal(null);
      setIsCampaignLoadingActive(false);
      setIsCombatLoadingActive(false);
      setShowDevPanel(false);
      setShowDefeatResultModal(false);
      setShowDrawResultModal(false);
      setShowSecretUnlockModal(false);
      setShowRetireConfirm(false);
      setModalEleccionDoble(null);
      setModalEscalera(null);
      setModalLimiteCriaturas(null);
      setSpellToConfirm(null);
      setInspectedCreature(null);
      setActiveCityDialogue(null);
      setTavernActiveDialogue(null);
      setIsTavernContractBoardOpen(false);
      setShopActiveDialogue(null);
      setWorkshopActiveDialogue(null);
      setColiseumActiveDialogue(null);
      setIsHouseDialogueOpen(false);
      setCurrentVisitedHouse(null);
      pendingPostRewardCityExitRef.current = false;
    }
  }, [
    currentScreen,
    setAscendedCutscene,
    setLevelUpChoiceModal,
    setModalEleccionDoble,
    setModalEscalera,
    setModalLimiteCriaturas,
    setPendingLevelUpQueue,
    setSelectBankedCrestModal,
    setShowSaveConfirmModal,
    setSpellToConfirm,
  ]);

  const launchSelectedCampaign = (indexToLaunch?: number, restartForce = false) => {
    loadProgressEpochRef.current += 1;
    const campaignIdx = indexToLaunch !== undefined ? indexToLaunch : selectedCampaignIndex;

    if (isUnresolvedTournament && (campaignIdx !== activeCampaignIndex || restartForce)) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo (gana la Gran Final o resuelve el intento) antes de cambiar o reiniciar campaña.',
        '#ef4444'
      );
      return;
    }

    setIsCampaignSelectorOpen(false);
    gameAudio.playConfirmSelect();

    if (
      (campaignIdx === 1 || campaignIdx === 2 || campaignIdx === 3) &&
      !unlockedCampaigns.includes(campaignIdx)
    ) {
      gameAudio.playErrorBuzz();
      if (campaignIdx === 3) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 4: El Trono de las Sombras',
          description:
            'El Modo Maestro Táctico Supremo enfrenta a los 12 estrategas abisales y los 8 Emperadores con acceso exclusivo a la Gran Forja.',
          requirement:
            'Debes coronarte Campeón Supremo en las Campañas 1, 2 y 3 para romper el sello del Trono.',
          accentColor: '#f43f5e',
        });
      } else if (campaignIdx === 1) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 2: Señores del Calabozo',
          description:
            'Enfrenta las profundidades abisales, rivales con defensas acorazadas y trampas corrosivas.',
          requirement:
            'Debes vencer a Lady Aurelia y conquistar la Campaña 1 (El Camino al Torneo) para desbloquear este desafío.',
          accentColor: '#c084fc',
        });
      } else if (campaignIdx === 2) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 3: El Torneíllo del Recluta',
          description:
            'Senda didáctica y de perfeccionamiento táctico con combates didácticos y dados raros santificados.',
          requirement:
            'Debes conquistar la Campaña 1 o resistir 20 combates en las Callejuelas para que el Gran Maestro te acepte.',
          accentColor: '#34d399',
        });
      }
      return;
    }

    if (activeCampaignIndex !== campaignIdx) {
      const prevData: CampaignProgressData = {
        status: (campaignsProgress[activeCampaignIndex]?.completed
          ? 'FINALIZADA'
          : 'PAUSADA') as CampaignExecutionStatus,
        phase: campaignPhase,
        fight: alleyCurrentFight,
        defeated: defeatedAlleyOpponents,
        round: justCrownedChampion ? 1 : tournamentRound,
        completed: campaignsProgress[activeCampaignIndex]?.completed || false,
        completionsCount: campaignsProgress[activeCampaignIndex]?.completionsCount || 0,
        claimedReward: campaignsProgress[activeCampaignIndex]?.claimedReward || false,
        campaignLosses: campaignsProgress[activeCampaignIndex]?.campaignLosses || 0,
        tournamentSavedSnapshot:
          campaignsProgress[activeCampaignIndex]?.tournamentSavedSnapshot ?? null,
        rngState: campaignRngRef.current[activeCampaignIndex]
          ? { ...campaignRngRef.current[activeCampaignIndex] }
          : campaignsProgress[activeCampaignIndex]?.rngState || {
              seed: 849201,
              rollCount: 0,
              luckModifier: 1.0,
            },
      };
      setCampaignsProgress((prev) => ({
        ...prev,
        [activeCampaignIndex]: prevData,
      }));
    }

    requestAppFullscreen();
    setIsSurvivalMode(false);
    setIsGladiatorDuelMode(false);
    setGladiatorDuelRival(null);
    setPendingTournamentContender(null);
    setActiveCampaignIndex(campaignIdx);

    const targetProgress = campaignsProgress[campaignIdx];
    const isTargetRestart = restartForce || !targetProgress;

    if (isTargetRestart) {
      setCampaignPhase('ALLEY');
      setAlleyCurrentFight(1);
      setDefeatedAlleyOpponents([]);
      setTournamentRound(1);
      setTournamentSavedSnapshot(null);
      setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      setCampaignsProgress((prev) => ({
        ...prev,
        [campaignIdx]: {
          ...prev[campaignIdx],
          status: 'EN_PROGRESO',
          phase: 'ALLEY',
          fight: 1,
          defeated: [],
          round: 1,
          tournamentSavedSnapshot: null,
        },
      }));
    } else {
      setCampaignPhase(targetProgress.phase || 'ALLEY');
      setAlleyCurrentFight(targetProgress.fight || 1);
      setDefeatedAlleyOpponents(targetProgress.defeated || []);
      setTournamentRound(targetProgress.round || 1);
      setTournamentSavedSnapshot(targetProgress.tournamentSavedSnapshot ?? null);
      setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      setCampaignsProgress((prev) => ({
        ...prev,
        [campaignIdx]: {
          ...prev[campaignIdx],
          status: 'EN_PROGRESO',
        },
      }));
    }

    const settledNow = isCityEnvironmentLoadSettled();
    setLoadingCampaignMeta(buildCampaignLoadingMeta(campaignIdx));
    setIsCityModelsReady(settledNow);
    setIsCitySceneReady(false);
    setIsCampaignLoadingActive(true);
    setCurrentScreen('CITY_EXPLORATION');
    setHasStartedAnyCampaign(true);
    setHasEnteredCampaignSession(true);
    triggerBattleMessage(
      restartForce
        ? `¡Campaña reiniciada! Disfruta nuevamente el desafío.`
        : campaignIdx === 3
        ? '👑 ¡Campaña 4: El Trono de las Sombras! ¡Modo Maestro Táctico Desbloqueado!'
        : campaignIdx === 2
        ? '¡Campaña 3: El Torneíllo del Recluta! ¡Modo Didáctico y Accesible!'
        : campaignIdx === 1
        ? '¡Campaña 2: El Desafío de los Señores del Calabozo! ¡Nivel Medio Desbloqueado!'
        : '¡Campaña 1: El Camino al Torneo de Campeones! Explora la Ciudad y lucha.',
      '#fbbf24'
    );
  };

  const startNewCampaignFlow = () => {
    loadProgressEpochRef.current += 1;
    if (hasSavedGame || hasStartedAnyCampaign) {
      gameAudio.playCrispClick();
      setShowResetConfirmModal(true);
      return;
    }
    gameAudio.playConfirmSelect();
    setNameInput('');
    setShowNameModal(true);
  };

  const handleConfirmName = (e?: React.FormEvent): boolean => {
    if (e) e.preventDefault();
    if (!showNameModalRef.current) return false;
    loadProgressEpochRef.current += 1;
    showNameModalRef.current = false;
    const finalName = nameInput.trim() || 'Viajero';
    setPlayerName(finalName);
    setShowNameModal(false);

    setHasStartedAnyCampaign(true);
    setHasEnteredCampaignSession(false);
    setCompletedHouseTutorials([]);
    setDefeatedTournamentContenders([]);

    setDeckPresets(createDefaultDeckPresets());
    setActiveDeckPresetIndex(null);

    resetCombatSessionState();
    setFloatingTexts([]);
    setSpellVFXList([]);
    pendingPostRewardCityExitRef.current = false;

    campaignRngRef.current = createInitialCampaignRng();
    const { deck, hasEpic, hasLegendary } = generateNewCampaignDeck(() => nextCampaignRandom(0));
    playerDeckRef.current = deck;
    setPlayerDeck(deck);
    setOrbBank([]);

    const initialSlots = nextCampaignRandom(0) < 0.03 ? 2 : 1;
    setMaxSpellSlots(initialSlots);

    const baseInitialSpells = ['rayo', 'escudo'];
    const chosenInitialSpell =
      baseInitialSpells[Math.floor(nextCampaignRandom(0) * baseInitialSpells.length)];
    setEquippedSpells([]);
    setUnlockedSpells([chosenInitialSpell]);
    setPlayerGold(getConfig('startingGold'));
    setActiveCampaignIndex(0);
    setSelectedCampaignIndex(0);

    const isShinCheat = finalName.toLowerCase() === 'shin';
    const initialUnlockedCampaigns = isShinCheat ? [0, 1, 2, 3] : [0];
    unlockedCampaignsRef.current = initialUnlockedCampaigns;
    setUnlockedCampaigns(initialUnlockedCampaigns);

    dailyContractsDateRef.current = getTodayDateKey();
    const freshDailyContracts = getOrRotateDailyContracts(initialUnlockedCampaigns, 1, {
      persist: false,
      ignoreStorage: true,
    });
    dailyContractsRef.current = freshDailyContracts;
    setDailyContractsInternal(freshDailyContracts);

    setCampaignPhase('ALLEY');
    setAlleyCurrentFight(1);
    setDefeatedAlleyOpponents([]);
    setTournamentSavedSnapshot(null);
    setPlayerExp(0);
    setPlayerLevel(1);
    setPendingLevelUpQueue([]);
    setLevelUpChoiceModal(null);
    setMaxPlayerHp(getConfig('masterMaxHp'));
    setMasterAtkBonus(0);
    setMasterStartingManaBonus(0);
    setMasterShieldChargeLevel(0);
    setTournamentRound(1);
    setCampaign1LossCount(0);
    setLastCityPlayerPos([0, 0, 12]);
    setActiveCityDialogue(null);
    setActiveHouseTutorial(null);
    setCurrentVisitedHouse(null);
    setStatsWon(0);
    setStatsCampaignLosses(0);
    setStatsColiseumLosses(0);
    setStatsMinionsSummoned(0);
    setStatsTitansAwakened(0);
    setSurvivalHighScore(0);
    const emptyDiffScores: Record<ColiseumDifficulty, number> = {
      NORMAL: 0,
      HEROICO: 0,
      PESADILLA: 0,
    };
    survivalHighScoresByDifficultyRef.current = emptyDiffScores;
    setSurvivalHighScoresByDifficulty(emptyDiffScores);
    setSurvivalWave(1);
    setIsSurvivalMode(false);
    setIsGladiatorDuelMode(false);
    setGladiatorDuelRival(null);
    const freshProgress = createInitialCampaignsProgress(isShinCheat);
    if (freshProgress[0] && campaignRngRef.current[0]) {
      freshProgress[0] = {
        ...freshProgress[0],
        rngState: { ...campaignRngRef.current[0] },
      };
    }
    setCampaignsProgress(freshProgress);
    claimingTierKeysRef.current.clear();
    claimingTrophyIdsRef.current.clear();
    setAchievements((prev) =>
      prev.map((a) => ({ ...a, isUnlocked: false, isClaimed: false, progress: 0 }))
    );
    tieredAchievementsRef.current = INITIAL_TIERED_ACHIEVEMENTS;
    setTieredAchievements(INITIAL_TIERED_ACHIEVEMENTS);
    setMasterCustomization({
      title: '',
      avatarColor: '',
      attachedOrbs: [],
      unlockedTitles: [],
      unlockedHalos: [],
    });
    setForgeInventory(createInitialForgeInventory());
    setForgeMasteryLevel(1);
    setForgeMasteryExp(0);
    setForgeTotalAttempts(0);
    setForgeTotalSuccesses(0);
    tutorialSavedEquippedSpellsRef.current = null;
    setPendingTournamentContender(null);
    setShowSecretUnlockModal(false);
    setShowColiseumUnlockedHub(false);
    setVictoryAchievementModal(null);
    setPendingRewardModal(null);
    setTutorialCompletionModal(null);
    updateManaSync({ J1: 0, J2: 0 });
    const resetMasters = createInitialMasters();
    unitsRef.current = resetMasters;
    setUnits(resetMasters);
    setGameState({ status: 'START', score: 0, level: 1 });

    if (isShinCheat) {
      gameAudio.playVictoryFanfare();
      setSecretCodeActivatedModal(true);
    }

    gameAudio.playPowerupChime();
    setAssignedSummary({
      name: finalName,
      hasEpic,
      hasLegendary,
      slots: initialSlots,
    });
    setCurrentScreen('CAMPAIGN_HUB');
    return true;
  };

  const isAnyGlobalModalOpen = Boolean(
    isGameMenuOpen ||
      isCodexOpen ||
      isTrophyModalOpen ||
      isTieredModalOpen ||
      isStatsModalOpen ||
      showSaveConfirmModal ||
      showExitConfirmModal ||
      showReturnTitleConfirmModal ||
      showResetConfirmModal ||
      lockedCampaignAlertModal ||
      secretCodeActivatedModal ||
      assignedSummary ||
      isHowToPlayOpen ||
      isCampaignSelectorOpen ||
      isCampaignLoadingActive ||
      isCombatLoadingActive ||
      isColiseumDifficultyModalOpen ||
      isMasterPieceModalOpen ||
      isAssetDownloaderOpen ||
      isGladiatorDuelModalOpen ||
      showNameModal ||
      showSecretUnlockModal ||
      showColiseumUnlockedHub ||
      showDefeatResultModal ||
      showDrawResultModal ||
      victoryAchievementModal ||
      pendingRewardModal ||
      deckFullModal ||
      deckIncompleteModal ||
      inspectedCreature ||
      tutorialCompletionModal ||
      levelUpChoiceModal ||
      showDevPanel ||
      gameState.status === 'VICTORY' ||
      gameState.status === 'GAME_OVER' ||
      gameState.status === 'PAUSED'
  );

  useAppKeyboardShortcuts({
    currentScreenRef,
    setCurrentScreen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    isCodexOpen,
    setIsCodexOpen,
    inspectedCreature,
    setInspectedCreature,
    hasSavedGame,
    checkHasActualSavedGame,
    titleSelectedIndex,
    setTitleSelectedIndex,
    showNameModalRef,
    setShowNameModal,
    isCampaignSelectorOpen,
    setIsCampaignSelectorOpen,
    isColiseumDifficultyModalOpen,
    setIsColiseumDifficultyModalOpen,
    isGladiatorDuelModalOpen,
    setIsGladiatorDuelModalOpen,
    lockedCampaignAlertModal,
    setLockedCampaignAlertModal,
    deckIncompleteModal,
    setDeckIncompleteModal,
    deckFullModal,
    setDeckFullModal,
    currentVisitedHouse,
    isGameMenuOpen,
    setIsGameMenuOpen,
    isTrophyModalOpen,
    setIsTrophyModalOpen,
    isTieredModalOpen,
    setIsTieredModalOpen,
    isStatsModalOpen,
    setIsStatsModalOpen,
    isMasterPieceModalOpen,
    setIsMasterPieceModalOpen,
    isAssetDownloaderOpen,
    setIsAssetDownloaderOpen,
    showSaveConfirmModal,
    setShowSaveConfirmModal,
    showReturnTitleConfirmModal,
    setShowReturnTitleConfirmModal,
    showExitConfirmModal,
    setShowExitConfirmModal,
    showResetConfirmModal,
    setShowResetConfirmModal,
    isHouseDialogueOpen,
    setIsHouseDialogueOpen,
    activeCityDialogue,
    setActiveCityDialogue,
    tavernActiveDialogue,
    setTavernActiveDialogue,
    isTavernContractBoardOpen,
    setIsTavernContractBoardOpen,
    shopActiveDialogue,
    setShopActiveDialogue,
    workshopActiveDialogue,
    setWorkshopActiveDialogue,
    coliseumActiveDialogue,
    setColiseumActiveDialogue,
    setLastCityPlayerPos,
    isAnyGlobalModalOpen,
    returnToMenuAfterModalRef,
    showRetireConfirm,
    setShowRetireConfirm,
    selectBankedCrestModal,
    setSelectBankedCrestModal,
    ascendedCutscene,
    setAscendedCutscene,
    spellToConfirm,
    hechizoEnEspera,
    cancelSpellCast,
    modalEleccionDobleRef,
    modalEscaleraRef,
    modalLimiteCriaturasRef,
    loadSavedProgress,
    startNewCampaignFlow,
    launchSelectedCampaign,
    requestAppFullscreen,
  });

  return (
    <ErrorBoundary
      key="eb_app_safe"
      fallbackTitle="SE PRODUJO UN ERROR INESPERADO"
      fallbackMessage="Se detectó un fallo de interfaz. Puedes regresar a la pantalla segura sin perder tu progreso."
      resetLabel="Volver al Título"
      onResetToSafeScreen={() => {
        clearAiTimeouts();
        clearRollDiceTimeout();
        clearCombatFxTimeouts();
        clearCombatResolutionTimeouts();
        setCombatLock(false);
        setPendingLevelUpQueue([]);
        setLevelUpChoiceModal(null);
        setIsCampaignLoadingActive(false);
        setIsCombatLoadingActive(false);
        setActiveCityDialogue(null);
        setTavernActiveDialogue(null);
        setIsTavernContractBoardOpen(false);
        setShopActiveDialogue(null);
        setWorkshopActiveDialogue(null);
        setColiseumActiveDialogue(null);
        setIsHouseDialogueOpen(false);
        setCurrentVisitedHouse(null);
        pendingPostRewardCityExitRef.current = false;
        setCurrentScreen('TITLE');
        setGameState((prev) => ({ ...prev, status: 'START' }));
      }}
    >
      <div
        className="fixed inset-0 w-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col bg-slate-950 text-white font-sans select-none pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)]"
        style={{ height: '100dvh', width: '100vw' }}
      >
        {isPortrait && <PortraitOrientationOverlay />}

        <MelancholicMusicPlayer
          url={resolvedBgmUrl}
          isPlaying={isMusicPlaying}
          isMuted={isMusicMuted}
          volume={musicVolume}
        />

        {currentScreen === 'CITY_EXPLORATION' && !isCodexOpen && (
          <CityExplorationHud
            isTopHudVisible={isTopHudVisible}
            onToggleTopHud={() => setIsTopHudVisible((prev) => !prev)}
            cityTimeOfDay={cityTimeOfDay}
            cityCameraAngle={cityCameraAngle}
            setCityCameraAngle={setCityCameraAngle}
            cityZoomLevel={cityZoomLevel}
            setCityZoomLevel={setCityZoomLevel}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleAppFullscreen}
            isUnresolvedTournament={isUnresolvedTournament}
            onSaveProgress={saveProgress}
            onOpenGameMenu={() => setIsGameMenuOpen(true)}
          />
        )}

        <div className="flex-1 w-full min-h-0 relative flex flex-col overflow-hidden">
          {currentScreen === 'SPLASH' && (
            <SplashScreenOverlay
              onContinue={() => {
                requestAppFullscreen();
                setCurrentScreen('TITLE');
              }}
            />
          )}

          {currentScreen === 'TITLE' && (
            <TitleView
              hasSavedGame={hasSavedGame}
              checkHasActualSavedGame={checkHasActualSavedGame}
              titleSelectedIndex={titleSelectedIndex}
              setTitleSelectedIndex={setTitleSelectedIndex}
              onContinue={() => {
                requestAppFullscreen();
                loadSavedProgress();
              }}
              onNewCampaign={() => {
                requestAppFullscreen();
                startNewCampaignFlow();
              }}
              onExit={() => {
                gameAudio.playCrispClick();
                setShowExitConfirmModal(true);
              }}
              onOpenAssetDownloader={() => {
                gameAudio.playCrispClick();
                setIsAssetDownloaderOpen(true);
              }}
              FullscreenGameLogo={FullscreenGameLogo}
            />
          )}

          {currentScreen === 'CAMPAIGN_HUB' && (
            <CampaignHubView
              onReturnToTitle={() => setShowReturnTitleConfirmModal(true)}
              onEnterCity={() => {
                requestAppFullscreen();
                const settledNow = isCityEnvironmentLoadSettled();
                setLoadingCampaignMeta(buildCampaignLoadingMeta(activeCampaignIndex));
                setIsCityModelsReady(settledNow);
                setIsCitySceneReady(false);
                setIsCampaignLoadingActive(!settledNow);
                setCurrentScreen('CITY_EXPLORATION');
              }}
              onOpenCampaigns={() => {
                requestAppFullscreen();
                setIsCampaignSelectorOpen(true);
              }}
              onOpenColiseum={() => {
                if (isUnresolvedTournament) {
                  gameAudio.playErrorBuzz();
                  triggerBattleMessage(
                    '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de entrar al Coliseo Infinito.',
                    '#ef4444'
                  );
                  return;
                }
                if (!checkDeckComplete('entrar al Coliseo')) return;
                setSurvivalOriginScreen('CAMPAIGN_HUB');
                setIsColiseumDifficultyModalOpen(true);
              }}
              onOpenWorkshop={() => {
                setPreviousScreenBeforeWorkshop('CAMPAIGN_HUB');
                setCurrentScreen('WORKSHOP');
              }}
              onOpenShop={() => {
                setPreviousScreenBeforeShop('CAMPAIGN_HUB');
                setCurrentScreen('SHOP');
              }}
              onOpenCodex={() => setCurrentScreen('CODEX_BOOK')}
              onOpenSpellbook={() => {
                setPreviousScreenBeforeSpellbook('CAMPAIGN_HUB');
                setCurrentScreen('SPELLBOOK');
              }}
              onOpenGameMenu={() => setIsGameMenuOpen(true)}
              onSaveGame={saveProgress}
              hasStartedAnyCampaign={hasStartedAnyCampaign}
              hasEnteredCampaignSession={hasEnteredCampaignSession}
              isForgeUnlocked={unlockedCampaigns.includes(3)}
              isKeyboardNavigationBlocked={isAnyGlobalModalOpen}
              onOpenForge={() => {
                setPreviousScreenBeforeForge('CAMPAIGN_HUB');
                setCurrentScreen('FORGE');
              }}
            />
          )}

          {currentScreen === 'WORKSHOP' && (
            <WorkshopView
              playerDeck={playerDeck}
              setPlayerDeck={setPlayerDeck}
              playerDeckRef={playerDeckRef}
              orbBank={orbBank}
              setOrbBank={setOrbBank}
              orbBankRef={orbBankRef}
              playerLevel={playerLevel}
              onClose={() => setCurrentScreen(previousScreenBeforeWorkshop)}
              checkDeckComplete={checkDeckComplete}
              triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              descFontSize={descFontSize}
              deckPresets={deckPresets}
              activeDeckPresetIndex={activeDeckPresetIndex}
              saveCurrentDeckToPreset={saveCurrentDeckToPreset}
              loadDeckFromPreset={loadDeckFromPreset}
              onClearActivePreset={() => setActiveDeckPresetIndex(null)}
              fuseDice={fuseDice}
              FullscreenWorkshopBackground={FullscreenWorkshopBackground}
            />
          )}

          {currentScreen === 'FORGE' && (
            <ForgeView
              setPlayerDeck={setPlayerDeck}
              setOrbBank={setOrbBank}
              forgeInventory={forgeInventory}
              setForgeInventory={setForgeInventory}
              forgeMasteryLevel={forgeMasteryLevel}
              setForgeMasteryLevel={setForgeMasteryLevel}
              forgeMasteryExp={forgeMasteryExp}
              setForgeMasteryExp={setForgeMasteryExp}
              forgeTotalAttempts={forgeTotalAttempts}
              setForgeTotalAttempts={setForgeTotalAttempts}
              forgeTotalSuccesses={forgeTotalSuccesses}
              setForgeTotalSuccesses={setForgeTotalSuccesses}
              onClose={() => setCurrentScreen(previousScreenBeforeForge)}
              activeCampaignIndex={activeCampaignIndex}
              nextCampaignRandom={nextCampaignRandom}
              triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              RARIDADES={RARIDADES}
              descFontSize={descFontSize}
              FullscreenForgeBackground={FullscreenForgeBackground}
            />
          )}

          {currentScreen === 'SPELLBOOK' && (
            <GrimoireView
              unlockedSpells={unlockedSpells}
              maxSpellSlots={maxSpellSlots}
              equippedSpells={equippedSpells}
              setEquippedSpells={setEquippedSpells}
              playerLevel={playerLevel}
              onClose={() => setCurrentScreen(previousScreenBeforeSpellbook || 'CAMPAIGN_HUB')}
              onOpenShop={() => {
                setPreviousScreenBeforeShop('SPELLBOOK');
                setCurrentScreen('SHOP');
              }}
              FullscreenLibroBackground={FullscreenLibroBackground}
              GRIMOIRE_SPELLS={CATALOG_GRIMOIRE_SPELLS}
              MAIN_CDN_BASE={MAIN_CDN_BASE}
              MAIN_RAW_BASE={MAIN_RAW_BASE}
              descFontSize={descFontSize}
              triggerNotification={(text, color) => triggerBattleMessage(text, color)}
            />
          )}

          {(currentScreen === 'CODEX_BOOK' || isCodexOpen) && (
            <CodexView
              positioning={isCodexOpen ? 'fixed' : 'absolute'}
              zIndexClass={isCodexOpen ? 'z-[140]' : 'z-20'}
              playerDeck={playerDeck}
              orbBank={orbBank}
              masterOrbs={masterCustomization.attachedOrbs}
              unlockedSpells={unlockedSpells}
              defeatedAlleyOpponents={defeatedAlleyOpponents}
              defeatedTournamentContenders={defeatedTournamentContenders}
              isChampion={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
              tournamentRound={tournamentRound}
              campaignPhase={campaignPhase}
              activeCampaignIndex={activeCampaignIndex}
              campaignsProgress={campaignsProgress}
              onClose={() => {
                setIsCodexOpen(false);
                if (currentScreen === 'CODEX_BOOK') {
                  setCurrentScreen('CAMPAIGN_HUB');
                }
              }}
              FullscreenCodexBackground={FullscreenCodexBackground}
              isKeyboardBlocked={
                isGameMenuOpen ||
                isStatsModalOpen ||
                isTrophyModalOpen ||
                isTieredModalOpen ||
                isMasterPieceModalOpen ||
                showSaveConfirmModal ||
                showExitConfirmModal ||
                showReturnTitleConfirmModal ||
                Boolean(inspectedCreature)
              }
            />
          )}

          {currentScreen === 'SHOP' && (
            <ShopView
              playerGold={playerGold}
              setPlayerGold={setPlayerGold}
              playerDeck={playerDeck}
              setPlayerDeck={setPlayerDeck}
              orbBank={orbBank}
              setOrbBank={setOrbBank}
              unlockedSpells={unlockedSpells}
              setUnlockedSpells={setUnlockedSpells}
              maxSpellSlots={maxSpellSlots}
              setMaxSpellSlots={setMaxSpellSlots}
              playerLevel={playerLevel}
              onClose={() => setCurrentScreen(previousScreenBeforeShop || 'CAMPAIGN_HUB')}
              GRIMOIRE_SPELLS={CATALOG_GRIMOIRE_SPELLS}
              ELEMENT_ORBS={CATALOG_ELEMENT_ORBS}
              OrbThumbnail={OrbThumbnail}
              GoldCoinIcon={GoldCoinIcon}
              FullscreenShopBackground={FullscreenShopBackground}
              MAIN_CDN_BASE={MAIN_CDN_BASE}
              MAIN_RAW_BASE={MAIN_RAW_BASE}
            />
          )}

          {currentScreen === 'CITY_EXPLORATION' && (!isCampaignLoadingActive || isCityModelsReady) && (
            <ErrorBoundary
              key="eb_city"
              fallbackTitle="ERROR EN EL ENTORNO 3D DE LA CIUDAD"
              fallbackMessage="El dispositivo no pudo renderizar la escena 3D de la Ciudadela."
              onResetToSafeScreen={() => {
                setIsCampaignLoadingActive(false);
                setCurrentScreen('CAMPAIGN_HUB');
              }}
            >
              <CityExplorationView
                playerName={playerName}
                activeCampaignIndex={activeCampaignIndex}
                isChampionOfCampaign={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
                completionsCount={campaignsProgress[activeCampaignIndex]?.completionsCount || 0}
                isGameMenuOpen={isGameMenuOpen}
                isCodexOpen={isCodexOpen}
                isTrophyOpen={isTrophyModalOpen}
                isSaveModalOpen={showSaveConfirmModal}
                isInspecting={Boolean(inspectedCreature)}
                pendingRewardModal={pendingRewardModal}
                isGlobalModalOpen={isAnyGlobalModalOpen}
                cityCameraAngle={cityCameraAngle}
                cityZoomLevel={cityZoomLevel}
                activeCityDialogue={activeCityDialogue}
                setActiveCityDialogue={setActiveCityDialogue}
                lastCityPlayerPos={lastCityPlayerPos}
                setLastCityPlayerPos={setLastCityPlayerPos}
                campaignPhase={campaignPhase}
                alleyCurrentFight={alleyCurrentFight}
                defeatedAlleyOpponents={defeatedAlleyOpponents}
                cityTimeOfDay={cityTimeOfDay}
                onStartAlleyFight={(oppId, spawnPos) => startCampaignEncounter(oppId, spawnPos)}
                onEnterArena={handleEnterArena}
                onEnterShop={handleEnterShop}
                onEnterWorkshop={handleEnterWorkshop}
                onEnterTavern={handleEnterTavern}
                onOpenCodex={handleOpenCodex}
                onOpenSpellbook={handleOpenSpellbook}
                onReturnToHub={handleReturnToHub}
                onEnterHouse={handleEnterHouse}
                onSceneReady={() => setIsCitySceneReady(true)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'SHOP_INTERIOR' && (
            <ErrorBoundary
              key="eb_shop_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DE LA TIENDA"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <ShopInteriorView
                playerName={playerName}
                isModalActive={isAnyGlobalModalOpen || isTrophyModalOpen}
                shopActiveDialogue={shopActiveDialogue}
                setShopActiveDialogue={setShopActiveDialogue}
                onOpenStoreCatalog={() => {
                  setPreviousScreenBeforeShop('SHOP_INTERIOR');
                  setCurrentScreen('SHOP');
                }}
                onExitShop={handleExitShop}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'WORKSHOP_INTERIOR' && (
            <ErrorBoundary
              key="eb_workshop_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DEL TALLER"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <WorkshopInteriorView
                playerName={playerName}
                isForgeUnlocked={unlockedCampaigns.includes(3)}
                isModalActive={isAnyGlobalModalOpen || isTrophyModalOpen}
                workshopActiveDialogue={workshopActiveDialogue}
                setWorkshopActiveDialogue={setWorkshopActiveDialogue}
                onOpenWorkshopCatalog={() => {
                  setPreviousScreenBeforeWorkshop('WORKSHOP_INTERIOR');
                  setCurrentScreen('WORKSHOP');
                }}
                onOpenForgeCatalog={() => {
                  if (!unlockedCampaigns.includes(3)) {
                    gameAudio.playErrorBuzz();
                    triggerBattleMessage(
                      '🔒 La Gran Fragua requiere desbloquear las campañas avanzadas.',
                      '#f43f5e'
                    );
                    return;
                  }
                  setPreviousScreenBeforeForge('WORKSHOP_INTERIOR');
                  setCurrentScreen('FORGE');
                }}
                onExitWorkshop={handleExitWorkshop}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'COLISEUM_INTERIOR' && (
            <ErrorBoundary
              key="eb_coliseum_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DEL COLISEO"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <ColiseumView
                playerName={playerName}
                campaignPhase={campaignPhase}
                alleyFightNumber={Math.min(12, defeatedAlleyOpponents.length)}
                isColiseumCleared={Boolean(
                  campaignsProgress[0]?.completed ||
                    campaignsProgress[activeCampaignIndex]?.completed ||
                    (campaignsProgress[activeCampaignIndex]?.completionsCount || 0) > 0 ||
                    survivalHighScore >= 5
                )}
                isRepeatedTournament={Boolean(
                  campaignsProgress[activeCampaignIndex]?.completed &&
                    (campaignsProgress[activeCampaignIndex]?.completionsCount || 0) >= 1
                )}
                tournamentRound={tournamentRound}
                isModalActive={
                  isAnyGlobalModalOpen || isColiseumDifficultyModalOpen || isTrophyModalOpen
                }
                activeDialogue={coliseumActiveDialogue}
                setActiveDialogue={setColiseumActiveDialogue}
                onStartTournamentBattle={() => startCampaignEncounter()}
                onStartSurvivalColiseum={() => {
                  if (isUnresolvedTournament) {
                    gameAudio.playErrorBuzz();
                    triggerBattleMessage(
                      '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de iniciar el Coliseo Infinito.',
                      '#ef4444'
                    );
                    return;
                  }
                  setSurvivalOriginScreen('COLISEUM_INTERIOR');
                  setIsColiseumDifficultyModalOpen(true);
                }}
                onOpenGladiatorDuel={() => {
                  if (isUnresolvedTournament) {
                    gameAudio.playErrorBuzz();
                    triggerBattleMessage(
                      '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de iniciar el Desafío de Gladiadores.',
                      '#ef4444'
                    );
                    return;
                  }
                  const isCleared = Boolean(
                    campaignsProgress[0]?.completed ||
                      campaignsProgress[activeCampaignIndex]?.completed ||
                      (campaignsProgress[activeCampaignIndex]?.completionsCount || 0) > 0 ||
                      survivalHighScore >= 5
                  );
                  if (!isCleared) {
                    gameAudio.playErrorBuzz();
                    triggerBattleMessage(
                      '🔒 El Desafío de Gladiadores requiere haber superado el Coliseo.',
                      '#f43f5e'
                    );
                    return;
                  }
                  setIsGladiatorDuelModalOpen(true);
                }}
                onExitColiseum={handleExitColiseum}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'TAVERN_INTERIOR' && (
            <ErrorBoundary
              key="eb_tavern_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DE LA TABERNA"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <TavernInteriorView
                playerName={playerName}
                dailyContracts={dailyContracts}
                setDailyContracts={setDailyContractsInternal}
                playerLevel={playerLevel}
                playerGold={playerGold}
                setPlayerGold={setPlayerGold}
                unlockedCampaigns={unlockedCampaigns}
                isAnyGlobalModalOpen={isAnyGlobalModalOpen}
                isTrophyModalOpen={isTrophyModalOpen}
                tavernActiveDialogue={tavernActiveDialogue}
                setTavernActiveDialogue={setTavernActiveDialogue}
                isTavernContractBoardOpen={isTavernContractBoardOpen}
                setIsTavernContractBoardOpen={setIsTavernContractBoardOpen}
                onOpenSpellbook={() => {
                  setPreviousScreenBeforeSpellbook('TAVERN_INTERIOR');
                  setCurrentScreen('SPELLBOOK');
                }}
                onOpenCodex={() => setIsCodexOpen(true)}
                onExitTavern={handleExitTavern}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
                onRefreshDailyContracts={syncDailyContractsForToday}
                onClaimContractAchievement={(cId) => {
                  const contractMaterials =
                    dailyContracts.find((c) => c.id === cId)?.rewardMaterials ||
                    MASTER_CONTRACTS_POOL.find((c) => c.id === cId)?.rewardMaterials;
                  if (contractMaterials && Object.keys(contractMaterials).length > 0) {
                    setForgeInventory((inv) => {
                      const next = { ...inv };
                      Object.entries(contractMaterials).forEach(([matId, qty]) => {
                        if (qty > 0) {
                          next[matId] = (next[matId] || 0) + qty;
                        }
                      });
                      return next;
                    });
                  }
                  setAchievements((prev) =>
                    prev.map((a) => {
                      if (a.id === 'ach_contract_first_claim') {
                        return { ...a, progress: 1, isUnlocked: true };
                      }
                      if (a.id === 'ach_contract_five_claims') {
                        const nextP = Math.min(5, (a.progress || 0) + 1);
                        return { ...a, progress: nextP, isUnlocked: nextP >= 5 };
                      }
                      if (cId === 'contract_camp2_abyss' && a.id === 'ach_contract_abyss_clear') {
                        return { ...a, progress: 3, isUnlocked: true };
                      }
                      if (cId === 'contract_camp3_recruit' && a.id === 'ach_contract_recruit_clear') {
                        return { ...a, progress: 4, isUnlocked: true };
                      }
                      if (cId === 'contract_camp4_shadow' && a.id === 'ach_contract_shadow_clear') {
                        return { ...a, progress: 2, isUnlocked: true };
                      }
                      if (cId === 'contract_minion_slayer' && a.id === 'ach_contract_master_slayer') {
                        return { ...a, progress: 4, isUnlocked: true };
                      }
                      if (
                        cId === 'contract_coliseum_gladiator' &&
                        a.id === 'ach_contract_coliseum_glory'
                      ) {
                        return { ...a, progress: 2, isUnlocked: true };
                      }
                      return a;
                    })
                  );
                }}
                triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'HOUSE_INTERIOR' && currentVisitedHouse && (
            <ErrorBoundary
              key="eb_house_interior"
              fallbackTitle="ERROR EN EL INTERIOR 3D"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <HouseInteriorView
                currentVisitedHouse={currentVisitedHouse}
                playerName={playerName}
                isAnyGlobalModalOpen={isAnyGlobalModalOpen}
                isHouseDialogueOpen={isHouseDialogueOpen}
                setIsHouseDialogueOpen={setIsHouseDialogueOpen}
                completedHouseTutorials={completedHouseTutorials}
                setCompletedHouseTutorials={setCompletedHouseTutorials}
                onExit={() => {
                  gameAudio.playConfirmSelect();
                  if (currentVisitedHouse) {
                    setLastCityPlayerPos(getHouseSafeExitPos(currentVisitedHouse));
                  }
                  setIsHouseDialogueOpen(false);
                  setCurrentScreen('CITY_EXPLORATION');
                }}
                onStartLessonCombat={(house) => startHouseTutorialCombat(house)}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
                onUnlockAllTutorialsAchievement={() => {
                  setAchievementsInternal((prev) =>
                    prev.map((a) =>
                      a.id === 'ach_all_tutorials' ? { ...a, progress: 12, isUnlocked: true } : a
                    )
                  );
                  syncSovereignUnlocksNow({ completedHouseTutorialsCount: 12 });
                  gameAudio.playVictoryFanfare();
                  triggerBattleMessage(
                    '🏆 ¡LOGRO Y AUREOLA DESBLOQUEADOS: GRAN ERUDITO Y AUREOLA REY CELESTE! (12/12 Lecciones)',
                    '#fbbf24'
                  );
                }}
                triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'COMBAT' && (!isCombatLoadingActive || isCombatBoardReady) && (
            <ErrorBoundary
              key="eb_combat"
              fallbackTitle="ERROR EN LA ARENA DE COMBATE 3D"
              fallbackMessage="Ocurrió un error al cargar el tablero o los modelos 3D del combate."
              onResetToSafeScreen={() => {
                resetCombatSessionState();
                setFloatingTexts([]);
                setSpellVFXList([]);
                pendingPostRewardCityExitRef.current = false;
                setPendingRewardModal(null);
                setTutorialCompletionModal(null);
                setVictoryAchievementModal(null);
                setShowColiseumUnlockedHub(false);
                setShowSecretUnlockModal(false);
                setPendingLevelUpQueue([]);
                setLevelUpChoiceModal(null);
                setIsCombatLoadingActive(false);
                setIsSurvivalMode(false);
                setIsGladiatorDuelMode(false);
                setGladiatorDuelRival(null);
                setActiveHouseTutorial(null);
                isTutorialBattleActiveRef.current = false;
                restoreTutorialEquippedSpells();
                setCurrentScreen('CAMPAIGN_HUB');
                setGameState((prev) => ({ ...prev, status: 'START' }));
              }}
            >
              <CombatArenaView
                units={units}
                selectedUnitId={selectedUnitId}
                cellMov={cellMov}
                cellAtq={cellAtq}
                cellInv={cellInv}
                rollingDiceAnimation={rollingDiceAnimation}
                floatingTexts={floatingTexts}
                spellVFXList={spellVFXList}
                specialRunes={specialRunes}
                resultadoDados={resultadoDados}
                cityTimeOfDay={cityTimeOfDay}
                isGameMenuOpen={isGameMenuOpen}
                isHowToPlayOpen={isHowToPlayOpen}
                isCombatLoadingActive={isCombatLoadingActive}
                gameStateStatus={gameState.status}
                onTileClick={handleTileClick}
                onUnitClick={handleUnitClick}
                jugadorActivo={jugadorActivo}
                mana={mana}
                playerName={playerName}
                dadosLanzados={dadosLanzados}
                isCombatActionLocked={isCombatActionLocked || isAiRunningRef.current}
                onRollDice={rollTurnDice}
                invocacionPendiente={invocacionPendiente}
                nivelPendiente={nivelPendiente}
                esTransmutacionDirecta={esTransmutacionDirecta}
                isBankedSummonPending={isBankedSummonPending}
                onBankCrest={bankLevelCrest}
                onCancelInvocation={cancelInvocation}
                onSummonWithMana={summonWithMana}
                equippedSpells={equippedSpells}
                hechizoEnEspera={hechizoEnEspera}
                onSelectSpell={selectSpell}
                onCancelSpell={cancelSpellCast}
                lastPlayerMoveAction={lastPlayerMoveAction}
                onUndoMove={undoLastPlayerMove}
                onPassTurn={passTurn}
                onRetire={handleCombatRetireClick}
                campaignPhase={campaignPhase}
                isTutorialBattle={Boolean(activeHouseTutorial)}
                isAlleyBattle={Boolean(activeAlleyOpponent)}
                isSurvivalMode={isSurvivalMode}
                isGladiatorDuelMode={isGladiatorDuelMode}
                fichas={fichas}
                onSummonBankedCrest={summonBankedCrest}
                currentOpponentId={currentOpponentId}
                selectBankedCrestModal={selectBankedCrestModal}
                onCloseBankedCrestModal={handleCloseBankedCrestModal}
                onExecuteSummonFromBank={executeSummonFromBank}
                modalLimiteCriaturas={modalLimiteCriaturas}
                onCloseModalLimiteCriaturas={handleCloseModalLimiteCriaturas}
                onBankCrestFromLimit={handleBankCrestFromLimit}
                onConvertCrestToMana={handleConvertCrestToMana}
                showRetireConfirm={showRetireConfirm}
                onCloseRetireConfirm={handleCloseRetireConfirm}
                onExecuteRetire={handleExecuteRetire}
                modalEleccionDoble={modalEleccionDoble}
                onCloseModalEleccionDoble={handleCloseModalEleccionDoble}
                onSummonDouble={handleChooseInvocar}
                onBankDouble={handleChooseGuardar}
                modalEscalera={modalEscalera}
                onCloseModalEscalera={handleCloseModalEscalera}
                onChooseLadderBuff={handleChooseLadderBuff}
                spellToConfirm={spellToConfirm}
                onCloseSpellToConfirm={cancelSpellCast}
                onConfirmCastSpell={confirmSpellCast}
                emergentGladiatorBark={emergentGladiatorBark}
                setEmergentGladiatorBark={setEmergentGladiatorBark}
                activeHouseTutorial={activeHouseTutorial}
                tutorialCurrentStep={tutorialCurrentStep}
                completedHouseTutorials={completedHouseTutorials}
                onFinishTutorialEarly={handleFinishTutorialEarly}
                onOpenGameMenu={handleOpenGameMenuModal}
                isOverlayBlockingHud={
                  Boolean(isCombatLoadingActive) ||
                  Boolean(isGameMenuOpen) ||
                  Boolean(isHowToPlayOpen) ||
                  Boolean(isCodexOpen) ||
                  Boolean(isStatsModalOpen) ||
                  Boolean(showSaveConfirmModal) ||
                  Boolean(showExitConfirmModal) ||
                  Boolean(showReturnTitleConfirmModal) ||
                  Boolean(modalEleccionDoble) ||
                  Boolean(modalEscalera) ||
                  Boolean(showRetireConfirm) ||
                  Boolean(showDefeatResultModal) ||
                  Boolean(showDrawResultModal) ||
                  Boolean(selectBankedCrestModal) ||
                  Boolean(modalLimiteCriaturas) ||
                  Boolean(spellToConfirm) ||
                  Boolean(ascendedCutscene) ||
                  Boolean(pendingRewardModal) ||
                  Boolean(tutorialCompletionModal) ||
                  Boolean(levelUpChoiceModal) ||
                  Boolean(victoryAchievementModal) ||
                  Boolean(showColiseumUnlockedHub) ||
                  Boolean(showSecretUnlockModal) ||
                  Boolean(inspectedCreature) ||
                  Boolean(deckIncompleteModal) ||
                  Boolean(deckFullModal) ||
                  Boolean(isTieredModalOpen) ||
                  Boolean(isMasterPieceModalOpen) ||
                  Boolean(isAssetDownloaderOpen) ||
                  Boolean(isTrophyModalOpen) ||
                  Boolean(showDevPanel)
                }
              />
            </ErrorBoundary>
          )}
        </div>

        {showDevPanel && (
          <DevTestingPanel
            onClose={() => setShowDevPanel(false)}
            onAddGold={() => {
              setPlayerGold((g) => g + 500);
              gameAudio.playCoinPickup();
            }}
            onMaxMana={() => {
              updateManaSync({ J1: 10, J2: 10 });
              gameAudio.playPowerupChime();
            }}
            onDamageAiMaster={() => {
              const enemyMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra);
              if (enemyMaster && enemyMaster.hpActual > 0) {
                const nextHp = Math.max(0, enemyMaster.hpActual - 8);
                recordBattleCombatStat({
                  damageDealt: Math.min(8, enemyMaster.hpActual),
                  enemiesDefeated: nextHp <= 0 ? 1 : 0,
                });
                updateUnitsSync((prev) =>
                  prev.map((u) => (u.id === enemyMaster.id ? { ...u, hpActual: nextHp } : u))
                );
                spawnFloatingText('-8 HP', enemyMaster.posicion, '#ef4444');
                gameAudio.playSwordClash();
                if (nextHp <= 0) {
                  setShowDevPanel(false);
                  handleMasterDefeated(1);
                }
              }
            }}
            onInvokeTitan={() => {
              setNivelPendiente(7);
              setMaestriaPendiente(6);
              invocacionPendienteRef.current = true;
              setInvocacionPendiente(true);
              markInvocationZones(7);
            }}
          />
        )}

        <GameMenuModal
          isOpen={isGameMenuOpen}
          onClose={() => setIsGameMenuOpen(false)}
          currentScreen={currentScreen}
          isSfxMuted={isSfxMuted}
          setIsSfxMuted={setIsSfxMuted}
          isMusicMuted={isMusicMuted}
          setIsMusicMuted={setIsMusicMuted}
          musicVolume={musicVolume}
          setMusicVolume={setMusicVolume}
          descFontSize={descFontSize}
          setDescFontSize={setDescFontSize}
          isFullscreen={isFullscreen}
          toggleAppFullscreen={toggleAppFullscreen}
          onOpenMasterPiece={handleOpenMasterPiece}
          onOpenStats={handleOpenStats}
          onOpenTrophies={handleOpenTrophies}
          onOpenTieredAchievements={handleOpenTieredAchievements}
          onOpenSaveMenu={saveProgress}
          isSaveLockedInTournament={isSaveBlockedByTournament}
          onReturnToHub={handleReturnToHub}
          FullscreenMenuBackground={FullscreenMenuBackground}
        />

        <StatsModal
          isOpen={isStatsModalOpen}
          onClose={() => {
            setIsStatsModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          playerName={playerName}
          statsWon={statsWon}
          statsCampaignLosses={statsCampaignLosses}
          statsColiseumLosses={statsColiseumLosses}
          survivalHighScore={survivalHighScore}
          statsMinionsSummoned={statsMinionsSummoned}
          campaignsProgress={campaignsProgress}
          achievements={achievements}
          unlockedCampaigns={unlockedCampaigns}
          maxPlayerHp={maxPlayerHp}
          playerLevel={playerLevel}
          playerExp={playerExp}
          forgeMasteryLevel={forgeMasteryLevel}
          forgeMasteryExp={forgeMasteryExp}
          forgeTotalAttempts={forgeTotalAttempts}
          forgeTotalSuccesses={forgeTotalSuccesses}
          onOpenAchievements={() => {
            syncAchievementsNow();
            setIsStatsModalOpen(false);
            setIsTrophyModalOpen(true);
          }}
          FullscreenStatsBackground={FullscreenMenuBackground}
        />

        <AchievementsManager
          isTrophyModalOpen={isTrophyModalOpen}
          setIsTrophyModalOpen={setIsTrophyModalOpen}
          isTieredModalOpen={isTieredModalOpen}
          setIsTieredModalOpen={setIsTieredModalOpen}
          onCloseTrophyModal={() => {
            setIsTrophyModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          onCloseTieredModal={() => {
            setIsTieredModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          achievements={achievements}
          onClaimTrophyReward={handleClaimTrophyReward}
          trophyCategory={trophyCategory}
          setTrophyCategory={setTrophyCategory}
          isCampaign4Unlocked={unlockedCampaigns.includes(3)}
          descFontSize={descFontSize}
          tieredAchievements={tieredAchievements}
          onClaimTierReward={handleClaimTieredReward}
        />

        <ConfirmationModals
          showResetConfirmModal={showResetConfirmModal}
          setShowResetConfirmModal={setShowResetConfirmModal}
          onConfirmReset={() => {
            setNameInput('');
            setShowNameModal(true);
          }}
          showSaveConfirmModal={showSaveConfirmModal}
          setShowSaveConfirmModal={setShowSaveConfirmModal}
          onExecuteSaveGame={executeSaveGame}
          showReturnTitleConfirmModal={showReturnTitleConfirmModal}
          setShowReturnTitleConfirmModal={setShowReturnTitleConfirmModal}
          onConfirmReturnToTitle={() => {
            setShowReturnTitleConfirmModal(false);
            setIsCampaignLoadingActive(false);
            setIsCombatLoadingActive(false);
            setLoadingCampaignMeta(null);
            setCombatLoadingMeta(null);
            resetCombatSessionState();
            setFloatingTexts([]);
            setSpellVFXList([]);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            setTournamentSavedSnapshot(null);
            setPendingTournamentContender(null);
            setHasStartedAnyCampaign(false);
            setHasEnteredCampaignSession(false);
            gameStatusRef.current = 'START';
            setGameState((prev) => ({ ...prev, status: 'START' }));
            currentScreenRef.current = 'TITLE';
            setCurrentScreen('TITLE');
            gameAudio.playCrispClick();
            if (checkHasActualSavedGame()) {
              loadSavedProgress({ targetScreen: 'TITLE' });
            } else {
              setHasSavedGame(false);
            }
          }}
          showExitConfirmModal={showExitConfirmModal}
          setShowExitConfirmModal={setShowExitConfirmModal}
          onConfirmExitGame={() => {
            const navAny = navigator as any;
            if (navAny?.app?.exitApp) {
              try {
                navAny.app.exitApp();
                return;
              } catch (_) {}
            }
            if (navAny?.device?.exitApp) {
              try {
                navAny.device.exitApp();
                return;
              } catch (_) {}
            }
            try {
              window.close();
            } catch (_) {}
            try {
              window.parent.postMessage({ type: 'EXIT_GAME' }, '*');
            } catch (_) {}
            setShowExitConfirmModal(false);
            setCurrentScreen('TITLE');
          }}
        />

        <CampaignSelectorModal
          isOpen={isCampaignSelectorOpen}
          onClose={() => setIsCampaignSelectorOpen(false)}
          selectedCampaignIndex={selectedCampaignIndex}
          setSelectedCampaignIndex={setSelectedCampaignIndex}
          unlockedCampaigns={unlockedCampaigns}
          activeCampaignIndex={activeCampaignIndex}
          campaignsProgress={campaignsProgress}
          isTournamentInProgress={isUnresolvedTournament}
          onLaunchCampaign={(idx, restart) => launchSelectedCampaign(idx, restart)}
          onShowLockedAlert={(modalData) => setLockedCampaignAlertModal(modalData)}
        />

        <CombatPreloaderScreen
          isOpen={isCombatLoadingActive}
          encounterTitle={combatLoadingMeta?.title || 'Arena de Combate'}
          encounterSubtitle={combatLoadingMeta?.subtitle}
          accentColor={combatLoadingMeta?.accent || '#f59e0b'}
          bgUrl={combatLoadingMeta?.bgUrl}
          bgCandidates={combatLoadingMeta?.bgCandidates}
          onBoardReady={() => setIsCombatBoardReady(true)}
          onCancel={() => {
            setIsCombatLoadingActive(false);
            setIsSurvivalMode(false);
            setIsGladiatorDuelMode(false);
            setGladiatorDuelRival(null);
            activeAlleyOpponentRef.current = null;
            setActiveAlleyOpponent(null);
            if (
              campaignPhase === 'TOURNAMENT' &&
              !isSurvivalMode &&
              !isGladiatorDuelMode &&
              Boolean(activeTournamentContender)
            ) {
              if (tournamentRound === 1) {
                setTournamentSavedSnapshot(null);
                setActiveTournamentContender(null);
                setPendingTournamentContender(null);
                setCampaignsProgress((prev) => ({
                  ...prev,
                  [activeCampaignIndex]: {
                    ...prev[activeCampaignIndex],
                    tournamentSavedSnapshot: null,
                  },
                }));
              } else {
                setPendingTournamentContender(activeTournamentContender);
                setActiveTournamentContender(null);
              }
            }
            const targetScreen = combatOriginScreenRef.current || 'CAMPAIGN_HUB';
            if (targetScreen === 'COLISEUM_INTERIOR') {
              setLastCityPlayerPos([0, 0, -32.0]);
            }
            setCurrentScreen(targetScreen);
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
          onLoaded={() => {
            setIsCombatBoardReady(true);
            setIsCombatLoadingActive(false);
            if (specialRunes.length > 0) {
              setTimeout(() => {
                triggerBattleMessage(
                  isSurvivalMode
                    ? `🔥 ¡COLISEO AVANZADO: EL SUELO ARDE CON ${specialRunes.length} RUNAS MÍSTICAS DE PODER!`
                    : `🔮 ¡EL TABLERO CONTIENE ${specialRunes.length} CASILLAS CON RUNAS MÍSTICAS (Fuego, Curación o Maná)!`,
                  isSurvivalMode ? '#f43f5e' : activeCampaignIndex === 3 ? '#22d3ee' : '#f97316'
                );
              }, 600);
            }
          }}
        />

        <CampaignLoadingScreen
          isOpen={isCampaignLoadingActive}
          campaignNumber={loadingCampaignMeta?.num || 1}
          campaignTitle={loadingCampaignMeta?.title || 'El Camino al Torneo'}
          accentColor={loadingCampaignMeta?.accent || '#f59e0b'}
          bgUrl={loadingCampaignMeta?.bgUrl}
          isSceneReady={isCitySceneReady}
          onModelsReady={() => setIsCityModelsReady(true)}
          onCancel={() => {
            setIsCampaignLoadingActive(false);
            setCurrentScreen('CAMPAIGN_HUB');
          }}
          onLoaded={() => {
            setIsCityModelsReady(true);
            setIsCampaignLoadingActive(false);
            gameAudio.playVictoryFanfare();
            triggerBattleMessage(
              `¡Modelos 3D e iluminación cargados! Explora la Ciudadela y combate.`,
              loadingCampaignMeta?.accent || '#fbbf24'
            );
          }}
        />

        <ColiseumDifficultyModal
          isOpen={isColiseumDifficultyModalOpen}
          onClose={() => setIsColiseumDifficultyModalOpen(false)}
          survivalDifficulty={survivalDifficulty}
          setSurvivalDifficulty={setSurvivalDifficulty}
          onStartSurvival={(diff) => {
            setIsColiseumDifficultyModalOpen(false);
            if (!checkDeckComplete('entrar al Coliseo')) {
              return;
            }
            requestAppFullscreen();
            gameAudio.playConfirmSelect();
            setIsSurvivalMode(true);
            setSurvivalWave(1);
            setSurvivalDifficulty(diff);
            lastPlayedSurvivalDifficultyRef.current = diff;
            enterCombat('survival_wave_1', undefined, undefined, {
              isSurvival: true,
              survivalDiff: diff,
              survivalWave: 1,
            });
            triggerBattleMessage(`¡ENTRANDO AL COLISEO EN MODO ${diff}!`, '#f43f5e');
          }}
          MAIN_RAW_BASE={MAIN_RAW_BASE}
          MAIN_CDN_BASE={MAIN_CDN_BASE}
        />

        <NewCampaignModal
          isOpen={showNameModal}
          nameInput={nameInput}
          setNameInput={setNameInput}
          onConfirmName={handleConfirmName}
          onClose={() => setShowNameModal(false)}
          assignedSummary={assignedSummary}
          secretCodeActivatedModal={secretCodeActivatedModal}
          playerDeck={playerDeck}
          onConfirmSummary={() => {
            setAssignedSummary(null);
            setSecretCodeActivatedModal(false);
            setCurrentScreen('CAMPAIGN_HUB');
            gameAudio.playConfirmSelect();
          }}
          FullscreenGameLogo={FullscreenGameLogo}
        />

        <SecondaryModals
          lockedCampaignAlertModal={lockedCampaignAlertModal}
          onCloseLockedCampaignAlert={() => setLockedCampaignAlertModal(null)}
          deckIncompleteModal={deckIncompleteModal}
          onCloseDeckIncomplete={() => setDeckIncompleteModal(null)}
          deckFullModal={deckFullModal}
          onCloseDeckFull={() => setDeckFullModal(false)}
          secretCodeActivatedModal={secretCodeActivatedModal && !assignedSummary}
          onCloseSecretCodeModal={() => setSecretCodeActivatedModal(false)}
          showSecretUnlockModal={showSecretUnlockModal}
          onCloseSecretUnlockModal={() => setShowSecretUnlockModal(false)}
          inspectedCreature={inspectedCreature}
          onCloseInspectedCreature={() => setInspectedCreature(null)}
          FullscreenCodexBackground={FullscreenCodexBackground}
          isHowToPlayOpen={isHowToPlayOpen}
          onCloseHowToPlay={() => setIsHowToPlayOpen(false)}
        />

        {isMasterPieceModalOpen && (
          <MasterPieceModal
            playerName={playerName}
            playerLevel={playerLevel}
            maxPlayerHp={maxPlayerHp}
            masterAtkBonus={masterAtkBonus}
            masterStartingManaBonus={masterStartingManaBonus}
            masterShieldChargeLevel={masterShieldChargeLevel}
            masterCustomization={masterCustomization}
            onUpdateMasterCustomization={setMasterCustomization}
            orbBank={orbBank}
            onUpdateOrbBank={setOrbBank}
            triggerNotification={(text, color) => triggerBattleMessage(text, color)}
            onClose={() => {
              returnToMenuAfterModalRef.current = false;
              setIsMasterPieceModalOpen(false);
              setIsGameMenuOpen(true);
            }}
          />
        )}

        {isAssetDownloaderOpen && (
          <DiskCacheModal
            isOpen={isAssetDownloaderOpen}
            onClose={() => setIsAssetDownloaderOpen(false)}
          />
        )}

        {levelUpChoiceModal && (
          <LevelUpChoiceModal
            isOpen={Boolean(levelUpChoiceModal)}
            newLevel={levelUpChoiceModal.newLevel}
            pendingRemainingCount={pendingLevelUpQueue.length}
            maxPlayerHp={maxPlayerHp}
            masterAtkBonus={masterAtkBonus}
            masterStartingManaBonus={masterStartingManaBonus}
            masterShieldChargeLevel={masterShieldChargeLevel}
            onUpgradeHp={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMaxPlayerHp((prev) => prev + 4);
              triggerBattleMessage('❤️ ¡+4 HP Máximo permanente para tu Rey Soberano!', '#10b981');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeAtk={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMasterAtkBonus((prev) => prev + 1);
              triggerBattleMessage('⚔️ ¡+1 de Ataque (ATK) permanente para tu Rey Soberano!', '#f43f5e');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeStartingMana={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMasterStartingManaBonus((prev) => prev + 1);
              triggerBattleMessage('⚡ ¡+1 de Maná inicial en todas las batallas!', '#38bdf8');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeShield={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              const nextShieldLevel = masterShieldChargeLevel + 1;
              setMasterShieldChargeLevel(nextShieldLevel);
              triggerBattleMessage(
                `🛡️ ¡Manto del Bastión Nv.${nextShieldLevel}! Empiezas cada combate con ${nextShieldLevel} ${
                  nextShieldLevel === 1 ? 'carga' : 'cargas'
                } de Escudo Arcano.`,
                '#fbbf24'
              );
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onClose={() => advanceLevelUpModal()}
          />
        )}

        {isGladiatorDuelModalOpen && (
          <GladiatorDuelModal
            playerGold={playerGold}
            activeCampaignIndex={activeCampaignIndex}
            unlockedCampaigns={unlockedCampaigns}
            completedCampaigns={Object.entries(campaignsProgress)
              .filter(([, p]) => Boolean(p?.completed))
              .map(([idx]) => Number(idx))}
            unlockedGladiators={defeatedTournamentContenders}
            onStartDuel={(contender, handicap) => {
              setIsGladiatorDuelModalOpen(false);
              if (!checkDeckComplete('entrar al Duelo de Gladiadores')) {
                return;
              }
              requestAppFullscreen();
              gameAudio.playConfirmSelect();
              setIsGladiatorDuelMode(true);
              setGladiatorDuelRival(contender);
              setGladiatorDuelHandicap(handicap);
              enterCombat(`duel_${contender.id}`, undefined, contender, {
                isGladiatorDuel: true,
                duelRival: contender,
                duelHandicap: handicap,
              });
              triggerBattleMessage(
                `⚔️ ¡DUELO DE GLADIADORES: ${contender.name.toUpperCase()} [${handicap}]!`,
                '#f59e0b'
              );
            }}
            onClose={() => setIsGladiatorDuelModalOpen(false)}
          />
        )}

        <BattleEndOverlays
          battleStats={battleCombatStats}
          pendingRewardModal={pendingRewardModal}
          setPendingRewardModal={setPendingRewardModal}
          activeCampaignIndex={activeCampaignIndex}
          playerLevel={playerLevel}
          setPlayerDeck={setPlayerDeck}
          setOrbBank={setOrbBank}
          setLevelUpChoiceModal={setLevelUpChoiceModal}
          onTriggerLevelUps={enqueueLevelUps}
          isLevelUpChoiceModalOpen={Boolean(levelUpChoiceModal)}
          triggerNotification={(text, color) => triggerBattleMessage(text, color)}
          victoryAchievementModal={victoryAchievementModal}
          onContinueFromVictoryAchievement={() => {
            setVictoryAchievementModal(null);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setJustCrownedChampion(false);
            setTournamentRound(1);
            setCurrentScreen('CITY_EXPLORATION');
            setGameState((prev) => ({ ...prev, status: 'START' }));
            gameAudio.playVictoryFanfare();
          }}
          tutorialCompletionModal={tutorialCompletionModal}
          onCloseTutorialCompletion={() => {
            gameAudio.playConfirmSelect();
            if (tutorialCompletionModal?.exitPos) {
              setLastCityPlayerPos(tutorialCompletionModal.exitPos);
            }
            setModalEscalera(null);
            setTutorialCompletionModal(null);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            setActiveCityDialogue(null);
            setCurrentScreen('CITY_EXPLORATION');
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
          showColiseumUnlockedHub={showColiseumUnlockedHub}
          onContinueFromColiseumUnlocked={() => {
            setShowColiseumUnlockedHub(false);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setCurrentScreen('CITY_EXPLORATION');
            setGameState((prev) => ({ ...prev, status: 'START' }));
            gameAudio.playConfirmSelect();
          }}
          showDefeatResultModal={showDefeatResultModal}
          onCloseDefeatResult={() => {
            const wasTutorial = Boolean(activeHouseTutorial);
            const houseExitPos = currentVisitedHouse
              ? getHouseSafeExitPos(currentVisitedHouse)
              : null;
            setShowDefeatResultModal(false);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            if (wasTutorial) {
              if (houseExitPos) setLastCityPlayerPos(houseExitPos);
              setCurrentScreen('CITY_EXPLORATION');
            } else if (isGladiatorDuelMode) {
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else if (isSurvivalMode) {
              setIsSurvivalMode(false);
              if (survivalOriginScreen === 'CAMPAIGN_HUB') {
                setCurrentScreen('CAMPAIGN_HUB');
              } else {
                setLastCityPlayerPos([0, 0, -32.0]);
                setCurrentScreen('COLISEUM_INTERIOR');
              }
            } else if (
              currentScreen === 'COMBAT' &&
              campaignPhase === 'TOURNAMENT' &&
              !activeAlleyOpponentRef.current
            ) {
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else {
              if (lastChallengedNpcCoordRef.current) {
                setLastCityPlayerPos(lastChallengedNpcCoordRef.current);
              }
              setCurrentScreen('CITY_EXPLORATION');
            }
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
          showDrawResultModal={showDrawResultModal}
          onCloseDrawResult={() => {
            const wasTutorial = Boolean(activeHouseTutorial);
            const houseExitPos = currentVisitedHouse
              ? getHouseSafeExitPos(currentVisitedHouse)
              : null;
            setShowDrawResultModal(false);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            if (wasTutorial) {
              if (houseExitPos) setLastCityPlayerPos(houseExitPos);
              setCurrentScreen('CITY_EXPLORATION');
            } else if (isGladiatorDuelMode) {
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else if (isSurvivalMode) {
              setIsSurvivalMode(false);
              if (survivalOriginScreen === 'CAMPAIGN_HUB') {
                setCurrentScreen('CAMPAIGN_HUB');
              } else {
                setLastCityPlayerPos([0, 0, -32.0]);
                setCurrentScreen('COLISEUM_INTERIOR');
              }
            } else if (
              currentScreen === 'COMBAT' &&
              campaignPhase === 'TOURNAMENT' &&
              !activeAlleyOpponentRef.current
            ) {
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else {
              if (lastChallengedNpcCoordRef.current) {
                setLastCityPlayerPos(lastChallengedNpcCoordRef.current);
              }
              setCurrentScreen('CITY_EXPLORATION');
            }
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
          isGladiatorDuelMode={isGladiatorDuelMode}
          gladiatorDuelRival={gladiatorDuelRival}
          gladiatorDuelHandicap={gladiatorDuelHandicap}
          isSurvivalMode={isSurvivalMode}
          survivalWave={survivalWave}
          survivalDifficulty={survivalDifficulty}
          campaignPhase={campaignPhase}
          isAlleyBattle={Boolean(activeAlleyOpponent)}
          isTutorialBattle={Boolean(activeHouseTutorial)}
          survivalOriginScreen={survivalOriginScreen}
          isVictoryOverlayOpen={
            gameState.status === 'VICTORY' && !pendingPostRewardCityExitRef.current
          }
          survivalHighScore={survivalHighScore}
          tournamentRound={tournamentRound}
          completedTournamentRound={
            activeTournamentContender?.phaseRound ??
            (justCrownedChampion ? 3 : Math.max(1, tournamentRound - 1))
          }
          activeTournamentContender={activeTournamentContender}
          nextTournamentContender={(() => {
            if (campaignPhase !== 'TOURNAMENT' || !activeTournamentContender || justCrownedChampion) {
              return null;
            }
            if (pendingTournamentContender && pendingTournamentContender.phaseRound === tournamentRound) {
              return pendingTournamentContender;
            }
            const roster = getTournamentRosterForCampaign(activeCampaignIndex);
            const roundContenders = roster.filter((c) => c.phaseRound === tournamentRound);
            const undefeated = roundContenders.filter(
              (c) => !defeatedTournamentContenders.includes(c.id)
            );
            return undefeated[0] || roundContenders[0] || null;
          })()}
          defeatedAlleyOpponentsCount={defeatedAlleyOpponents.length}
          isCampaignAlreadyCompleted={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
          tournamentCompletionsCount={campaignsProgress[activeCampaignIndex]?.completionsCount || 0}
          victoryRewardGold={lastVictoryGoldReward}
          victoryRewardExp={lastVictoryExpReward}
          isChampionOfCampaign={justCrownedChampion}
          onFinishAlleyReward={(willOpenLevelUp) => {
            if (showColiseumUnlockedHub) {
              pendingPostRewardCityExitRef.current = false;
              return;
            }
            if (willOpenLevelUp) {
              pendingPostRewardCityExitRef.current = true;
            } else {
              pendingPostRewardCityExitRef.current = false;
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setCurrentScreen('CITY_EXPLORATION');
              setGameState((prev) => ({ ...prev, status: 'START' }));
            }
          }}
          onVictoryContinue={() => {
            const isCampCompleted = Boolean(campaignsProgress[activeCampaignIndex]?.completed);
            if (isSurvivalMode) {
              setGameState((prev) => ({ ...prev, status: 'START' }));
              enterCombat(`survival_wave_${survivalWave}`, undefined, undefined, {
                isSurvival: true,
                survivalDiff: survivalDifficulty,
                survivalWave: survivalWave,
              });
              triggerBattleMessage(`🔥 ¡COLISEO INFINITO: OLEADA ${survivalWave}!`, '#fbbf24');
            } else if (
              !isGladiatorDuelMode &&
              !isCampCompleted &&
              (showColiseumUnlockedHub ||
                (defeatedAlleyOpponents.length >= 12 &&
                  tournamentRound === 1 &&
                  !activeTournamentContender))
            ) {
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setCurrentScreen('CITY_EXPLORATION');
              setGameState((prev) => ({ ...prev, status: 'START' }));
            } else if (
              !isGladiatorDuelMode &&
              campaignPhase === 'TOURNAMENT' &&
              activeTournamentContender &&
              !justCrownedChampion
            ) {
              setGameState((prev) => ({ ...prev, status: 'START' }));
              startCampaignEncounter();
            } else {
              const wasChampionVictory = justCrownedChampion;
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setJustCrownedChampion(false);
              if (wasChampionVictory) {
                setTournamentRound(1);
              }
              setCurrentScreen('CITY_EXPLORATION');
              setGameState((prev) => ({ ...prev, status: 'START' }));
            }
          }}
          onVictoryReturnToColiseumDuel={() => {
            setIsGladiatorDuelMode(false);
            setGladiatorDuelRival(null);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setLastCityPlayerPos((prev) => (prev && prev[2] < -10 ? prev : [0, 0, -20]));
            setCurrentScreen('COLISEUM_INTERIOR');
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
          onVictoryReturnFromSurvival={() => {
            setIsSurvivalMode(false);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            if (survivalOriginScreen === 'CAMPAIGN_HUB') {
              setCurrentScreen('CAMPAIGN_HUB');
            } else {
              setLastCityPlayerPos((prev) => (prev && prev[2] < -10 ? prev : [0, 0, -20]));
              setCurrentScreen('COLISEUM_INTERIOR');
            }
            setGameState((prev) => ({ ...prev, status: 'START' }));
          }}
        />

        {ascendedCutscene &&
          !modalLimiteCriaturas &&
          gameState.status === 'PLAYING' &&
          !showDefeatResultModal &&
          !showDrawResultModal && (
            <AscendedCutsceneOverlay
              cutscene={ascendedCutscene}
              onClose={() => setAscendedCutscene(null)}
            />
          )}

        <GlobalBattleToastSlot
          visibleOutsideCombat={
            currentScreen !== 'COMBAT' ||
            isAnyGlobalModalOpen ||
            Boolean(
              modalEleccionDoble ||
                modalEscalera ||
                showRetireConfirm ||
                selectBankedCrestModal ||
                modalLimiteCriaturas ||
                spellToConfirm ||
                ascendedCutscene
            )
          }
        />
      </div>
    </ErrorBoundary>
  );
}
