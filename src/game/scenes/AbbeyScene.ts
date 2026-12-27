import Phaser from 'phaser';
import {
  ARENA,
  BOSS_CONFIG,
  ENEMY_BASE,
  LIMITS,
  PALETTE,
} from '../config';
import {
  BiomeId,
  DoorDirection,
  ExpeditionGraph,
  ExpeditionRoom,
  GameScreenState,
  HudSnapshot,
  InteractivePrompt,
  InventoryState,
  ItemInstance,
  ItemRarity,
  LootDropNotification,
  QaDiagnostics,
  QaScenarioId,
  RoomKind,
  RunOutcome,
  RunSummary,
  UpgradeId,
  UpgradeOption,
  VirtualInputState,
} from '../types';
import {
  BIOME_CATALOG,
  OPPOSITE_DOOR,
  REFUGE_ROOM,
  REFUGE_STATIONS,
  buildMinimapSummaries,
  generateExpedition,
  generateRunId,
  getDoorWorldPosition,
  getEntrySpawnFromDoor,
  validateExpeditionGraph,
} from '../expedition';
import {
  calculateScore,
  determineReward,
  getWaveConfig,
} from '../rules';
import {
  LOOT_RULES,
  computeEquipmentBonuses,
  createBossRelicDrop,
  createItemInstance,
  createStarterInventory,
  getItemDefinition,
  rollChestLoot,
  rollEliteLoot,
  rollEnemyLootDrop,
} from '../items';
import { rollUpgradeChoices } from '../progression';
import { AttackTokenPool, findNearestAutoAimAngle, getMeleeHits } from '../combat';
import { PlayerEntity } from '../entities/player';
import { EnemyManager } from '../entities/enemies';
import { BossEntity } from '../entities/boss';
import { audio } from '../audio';

interface ProjectileItem {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  damage: number;
  lifeMs: number;
  radius: number;
}

interface ShardItem {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  xpValue: number;
  bobSeed: number;
  magnetized: boolean;
}

interface ParticleItem {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
  startScale: number;
}

interface DamageTextItem {
  active: boolean;
  text: Phaser.GameObjects.Text;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface ChestItem {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  opened: boolean;
  x: number;
  y: number;
}

interface GroundDropItem {
  item: ItemInstance;
  source: 'enemy' | 'chest' | 'boss' | 'elite' | 'qa';
  gfx: Phaser.GameObjects.Graphics;
  halo: Phaser.GameObjects.Image;
  x: number;
  y: number;
  bobSeed: number;
  lifeMs: number;
}

export interface AbbeyCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnded: (summary: RunSummary) => void;
  onLootCollected?: (item: ItemInstance, source: 'enemy' | 'chest' | 'boss' | 'elite' | 'qa') => void;
  onRefugeEntered?: () => void;
  onExpeditionStarted?: (biomeId: BiomeId) => void;
  onOpenEquipmentStation?: () => void;
  onOpenExpeditionGate?: () => void;
  onRequestExtraction?: () => void;
  onReady: () => void;
}

const ALL_DIRS: DoorDirection[] = ['north', 'south', 'east', 'west'];

export class AbbeyScene extends Phaser.Scene {
  private callbacks!: AbbeyCallbacks;
  private player!: PlayerEntity;
  private enemies!: EnemyManager;
  private boss!: BossEntity;
  private tokenPool = new AttackTokenPool(LIMITS.maxAttackTokens);

  // Persistent floor & outer dark backdrop reused across every room & Refuge (low RAM!)
  private floorImage!: Phaser.GameObjects.Image;
  private roomWallsGfx!: Phaser.GameObjects.Graphics;
  private roomDecorGfx!: Phaser.GameObjects.Graphics;
  private doorOverlayGfx!: Phaser.GameObjects.Graphics;
  private stationGfx!: Phaser.GameObjects.Graphics;
  private shockwaveGfx!: Phaser.GameObjects.Graphics;

  private obstaclesGroup!: Phaser.Physics.Arcade.StaticGroup;
  private roomPropObjects: Phaser.GameObjects.GameObject[] = [];
  private roomLabelObjects: Phaser.GameObjects.Text[] = [];
  private brazierHalos: Phaser.GameObjects.Image[] = [];
  private brazierFlames: { x: number; y: number; gfx: Phaser.GameObjects.Graphics; phase: number }[] = [];
  private ashMotes: Phaser.GameObjects.Image[] = [];
  private chests: ChestItem[] = [];
  private groundDrops: GroundDropItem[] = [];
  private projectiles: ProjectileItem[] = [];
  private shards: ShardItem[] = [];
  private particles: ParticleItem[] = [];
  private dashGhosts: { sprite: Phaser.GameObjects.Image; lifeMs: number; maxLifeMs: number }[] = [];
  private damageTexts: DamageTextItem[] = [];
  private shockwaves: { x: number; y: number; r: number; maxR: number; color: number; alpha: number }[] = [];
  private emberSpawnAccumMs = 0;

  // Mode, Refuge & Expedition Graph
  private mode: 'title' | 'refuge' | 'expedition' = 'title';
  private expedition: ExpeditionGraph | null = null;
  private currentRoom: ExpeditionRoom = REFUGE_ROOM;
  private currentRunId = '';
  private currentBiomeId: BiomeId = 'catacombs_ash';
  private doorTransitioning = false;
  private roomClearNotified = false;
  private roomBannerText: string | null = null;
  private roomBannerTimerMs = 0;
  private activePrompt: InteractivePrompt | null = null;
  private secretsFound = 0;
  private eliteRewardSpawnedForRoom = new Set<string>();

  // RPG Inventory & Temporary Run Loot
  private permanentInventory: InventoryState = createStarterInventory();
  private runLoot: ItemInstance[] = [];
  private lastEnemyLootDropSec = -999;
  private lootBanner: LootDropNotification | null = null;
  private lootBannerTimerMs = 0;

  private gameState: GameScreenState = 'title';
  private elapsedSec = 0;
  private kills = 0;
  private damageTaken = 0;
  private bossSpawned = false;
  private bossBannerTimerMs = 0;
  private hitstopTimerMs = 0;
  private trauma = 0;
  private hudEmitAccumMs = 0;
  private pendingUpgrades: UpgradeOption[] = [];
  private queuedLevelUps = 0;
  private lastReward = '';
  private defeatDelayMs = 0;
  private pendingEndOutcome: RunOutcome | null = null;
  private lastManualAimAngle = 0;
  private pointerWorldX: number = ARENA.spawnX + 120;
  private pointerWorldY: number = ARENA.spawnY;
  private pointerHasMoved = false;

  // DEV-only QA diagnostic flags
  private qaActive = false;
  private qaScenario: QaScenarioId | null = null;
  private qaInvulnerable = false;
  private qaEnemyAiPaused = false;

  // Unified input state
  private keysPressed = new Set<string>();
  private mouseLeftDown = false;
  private attackBufferedMs = 0;
  private dashBufferedMs = 0;
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveY: 0,
    attackPressed: false,
    dashPressed: false,
  };
  private lastVirtualAttack = false;
  private lastVirtualDash = false;
  private wasTouchUsed = false;

  // Window listeners stored for clean unmount
  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onWindowBlurBound = () => this.clearHeldInputs();
  private onVisibilityBound = () => {
    if (document.hidden) this.clearHeldInputs();
  };

  constructor() {
    super('AbbeyScene');
  }

  init(): void {
    const bridge = this.game.registry.get('callbacks') as AbbeyCallbacks | undefined;
    if (bridge) this.callbacks = bridge;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.obsidianHex);

    // Persistent obsidian backdrop + single shared stone floor texture (reused in every room)
    this.add
      .rectangle(ARENA.half, ARENA.half, ARENA.worldSize + 1200, ARENA.worldSize + 1200, PALETTE.obsidianHex)
      .setDepth(0);

    const floorTex = this.textures.exists('raw_floor') ? 'raw_floor' : 'floor_fallback';
    this.floorImage = this.add.image(ARENA.half, ARENA.half, floorTex).setDepth(1);
    this.floorImage.setDisplaySize(ARENA.worldSize, ARENA.worldSize);

    this.roomDecorGfx = this.add.graphics().setDepth(2);
    this.stationGfx = this.add.graphics().setDepth(3);
    this.shockwaveGfx = this.add.graphics().setDepth(8);
    this.roomWallsGfx = this.add.graphics().setDepth(22);
    this.doorOverlayGfx = this.add.graphics().setDepth(23);

    this.obstaclesGroup = this.physics.add.staticGroup();

    // Subtle floating pale ash motes (low fixed count for 2 GB RAM Android)
    for (let i = 0; i < 20; i++) {
      const mote = this.add
        .image(
          ARENA.minX + Math.random() * (ARENA.maxX - ARENA.minX),
          ARENA.minY + Math.random() * (ARENA.maxY - ARENA.minY),
          'particle_dot'
        )
        .setScale(0.32 + Math.random() * 0.42)
        .setAlpha(0.18 + Math.random() * 0.22)
        .setTint(i % 4 === 0 ? PALETTE.emberBrightHex : PALETTE.parchmentHex)
        .setDepth(24);
      this.ashMotes.push(mote);
    }

    this.buildPools();

    this.player = new PlayerEntity(this, REFUGE_STATIONS.spawn.x, REFUGE_STATIONS.spawn.y);
    this.enemies = new EnemyManager(this, this.tokenPool);
    this.boss = new BossEntity(this);
    this.physics.add.collider(this.player.sprite, this.obstaclesGroup);

    // Load Refuge as the living backdrop behind the Title screen
    this.applyRoomLayout(REFUGE_ROOM, REFUGE_STATIONS.spawn.x, REFUGE_STATIONS.spawn.y, true);

    this.applyResponsiveCameraZoom();
    this.scale.on('resize', this.applyResponsiveCameraZoom, this);
    this.clampCameraCenter(REFUGE_STATIONS.hearth.x, REFUGE_STATIONS.hearth.y);

    // Input listeners
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      const worldPt = this.cameras.main.getWorldPoint(p.x, p.y);
      this.pointerWorldX = worldPt.x;
      this.pointerWorldY = worldPt.y;
      this.pointerHasMoved = true;
      this.wasTouchUsed = false;
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) {
        this.wasTouchUsed = true;
        return;
      }
      if (p.leftButtonDown() && this.gameState === 'playing') {
        audio.unlock();
        const worldPt = this.cameras.main.getWorldPoint(p.x, p.y);
        this.pointerWorldX = worldPt.x;
        this.pointerWorldY = worldPt.y;
        this.pointerHasMoved = true;
        this.mouseLeftDown = true;
        this.attackBufferedMs = 130;
        this.wasTouchUsed = false;
      }
    });
    this.input.on('pointerup', () => {
      this.mouseLeftDown = false;
    });

    this.events.once('shutdown', () => this.cleanupListeners());
    this.events.once('destroy', () => this.cleanupListeners());

    this.syncBodyDataset();
    this.emitHud(true);
    this.callbacks?.onReady();
  }

  private cleanupListeners(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.scale.off('resize', this.applyResponsiveCameraZoom, this);
  }

  private clearHeldInputs(): void {
    this.keysPressed.clear();
    this.mouseLeftDown = false;
    this.attackBufferedMs = 0;
    this.dashBufferedMs = 0;
    this.lastVirtualAttack = false;
    this.lastVirtualDash = false;
    this.virtualInput.moveX = 0;
    this.virtualInput.moveY = 0;
    this.virtualInput.attackPressed = false;
    this.virtualInput.dashPressed = false;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'playing') {
        this.setPaused(true);
      } else if (this.gameState === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (this.gameState === 'levelup') {
      if (code === 'Digit1' && this.pendingUpgrades[0]) this.selectUpgrade(this.pendingUpgrades[0].id);
      if (code === 'Digit2' && this.pendingUpgrades[1]) this.selectUpgrade(this.pendingUpgrades[1].id);
      if (code === 'Digit3' && this.pendingUpgrades[2]) this.selectUpgrade(this.pendingUpgrades[2].id);
      return;
    }

    if (code === 'KeyE' && (this.gameState === 'refuge' || this.gameState === 'playing')) {
      if (this.activePrompt) {
        this.triggerInteract();
        return;
      }
    }

    if (this.gameState === 'playing') {
      audio.unlock();
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashBufferedMs = 140;
      }
      if (code === 'KeyJ' || code === 'KeyZ' || code === 'Enter') {
        this.attackBufferedMs = 130;
      }
    }

    if (this.gameState === 'refuge') {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashBufferedMs = 140;
      }
    }

    this.keysPressed.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
  }

  private buildPools(): void {
    for (let i = 0; i < LIMITS.maxProjectiles; i++) {
      const s = this.add.image(-500, -500, 'proj_wraith').setVisible(false).setDepth(18);
      this.projectiles.push({ active: false, sprite: s, vx: 0, vy: 0, damage: 0, lifeMs: 0, radius: 10 });
    }
    for (let i = 0; i < LIMITS.maxShards; i++) {
      const s = this.add.image(-500, -500, 'soul_shard').setVisible(false).setDepth(9);
      this.shards.push({ active: false, sprite: s, xpValue: 0, bobSeed: Math.random() * 10, magnetized: false });
    }
    for (let i = 0; i < LIMITS.maxParticles; i++) {
      const s = this.add.image(-500, -500, 'particle_dot').setVisible(false).setDepth(19);
      this.particles.push({ active: false, sprite: s, vx: 0, vy: 0, lifeMs: 0, maxLifeMs: 1, startScale: 1 });
    }
    for (let i = 0; i < LIMITS.maxFloatingNumbers; i++) {
      const t = this.add
        .text(-500, -500, '', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#E6DFD3',
          stroke: '#100E13',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setVisible(false)
        .setDepth(40);
      this.damageTexts.push({ active: false, text: t, vy: -50, lifeMs: 0, maxLifeMs: 1 });
    }
    const ghostTex = this.textures.exists('sprite_exiled') ? 'sprite_exiled' : 'hero_fallback';
    for (let i = 0; i < 6; i++) {
      const g = this.add.image(-500, -500, ghostTex).setTintFill(PALETTE.spectralHex).setVisible(false).setDepth(9);
      this.dashGhosts.push({ sprite: g, lifeMs: 0, maxLifeMs: 210 });
    }
  }

  // ---- Dynamic Room Builder (Reuses single Phaser scene & textures) ----

  private clearRoomVisuals(): void {
    this.obstaclesGroup.clear(true, true);
    for (const obj of this.roomPropObjects) obj.destroy();
    this.roomPropObjects = [];
    for (const lbl of this.roomLabelObjects) lbl.destroy();
    this.roomLabelObjects = [];
    for (const h of this.brazierHalos) h.destroy();
    this.brazierHalos = [];
    for (const f of this.brazierFlames) f.gfx.destroy();
    this.brazierFlames = [];
    this.roomDecorGfx.clear();
    this.stationGfx.clear();
    this.roomWallsGfx.clear();
    this.doorOverlayGfx.clear();
  }

  private applyRoomLayout(room: ExpeditionRoom, spawnX: number, spawnY: number, isTitlePreview = false): void {
    this.clearRoomVisuals();
    this.clearRoomTransientEntities();
    this.currentRoom = room;
    this.roomClearNotified = room.cleared;

    const b = room.bounds;
    this.physics.world.setBounds(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    this.cameras.main.setBounds(b.minX - 180, b.minY - 180, b.width + 248, b.height + 248);

    // Tint the reused stone floor to distinguish Refuge vs Catacomb zones without extra textures
    this.floorImage.setTint(room.floorTintHex);
    this.floorImage.setDisplaySize(b.width, b.height);
    this.floorImage.setPosition((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5);

    this.drawRoomArchitecture(room);
    this.spawnRoomObstacles(room);

    this.player.setPosition(spawnX, spawnY);

    if (!isTitlePreview && this.mode === 'expedition') {
      const firstVisit = !room.visited;
      room.visited = true;
      room.discovered = true;
      // Reveal adjacent rooms on minimap as connected silhouettes
      if (this.expedition) {
        for (const dir of ALL_DIRS) {
          const nextId = room.doors[dir];
          if (!nextId) continue;
          const adj = this.expedition.rooms.find((r) => r.id === nextId);
          if (adj) adj.discovered = true;
        }
      }

      if (firstVisit && room.kind === 'secret') {
        this.secretsFound += 1;
        this.spawnFloatingText(spawnX, spawnY - 48, 'Osario Oculto descubierto', PALETTE.spectralBright);
        audio.playBellToll(false);
      }

      // Chest inside treasure / secret room
      if (room.chestPos && !room.chestOpened) {
        this.spawnChest(room.chestPos.x, room.chestPos.y);
      }

      // Spawn room encounters only if not yet cleared
      if (!room.cleared && !this.qaActive) {
        if (room.kind === 'boss') {
          this.triggerBossSpawnInRoom(room);
        } else {
          this.spawnRoomEnemies(room);
        }
      }

      this.roomBannerText = room.name;
      this.roomBannerTimerMs = 2200;
    }

    this.clampCameraCenter(spawnX, spawnY);
    this.updateDoorOverlays(0);
    this.updateInteractivePrompt();
  }

  private drawRoomArchitecture(room: ExpeditionRoom): void {
    const b = room.bounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cy = (b.minY + b.maxY) * 0.5;
    const outerX = b.minX - 42;
    const outerY = b.minY - 42;
    const outerW = b.maxX - b.minX + 84;
    const outerH = b.maxY - b.minY + 84;

    // Carved floor geometric motifs (varies by room kind for environmental storytelling)
    const accent =
      room.kind === 'refuge'
        ? PALETTE.goldHex
        : room.kind === 'secret'
        ? PALETTE.spectralHex
        : room.kind === 'boss'
        ? PALETTE.crimsonBrightHex
        : room.kind === 'rest'
        ? PALETTE.emberHex
        : PALETTE.goldHex;

    this.roomDecorGfx.lineStyle(2, accent, room.kind === 'refuge' ? 0.36 : 0.2);
    this.roomDecorGfx.strokeCircle(cx, cy, Math.min(b.width, b.height) * 0.19);
    this.roomDecorGfx.lineStyle(1, accent, 0.14);
    this.roomDecorGfx.strokeCircle(cx, cy, Math.min(b.width, b.height) * 0.25);

    // Subtle stone cross-paving
    this.roomDecorGfx.lineStyle(1, 0x0c0a0f, 0.45);
    this.roomDecorGfx.strokeRect(b.minX + 26, b.minY + 26, b.maxX - b.minX - 52, b.maxY - b.minY - 52);

    // Refuge warm hearth carpet, carved stonework, altar & Expedition Gate
    if (room.kind === 'refuge') {
      // Subtle aged-crimson ceremonial runner leading toward the Expedition Gate
      const carpetTop = b.minY + 46;
      const carpetH = b.maxY - b.minY - 148;
      this.roomDecorGfx.fillStyle(0x0b090e, 0.28);
      this.roomDecorGfx.fillRect(cx - 46, carpetTop + 3, 92, carpetH);
      this.roomDecorGfx.fillStyle(0x4b1826, 0.42);
      this.roomDecorGfx.fillRect(cx - 40, carpetTop, 80, carpetH);
      this.roomDecorGfx.lineStyle(1.5, PALETTE.goldHex, 0.44);
      this.roomDecorGfx.strokeRect(cx - 40, carpetTop, 80, carpetH);
      this.roomDecorGfx.lineStyle(1, PALETTE.goldBrightHex, 0.22);
      this.roomDecorGfx.strokeRect(cx - 32, carpetTop + 8, 64, carpetH - 16);

      // Carved stone resting benches flanking the hearth
      for (const bx of [cx - 126, cx + 126]) {
        const by = cy + 92;
        this.roomDecorGfx.fillStyle(0x09080c, 0.52);
        this.roomDecorGfx.fillRect(bx - 36, by - 7, 72, 22);
        this.roomDecorGfx.fillStyle(0x2a2c37, 0.96);
        this.roomDecorGfx.fillRect(bx - 36, by - 12, 72, 20);
        this.roomDecorGfx.fillStyle(0x3a3d4b, 0.85);
        this.roomDecorGfx.fillRect(bx - 33, by - 10, 66, 7);
        this.roomDecorGfx.lineStyle(1.5, 0x0e0c12, 0.95);
        this.roomDecorGfx.strokeRect(bx - 36, by - 12, 72, 20);
        this.roomDecorGfx.lineStyle(1, PALETTE.goldHex, 0.26);
        this.roomDecorGfx.strokeRect(bx - 30, by - 6, 60, 8);
      }

      // Central sanctuary hearth basin with stone masonry ring, iron grate & embers
      const hx = REFUGE_STATIONS.hearth.x;
      const hy = REFUGE_STATIONS.hearth.y;
      const hHalo = this.add
        .image(hx, hy, 'glow_ember')
        .setScale(2.9)
        .setAlpha(0.6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3);
      this.brazierHalos.push(hHalo);

      this.stationGfx.fillStyle(0x08070b, 0.58);
      this.stationGfx.fillCircle(hx, hy + 4, 42);
      this.stationGfx.fillStyle(0x23252f, 1);
      this.stationGfx.fillCircle(hx, hy, 39);
      this.stationGfx.lineStyle(2.5, PALETTE.goldHex, 0.7);
      this.stationGfx.strokeCircle(hx, hy, 39);
      this.stationGfx.lineStyle(1.2, 0x0c0a0f, 0.85);
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        this.stationGfx.lineBetween(
          hx + Math.cos(ang) * 24,
          hy + Math.sin(ang) * 24,
          hx + Math.cos(ang) * 39,
          hy + Math.sin(ang) * 39
        );
      }
      this.stationGfx.fillStyle(0x161214, 1);
      this.stationGfx.fillCircle(hx, hy, 24);
      this.stationGfx.fillStyle(0x8a3a1a, 0.85);
      this.stationGfx.fillCircle(hx, hy, 18);
      this.stationGfx.fillStyle(PALETTE.emberBrightHex, 0.78);
      this.stationGfx.fillCircle(hx, hy, 10);
      const flameGfx = this.add.graphics().setDepth(12);
      this.brazierFlames.push({ x: hx, y: hy + 2, gfx: flameGfx, phase: 0.4 });

      // Altar de Preparación (West — carved reliquary pedestal opening Equipment/Inventory)
      const eq = REFUGE_STATIONS.equipment;
      const eqHalo = this.add
        .image(eq.x, eq.y, 'glow_spectral')
        .setScale(1.65)
        .setAlpha(0.38)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3);
      this.brazierHalos.push(eqHalo);
      this.stationGfx.fillStyle(0x09080d, 0.55);
      this.stationGfx.fillRect(eq.x - 38, eq.y - 16, 76, 46);
      this.stationGfx.fillStyle(0x232632, 0.98);
      this.stationGfx.fillRect(eq.x - 36, eq.y - 22, 72, 44);
      this.stationGfx.fillStyle(0x313646, 0.9);
      this.stationGfx.fillRect(eq.x - 31, eq.y - 17, 62, 16);
      this.stationGfx.lineStyle(1.8, PALETTE.goldHex, 0.72);
      this.stationGfx.strokeRect(eq.x - 36, eq.y - 22, 72, 44);
      this.stationGfx.lineStyle(1.5, PALETTE.spectralBrightHex, 0.85);
      this.stationGfx.strokeCircle(eq.x, eq.y + 1, 12);
      this.stationGfx.fillStyle(PALETTE.spectralHex, 0.4);
      this.stationGfx.fillCircle(eq.x, eq.y + 1, 7);
      const eqLbl = this.add
        .text(eq.x, eq.y - 36, 'PREPARACIÓN', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '9px',
          color: '#8CC4C2',
          stroke: '#100E13',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(25);
      this.roomLabelObjects.push(eqLbl);

      // Puerta de Expedición (North recessed stone staircase portal to Las Catacumbas)
      const gt = REFUGE_STATIONS.gate;
      const gateHalo = this.add
        .image(gt.x, gt.y + 12, 'glow_ember')
        .setScale(2.3)
        .setAlpha(0.54)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(4);
      this.brazierHalos.push(gateHalo);
      // Stone portal threshold
      this.stationGfx.fillStyle(0x282b36, 1);
      this.stationGfx.fillRect(gt.x - 68, gt.y - 30, 136, 56);
      this.stationGfx.lineStyle(2.5, PALETTE.goldBrightHex, 0.82);
      this.stationGfx.strokeRect(gt.x - 68, gt.y - 30, 136, 56);
      // Descending crypt steps inside doorway
      this.stationGfx.fillStyle(0x09070d, 0.98);
      this.stationGfx.fillRect(gt.x - 50, gt.y - 22, 100, 42);
      for (let step = 0; step < 4; step++) {
        const shade = 0x201824 + step * 0x060405;
        this.stationGfx.fillStyle(shade, 0.85);
        this.stationGfx.fillRect(gt.x - 46 + step * 2, gt.y + 10 - step * 8, 92 - step * 4, 6);
      }
      this.stationGfx.lineStyle(1.5, PALETTE.crimsonBrightHex, 0.72);
      this.stationGfx.strokeRect(gt.x - 50, gt.y - 22, 100, 42);
      // Place label clearly inside north apron, well below top edge
      const gtLbl = this.add
        .text(gt.x, gt.y + 42, 'DESCENSO · CATACUMBAS', {
          fontFamily: '"Cinzel", serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#D6C18B',
          stroke: '#100E13',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(25);
      this.roomLabelObjects.push(gtLbl);
    }

    // Rest Shrine inside Capilla de Vigilia
    if (room.restShrinePos) {
      const rx = room.restShrinePos.x;
      const ry = room.restShrinePos.y;
      const halo = this.add
        .image(rx, ry, 'glow_ember')
        .setScale(1.9)
        .setAlpha(room.restUsed ? 0.18 : 0.62)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3);
      this.brazierHalos.push(halo);
      this.stationGfx.fillStyle(0x232028, 0.96);
      this.stationGfx.fillCircle(rx, ry, 32);
      this.stationGfx.lineStyle(2.2, room.restUsed ? PALETTE.ashHex : PALETTE.emberBrightHex, 0.84);
      this.stationGfx.strokeCircle(rx, ry, 32);
      this.stationGfx.lineStyle(1.2, PALETTE.goldHex, 0.52);
      this.stationGfx.strokeCircle(rx, ry, 20);
      const lbl = this.add
        .text(rx, ry - 46, room.restUsed ? 'VIGILIA USADA' : 'ALTAR DE VIGILIA', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '10px',
          color: room.restUsed ? '#9A958E' : '#E2884C',
          stroke: '#100E13',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(25);
      this.roomLabelObjects.push(lbl);
    }

    // Extraction Altar (Sello de Regreso) inside Rest & Boss rooms
    if (room.extractionPos) {
      const ex = room.extractionPos.x;
      const ey = room.extractionPos.y;
      const unlocked = room.kind !== 'boss' || room.cleared;
      const halo = this.add
        .image(ex, ey, 'glow_spectral')
        .setScale(2.1)
        .setAlpha(unlocked ? 0.68 : 0.12)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3);
      this.brazierHalos.push(halo);
      this.stationGfx.fillStyle(0x101c20, 0.96);
      this.stationGfx.fillCircle(ex, ey, 36);
      this.stationGfx.lineStyle(2.5, PALETTE.spectralBrightHex, unlocked ? 0.95 : 0.25);
      this.stationGfx.strokeCircle(ex, ey, 36);
      this.stationGfx.lineStyle(1.5, PALETTE.goldBrightHex, unlocked ? 0.72 : 0.2);
      this.stationGfx.strokeCircle(ex, ey, 23);
      // Diamond rune inside extraction seal
      this.stationGfx.lineStyle(1.6, PALETTE.spectralBrightHex, unlocked ? 0.9 : 0.2);
      this.stationGfx.strokePoints(
        [
          { x: ex, y: ey - 14 },
          { x: ex + 14, y: ey },
          { x: ex, y: ey + 14 },
          { x: ex - 14, y: ey },
        ],
        true
      );
      const lbl = this.add
        .text(ex, ey - 50, 'SELLO DE REGRESO', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '10px',
          color: unlocked ? '#8CC4C2' : '#7D8E8E',
          stroke: '#100E13',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(25);
      this.roomLabelObjects.push(lbl);
    }

    // Solid outer gothic stone walls framing playable perimeter
    this.roomWallsGfx.fillStyle(0x0c0b10, 0.92);
    this.roomWallsGfx.fillRect(outerX, outerY, outerW, 42); // North
    this.roomWallsGfx.fillRect(outerX, b.maxY, outerW, 42); // South
    this.roomWallsGfx.fillRect(outerX, outerY, 42, outerH); // West
    this.roomWallsGfx.fillRect(b.maxX, outerY, 42, outerH); // East

    // Subtle masonry bevel lines & aged-gold inner trim
    this.roomWallsGfx.lineStyle(3, 0x2f3342, 0.9);
    this.roomWallsGfx.strokeRect(b.minX - 6, b.minY - 6, b.maxX - b.minX + 12, b.maxY - b.minY + 12);
    this.roomWallsGfx.lineStyle(1.5, accent, 0.4);
    this.roomWallsGfx.strokeRect(b.minX - 1, b.minY - 1, b.maxX - b.minX + 2, b.maxY - b.minY + 2);

    // Subtle carved secret crack hint on parent wall leading to Osario Oculto
    if (room.hasSecretWallHint) {
      const a = getDoorWorldPosition(room, room.hasSecretWallHint);
      this.roomWallsGfx.lineStyle(2, PALETTE.spectralBrightHex, 0.72);
      this.roomWallsGfx.strokeCircle(a.x, a.y, 44);
    }
  }

  private spawnRoomObstacles(room: ExpeditionRoom): void {
    for (const obs of room.obstacles) {
      const preferredKey =
        obs.kind === 'column' ? 'prop_column' : obs.kind === 'brazier' ? 'prop_brazier' : 'prop_tomb';
      const fallbackKey =
        obs.kind === 'column' ? 'abbey_column' : obs.kind === 'brazier' ? 'abbey_brazier' : 'abbey_tomb';
      const usingArt = this.textures.exists(preferredKey);
      const texKey = usingArt ? preferredKey : fallbackKey;

      if (usingArt) {
        const sh = this.add
          .image(obs.x, obs.y + (obs.kind === 'column' ? 24 : obs.kind === 'tomb' ? 20 : 18), 'shadow_blob')
          .setScale(obs.kind === 'column' ? 1.0 : obs.kind === 'tomb' ? 1.35 : 0.78, obs.kind === 'tomb' ? 0.85 : 0.6)
          .setAlpha(0.72)
          .setDepth(4);
        this.roomPropObjects.push(sh);
      }

      const img = this.add.image(obs.x, obs.y + (usingArt && obs.kind === 'column' ? -14 : 0), texKey);
      if (usingArt) {
        const targetSize = obs.kind === 'column' ? 114 : obs.kind === 'tomb' ? 100 : 64;
        const src = this.textures.get(texKey).getSourceImage() as { width: number; height: number };
        const maxSide = src ? Math.max(src.width, src.height) : targetSize;
        img.setScale(maxSide > 0 ? targetSize / maxSide : 1);
      }
      img.setDepth(10 + obs.y * 0.01);
      this.roomPropObjects.push(img);

      const collider = this.obstaclesGroup.create(obs.x, obs.y + 8, 'shadow_blob') as Phaser.Physics.Arcade.Image;
      collider.setVisible(false);
      collider.setCircle(obs.radius);
      collider.refreshBody();

      if (obs.kind === 'brazier') {
        const isSpectral = room.kind === 'secret';
        const halo = this.add
          .image(obs.x, obs.y - 6, isSpectral ? 'glow_spectral' : 'glow_ember')
          .setScale(2.05)
          .setAlpha(room.kind === 'refuge' ? 0.68 : 0.56)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(3);
        this.brazierHalos.push(halo);
        const flameGfx = this.add.graphics().setDepth(10 + obs.y * 0.01 + 0.05);
        this.brazierFlames.push({
          x: obs.x,
          y: obs.y + (usingArt ? -2 : -4),
          gfx: flameGfx,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  private get doorsLocked(): boolean {
    if (this.mode !== 'expedition') return false;
    if (this.qaActive) return false;
    if (this.currentRoom.kind === 'entry' || this.currentRoom.kind === 'rest' || this.currentRoom.kind === 'secret') {
      return false;
    }
    return this.enemies.aliveCount > 0 || (this.boss.active && !this.boss.defeated);
  }

  private updateDoorOverlays(timeSec: number): void {
    this.doorOverlayGfx.clear();
    if (this.mode !== 'expedition') return;

    const locked = this.doorsLocked;
    const pulse = 0.62 + Math.sin(timeSec * 4.5) * 0.24;
    const bounce = Math.sin(timeSec * 4.2) * 3.5;

    for (const dir of ALL_DIRS) {
      if (!this.currentRoom.doors[dir]) continue;
      const a = getDoorWorldPosition(this.currentRoom, dir);
      const horiz = dir === 'north' || dir === 'south';
      const w = horiz ? 112 : 34;
      const h = horiz ? 34 : 112;
      const dx = a.x - w * 0.5 + (dir === 'west' ? -10 : dir === 'east' ? 10 : 0);
      const dy = a.y - h * 0.5 + (dir === 'north' ? -10 : dir === 'south' ? 10 : 0);

      // Soft threshold floor mat so the player immediately reads exits
      if (!locked) {
        this.doorOverlayGfx.fillStyle(PALETTE.spectralHex, 0.16 * pulse);
        if (dir === 'north') this.doorOverlayGfx.fillRect(a.x - 48, a.y - 6, 96, 36);
        else if (dir === 'south') this.doorOverlayGfx.fillRect(a.x - 48, a.y - 30, 96, 36);
        else if (dir === 'west') this.doorOverlayGfx.fillRect(a.x - 6, a.y - 48, 36, 96);
        else this.doorOverlayGfx.fillRect(a.x - 30, a.y - 48, 36, 96);
      }

      // Stone doorway frame & recessed threshold
      this.doorOverlayGfx.fillStyle(locked ? 0x2c1119 : 0x0e2225, 0.94);
      this.doorOverlayGfx.fillRect(dx, dy, w, h);
      this.doorOverlayGfx.lineStyle(3, locked ? PALETTE.crimsonBrightHex : PALETTE.goldBrightHex, locked ? 0.9 : pulse);
      this.doorOverlayGfx.strokeRect(dx, dy, w, h);

      // Directional glowing chevron pointing through unlocked doorway
      if (!locked) {
        this.doorOverlayGfx.lineStyle(2.5, PALETTE.spectralBrightHex, Math.min(1, pulse + 0.12));
        if (dir === 'north') {
          const cy = a.y + 12 - bounce;
          this.doorOverlayGfx.strokePoints([{ x: a.x - 10, y: cy + 6 }, { x: a.x, y: cy - 4 }, { x: a.x + 10, y: cy + 6 }]);
        } else if (dir === 'south') {
          const cy = a.y - 12 + bounce;
          this.doorOverlayGfx.strokePoints([{ x: a.x - 10, y: cy - 6 }, { x: a.x, y: cy + 4 }, { x: a.x + 10, y: cy - 6 }]);
        } else if (dir === 'west') {
          const cx = a.x + 12 - bounce;
          this.doorOverlayGfx.strokePoints([{ x: cx + 6, y: a.y - 10 }, { x: cx - 4, y: a.y }, { x: cx + 6, y: a.y + 10 }]);
        } else {
          const cx = a.x - 12 + bounce;
          this.doorOverlayGfx.strokePoints([{ x: cx - 6, y: a.y - 10 }, { x: cx + 4, y: a.y }, { x: cx - 6, y: a.y + 10 }]);
        }
      } else {
        // Vertical / horizontal iron seal bars when locked during combat
        this.doorOverlayGfx.lineStyle(2.2, PALETTE.crimsonBrightHex, 0.92);
        if (horiz) {
          for (let ox = -38; ox <= 38; ox += 19) {
            this.doorOverlayGfx.lineBetween(a.x + ox, dy, a.x + ox, dy + h);
          }
        } else {
          for (let oy = -38; oy <= 38; oy += 19) {
            this.doorOverlayGfx.lineBetween(dx, a.y + oy, dx + w, a.y + oy);
          }
        }
      }
    }
  }

  private spawnRoomEnemies(room: ExpeditionRoom): void {
    const baseWave = getWaveConfig(room.depth * 18, false);
    for (const sp of room.enemySpawns) {
      const scaledWave = sp.isElite
        ? { ...baseWave, hpScale: baseWave.hpScale * 1.9, damageScale: baseWave.damageScale * 1.25 }
        : baseWave;
      const sx = Phaser.Math.Clamp(sp.x, room.bounds.minX + 52, room.bounds.maxX - 52);
      const sy = Phaser.Math.Clamp(sp.y, room.bounds.minY + 52, room.bounds.maxY - 52);
      const u = this.enemies.spawn(sp.kind, sx, sy, scaledWave);
      if (sp.isElite) {
        u.xpValue = Math.round(u.xpValue * 2.2);
        u.sprite.setTint(PALETTE.goldBrightHex);
      }
    }
  }

  private triggerBossSpawnInRoom(room: ExpeditionRoom): void {
    this.bossSpawned = true;
    this.bossBannerTimerMs = 2800;
    audio.playBellToll(true);
    this.trauma = 0.55;
    const cx = (room.bounds.minX + room.bounds.maxX) * 0.5;
    const sy = room.bounds.minY + 145;
    this.boss.spawn(cx, sy);
    this.addShockwave(cx, sy, 220, PALETTE.crimsonBrightHex);
  }

  // ---- Public API called by GameEngine / React ----

  setVirtualInput(next: VirtualInputState): void {
    this.virtualInput = next;
    if (Math.hypot(next.moveX, next.moveY) > 0.1 || next.attackPressed || next.dashPressed) {
      this.wasTouchUsed = true;
    }
  }

  enterRefuge(): void {
    audio.unlock();
    audio.stopAmbient();
    this.clearRunEntities();
    this.mode = 'refuge';
    this.expedition = null;
    this.runLoot = [];
    this.lootBanner = null;
    this.lootBannerTimerMs = 0;
    this.pendingEndOutcome = null;
    this.defeatDelayMs = 0;
    this.bossBannerTimerMs = 0;
    this.bossSpawned = false;
    this.queuedLevelUps = 0;
    this.pendingUpgrades = [];
    this.qaActive = false;
    this.qaScenario = null;
    this.qaInvulnerable = false;
    this.qaEnemyAiPaused = false;
    this.doorTransitioning = false;
    this.clearHeldInputs();

    const bonuses = computeEquipmentBonuses(this.permanentInventory);
    this.player.reset(bonuses);
    this.applyRoomLayout(REFUGE_ROOM, REFUGE_STATIONS.spawn.x, REFUGE_STATIONS.spawn.y, false);
    this.physics.world.resume();
    this.gameState = 'refuge';
    this.callbacks?.onRefugeEntered?.();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  startExpedition(biomeId: BiomeId = 'catacombs_ash'): void {
    audio.unlock();
    audio.startAmbient();
    audio.playBellToll(false);

    this.clearRunEntities();
    this.mode = 'expedition';
    this.currentBiomeId = biomeId;
    this.expedition = generateExpedition(biomeId);
    this.currentRunId = this.expedition.runId;
    this.secretsFound = 0;
    this.eliteRewardSpawnedForRoom.clear();

    const bonuses = computeEquipmentBonuses(this.permanentInventory);
    this.player.reset(bonuses);
    this.runLoot = [];
    this.lastEnemyLootDropSec = -999;
    this.lootBanner = null;
    this.lootBannerTimerMs = 0;
    this.elapsedSec = 0;
    this.kills = 0;
    this.damageTaken = 0;
    this.bossSpawned = false;
    this.bossBannerTimerMs = 0;
    this.hitstopTimerMs = 0;
    this.trauma = 0;
    this.queuedLevelUps = 0;
    this.pendingUpgrades = [];
    this.pendingEndOutcome = null;
    this.defeatDelayMs = 0;
    this.lastReward = '';
    this.qaActive = false;
    this.qaScenario = null;
    this.qaInvulnerable = false;
    this.qaEnemyAiPaused = false;
    this.doorTransitioning = false;
    this.clearHeldInputs();

    const entryRoom = this.expedition.rooms.find((r) => r.id === this.expedition!.entryRoomId) ?? this.expedition.rooms[0];
    const cx = (entryRoom.bounds.minX + entryRoom.bounds.maxX) * 0.5;
    const cy = (entryRoom.bounds.minY + entryRoom.bounds.maxY) * 0.5;
    this.applyRoomLayout(entryRoom, cx, cy, false);

    this.physics.world.resume();
    this.gameState = 'playing';
    this.callbacks?.onExpeditionStarted?.(biomeId);
    this.syncBodyDataset();
    this.emitHud(true);
  }

  startNewRun(): void {
    this.startExpedition('catacombs_ash');
  }

  returnToTitle(): void {
    audio.stopAmbient();
    this.clearRunEntities();
    this.mode = 'title';
    this.expedition = null;
    this.player.reset(computeEquipmentBonuses(this.permanentInventory));
    this.runLoot = [];
    this.lootBanner = null;
    this.lootBannerTimerMs = 0;
    this.pendingEndOutcome = null;
    this.defeatDelayMs = 0;
    this.bossBannerTimerMs = 0;
    this.bossSpawned = false;
    this.queuedLevelUps = 0;
    this.pendingUpgrades = [];
    this.qaActive = false;
    this.qaScenario = null;
    this.qaInvulnerable = false;
    this.qaEnemyAiPaused = false;
    this.doorTransitioning = false;
    this.applyRoomLayout(REFUGE_ROOM, REFUGE_STATIONS.spawn.x, REFUGE_STATIONS.spawn.y, true);
    this.physics.world.resume();
    this.gameState = 'title';
    this.clearHeldInputs();
    this.clampCameraCenter(REFUGE_STATIONS.hearth.x, REFUGE_STATIONS.hearth.y);
    this.syncBodyDataset();
    this.emitHud(true);
  }

  setEquipmentInventory(inventory: InventoryState): void {
    this.permanentInventory = inventory;
    if (this.player) {
      this.player.setEquipmentBonuses(computeEquipmentBonuses(inventory), true);
      this.emitHud(true);
    }
  }

  setPaused(paused: boolean): void {
    if (paused && this.gameState === 'playing') {
      this.gameState = 'paused';
      this.physics.world.pause();
      this.clearHeldInputs();
      this.syncBodyDataset();
      this.emitHud(true);
    } else if (!paused && this.gameState === 'paused') {
      this.gameState = 'playing';
      this.physics.world.resume();
      this.clearHeldInputs();
      this.syncBodyDataset();
      this.emitHud(true);
    }
  }

  selectUpgrade(id: UpgradeId): void {
    if (this.gameState !== 'levelup') return;
    audio.unlock();
    audio.playUpgradePick();
    this.player.applyUpgrade(id);
    this.spawnBurst(this.player.x, this.player.y, PALETTE.goldBrightHex, 14, 150);

    this.queuedLevelUps = Math.max(0, this.queuedLevelUps - 1);
    if (this.queuedLevelUps > 0) {
      this.pendingUpgrades = rollUpgradeChoices(this.player.stats, 3);
      this.emitHud(true);
    } else {
      this.pendingUpgrades = [];
      this.gameState = 'playing';
      this.physics.world.resume();
      this.clearHeldInputs();
      this.syncBodyDataset();
      this.emitHud(true);
    }
  }

  triggerInteract(): void {
    if (!this.activePrompt) return;
    audio.unlock();
    switch (this.activePrompt.kind) {
      case 'equipment_station':
        this.clearHeldInputs();
        this.callbacks?.onOpenEquipmentStation?.();
        break;
      case 'expedition_gate':
        this.clearHeldInputs();
        this.callbacks?.onOpenExpeditionGate?.();
        break;
      case 'hearth_rest': {
        const healed = this.player.heal(this.player.stats.maxHp);
        this.spawnBurst(this.player.x, this.player.y, PALETTE.emberBrightHex, 12, 110);
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 36,
          healed > 0 ? `+${healed} HP` : 'Vigilia en calma',
          PALETTE.goldBright
        );
        audio.playUpgradePick();
        break;
      }
      case 'rest_shrine':
        if (!this.currentRoom.restUsed) {
          this.currentRoom.restUsed = true;
          const healed = this.player.heal(Math.round(this.player.stats.maxHp * 0.4));
          this.spawnBurst(this.player.x, this.player.y, PALETTE.emberBrightHex, 18, 130);
          this.spawnFloatingText(
            this.player.x,
            this.player.y - 38,
            healed > 0 ? `+${healed} HP` : 'Vigor restaurado',
            '#8BBF78'
          );
          audio.playUpgradePick();
          this.drawRoomArchitecture(this.currentRoom);
          this.updateInteractivePrompt();
          this.emitHud(true);
        }
        break;
      case 'extraction_altar':
        this.clearHeldInputs();
        this.callbacks?.onRequestExtraction?.();
        break;
    }
  }

  confirmExtraction(): void {
    if (this.mode !== 'expedition') return;
    if (this.pendingEndOutcome !== null) return;
    audio.playVictory();
    this.finalizeRun('extracted');
  }

  abandonExpeditionToRefuge(): void {
    if (this.mode !== 'expedition') {
      this.enterRefuge();
      return;
    }
    this.finalizeRun('defeat');
  }

  private clearRoomTransientEntities(): void {
    this.enemies.clear();
    this.boss.destroy();
    this.tokenPool.clear();
    this.shockwaves = [];
    this.shockwaveGfx.clear();

    for (const p of this.projectiles) {
      p.active = false;
      p.sprite.setVisible(false);
    }
    for (const s of this.shards) {
      s.active = false;
      s.sprite.setVisible(false);
    }
    for (const pt of this.particles) {
      pt.active = false;
      pt.sprite.setVisible(false);
    }
    for (const dt of this.damageTexts) {
      dt.active = false;
      dt.text.setVisible(false);
    }
    for (const g of this.dashGhosts) {
      g.lifeMs = 0;
      g.sprite.setVisible(false);
    }
    for (const c of this.chests) {
      c.sprite.destroy();
      c.glow.destroy();
    }
    this.chests = [];
    for (const d of this.groundDrops) {
      d.gfx.destroy();
      d.halo.destroy();
    }
    this.groundDrops = [];
  }

  private clearRunEntities(): void {
    this.clearRoomTransientEntities();
  }

  // ---- Main Loop ----

  update(time: number, rawDeltaMs: number): void {
    const dtMs = Math.min(rawDeltaMs, 50);
    const dtSec = dtMs / 1000;
    const timeSec = time / 1000;

    this.updateAmbientEffects(timeSec, dtSec);

    if (this.gameState === 'title') {
      const panX = REFUGE_STATIONS.hearth.x + Math.sin(timeSec * 0.25) * 32;
      const panY = REFUGE_STATIONS.hearth.y + Math.cos(timeSec * 0.18) * 18;
      this.clampCameraCenter(panX, panY);
      return;
    }

    if (this.gameState !== 'playing' && this.gameState !== 'refuge') {
      return;
    }

    if (this.roomBannerTimerMs > 0) {
      this.roomBannerTimerMs = Math.max(0, this.roomBannerTimerMs - dtMs);
      if (this.roomBannerTimerMs === 0) this.roomBannerText = null;
    }

    if (this.lootBannerTimerMs > 0) {
      this.lootBannerTimerMs = Math.max(0, this.lootBannerTimerMs - dtMs);
      if (this.lootBannerTimerMs === 0) this.lootBanner = null;
    }

    if (this.pendingEndOutcome !== null) {
      this.defeatDelayMs -= dtMs;
      this.updateParticles(dtMs);
      this.updateFloatingTexts(dtMs);
      this.updateShockwaves(dtSec);
      this.updateCamera(dtSec);
      if (this.defeatDelayMs <= 0) {
        this.finalizeRun(this.pendingEndOutcome);
      }
      return;
    }

    if (this.hitstopTimerMs > 0) {
      this.hitstopTimerMs = Math.max(0, this.hitstopTimerMs - dtMs);
      this.updateCamera(dtSec);
      return;
    }

    if (this.mode === 'expedition') {
      this.elapsedSec += dtSec;
    }
    this.bossBannerTimerMs = Math.max(0, this.bossBannerTimerMs - dtMs);
    this.attackBufferedMs = Math.max(0, this.attackBufferedMs - dtMs);
    this.dashBufferedMs = Math.max(0, this.dashBufferedMs - dtMs);

    // Collect movement input
    let moveX = this.virtualInput.moveX;
    let moveY = this.virtualInput.moveY;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) moveX -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) moveX += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) moveY -= 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) moveY += 1;

    if (this.virtualInput.dashPressed && !this.lastVirtualDash) this.dashBufferedMs = 140;
    if (this.virtualInput.attackPressed && !this.lastVirtualAttack) this.attackBufferedMs = 130;
    this.lastVirtualDash = this.virtualInput.dashPressed;
    this.lastVirtualAttack = this.virtualInput.attackPressed;

    let aimAngle = this.lastManualAimAngle;
    if (!this.wasTouchUsed && this.pointerHasMoved) {
      aimAngle = Math.atan2(this.pointerWorldY - this.player.y, this.pointerWorldX - this.player.x);
      this.lastManualAimAngle = aimAngle;
    } else if (Math.hypot(moveX, moveY) > 0.15) {
      aimAngle = Math.atan2(moveY, moveX);
      this.lastManualAimAngle = aimAngle;
    }

    if (this.dashBufferedMs > 0 && !this.doorTransitioning) {
      if (this.player.tryStartDash(moveX, moveY)) {
        this.dashBufferedMs = 0;
        audio.playDash();
        this.spawnBurst(this.player.x, this.player.y, PALETTE.spectralBrightHex, 8, 120);
      }
    }

    if (!this.doorTransitioning) {
      this.player.update(dtMs, moveX, moveY, aimAngle, (gx, gy, flipX, scale) => {
        const slot = this.dashGhosts.find((g) => g.lifeMs <= 0);
        if (!slot) return;
        slot.lifeMs = slot.maxLifeMs;
        slot.sprite.setPosition(gx, gy).setFlipX(flipX).setScale(scale).setAlpha(0.45).setVisible(true);
      });
    }

    // Peaceful Refuge mode: no combat attacks, only exploration & station interaction
    if (this.mode === 'refuge') {
      this.updateParticles(dtMs);
      this.updateFloatingTexts(dtMs);
      this.updateInteractivePrompt();
      this.updateCamera(dtSec);
      this.hudEmitAccumMs += dtMs;
      if (this.hudEmitAccumMs >= LIMITS.hudEmitIntervalMs) {
        this.hudEmitAccumMs = 0;
        this.syncBodyDataset();
        this.emitHud(false);
      }
      return;
    }

    // Expedition Combat Mode
    const wantsAttack = this.attackBufferedMs > 0 || this.mouseLeftDown || this.virtualInput.attackPressed;
    if (wantsAttack && this.player.canAttack && !this.doorTransitioning) {
      const swingAngle = this.getEffectiveSwingAngle(aimAngle);
      if (this.player.triggerAttack(swingAngle)) {
        this.attackBufferedMs = 0;
        this.executePlayerMelee(swingAngle);
      }
    }

    // Update Enemies
    if (!this.qaEnemyAiPaused) {
      this.enemies.updateAll(dtMs, timeSec, this.player.x, this.player.y, {
        onMeleeHitPlayer: (dmg, fx, fy) => this.damagePlayer(dmg, fx, fy),
        onFireWraithOrb: (x, y, a, spd, dmg) => this.spawnProjectile('proj_wraith', x, y, a, spd, dmg, 10),
        onDeathFinished: (u) => {
          this.spawnShards(u.sprite.x, u.sprite.y, u.xpValue);
          if (
            !this.qaActive &&
            this.groundDrops.length < LOOT_RULES.maxGroundDrops &&
            this.elapsedSec - this.lastEnemyLootDropSec >= LOOT_RULES.enemyDropCooldownSec
          ) {
            const drop = rollEnemyLootDrop(u.kind, this.elapsedSec);
            if (drop) {
              this.lastEnemyLootDropSec = this.elapsedSec;
              this.spawnGroundDrop(u.sprite.x, u.sprite.y, drop, 'enemy');
            }
          }
        },
        onTelegraphAudio: (k) => {
          if (k === 'wraith') audio.playBellToll(false);
        },
      });
    }

    for (const u of this.enemies.units) {
      if (!u.alive) continue;
      this.physics.collide(u.sprite, this.obstaclesGroup);
    }

    // Update Boss inside Boss Room
    if (this.boss.active && !this.qaEnemyAiPaused) {
      if (this.boss.sprite) this.physics.collide(this.boss.sprite, this.obstaclesGroup);
      this.boss.update(
        dtMs,
        timeSec,
        this.player.x,
        this.player.y,
        {
          onSlamImpact: (sx, sy, radius, damage) => {
            this.addShockwave(sx, sy, radius, PALETTE.emberBrightHex);
            this.spawnBurst(sx, sy, PALETTE.emberBrightHex, 24, 240);
            this.trauma = Math.min(1, this.trauma + 0.55);
            audio.playHit(true);
            const dist = Math.hypot(this.player.x - sx, this.player.y - sy);
            if (dist <= radius) this.damagePlayer(damage, sx, sy);
          },
          onFireVolley: (bx, by, angles, spd, dmg) => {
            audio.playBellToll(false);
            for (const a of angles) {
              this.spawnProjectile('proj_boss', bx, by, a, spd, dmg, 12);
            }
          },
          onSummonPhase2: () => {
            audio.playBellToll(true);
            this.trauma = Math.min(1, this.trauma + 0.5);
            const p2Wave = getWaveConfig(this.elapsedSec, true);
            const b = this.currentRoom.bounds;
            this.enemies.spawn('larva', Phaser.Math.Clamp(this.boss.x - 110, b.minX + 40, b.maxX - 40), Phaser.Math.Clamp(this.boss.y + 80, b.minY + 40, b.maxY - 40), p2Wave);
            this.enemies.spawn('larva', Phaser.Math.Clamp(this.boss.x + 110, b.minX + 40, b.maxX - 40), Phaser.Math.Clamp(this.boss.y + 80, b.minY + 40, b.maxY - 40), p2Wave);
            this.spawnFloatingText(this.boss.x, this.boss.y - 78, '¡FASE II!', PALETTE.emberBright);
          },
          onBellTelegraph: () => audio.playBellToll(true),
          onDefeated: (bx, by) => {
            this.kills += 1;
            this.currentRoom.cleared = true;
            this.spawnBurst(bx, by, PALETTE.goldBrightHex, 36, 290);
            this.addShockwave(bx, by, 260, PALETTE.goldBrightHex);
            this.trauma = 0.85;
            audio.playVictory();
            if (!this.qaActive) {
              const bell = createBossRelicDrop(this.elapsedSec);
              this.collectLootItem(bell, 'boss');
            }
            this.pendingEndOutcome = 'victory';
            this.defeatDelayMs = 680;
          },
        },
        this.currentRoom.bounds
      );

      if (!this.player.isDashing && this.boss.active && this.boss.sprite) {
        const bdx = this.player.x - this.boss.x;
        const bdy = this.player.y - this.boss.y;
        const minD = BOSS_CONFIG.radius + 18;
        const bDist = Math.hypot(bdx, bdy);
        if (bDist > 0.01 && bDist < minD) {
          const push = (minD - bDist) * 0.6;
          const b = this.currentRoom.bounds;
          this.player.sprite.x = Phaser.Math.Clamp(this.player.sprite.x + (bdx / bDist) * push, b.minX + 20, b.maxX - 20);
          this.player.sprite.y = Phaser.Math.Clamp(this.player.sprite.y + (bdy / bDist) * push, b.minY + 20, b.maxY - 20);
        }
      }
    }

    // Detect room cleared event (unlocks doors + drops Elite reward!)
    if (!this.qaActive && !this.roomClearNotified && !this.currentRoom.cleared && !this.doorsLocked) {
      this.currentRoom.cleared = true;
      this.roomClearNotified = true;
      audio.playBellToll(false);
      this.spawnFloatingText(this.player.x, this.player.y - 48, 'Sala despejada', PALETTE.goldBright);
      if (this.currentRoom.kind === 'elite' && !this.eliteRewardSpawnedForRoom.has(this.currentRoom.id)) {
        this.eliteRewardSpawnedForRoom.add(this.currentRoom.id);
        const eliteGear = rollEliteLoot(this.elapsedSec);
        const cx = (this.currentRoom.bounds.minX + this.currentRoom.bounds.maxX) * 0.5;
        const cy = (this.currentRoom.bounds.minY + this.currentRoom.bounds.maxY) * 0.5;
        this.spawnGroundDrop(cx, cy, eliteGear, 'elite');
      }
      this.emitHud(true);
    }

    // Update dash ghost pool
    for (const g of this.dashGhosts) {
      if (g.lifeMs <= 0) continue;
      g.lifeMs -= dtMs;
      if (g.lifeMs <= 0) g.sprite.setVisible(false);
      else g.sprite.setAlpha((g.lifeMs / g.maxLifeMs) * 0.45);
    }

    this.updateDoorOverlays(timeSec);
    this.checkDoorTransitions();
    this.updateInteractivePrompt();
    this.updateChests();
    this.updateGroundDrops(dtMs, timeSec);
    this.updateProjectiles(dtMs);
    this.updateShards(dtMs, timeSec);
    this.updateParticles(dtMs);
    this.updateFloatingTexts(dtMs);
    this.updateShockwaves(dtSec);
    this.updateCamera(dtSec);

    this.hudEmitAccumMs += dtMs;
    if (this.hudEmitAccumMs >= LIMITS.hudEmitIntervalMs) {
      this.hudEmitAccumMs = 0;
      this.syncBodyDataset();
      this.emitHud(false);
    }
  }

  private checkDoorTransitions(): void {
    if (this.mode !== 'expedition' || this.doorTransitioning || this.doorsLocked || !this.expedition) return;

    for (const dir of ALL_DIRS) {
      const targetId = this.currentRoom.doors[dir];
      if (!targetId) continue;
      const anchor = getDoorWorldPosition(this.currentRoom, dir);
      const dist = Math.hypot(this.player.x - anchor.x, this.player.y - anchor.y);
      if (dist < 46) {
        const nextRoom = this.expedition.rooms.find((r) => r.id === targetId);
        if (!nextRoom) continue;
        this.transitionToRoom(nextRoom, OPPOSITE_DOOR[dir]);
        return;
      }
    }
  }

  private transitionToRoom(nextRoom: ExpeditionRoom, enteredThrough: DoorDirection): void {
    if (this.doorTransitioning) return;
    this.doorTransitioning = true;
    this.clearHeldInputs();

    this.cameras.main.fadeOut(150, 10, 8, 13);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const spawn = getEntrySpawnFromDoor(nextRoom, enteredThrough);
      this.applyRoomLayout(nextRoom, spawn.x, spawn.y, false);
      this.cameras.main.fadeIn(170, 10, 8, 13);
      this.doorTransitioning = false;
      this.syncBodyDataset();
      this.emitHud(true);
    });
  }

  private updateInteractivePrompt(): void {
    let next: InteractivePrompt | null = null;

    if (this.mode === 'refuge') {
      if (Math.hypot(this.player.x - REFUGE_STATIONS.equipment.x, this.player.y - REFUGE_STATIONS.equipment.y) < 86) {
        next = {
          kind: 'equipment_station',
          label: 'Preparar equipo',
          hint: 'Abrir Equipamiento e Inventario',
          keyLabel: 'E',
        };
      } else if (Math.hypot(this.player.x - REFUGE_STATIONS.gate.x, this.player.y - REFUGE_STATIONS.gate.y) < 88) {
        next = {
          kind: 'expedition_gate',
          label: 'Abrir puerta de expedición',
          hint: 'Las Catacumbas de Ceniza',
          keyLabel: 'E',
        };
      } else if (Math.hypot(this.player.x - REFUGE_STATIONS.hearth.x, this.player.y - REFUGE_STATIONS.hearth.y) < 76) {
        next = {
          kind: 'hearth_rest',
          label: 'Descansar junto al hogar',
          hint: 'Recupera toda tu vitalidad',
          keyLabel: 'E',
        };
      }
    } else if (this.mode === 'expedition') {
      if (this.currentRoom.restShrinePos && !this.currentRoom.restUsed) {
        if (Math.hypot(this.player.x - this.currentRoom.restShrinePos.x, this.player.y - this.currentRoom.restShrinePos.y) < 68) {
          next = {
            kind: 'rest_shrine',
            label: 'Altar de Vigilia',
            hint: 'Recupera 40% de HP (1 uso)',
            keyLabel: 'E',
          };
        }
      }
      const extractionAvailable =
        Boolean(this.currentRoom.extractionPos) && (this.currentRoom.kind !== 'boss' || this.currentRoom.cleared);
      if (!next && extractionAvailable && this.currentRoom.extractionPos) {
        if (Math.hypot(this.player.x - this.currentRoom.extractionPos.x, this.player.y - this.currentRoom.extractionPos.y) < 70) {
          next = {
            kind: 'extraction_altar',
            label: 'Sello de Regreso',
            hint: 'Extraer botín y volver al Refugio',
            keyLabel: 'E',
          };
        }
      }
    }

    const changed = next?.kind !== this.activePrompt?.kind;
    this.activePrompt = next;
    if (changed) this.emitHud(true);
  }

  private getEffectiveSwingAngle(fallbackAngle: number): number {
    if (!this.wasTouchUsed && this.pointerHasMoved) return fallbackAngle;

    const candidates: { id: number; x: number; y: number; radius: number; alive: boolean }[] = [];
    for (let i = 0; i < this.enemies.units.length; i++) {
      const u = this.enemies.units[i];
      if (u.alive) candidates.push({ id: u.id, x: u.sprite.x, y: u.sprite.y, radius: u.radius, alive: true });
    }
    if (this.boss.active && this.boss.sprite) {
      candidates.push({ id: -999, x: this.boss.x, y: this.boss.y, radius: BOSS_CONFIG.radius, alive: true });
    }

    return findNearestAutoAimAngle(this.player.x, this.player.y, candidates, this.player.stats.attackRange * 1.9, fallbackAngle);
  }

  private executePlayerMelee(swingAngle: number): void {
    const wStyle = this.player.stats.weaponStyle;
    audio.playSlash(wStyle);

    const candidates: { id: number; x: number; y: number; radius: number; alive: boolean }[] = [];
    for (let i = 0; i < this.enemies.units.length; i++) {
      const u = this.enemies.units[i];
      if (u.alive) candidates.push({ id: u.id, x: u.sprite.x, y: u.sprite.y, radius: u.radius, alive: true });
    }

    const hitIds = getMeleeHits(
      this.player.x,
      this.player.y,
      swingAngle,
      this.player.stats.attackArcRad,
      this.player.stats.attackRange,
      candidates
    );

    let hitAnything = false;
    let killedAny = false;
    const baseDmg = this.player.stats.damage;
    const knockPower = this.player.stats.knockbackPower;

    for (let h = 0; h < hitIds.length; h++) {
      const id = hitIds[h];
      const unit = this.enemies.units.find((u) => u.id === id);
      if (!unit || !unit.alive) continue;
      hitAnything = true;
      const variance = 0.92 + Math.random() * 0.16;
      const dmg = Math.max(1, Math.round(baseDmg * variance));
      const { killed } = this.enemies.damageUnit(unit, dmg, this.player.x, this.player.y, knockPower);
      this.spawnFloatingText(unit.sprite.x + (Math.random() - 0.5) * 16, unit.sprite.y - 26, `${dmg}`, killed ? PALETTE.emberBright : PALETTE.parchment);
      this.spawnBurst(unit.sprite.x, unit.sprite.y, unit.kind === 'wraith' ? PALETTE.spectralBrightHex : PALETTE.emberBrightHex, killed ? 14 : 6, killed ? 190 : 120);
      if (killed) {
        killedAny = true;
        this.kills += 1;
        audio.playEnemyDeath();
      }
    }

    if (this.boss.active && this.boss.sprite) {
      const bossHit = getMeleeHits(
        this.player.x,
        this.player.y,
        swingAngle,
        this.player.stats.attackArcRad,
        this.player.stats.attackRange,
        [{ id: -1, x: this.boss.x, y: this.boss.y, radius: BOSS_CONFIG.radius, alive: true }]
      );
      if (bossHit.length > 0) {
        hitAnything = true;
        const dmg = Math.max(1, Math.round(baseDmg * (0.94 + Math.random() * 0.12)));
        const res = this.boss.takeDamage(dmg);
        this.spawnFloatingText(this.boss.x + (Math.random() - 0.5) * 28, this.boss.y - 54, `${dmg}`, PALETTE.goldBright);
        this.spawnBurst(this.boss.x, this.boss.y, PALETTE.emberBrightHex, res.killed ? 28 : 9, 180);
        if (res.enteredPhase2) {
          this.trauma = Math.min(1, this.trauma + 0.48);
          this.addShockwave(this.boss.x, this.boss.y, 210, PALETTE.crimsonBrightHex);
        }
        if (res.killed) {
          killedAny = true;
          this.hitstopTimerMs = 80;
        }
      }
    }

    if (hitAnything) {
      const heavyFeel = wStyle === 'axe' || killedAny;
      audio.playHit(heavyFeel);
      this.trauma = Math.min(1, this.trauma + (wStyle === 'axe' ? 0.24 : killedAny ? 0.22 : 0.09));
      this.hitstopTimerMs = Math.max(this.hitstopTimerMs, wStyle === 'axe' ? 48 : killedAny ? 42 : 18);
    }
  }

  private damagePlayer(rawDamage: number, fromX: number, fromY: number): void {
    if (this.qaActive && this.qaInvulnerable) return;
    const res = this.player.takeDamage(rawDamage, fromX, fromY);
    if (res.applied <= 0) return;

    this.damageTaken += res.applied;
    audio.playPlayerHurt();
    this.trauma = Math.min(1, this.trauma + 0.36);
    this.hitstopTimerMs = Math.max(this.hitstopTimerMs, 42);
    this.spawnBurst(this.player.x, this.player.y, PALETTE.crimsonBrightHex, 14, 175);
    this.spawnFloatingText(this.player.x, this.player.y - 34, `-${res.applied}`, PALETTE.crimsonBright);

    if (res.died && this.pendingEndOutcome === null) {
      audio.playDefeat();
      this.pendingEndOutcome = 'defeat';
      this.defeatDelayMs = 600;
    }
    this.emitHud(true);
  }

  private spawnChest(x: number, y: number): void {
    const glow = this.add.image(x, y, 'glow_spectral').setScale(1.25).setAlpha(0.58).setDepth(6).setBlendMode(Phaser.BlendModes.ADD);
    const sprite = this.add.image(x, y, 'abbey_chest').setDepth(10 + y * 0.01);
    this.chests.push({ sprite, glow, opened: false, x, y });
  }

  private updateChests(): void {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      if (c.opened) continue;
      if (Math.hypot(this.player.x - c.sprite.x, this.player.y - c.sprite.y) < 54) {
        c.opened = true;
        this.currentRoom.chestOpened = true;
        audio.playUpgradePick();
        this.spawnShards(c.sprite.x, c.sprite.y, 50, 3);
        const healed = this.player.heal(Math.round(this.player.stats.maxHp * 0.2));
        if (healed > 0) this.spawnFloatingText(this.player.x, this.player.y - 36, `+${healed} HP`, '#8BBF78');
        const gear = rollChestLoot(this.elapsedSec);
        if (this.groundDrops.length < LOOT_RULES.maxGroundDrops) {
          this.spawnGroundDrop(c.sprite.x, c.sprite.y, gear, 'chest');
        } else {
          this.collectLootItem(gear, 'chest');
        }
        this.spawnBurst(c.sprite.x, c.sprite.y, PALETTE.goldBrightHex, 16, 170);
        c.sprite.destroy();
        c.glow.destroy();
        this.chests.splice(i, 1);
      }
    }
  }

  private getRarityHex(rarity: ItemRarity): number {
    if (rarity === 'legendary') return PALETTE.goldBrightHex;
    if (rarity === 'epic') return 0xa474c9;
    if (rarity === 'rare') return PALETTE.spectralBrightHex;
    return PALETTE.ashHex;
  }

  private spawnGroundDrop(x: number, y: number, item: ItemInstance, source: 'enemy' | 'chest' | 'boss' | 'elite' | 'qa'): void {
    const b = this.currentRoom.bounds;
    const cx = Phaser.Math.Clamp(x, b.minX + 36, b.maxX - 36);
    const cy = Phaser.Math.Clamp(y, b.minY + 36, b.maxY - 36);
    const color = this.getRarityHex(item.rarity);
    const halo = this.add
      .image(cx, cy, item.rarity === 'legendary' ? 'glow_ember' : 'glow_spectral')
      .setScale(item.rarity === 'legendary' ? 1.15 : 0.85)
      .setTint(color)
      .setAlpha(0.6)
      .setDepth(6)
      .setBlendMode(Phaser.BlendModes.ADD);
    const gfx = this.add.graphics().setDepth(9);
    this.groundDrops.push({ item, source, gfx, halo, x: cx, y: cy, bobSeed: Math.random() * Math.PI * 2, lifeMs: 60000 });
    this.spawnBurst(cx, cy, color, item.rarity === 'legendary' ? 18 : 10, 130);
    audio.playLootDrop(item.rarity);
  }

  private collectLootItem(item: ItemInstance, source: 'enemy' | 'chest' | 'boss' | 'elite' | 'qa'): void {
    this.runLoot.push(item);
    audio.playLootDrop(item.rarity);
    const def = getItemDefinition(item.defId);
    if (def) {
      const hexStr =
        item.rarity === 'legendary'
          ? PALETTE.goldBright
          : item.rarity === 'epic'
          ? '#B48ED1'
          : item.rarity === 'rare'
          ? PALETTE.spectralBright
          : PALETTE.parchment;
      this.spawnFloatingText(this.player.x, this.player.y - 46, def.name, hexStr);
    }
    this.lootBanner = {
      uid: item.uid,
      item,
      source,
      isNewPermanent: item.permanent || source === 'boss',
    };
    this.lootBannerTimerMs = 4600;
    if (!this.qaActive) {
      this.callbacks?.onLootCollected?.(item, source);
    }
    this.emitHud(true);
  }

  private updateGroundDrops(dtMs: number, timeSec: number): void {
    for (let i = this.groundDrops.length - 1; i >= 0; i--) {
      const d = this.groundDrops[i];
      d.lifeMs -= dtMs;
      if (d.lifeMs <= 0) {
        d.gfx.destroy();
        d.halo.destroy();
        this.groundDrops.splice(i, 1);
        continue;
      }

      const bobY = d.y + Math.sin(timeSec * 4.2 + d.bobSeed) * 4;
      const color = this.getRarityHex(d.item.rarity);
      d.halo.setPosition(d.x, bobY);
      d.halo.setAlpha(0.45 + Math.sin(timeSec * 5 + d.bobSeed) * 0.18);

      d.gfx.clear();
      d.gfx.lineStyle(2, color, 0.9);
      d.gfx.fillStyle(PALETTE.obsidianHex, 0.92);
      d.gfx.beginPath();
      d.gfx.moveTo(d.x, bobY - 12);
      d.gfx.lineTo(d.x + 10, bobY);
      d.gfx.lineTo(d.x, bobY + 12);
      d.gfx.lineTo(d.x - 10, bobY);
      d.gfx.closePath();
      d.gfx.fillPath();
      d.gfx.strokePath();
      d.gfx.fillStyle(color, 0.95);
      d.gfx.fillCircle(d.x, bobY, 3.5);

      if (d.item.rarity === 'epic' || d.item.rarity === 'legendary') {
        const pulse = (timeSec * 1.4 + d.bobSeed) % 1;
        d.gfx.lineStyle(1.5, color, (1 - pulse) * 0.65);
        d.gfx.strokeCircle(d.x, d.y, 12 + pulse * 24);
      }

      if (Math.hypot(this.player.x - d.x, this.player.y - d.y) < 44) {
        this.collectLootItem(d.item, d.source);
        d.gfx.destroy();
        d.halo.destroy();
        this.groundDrops.splice(i, 1);
      }
    }
  }

  private spawnProjectile(texKey: string, x: number, y: number, angle: number, speed: number, damage: number, radius: number): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.sprite.setTexture(texKey).setPosition(x, y).setScale(1).setRotation(0).setVisible(true).setAlpha(1);
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.damage = damage;
    slot.radius = radius;
    slot.lifeMs = 3400;
  }

  private updateProjectiles(dtMs: number): void {
    const dtSec = dtMs / 1000;
    const b = this.currentRoom.bounds;
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.lifeMs -= dtMs;
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.sprite.rotation += dtSec * 4;

      if (p.lifeMs <= 0 || p.sprite.x < b.minX - 18 || p.sprite.x > b.maxX + 18 || p.sprite.y < b.minY - 18 || p.sprite.y > b.maxY + 18) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }

      let blocked = false;
      for (const obs of this.currentRoom.obstacles) {
        if (obs.kind === 'column' && Math.hypot(p.sprite.x - obs.x, p.sprite.y - obs.y) < obs.radius + 4) {
          this.spawnBurst(p.sprite.x, p.sprite.y, PALETTE.spectralBrightHex, 5, 90);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }

      if (Math.hypot(p.sprite.x - this.player.x, p.sprite.y - this.player.y) < p.radius + 16) {
        this.damagePlayer(p.damage, p.sprite.x, p.sprite.y);
        p.active = false;
        p.sprite.setVisible(false);
      }
    }
  }

  private spawnShards(x: number, y: number, totalXp: number, count = 1): void {
    const b = this.currentRoom.bounds;
    const per = Math.max(1, Math.round(totalXp / count));
    for (let i = 0; i < count; i++) {
      const slot = this.shards.find((s) => !s.active);
      if (!slot) break;
      const ox = count > 1 ? (Math.random() - 0.5) * 44 : (Math.random() - 0.5) * 14;
      const oy = count > 1 ? (Math.random() - 0.5) * 44 : (Math.random() - 0.5) * 14;
      slot.active = true;
      slot.xpValue = per;
      slot.magnetized = false;
      slot.sprite
        .setPosition(Phaser.Math.Clamp(x + ox, b.minX + 20, b.maxX - 20), Phaser.Math.Clamp(y + oy, b.minY + 20, b.maxY - 20))
        .setScale(0.75)
        .setVisible(true);
    }
  }

  private updateShards(dtMs: number, timeSec: number): void {
    const dtSec = dtMs / 1000;
    const pickupR = this.player.stats.pickupRadius;
    for (const s of this.shards) {
      if (!s.active) continue;
      const dx = this.player.x - s.sprite.x;
      const dy = this.player.y - s.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist <= pickupR) s.magnetized = true;
      if (s.magnetized) {
        s.sprite.x += (dx / dist) * 440 * dtSec;
        s.sprite.y += (dy / dist) * 440 * dtSec;
      } else {
        s.sprite.y += Math.sin(timeSec * 4 + s.bobSeed) * 8 * dtSec;
      }
      if (dist < 26) {
        s.active = false;
        s.sprite.setVisible(false);
        audio.playShard();
        this.spawnBurst(this.player.x, this.player.y - 6, PALETTE.spectralBrightHex, 4, 85);
        const gained = this.player.gainXp(s.xpValue);
        if (gained > 0 && this.pendingEndOutcome === null) {
          this.queuedLevelUps += gained;
          this.triggerLevelUpModal();
        }
      }
    }
  }

  private triggerLevelUpModal(): void {
    audio.playLevelUp();
    this.pendingUpgrades = rollUpgradeChoices(this.player.stats, 3);
    this.gameState = 'levelup';
    this.physics.world.pause();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  private spawnBurst(x: number, y: number, color: number, count: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      p.maxLifeMs = 240 + Math.random() * 240;
      p.lifeMs = p.maxLifeMs;
      p.startScale = 0.55 + Math.random() * 0.75;
      p.sprite.setPosition(x, y).setTint(color).setScale(p.startScale).setAlpha(0.95).setVisible(true);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private updateParticles(dtMs: number): void {
    const dtSec = dtMs / 1000;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.vx *= Math.max(0, 1 - dtSec * 5);
      p.vy *= Math.max(0, 1 - dtSec * 5);
      const t = p.lifeMs / p.maxLifeMs;
      p.sprite.setAlpha(t * 0.9);
      p.sprite.setScale(p.startScale * t);
    }
  }

  private spawnFloatingText(x: number, y: number, content: string, color: string): void {
    const slot = this.damageTexts.find((d) => !d.active);
    if (!slot) return;
    slot.active = true;
    slot.vy = -52;
    slot.maxLifeMs = 680;
    slot.lifeMs = slot.maxLifeMs;
    slot.text.setText(content).setColor(color).setPosition(x, y).setAlpha(1).setScale(1.05).setVisible(true);
  }

  private updateFloatingTexts(dtMs: number): void {
    const dtSec = dtMs / 1000;
    for (const d of this.damageTexts) {
      if (!d.active) continue;
      d.lifeMs -= dtMs;
      if (d.lifeMs <= 0) {
        d.active = false;
        d.text.setVisible(false);
        continue;
      }
      d.text.y += d.vy * dtSec;
      d.vy *= Math.max(0, 1 - dtSec * 4);
      d.text.setAlpha(d.lifeMs / d.maxLifeMs);
    }
  }

  private addShockwave(x: number, y: number, maxR: number, color: number): void {
    this.shockwaves.push({ x, y, r: 18, maxR, color, alpha: 0.9 });
  }

  private updateShockwaves(dtSec: number): void {
    this.shockwaveGfx.clear();
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.r += (w.maxR - w.r) * Math.min(1, dtSec * 9.5) + dtSec * 120;
      w.alpha -= dtSec * 2.1;
      if (w.alpha <= 0 || w.r >= w.maxR) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      this.shockwaveGfx.lineStyle(4, w.color, w.alpha);
      this.shockwaveGfx.strokeCircle(w.x, w.y, w.r);
    }
  }

  private applyResponsiveCameraZoom(): void {
    const w = this.scale.width;
    const zoom = w >= 1100 ? 1.2 : w >= 720 ? 1.04 : 0.9;
    this.cameras.main.setZoom(zoom);
  }

  private clampCameraCenter(targetX: number, targetY: number): void {
    const cam = this.cameras.main;
    const b = this.currentRoom.bounds;
    const cxRoom = (b.minX + b.maxX) * 0.5;
    const cyRoom = (b.minY + b.maxY) * 0.5;
    const halfW = cam.width / (2 * cam.zoom);
    const halfH = cam.height / (2 * cam.zoom);
    const roomW = b.width;
    const roomH = b.height;
    const cx = halfW * 2 >= roomW ? cxRoom : Phaser.Math.Clamp(targetX, b.minX - 60 + halfW, b.maxX + 60 - halfW);
    const cy = halfH * 2 >= roomH ? cyRoom : Phaser.Math.Clamp(targetY, b.minY - 60 + halfH, b.maxY + 60 - halfH);
    cam.centerOn(cx, cy);
  }

  private updateAmbientEffects(timeSec: number, dtSec: number): void {
    for (let i = 0; i < this.brazierHalos.length; i++) {
      const h = this.brazierHalos[i];
      h.setAlpha(Math.min(0.85, 0.45 + Math.sin(timeSec * 5.8 + i * 2.1) * 0.14));
      h.setScale(h.scaleX > 2.2 ? 2.75 + Math.sin(timeSec * 4 + i) * 0.08 : h.scaleX);
    }
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const f = this.brazierFlames[i];
      const sway = Math.sin(timeSec * 9.5 + f.phase) * 3.5;
      const flicker = Math.cos(timeSec * 14 + f.phase * 1.7) * 4;
      f.gfx.clear();
      f.gfx.fillStyle(this.currentRoom.kind === 'secret' ? PALETTE.spectralHex : PALETTE.emberHex, 0.85);
      f.gfx.beginPath();
      f.gfx.moveTo(f.x - 10, f.y);
      f.gfx.lineTo(f.x + sway * 0.9, f.y - 24 - flicker);
      f.gfx.lineTo(f.x + 10, f.y);
      f.gfx.closePath();
      f.gfx.fillPath();
      f.gfx.fillStyle(this.currentRoom.kind === 'secret' ? 0xd8ffff : 0xffde8a, 0.92);
      f.gfx.beginPath();
      f.gfx.moveTo(f.x - 5, f.y + 1);
      f.gfx.lineTo(f.x + sway * 0.55, f.y - 14 - flicker * 0.6);
      f.gfx.lineTo(f.x + 5, f.y + 1);
      f.gfx.closePath();
      f.gfx.fillPath();
    }
    const b = this.currentRoom.bounds;
    for (let i = 0; i < this.ashMotes.length; i++) {
      const m = this.ashMotes[i];
      m.x += (10 + (i % 3) * 4) * dtSec;
      m.y -= (6 + (i % 2) * 5) * dtSec;
      if (m.x > b.maxX) m.x = b.minX;
      if (m.x < b.minX) m.x = b.maxX;
      if (m.y < b.minY) m.y = b.maxY;
      if (m.y > b.maxY) m.y = b.minY;
    }
    if ((this.gameState === 'playing' || this.gameState === 'refuge') && this.brazierFlames.length > 0) {
      this.emberSpawnAccumMs += dtSec * 1000;
      if (this.emberSpawnAccumMs >= 340) {
        this.emberSpawnAccumMs = 0;
        const f = this.brazierFlames[Math.floor(Math.random() * this.brazierFlames.length)];
        const slot = this.particles.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.vx = (Math.random() - 0.5) * 26;
          slot.vy = -34 - Math.random() * 28;
          slot.maxLifeMs = 520 + Math.random() * 240;
          slot.lifeMs = slot.maxLifeMs;
          slot.startScale = 0.36;
          slot.sprite
            .setPosition(f.x + (Math.random() - 0.5) * 10, f.y - 12)
            .setTint(this.currentRoom.kind === 'secret' ? PALETTE.spectralBrightHex : PALETTE.emberBrightHex)
            .setScale(slot.startScale)
            .setAlpha(0.85)
            .setVisible(true);
        }
      }
    }
  }

  private updateCamera(dtSec: number): void {
    const cam = this.cameras.main;
    const damp = Math.min(1, dtSec * 8);
    let nx = Phaser.Math.Linear(cam.midPoint.x, this.player.x, damp);
    let ny = Phaser.Math.Linear(cam.midPoint.y, this.player.y, damp);
    this.trauma = Math.max(0, this.trauma - dtSec * 2.3);
    const shake = this.trauma * this.trauma * 13;
    if (shake > 0.2) {
      nx += (Math.random() - 0.5) * shake * 2;
      ny += (Math.random() - 0.5) * shake * 2;
    }
    this.clampCameraCenter(nx, ny);
  }

  private getRoomsClearedCount(): number {
    if (!this.expedition) return 0;
    return this.expedition.rooms.filter((r) => r.cleared && r.visited).length;
  }

  private finalizeRun(outcome: RunOutcome): void {
    const bossDefeated = outcome === 'victory';
    const score = calculateScore(this.kills, this.elapsedSec, this.player.stats.level, bossDefeated);
    const reward = determineReward(outcome, this.elapsedSec, this.player.stats.level);
    this.lastReward = reward;
    this.gameState = outcome;
    this.physics.world.pause();
    this.clearHeldInputs();

    const bossHpRemainingPct =
      this.boss.active && this.boss.maxHp > 0
        ? Math.max(0, Math.round((this.boss.hp / this.boss.maxHp) * 100))
        : bossDefeated
        ? 0
        : 100;

    const biome = BIOME_CATALOG[this.currentBiomeId];
    const summary: RunSummary = {
      runId: this.currentRunId || generateRunId(),
      outcome,
      biomeId: this.currentBiomeId,
      biomeName: biome.name,
      elapsedSec: this.elapsedSec,
      level: this.player.stats.level,
      kills: this.kills,
      roomsCleared: this.getRoomsClearedCount(),
      totalRooms: this.expedition?.rooms.length ?? 1,
      secretsFound: this.secretsFound,
      score,
      damageTaken: this.damageTaken,
      bossHpRemainingPct,
      reward,
      newBestTime: false,
      newBestScore: false,
      runLoot: [...this.runLoot],
      promotedPermanentIds: [],
      discardedTempCount: 0,
      isDiagnostic: this.qaActive ? true : undefined,
    };

    this.syncBodyDataset();
    this.callbacks?.onRunEnded(summary);
    this.emitHud(true);
  }

  // ---- DEV-only QA diagnostic methods (completely guarded by import.meta.env.DEV) ----

  qaEnterRefuge(): void {
    if (!import.meta.env.DEV) return;
    this.enterRefuge();
    this.qaActive = true;
    this.emitHud(true);
  }

  qaJumpToRoomKind(kind: RoomKind): void {
    if (!import.meta.env.DEV) return;
    if (!this.expedition) {
      this.expedition = generateExpedition('catacombs_ash');
      this.currentRunId = this.expedition.runId;
    }
    this.mode = 'expedition';
    this.qaActive = true;
    this.qaInvulnerable = true;
    let target = this.expedition.rooms.find((r) => r.kind === kind);
    if (!target) {
      // Regenerate once if optional branch rolled treasure instead of secret or vice-versa
      for (let i = 0; i < 6; i++) {
        const g = generateExpedition('catacombs_ash', 100 + i * 7);
        const found = g.rooms.find((r) => r.kind === kind);
        if (found) {
          this.expedition = g;
          target = found;
          break;
        }
      }
    }
    if (!target) target = this.expedition.rooms[0];
    const cx = (target.bounds.minX + target.bounds.maxX) * 0.5;
    const cy = (target.bounds.minY + target.bounds.maxY) * 0.5;
    this.applyRoomLayout(target, cx, cy, false);
    this.physics.world.resume();
    this.gameState = 'playing';
    this.syncBodyDataset();
    this.emitHud(true);
  }

  qaClearCurrentRoom(): void {
    if (!import.meta.env.DEV) return;
    this.enemies.clear();
    this.boss.destroy();
    this.currentRoom.cleared = true;
    this.roomClearNotified = true;
    this.updateDoorOverlays(0);
    this.emitHud(true);
  }

  qaStartScenario(scenario: QaScenarioId): void {
    if (!import.meta.env.DEV) return;
    audio.unlock();
    this.clearRunEntities();
    this.mode = 'expedition';
    if (!this.expedition) {
      this.expedition = generateExpedition('catacombs_ash');
      this.currentRunId = this.expedition.runId;
    }
    const targetKind: RoomKind = scenario === 'boss_p1' || scenario === 'boss_p2' ? 'boss' : 'combat';
    const room = this.expedition.rooms.find((r) => r.kind === targetKind) ?? this.expedition.rooms[0];
    this.qaActive = true;
    this.qaScenario = scenario;
    this.qaInvulnerable = true;
    this.qaEnemyAiPaused = scenario === 'hollow' || scenario === 'larva' || scenario === 'wraith' || scenario === 'enemies';
    this.player.reset(computeEquipmentBonuses(this.permanentInventory));
    this.applyRoomLayout(room, ARENA.half, ARENA.half, false);

    const wave = getWaveConfig(this.elapsedSec, scenario === 'boss_p1' || scenario === 'boss_p2');
    if (scenario === 'hollow') {
      this.player.setPosition(ARENA.half - 110, ARENA.half);
      this.enemies.spawn('hollow', ARENA.half + 70, ARENA.half, wave);
    } else if (scenario === 'larva') {
      this.player.setPosition(ARENA.half - 110, ARENA.half);
      this.enemies.spawn('larva', ARENA.half + 70, ARENA.half, wave);
    } else if (scenario === 'wraith') {
      this.player.setPosition(ARENA.half - 110, ARENA.half);
      this.enemies.spawn('wraith', ARENA.half + 80, ARENA.half, wave);
    } else if (scenario === 'enemies') {
      this.player.setPosition(ARENA.half, ARENA.half + 85);
      this.enemies.spawn('hollow', ARENA.half - 135, ARENA.half - 40, wave);
      this.enemies.spawn('larva', ARENA.half, ARENA.half - 40, wave);
      this.enemies.spawn('wraith', ARENA.half + 135, ARENA.half - 40, wave);
    } else if (scenario === 'boss_p1') {
      this.player.setPosition(ARENA.half, ARENA.half + 130);
      this.boss.spawn(ARENA.half, ARENA.half - 95);
    } else if (scenario === 'boss_p2') {
      this.player.setPosition(ARENA.half, ARENA.half + 130);
      this.boss.spawn(ARENA.half, ARENA.half - 95);
      this.boss.takeDamage(Math.ceil(BOSS_CONFIG.baseHp * 0.56));
    }

    this.physics.world.resume();
    this.gameState = 'playing';
    this.clampCameraCenter(this.player.x, this.player.y);
    this.syncBodyDataset();
    this.emitHud(true);
  }

  qaOpenLevelUp(): void {
    if (!import.meta.env.DEV) return;
    if (!this.qaActive) this.qaStartScenario('player');
    this.player.stats.level += 1;
    this.queuedLevelUps = 1;
    this.pendingUpgrades = rollUpgradeChoices(this.player.stats, 3);
    this.gameState = 'levelup';
    this.physics.world.pause();
    this.clearHeldInputs();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  qaTriggerEnd(outcome: RunOutcome): void {
    if (!import.meta.env.DEV) return;
    this.qaActive = true;
    this.mode = 'expedition';
    this.elapsedSec = outcome === 'victory' ? 168 : outcome === 'extracted' ? 92 : 76;
    this.kills = outcome === 'victory' ? 28 : outcome === 'extracted' ? 14 : 9;
    this.damageTaken = outcome === 'victory' ? 46 : 64;
    this.player.stats.level = outcome === 'victory' ? 5 : 3;
    if (outcome === 'defeat' && !this.boss.active) {
      this.boss.spawn(ARENA.half, ARENA.half - 95);
      this.boss.takeDamage(Math.ceil(BOSS_CONFIG.baseHp * 0.58));
    } else if (outcome === 'victory') {
      this.boss.defeated = true;
      this.boss.destroy();
    }
    this.finalizeRun(outcome);
  }

  qaSetInvulnerable(enabled: boolean): void {
    if (!import.meta.env.DEV) return;
    this.qaInvulnerable = enabled;
  }

  qaSetEnemyAiPaused(paused: boolean): void {
    if (!import.meta.env.DEV) return;
    this.qaEnemyAiPaused = paused;
    if (paused) {
      for (const u of this.enemies.units) {
        (u.sprite.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      }
      if (this.boss.sprite?.body) (this.boss.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
  }

  qaSpawnLootDrop(defId: string, rarity: ItemRarity): void {
    if (!import.meta.env.DEV) return;
    const item = createItemInstance(defId, rarity, false);
    if (!item) return;
    if (this.mode !== 'expedition') this.qaStartScenario('player');
    this.spawnGroundDrop(this.player.x + 84, this.player.y, item, 'qa');
    this.emitHud(true);
  }

  qaSpawnChest(): void {
    if (!import.meta.env.DEV) return;
    if (this.mode !== 'expedition') this.qaStartScenario('player');
    const b = this.currentRoom.bounds;
    this.spawnChest(
      Phaser.Math.Clamp(this.player.x - 84, b.minX + 40, b.maxX - 40),
      Phaser.Math.Clamp(this.player.y, b.minY + 40, b.maxY - 40)
    );
  }

  qaGetDiagnostics(): QaDiagnostics {
    const keys = [
      'sprite_exiled',
      'sprite_hollow',
      'sprite_larva',
      'sprite_wraith',
      'sprite_sacristan',
      'prop_column',
      'prop_tomb',
      'prop_brazier',
    ];
    const textures = keys.map((key) => {
      const exists = this.textures.exists(key);
      if (!exists) return { key, width: 0, height: 0, exists: false };
      const img = this.textures.get(key).getSourceImage() as { width?: number; height?: number };
      return { key, width: img?.width ?? 0, height: img?.height ?? 0, exists: true };
    });
    const bossSnap = this.boss.getSnapshot();
    const graphVal = this.expedition
      ? validateExpeditionGraph(this.expedition)
      : { valid: true, errors: [], reachableCount: 1, totalRooms: 1, bossReachable: true, extractionReachable: true };

    return {
      qaActive: this.qaActive,
      scenario: this.qaScenario,
      invulnerable: this.qaInvulnerable,
      enemyAiPaused: this.qaEnemyAiPaused,
      gameState: this.gameState,
      mode: this.mode,
      runId: this.currentRunId,
      roomId: this.currentRoom.id,
      roomName: this.currentRoom.name,
      roomKind: this.currentRoom.kind,
      roomCleared: this.currentRoom.cleared,
      doorsLocked: this.doorsLocked,
      roomsClearedCount: this.getRoomsClearedCount(),
      totalRoomsCount: this.expedition?.rooms.length ?? 1,
      secretsFound: this.secretsFound,
      graphValid: graphVal.valid,
      graphErrors: graphVal.errors,
      playerHp: Math.round(this.player.stats.hp),
      playerMaxHp: Math.round(this.player.stats.maxHp),
      playerDamage: Math.round(this.player.stats.damage),
      playerAttackSpeed: this.player.stats.attackSpeed,
      playerAttackRange: this.player.stats.attackRange,
      playerKnockback: this.player.stats.knockbackPower,
      playerDefense: this.player.stats.defense,
      playerMoveSpeed: this.player.stats.moveSpeed,
      playerDashCooldownMs: this.player.stats.dashCooldownMs,
      playerPickupRadius: this.player.stats.pickupRadius,
      playerSoulMult: this.player.stats.soulGainMult,
      weaponStyle: this.player.stats.weaponStyle,
      weaponName: this.player.equipmentBonuses.weaponName,
      playerLevel: this.player.stats.level,
      upgrades: { ...this.player.stats.upgrades },
      aliveEnemies: this.enemies.aliveCount,
      activeDrops: this.groundDrops.length,
      tempLootCount: this.runLoot.filter((i) => !i.permanent).length,
      bossActive: bossSnap.active,
      bossPhase: bossSnap.phase,
      bossHp: bossSnap.hp,
      bossMaxHp: bossSnap.maxHp,
      bossAttackLabel: bossSnap.attackLabel,
      textures,
    };
  }

  qaExit(): void {
    if (!import.meta.env.DEV) return;
    this.enterRefuge();
  }

  private syncBodyDataset(): void {
    if (typeof document === 'undefined') return;
    const mapped =
      this.gameState === 'victory' || this.gameState === 'defeat' || this.gameState === 'extracted'
        ? 'gameover'
        : this.gameState === 'levelup'
        ? 'paused'
        : this.gameState;
    document.body.dataset.state = mapped;
    document.body.dataset.phase = this.gameState;
    document.body.dataset.mode = this.mode;
    document.body.dataset.room = this.currentRoom.kind;
    document.body.dataset.px = String(Math.round(this.player?.x ?? 0));
    document.body.dataset.py = String(Math.round(this.player?.y ?? 0));
    document.body.dataset.hp = String(Math.round(this.player?.stats.hp ?? 0));
    document.body.dataset.kills = String(this.kills);
    document.body.dataset.level = String(this.player?.stats.level ?? 1);
  }

  private emitHud(force: boolean): void {
    if (!this.callbacks?.onHudUpdate) return;
    void force;
    const wave = getWaveConfig(this.elapsedSec, this.boss.active);
    const score = calculateScore(this.kills, this.elapsedSec, this.player.stats.level, this.boss.defeated);
    const biome = BIOME_CATALOG[this.currentBiomeId];
    this.callbacks.onHudUpdate({
      state: this.gameState,
      mode: this.mode,
      biomeName: biome.name,
      roomId: this.currentRoom.id,
      roomName: this.currentRoom.name,
      roomSubtitle: this.currentRoom.subtitle,
      roomKind: this.currentRoom.kind,
      roomCleared: this.currentRoom.cleared,
      doorsLocked: this.doorsLocked,
      roomsClearedCount: this.getRoomsClearedCount(),
      totalRoomsCount: this.expedition?.rooms.length ?? 1,
      secretsFound: this.secretsFound,
      hp: Math.round(this.player.stats.hp),
      maxHp: Math.round(this.player.stats.maxHp),
      xp: Math.round(this.player.stats.xp),
      xpToNext: Math.round(this.player.stats.xpToNext),
      level: this.player.stats.level,
      elapsedSec: this.elapsedSec,
      kills: this.kills,
      phase: wave.phase,
      phaseLabel: this.currentRoom.name,
      activeEnemies: this.enemies.aliveCount + (this.boss.active ? 1 : 0),
      dashCooldownRatio: this.player.dashCooldownRatio,
      dashReady: this.player.dashReady,
      defense: this.player.stats.defense,
      weaponName: this.player.equipmentBonuses.weaponName,
      weaponStyle: this.player.stats.weaponStyle,
      boss: this.boss.getSnapshot(),
      bossBannerVisible: this.bossBannerTimerMs > 0,
      bossDefeated: this.boss.defeated,
      pendingUpgrades: this.pendingUpgrades,
      damageTaken: this.damageTaken,
      score,
      lastReward: this.lastReward,
      newRecord: false,
      runLoot: [...this.runLoot],
      lootBanner: this.lootBanner,
      activePrompt: this.activePrompt,
      minimapRooms: buildMinimapSummaries(this.expedition, this.currentRoom.id),
      roomBannerText: this.roomBannerText,
      canExtractHere:
        this.mode === 'expedition' &&
        Boolean(this.currentRoom.extractionPos) &&
        (this.currentRoom.kind !== 'boss' || this.currentRoom.cleared),
    });
  }
}

export { ENEMY_BASE };
