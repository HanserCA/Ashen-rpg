import { CircleObstacle } from './types';

export const PALETTE = {
  obsidian: '#100E13',
  obsidianHex: 0x100e13,
  stone: '#292C39',
  stoneHex: 0x292c39,
  stoneDeep: '#181A22',
  stoneDeepHex: 0x181a22,
  crimson: '#641F32',
  crimsonHex: 0x641f32,
  crimsonBright: '#9E344D',
  crimsonBrightHex: 0x9e344d,
  ember: '#C66B38',
  emberHex: 0xc66b38,
  emberBright: '#E2884C',
  emberBrightHex: 0xe2884c,
  gold: '#B09A69',
  goldHex: 0xb09a69,
  goldBright: '#D6C18B',
  goldBrightHex: 0xd6c18b,
  spectral: '#639C9A',
  spectralHex: 0x639c9a,
  spectralBright: '#8CC4C2',
  spectralBrightHex: 0x8cc4c2,
  moss: '#596747',
  mossHex: 0x596747,
  parchment: '#E6DFD3',
  parchmentHex: 0xe6dfd3,
  ash: '#9A958E',
  ashHex: 0x9a958e,
} as const;

// Optimized local WebP assets (copied to dist/src/assets/ on build, precached by PWA SW)
export const IMAGE_PATHS = {
  titleBg: '/src/assets/images/title_abbey_bg.webp',
  arenaFloor: '/src/assets/images/abbey_arena_floor.webp',
  exiled: '/src/assets/images/sprite_exiled.webp',
  hollow: '/src/assets/images/sprite_hollow.webp',
  wraith: '/src/assets/images/sprite_wraith.webp',
  larva: '/src/assets/images/sprite_larva.webp',
  sacristan: '/src/assets/images/sprite_sacristan.webp',
  column: '/src/assets/images/prop_column.webp',
  tomb: '/src/assets/images/prop_tomb.webp',
  brazier: '/src/assets/images/prop_brazier.webp',
  // RPG equipment illustrations (256x256 compact WebP)
  itemSwordExiled: '/src/assets/images/item_sword_exiled.webp',
  itemAxeGravedigger: '/src/assets/images/item_axe_gravedigger.webp',
  itemDaggerPenitent: '/src/assets/images/item_dagger_penitent.webp',
  itemArmorPilgrim: '/src/assets/images/item_armor_pilgrim.webp',
  itemArmorAsh: '/src/assets/images/item_armor_ash.webp',
  itemVestmentHeretic: '/src/assets/images/item_vestment_heretic.webp',
} as const;

export const ARENA = {
  worldSize: 1320,
  half: 660,
  wallMargin: 86,
  // Safe playable bounds inside the ruined stone perimeter
  minX: 86,
  maxX: 1234,
  minY: 86,
  maxY: 1234,
  spawnX: 660,
  spawnY: 660,
} as const;

// Symmetrical gothic abbey obstacles leaving wide open corridors (>= 190px) around the center rose mosaic
export const ARENA_OBSTACLES: CircleObstacle[] = [
  // Four corner gothic stone columns
  { x: 350, y: 350, radius: 34, kind: 'column' },
  { x: 970, y: 350, radius: 34, kind: 'column' },
  { x: 350, y: 970, radius: 34, kind: 'column' },
  { x: 970, y: 970, radius: 34, kind: 'column' },

  // Four flickering ember braziers framing the central sanctuary rim
  { x: 420, y: 660, radius: 20, kind: 'brazier' },
  { x: 900, y: 660, radius: 20, kind: 'brazier' },
  { x: 660, y: 405, radius: 20, kind: 'brazier' },
  { x: 660, y: 915, radius: 20, kind: 'brazier' },

  // Outer ancient tombs
  { x: 200, y: 660, radius: 28, kind: 'tomb' },
  { x: 1120, y: 660, radius: 28, kind: 'tomb' },
  { x: 660, y: 190, radius: 28, kind: 'tomb' },
  { x: 660, y: 1130, radius: 28, kind: 'tomb' },
];

export const PLAYER_BASE = {
  hp: 100,
  damage: 24,
  attackCooldownMs: 370,
  attackRange: 98,
  attackArcRad: Math.PI * 0.78, // wide forgiving dark-fantasy sword cleave
  moveSpeed: 235,
  dashCooldownMs: 1450,
  dashDurationMs: 170,
  dashSpeed: 640,
  invulnAfterHitMs: 620,
  pickupRadius: 112,
  bodyRadius: 20,
  baseKnockback: 260,
} as const;

export const ENEMY_BASE = {
  hollow: {
    hp: 58,
    speed: 96,
    damage: 14,
    radius: 21,
    xp: 22,
    attackRange: 54,
    windupMs: 420,
    cooldownMs: 1150,
    knockbackRes: 0.15,
    score: 100,
  },
  larva: {
    hp: 26,
    speed: 178,
    damage: 9,
    radius: 15,
    xp: 14,
    attackRange: 34,
    windupMs: 240,
    cooldownMs: 850,
    knockbackRes: 0.0,
    score: 75,
  },
  wraith: {
    hp: 46,
    speed: 108,
    damage: 15,
    radius: 20,
    xp: 30,
    preferredRange: 270,
    minRange: 170,
    windupMs: 620,
    cooldownMs: 2400,
    projectileSpeed: 255,
    knockbackRes: 0.25,
    score: 150,
  },
} as const;

export const BOSS_CONFIG = {
  name: 'El Sacristán Hueco',
  spawnTimeSec: 95, // Appears after ~1m35s so players reach the boss in a thrilling vertical slice
  baseHp: 980,
  radius: 40,
  speed: 82,
  phase2Threshold: 0.5,
  slamRadius: 175,
  slamWindupMs: 780,
  slamDamage: 26,
  volleyCountP1: 7,
  volleyCountP2: 11,
  volleySpeed: 245,
  volleyWindupMs: 640,
  volleyDamage: 18,
  attackCooldownP1Ms: 2450,
  attackCooldownP2Ms: 1850,
  score: 1800,
} as const;

// Low-RAM friendly pool caps (great for 2 GB RAM Android devices)
export const LIMITS = {
  maxEnemiesHard: 24,
  maxProjectiles: 40,
  maxShards: 48,
  maxParticles: 96,
  maxAttackTokens: 4,
  maxFloatingNumbers: 20,
  hudEmitIntervalMs: 110,
} as const;

export const STORAGE_KEY = 'ashen_veil_save_v1';
