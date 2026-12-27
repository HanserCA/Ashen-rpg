export type GameScreenState =
  | 'title'
  | 'refuge'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'victory'
  | 'extracted'
  | 'defeat';

export type RunOutcome = 'victory' | 'extracted' | 'defeat';

export type EnemyKind = 'hollow' | 'larva' | 'wraith';

export type UpgradeId =
  | 'damage'
  | 'attackSpeed'
  | 'maxHp'
  | 'dashCooldown'
  | 'pickupRadius'
  | 'heal';

export interface UpgradeOption {
  id: UpgradeId;
  title: string;
  shortTag: string;
  description: string;
  effectText: string;
  accent: string;
  repeatable: boolean;
  isHeal?: boolean;
  currentStacks: number;
}

// ---- Expedition, Refuge & Biome System (Phase 5) ----

export type BiomeId = 'catacombs_ash';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  subtitle: string;
  description: string;
  floorTintHex: number;
  wallAccentHex: number;
  ambientHex: number;
  bossName: string;
  roomCount: number;
  estimatedMinutes: string;
  unlockedByDefault: boolean;
}

export type RoomKind =
  | 'refuge'
  | 'entry'
  | 'combat'
  | 'corridor'
  | 'treasure'
  | 'secret'
  | 'rest'
  | 'elite'
  | 'boss';

export type DoorDirection = 'north' | 'south' | 'east' | 'west';

export interface RoomBounds {
  width: number;
  height: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface RoomEnemySpawn {
  kind: EnemyKind;
  x: number;
  y: number;
  isElite?: boolean;
}

export interface ExpeditionRoom {
  id: string;
  gx: number;
  gy: number;
  depth: number;
  kind: RoomKind;
  name: string;
  subtitle: string;
  bounds: RoomBounds;
  doors: Partial<Record<DoorDirection, string>>;
  obstacles: CircleObstacle[];
  enemySpawns: RoomEnemySpawn[];
  chestPos?: { x: number; y: number };
  restShrinePos?: { x: number; y: number };
  extractionPos?: { x: number; y: number };
  hasSecretWallHint?: DoorDirection;
  floorTintHex: number;
  discovered: boolean;
  cleared: boolean;
  visited: boolean;
  chestOpened: boolean;
  restUsed: boolean;
  isSecretBranch?: boolean;
}

export interface ExpeditionGraph {
  runId: string;
  biomeId: BiomeId;
  seed: number;
  entryRoomId: string;
  bossRoomId: string;
  extractionRoomIds: string[];
  rooms: ExpeditionRoom[];
}

export interface ExpeditionGraphValidation {
  valid: boolean;
  errors: string[];
  reachableCount: number;
  totalRooms: number;
  bossReachable: boolean;
  extractionReachable: boolean;
}

export type InteractivePromptKind =
  | 'equipment_station'
  | 'expedition_gate'
  | 'hearth_rest'
  | 'rest_shrine'
  | 'extraction_altar';

export interface InteractivePrompt {
  kind: InteractivePromptKind;
  label: string;
  hint: string;
  keyLabel: string;
}

export interface ExpeditionRoomSummary {
  id: string;
  gx: number;
  gy: number;
  kind: RoomKind;
  name: string;
  discovered: boolean;
  cleared: boolean;
  isCurrent: boolean;
  doors: DoorDirection[];
  hasExtraction: boolean;
  hasRest: boolean;
  hasChest: boolean;
  chestOpened: boolean;
  isSecretBranch?: boolean;
}

export interface ExpeditionStats {
  expeditionsStarted: number;
  expeditionsCompleted: number;
  expeditionsExtracted: number;
  expeditionsFailed: number;
  bestRoomsCleared: number;
  totalRoomsCleared: number;
  totalSecretsFound: number;
  unlockedBiomes: BiomeId[];
  processedRunIds: string[];
  visitedRefuge: boolean;
}

// ---- RPG Equipment & Item System ----

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ItemCategory = 'weapon' | 'armor' | 'relic';

export type ItemEquipSlot = 'weapon' | 'armor' | 'relic1' | 'relic2' | 'relic3';

export type WeaponStyle = 'sword' | 'axe' | 'dagger';

export type RelicSvgId = 'cracked_bell' | 'ash_heart' | 'pilgrim_eye' | 'blood_oath';

export interface ItemModifiers {
  damageFlat?: number;
  damagePct?: number; // 0.15 = +15%
  attackSpeedPct?: number; // 0.20 = +20% faster attacks
  attackRangeFlat?: number;
  attackArcFlat?: number; // radians
  knockbackFlat?: number;
  defenseFlat?: number;
  maxHpFlat?: number;
  moveSpeedPct?: number; // 0.06 = +6% move speed
  pickupRadiusFlat?: number;
  soulGainPct?: number; // 0.20 = +20% XP/souls
}

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  category: ItemCategory;
  defaultRarity: ItemRarity;
  imagePath?: string;
  svgIconId?: RelicSvgId;
  weaponStyle?: WeaponStyle;
  baseModifiers: ItemModifiers;
  specialNote?: string;
}

export interface ItemInstance {
  uid: string;
  defId: string;
  rarity: ItemRarity;
  permanent: boolean;
  obtainedAt: number;
  modifiers: ItemModifiers;
}

export interface EquipmentLoadout {
  weapon: string | null;
  armor: string | null;
  relic1: string | null;
  relic2: string | null;
  relic3: string | null;
}

export interface InventoryState {
  items: ItemInstance[];
  loadout: EquipmentLoadout;
}

export interface ComputedEquipmentBonuses {
  weaponStyle: WeaponStyle;
  weaponName: string;
  damageFlat: number;
  damagePct: number;
  attackSpeedPct: number;
  attackRangeFlat: number;
  attackArcFlat: number;
  knockbackFlat: number;
  defense: number;
  maxHpFlat: number;
  moveSpeedPct: number;
  pickupRadiusFlat: number;
  soulGainPct: number;
}

export interface StatDiffEntry {
  key: string;
  label: string;
  currentText: string;
  candidateText: string;
  deltaText: string;
  trend: 'better' | 'worse' | 'neutral';
}

export interface LootDropNotification {
  uid: string;
  item: ItemInstance;
  source: 'enemy' | 'chest' | 'boss' | 'elite' | 'qa';
  isNewPermanent: boolean;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  damage: number;
  attackSpeed: number; // attacks per second multiplier (1.0 = base)
  attackRange: number;
  attackArcRad: number;
  knockbackPower: number;
  defense: number;
  moveSpeed: number;
  dashCooldownMs: number;
  dashDurationMs: number;
  dashSpeed: number;
  pickupRadius: number;
  soulGainMult: number;
  weaponStyle: WeaponStyle;
  xp: number;
  xpToNext: number;
  level: number;
  upgrades: Record<UpgradeId, number>;
}

export interface BossSnapshot {
  active: boolean;
  name: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  attackLabel: string | null;
}

export interface HudSnapshot {
  state: GameScreenState;
  mode: 'title' | 'refuge' | 'expedition';
  biomeName: string;
  roomId: string;
  roomName: string;
  roomSubtitle: string;
  roomKind: RoomKind;
  roomCleared: boolean;
  doorsLocked: boolean;
  roomsClearedCount: number;
  totalRoomsCount: number;
  secretsFound: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  elapsedSec: number;
  kills: number;
  phase: number;
  phaseLabel: string;
  activeEnemies: number;
  dashCooldownRatio: number; // 0 = ready, 1 = full cooldown
  dashReady: boolean;
  defense: number;
  weaponName: string;
  weaponStyle: WeaponStyle;
  boss: BossSnapshot;
  bossBannerVisible: boolean;
  bossDefeated: boolean;
  pendingUpgrades: UpgradeOption[];
  damageTaken: number;
  score: number;
  lastReward: string;
  newRecord: boolean;
  runLoot: ItemInstance[];
  lootBanner: LootDropNotification | null;
  activePrompt: InteractivePrompt | null;
  minimapRooms: ExpeditionRoomSummary[];
  roomBannerText: string | null;
  canExtractHere: boolean;
}

export interface RunSummary {
  runId: string;
  outcome: RunOutcome;
  biomeId: BiomeId;
  biomeName: string;
  elapsedSec: number;
  level: number;
  kills: number;
  roomsCleared: number;
  totalRooms: number;
  secretsFound: number;
  score: number;
  damageTaken: number;
  bossHpRemainingPct: number;
  reward: string;
  newBestTime: boolean;
  newBestScore: boolean;
  runLoot: ItemInstance[];
  promotedPermanentIds: string[];
  discardedTempCount: number;
  alreadyProcessed?: boolean;
  isDiagnostic?: boolean;
}

export type QaScenarioId =
  | 'player'
  | 'hollow'
  | 'larva'
  | 'wraith'
  | 'enemies'
  | 'boss_p1'
  | 'boss_p2';

export interface QaTextureInfo {
  key: string;
  width: number;
  height: number;
  exists: boolean;
}

export interface QaDiagnostics {
  qaActive: boolean;
  scenario: QaScenarioId | null;
  invulnerable: boolean;
  enemyAiPaused: boolean;
  gameState: GameScreenState;
  mode: 'title' | 'refuge' | 'expedition';
  runId: string;
  roomId: string;
  roomName: string;
  roomKind: RoomKind;
  roomCleared: boolean;
  doorsLocked: boolean;
  roomsClearedCount: number;
  totalRoomsCount: number;
  secretsFound: number;
  graphValid: boolean;
  graphErrors: string[];
  playerHp: number;
  playerMaxHp: number;
  playerDamage: number;
  playerAttackSpeed: number;
  playerAttackRange: number;
  playerKnockback: number;
  playerDefense: number;
  playerMoveSpeed: number;
  playerDashCooldownMs: number;
  playerPickupRadius: number;
  playerSoulMult: number;
  weaponStyle: WeaponStyle;
  weaponName: string;
  playerLevel: number;
  upgrades: Record<UpgradeId, number>;
  aliveEnemies: number;
  activeDrops: number;
  tempLootCount: number;
  bossActive: boolean;
  bossPhase: 1 | 2;
  bossHp: number;
  bossMaxHp: number;
  bossAttackLabel: string | null;
  textures: QaTextureInfo[];
}

export interface SaveData {
  saveVersion: number;
  bestTimeSec: number;
  bestScore: number;
  bestLevel: number;
  totalKills: number;
  totalRuns: number;
  victories: number;
  volume: number; // 0..1
  muted: boolean;
  touchMode: 'auto' | 'always' | 'off';
  inventory: InventoryState;
  expeditionStats: ExpeditionStats;
}

export interface WaveConfig {
  phase: number;
  label: string;
  spawnIntervalMs: number;
  maxEnemies: number;
  weights: Record<EnemyKind, number>;
  hpScale: number;
  speedScale: number;
  damageScale: number;
}

export interface VirtualInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  attackPressed: boolean;
  dashPressed: boolean;
}

export interface CircleObstacle {
  x: number;
  y: number;
  radius: number;
  kind: 'column' | 'tomb' | 'brazier';
}
