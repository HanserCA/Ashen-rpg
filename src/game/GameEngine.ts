import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { AbbeyCallbacks, AbbeyScene } from './scenes/AbbeyScene';
import {
  BiomeId,
  InventoryState,
  ItemRarity,
  QaDiagnostics,
  QaScenarioId,
  RoomKind,
  RunOutcome,
  UpgradeId,
  VirtualInputState,
} from './types';

/**
 * Thin bridge mounting a single Phaser 3 instance and exposing safe imperative
 * commands to React without re-creating the canvas or running React state at 60Hz.
 */
export class GameEngine {
  private game: Phaser.Game | null = null;
  private ready = false;
  private pendingStart: 'refuge' | 'expedition' | null = null;
  private pendingInventory: InventoryState | null = null;

  mount(parent: HTMLElement, callbacks: AbbeyCallbacks): void {
    if (this.game) return;

    const wrappedCallbacks: AbbeyCallbacks = {
      ...callbacks,
      onReady: () => {
        this.ready = true;
        if (this.pendingInventory) {
          this.getScene()?.setEquipmentInventory(this.pendingInventory);
        }
        callbacks.onReady();
        if (this.pendingStart === 'expedition') {
          this.pendingStart = null;
          this.startExpedition('catacombs_ash');
        } else if (this.pendingStart === 'refuge') {
          this.pendingStart = null;
          this.enterRefuge();
        }
      },
    };

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || window.innerWidth,
      height: parent.clientHeight || window.innerHeight,
      backgroundColor: '#100E13',
      render: {
        antialias: true,
        powerPreference: 'default',
        roundPixels: false,
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      input: {
        activePointers: 3,
      },
      scene: [BootScene, AbbeyScene],
      audio: {
        noAudio: true, // managed by procedural Web Audio engine in src/game/audio.ts
      },
    };

    this.game = new Phaser.Game(config);
    this.game.registry.set('callbacks', wrappedCallbacks);
  }

  private getScene(): AbbeyScene | null {
    if (!this.game || !this.ready) return null;
    const s = this.game.scene.getScene('AbbeyScene');
    return s instanceof AbbeyScene ? s : null;
  }

  setEquipmentInventory(inventory: InventoryState): void {
    this.pendingInventory = inventory;
    this.getScene()?.setEquipmentInventory(inventory);
  }

  enterRefuge(): void {
    const s = this.getScene();
    if (!s) {
      this.pendingStart = 'refuge';
      return;
    }
    s.enterRefuge();
  }

  startExpedition(biomeId: BiomeId = 'catacombs_ash'): void {
    const s = this.getScene();
    if (!s) {
      this.pendingStart = 'expedition';
      return;
    }
    s.startExpedition(biomeId);
  }

  startNewRun(): void {
    this.startExpedition('catacombs_ash');
  }

  triggerInteract(): void {
    this.getScene()?.triggerInteract();
  }

  confirmExtraction(): void {
    this.getScene()?.confirmExtraction();
  }

  abandonExpeditionToRefuge(): void {
    this.getScene()?.abandonExpeditionToRefuge();
  }

  returnToTitle(): void {
    this.pendingStart = null;
    this.getScene()?.returnToTitle();
  }

  setPaused(paused: boolean): void {
    this.getScene()?.setPaused(paused);
  }

  selectUpgrade(id: UpgradeId): void {
    this.getScene()?.selectUpgrade(id);
  }

  setVirtualInput(input: VirtualInputState): void {
    this.getScene()?.setVirtualInput(input);
  }

  // ---- DEV-only QA diagnostics (stripped from production builds) ----

  qaStartScenario(scenario: QaScenarioId): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaStartScenario(scenario);
  }

  qaEnterRefuge(): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaEnterRefuge();
  }

  qaJumpToRoomKind(kind: RoomKind): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaJumpToRoomKind(kind);
  }

  qaClearCurrentRoom(): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaClearCurrentRoom();
  }

  qaOpenLevelUp(): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaOpenLevelUp();
  }

  qaTriggerEnd(outcome: RunOutcome): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaTriggerEnd(outcome);
  }

  qaSetInvulnerable(enabled: boolean): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaSetInvulnerable(enabled);
  }

  qaSetEnemyAiPaused(paused: boolean): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaSetEnemyAiPaused(paused);
  }

  qaSpawnLootDrop(defId: string, rarity: ItemRarity): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaSpawnLootDrop(defId, rarity);
  }

  qaSpawnChest(): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaSpawnChest();
  }

  qaGetDiagnostics(): QaDiagnostics | null {
    if (!import.meta.env.DEV) return null;
    return this.getScene()?.qaGetDiagnostics() ?? null;
  }

  qaExit(): void {
    if (!import.meta.env.DEV) return;
    this.getScene()?.qaExit();
  }

  destroy(): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
      this.ready = false;
    }
  }
}
