import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { audio } from './game/audio';
import { clearSaveRecords, loadSaveData, persistSaveData } from './game/storage';
import { updateSaveWithRun } from './game/rules';
import {
  addItemToInventory,
  equipItem,
  resolveRunLootPersistence,
  unequipSlot,
} from './game/items';
import {
  BiomeId,
  HudSnapshot,
  ItemCategory,
  ItemEquipSlot,
  RunSummary,
  SaveData,
  UpgradeId,
  VirtualInputState,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import { UpgradeModal } from './components/UpgradeModal';
import { PauseModal } from './components/PauseModal';
import { EndScreenModal } from './components/EndScreenModal';
import { SettingsModal } from './components/SettingsModal';
import { CreditsModal } from './components/CreditsModal';
import { EquipmentModal } from './components/rpg/EquipmentModal';
import { InventoryModal } from './components/rpg/InventoryModal';
import { LootToast } from './components/rpg/LootToast';
import { RefugeHud } from './components/refuge/RefugeHud';
import { ExpeditionGateModal } from './components/refuge/ExpeditionGateModal';
import { ExtractionModal } from './components/refuge/ExtractionModal';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { DevQAPanel } from './components/qa/DevQAPanel';

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  mode: 'title',
  biomeName: 'Las Catacumbas de Ceniza',
  roomId: 'refuge',
  roomName: 'Refugio de la Vigilia',
  roomSubtitle: 'Santuario Permanente',
  roomKind: 'refuge',
  roomCleared: true,
  doorsLocked: false,
  roomsClearedCount: 0,
  totalRoomsCount: 7,
  secretsFound: 0,
  hp: 100,
  maxHp: 100,
  xp: 0,
  xpToNext: 65,
  level: 1,
  elapsedSec: 0,
  kills: 0,
  phase: 1,
  phaseLabel: 'Ceniza Inicial',
  activeEnemies: 0,
  dashCooldownRatio: 0,
  dashReady: true,
  defense: 4,
  weaponName: 'Espada del Desterrado',
  weaponStyle: 'sword',
  boss: {
    active: false,
    name: 'El Sacristán Hueco',
    hp: 980,
    maxHp: 980,
    phase: 1,
    attackLabel: null,
  },
  bossBannerVisible: false,
  bossDefeated: false,
  pendingUpgrades: [],
  damageTaken: 0,
  score: 0,
  lastReward: '',
  newRecord: false,
  runLoot: [],
  lootBanner: null,
  activePrompt: null,
  minimapRooms: [],
  roomBannerText: null,
  canExtractHere: false,
};

function detectIsTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth <= 820 ||
    window.innerHeight <= 520
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [showEquipment, setShowEquipment] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showGateModal, setShowGateModal] = useState(false);
  const [showExtractModal, setShowExtractModal] = useState(false);
  const [inventoryFilter, setInventoryFilter] = useState<'all' | ItemCategory>('all');
  const [preferredRelicSlot, setPreferredRelicSlot] = useState<ItemEquipSlot | null>(null);
  const [showQA, setShowQA] = useState(false);
  const [isTouchViewport, setIsTouchViewport] = useState<boolean>(() => detectIsTouchDevice());

  // Sync audio configuration whenever save changes
  useEffect(() => {
    audio.configure(save.volume, save.muted);
  }, [save.volume, save.muted]);

  // Sync RPG equipment inventory into Phaser engine whenever it changes
  useEffect(() => {
    engineRef.current?.setEquipmentInventory(save.inventory);
  }, [save.inventory]);

  // Listen to viewport resize for auto touch control visibility
  useEffect(() => {
    const onResize = () => setIsTouchViewport(detectIsTouchDevice());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mount Phaser 3 engine exactly ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine();
    engineRef.current = engine;
    engine.setEquipmentInventory(saveRef.current.inventory);

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    engine.mount(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRefugeEntered: () => {
        setShowGateModal(false);
        setShowExtractModal(false);
        setSave((prev) => {
          if (prev.expeditionStats.visitedRefuge) return prev;
          const next: SaveData = {
            ...prev,
            expeditionStats: {
              ...prev.expeditionStats,
              visitedRefuge: true,
            },
          };
          persistSaveData(next);
          return next;
        });
      },
      onExpeditionStarted: () => {
        setShowGateModal(false);
        setShowExtractModal(false);
        setSave((prev) => {
          const next: SaveData = {
            ...prev,
            expeditionStats: {
              ...prev.expeditionStats,
              expeditionsStarted: prev.expeditionStats.expeditionsStarted + 1,
            },
          };
          persistSaveData(next);
          return next;
        });
      },
      onOpenEquipmentStation: () => {
        setShowGateModal(false);
        setShowExtractModal(false);
        setShowSettings(false);
        setShowCredits(false);
        setShowInventory(false);
        setShowEquipment(true);
      },
      onOpenExpeditionGate: () => {
        setShowExtractModal(false);
        setShowEquipment(false);
        setShowInventory(false);
        setShowSettings(false);
        setShowCredits(false);
        setShowGateModal(true);
      },
      onRequestExtraction: () => {
        setShowGateModal(false);
        setShowEquipment(false);
        setShowInventory(false);
        setShowExtractModal(true);
      },
      onLootCollected: (item) => {
        // Persist permanent finds immediately (e.g. boss Cracked Bell relic)
        if (!item.permanent) return;
        setSave((prev) => {
          const added = addItemToInventory(prev.inventory, item);
          if (!added.added && !added.replacedLower) return prev;
          const next = { ...prev, inventory: added.next };
          persistSaveData(next);
          return next;
        });
      },
      onRunEnded: (run) => {
        setShowExtractModal(false);
        setShowGateModal(false);
        if (run.isDiagnostic) {
          // Isolated QA mode never modifies real player records or inventory in localStorage
          setSummary({
            ...run,
            newBestTime: false,
            newBestScore: false,
          });
          return;
        }

        const prevSave = saveRef.current;
        const processedIds = prevSave.expeditionStats.processedRunIds;
        const updatedRecords = updateSaveWithRun(prevSave, {
          runId: run.runId,
          outcome: run.outcome,
          elapsedSec: run.elapsedSec,
          score: run.score,
          level: run.level,
          kills: run.kills,
          roomsCleared: run.roomsCleared,
          secretsFound: run.secretsFound,
        });
        const lootRes = resolveRunLootPersistence(
          updatedRecords.next.inventory,
          run.runLoot,
          run.outcome,
          run.runId,
          processedIds
        );

        const nextSave: SaveData = {
          ...updatedRecords.next,
          inventory: lootRes.nextInventory,
        };
        if (!updatedRecords.alreadyProcessed && !lootRes.alreadyProcessed) {
          persistSaveData(nextSave);
          setSave(nextSave);
        }

        setSummary({
          ...run,
          promotedPermanentIds: lootRes.promotedIds,
          discardedTempCount: lootRes.discardedTempCount,
          alreadyProcessed: updatedRecords.alreadyProcessed || lootRes.alreadyProcessed,
          newBestTime: updatedRecords.newBestTime,
          newBestScore: updatedRecords.newBestScore,
        });
      },
      onReady: () => {
        if (autoStart) {
          engine.enterRefuge();
        }
      },
    });

    return () => {
      audio.stopAmbient();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const closeAllOverlays = useCallback(() => {
    setShowSettings(false);
    setShowCredits(false);
    setShowEquipment(false);
    setShowInventory(false);
    setShowGateModal(false);
    setShowExtractModal(false);
  }, []);

  const handleEnterRefuge = useCallback(() => {
    closeAllOverlays();
    setSummary(null);
    (document.activeElement as HTMLElement | null)?.blur?.();
    engineRef.current?.setEquipmentInventory(saveRef.current.inventory);
    engineRef.current?.enterRefuge();
  }, [closeAllOverlays]);

  const handleStartExpedition = useCallback(
    (biomeId: BiomeId = 'catacombs_ash') => {
      closeAllOverlays();
      setSummary(null);
      (document.activeElement as HTMLElement | null)?.blur?.();
      engineRef.current?.setEquipmentInventory(saveRef.current.inventory);
      engineRef.current?.startExpedition(biomeId);
    },
    [closeAllOverlays]
  );

  const handleAbandonToRefuge = useCallback(() => {
    closeAllOverlays();
    setSummary(null);
    engineRef.current?.abandonExpeditionToRefuge();
  }, [closeAllOverlays]);

  const handleReturnTitle = useCallback(() => {
    setSummary(null);
    closeAllOverlays();
    engineRef.current?.returnToTitle();
  }, [closeAllOverlays]);

  const handlePauseToggle = useCallback(() => {
    if (hud.state === 'playing' || hud.state === 'paused') {
      engineRef.current?.setPaused(hud.state === 'playing');
    }
  }, [hud.state]);

  const handleInteract = useCallback(() => {
    audio.unlock();
    engineRef.current?.triggerInteract();
  }, []);

  const handleConfirmExtraction = useCallback(() => {
    setShowExtractModal(false);
    engineRef.current?.confirmExtraction();
  }, []);

  const handleSelectUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.selectUpgrade(id);
  }, []);

  const handleVirtualInput = useCallback((input: VirtualInputState) => {
    engineRef.current?.setVirtualInput(input);
  }, []);

  const updateSave = useCallback((patch: Partial<SaveData>) => {
    setSave((prev) => {
      const next = { ...prev, ...patch };
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleEquipItem = useCallback((uid: string, slot?: ItemEquipSlot) => {
    setSave((prev) => {
      const nextInv = equipItem(prev.inventory, uid, slot);
      if (nextInv === prev.inventory) return prev;
      const next = { ...prev, inventory: nextInv };
      persistSaveData(next);
      engineRef.current?.setEquipmentInventory(nextInv);
      return next;
    });
    audio.unlock();
    audio.playUpgradePick();
  }, []);

  const handleUnequipSlot = useCallback((slot: ItemEquipSlot) => {
    setSave((prev) => {
      const nextInv = unequipSlot(prev.inventory, slot);
      if (nextInv === prev.inventory) return prev;
      const next = { ...prev, inventory: nextInv };
      persistSaveData(next);
      engineRef.current?.setEquipmentInventory(nextInv);
      return next;
    });
  }, []);

  const handleOpenInventoryForSlot = useCallback((slot: ItemEquipSlot) => {
    setShowEquipment(false);
    setPreferredRelicSlot(slot === 'relic1' || slot === 'relic2' || slot === 'relic3' ? slot : null);
    setInventoryFilter(
      slot === 'weapon' ? 'weapon' : slot === 'armor' ? 'armor' : 'relic'
    );
    setShowInventory(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    audio.unlock();
    updateSave({ muted: !saveRef.current.muted });
  }, [updateSave]);

  const handleClearRecords = useCallback(() => {
    setSave((prev) => clearSaveRecords(prev));
  }, []);

  const anyModalOpen =
    showSettings ||
    showCredits ||
    showEquipment ||
    showInventory ||
    showGateModal ||
    showExtractModal ||
    showQA;

  const showTouchControls =
    hud.state === 'playing' &&
    !anyModalOpen &&
    (save.touchMode === 'always' || (save.touchMode === 'auto' && isTouchViewport));

  const tempLootCount = hud.runLoot.filter((it) => !it.permanent).length;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#100E13]">
      {/* Isolated Phaser 3 Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-host"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {hud.state === 'title' && (
        <TitleScreen
          save={save}
          disabled={anyModalOpen}
          onStart={handleEnterRefuge}
          onOpenEquipment={() => {
            closeAllOverlays();
            setShowEquipment(true);
          }}
          onOpenInventory={() => {
            closeAllOverlays();
            setInventoryFilter('all');
            setPreferredRelicSlot(null);
            setShowInventory(true);
          }}
          onOpenSettings={() => {
            closeAllOverlays();
            setShowSettings(true);
          }}
          onOpenCredits={() => {
            closeAllOverlays();
            setShowCredits(true);
          }}
        />
      )}

      {/* Permanent Sanctuary (Refugio de la Vigilia) HUD */}
      {hud.state === 'refuge' && (
        <RefugeHud
          hud={hud}
          stats={save.expeditionStats}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onOpenEquipment={() => {
            closeAllOverlays();
            setShowEquipment(true);
          }}
          onOpenInventory={() => {
            closeAllOverlays();
            setInventoryFilter('all');
            setPreferredRelicSlot(null);
            setShowInventory(true);
          }}
          onOpenGate={() => {
            closeAllOverlays();
            setShowGateModal(true);
          }}
          onOpenSettings={() => {
            closeAllOverlays();
            setShowSettings(true);
          }}
          onReturnTitle={handleReturnTitle}
          onInteract={handleInteract}
        />
      )}

      {/* Active Expedition Gameplay HUD */}
      {hud.state !== 'title' && hud.state !== 'refuge' && (
        <GameHud
          hud={hud}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onPause={handlePauseToggle}
          onRestart={() => handleStartExpedition('catacombs_ash')}
          onInteract={handleInteract}
        />
      )}

      {/* Loot Discovery Presentation */}
      {hud.state === 'playing' && hud.lootBanner && (
        <LootToast notification={hud.lootBanner} />
      )}

      {/* Virtual Touch Controls (Android / mobile / optional always-on) */}
      <TouchControls
        visible={showTouchControls}
        dashCooldownRatio={hud.dashCooldownRatio}
        interactLabel={hud.activePrompt?.label ?? null}
        onInteract={handleInteract}
        onChange={handleVirtualInput}
      />

      {/* Level-Up Upgrade Selection */}
      {hud.state === 'levelup' && hud.pendingUpgrades.length > 0 && (
        <UpgradeModal
          level={hud.level}
          options={hud.pendingUpgrades}
          onSelect={handleSelectUpgrade}
        />
      )}

      {/* Pause Modal */}
      {hud.state === 'paused' && (
        <PauseModal
          tempLootCount={tempLootCount}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => handleStartExpedition('catacombs_ash')}
          onReturnRefuge={handleAbandonToRefuge}
          onTitle={handleReturnTitle}
        />
      )}

      {/* Expedition Gate Modal (from Refuge) */}
      {showGateModal && (
        <ExpeditionGateModal
          stats={save.expeditionStats}
          weaponName={hud.weaponName}
          onStart={handleStartExpedition}
          onClose={() => setShowGateModal(false)}
        />
      )}

      {/* Extraction Confirmation Modal (Sello de Regreso) */}
      {showExtractModal && (
        <ExtractionModal
          runLoot={hud.runLoot}
          roomsCleared={hud.roomsClearedCount}
          totalRooms={hud.totalRoomsCount}
          onConfirm={handleConfirmExtraction}
          onCancel={() => setShowExtractModal(false)}
        />
      )}

      {/* Victory / Extracted / Defeat Screen */}
      {(hud.state === 'victory' || hud.state === 'extracted' || hud.state === 'defeat') && summary && (
        <EndScreenModal
          summary={summary}
          onReturnRefuge={handleEnterRefuge}
          onPlayAgain={() => handleStartExpedition('catacombs_ash')}
          onTitle={handleReturnTitle}
        />
      )}

      {/* Equipment Modal */}
      {showEquipment && (
        <EquipmentModal
          inventory={save.inventory}
          onUnequipSlot={handleUnequipSlot}
          onOpenInventoryForSlot={handleOpenInventoryForSlot}
          onClose={() => setShowEquipment(false)}
        />
      )}

      {/* Inventory Modal */}
      {showInventory && (
        <InventoryModal
          inventory={save.inventory}
          initialFilter={inventoryFilter}
          preferredRelicSlot={preferredRelicSlot}
          onEquipItem={handleEquipItem}
          onUnequipSlot={handleUnequipSlot}
          onOpenEquipment={() => {
            setShowInventory(false);
            setShowEquipment(true);
          }}
          onClose={() => setShowInventory(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          save={save}
          onChangeVolume={(v) => updateSave({ volume: v, muted: v <= 0.01 })}
          onToggleMute={handleToggleMute}
          onChangeTouchMode={(mode) => updateSave({ touchMode: mode })}
          onClearRecords={handleClearRecords}
          onOpenQA={
            import.meta.env.DEV
              ? () => {
                  setShowSettings(false);
                  setShowQA(true);
                }
              : undefined
          }
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Credits Modal */}
      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      {/* DEV-only QA Laboratory (completely omitted in production builds) */}
      {import.meta.env.DEV && showQA && (
        <DevQAPanel
          onStartScenario={(sc) => {
            setSummary(null);
            engineRef.current?.qaStartScenario(sc);
          }}
          onEnterRefuge={() => {
            setSummary(null);
            closeAllOverlays();
            engineRef.current?.qaEnterRefuge();
          }}
          onJumpToRoomKind={(kind) => {
            setSummary(null);
            closeAllOverlays();
            engineRef.current?.qaJumpToRoomKind(kind);
          }}
          onClearCurrentRoom={() => {
            engineRef.current?.qaClearCurrentRoom();
          }}
          onOpenLevelUp={() => {
            setSummary(null);
            engineRef.current?.qaOpenLevelUp();
          }}
          onTriggerEnd={(outcome) => {
            engineRef.current?.qaTriggerEnd(outcome);
          }}
          onSetInvulnerable={(enabled) => {
            engineRef.current?.qaSetInvulnerable(enabled);
          }}
          onSetEnemyAiPaused={(paused) => {
            engineRef.current?.qaSetEnemyAiPaused(paused);
          }}
          onSpawnLootDrop={(defId, rarity) => {
            engineRef.current?.qaSpawnLootDrop(defId, rarity);
          }}
          onSpawnChest={() => {
            engineRef.current?.qaSpawnChest();
          }}
          onOpenEquipment={() => {
            setShowInventory(false);
            setShowEquipment(true);
          }}
          onOpenInventory={() => {
            setShowEquipment(false);
            setInventoryFilter('all');
            setPreferredRelicSlot(null);
            setShowInventory(true);
          }}
          onGetDiagnostics={() => engineRef.current?.qaGetDiagnostics() ?? null}
          onExitQA={() => {
            setShowQA(false);
            setSummary(null);
            closeAllOverlays();
            engineRef.current?.qaExit();
          }}
        />
      )}

      {/* Subtle Offline Mode Indicator */}
      <OfflineIndicator />
    </div>
  );
}
