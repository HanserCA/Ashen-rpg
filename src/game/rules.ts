import { BOSS_CONFIG, ENEMY_BASE, PLAYER_BASE } from './config';
import { EnemyKind, PlayerStats, RunOutcome, SaveData, UpgradeId, WaveConfig } from './types';

export function createInitialPlayerStats(): PlayerStats {
  return {
    hp: PLAYER_BASE.hp,
    maxHp: PLAYER_BASE.hp,
    damage: PLAYER_BASE.damage,
    attackSpeed: 1,
    attackRange: PLAYER_BASE.attackRange,
    attackArcRad: PLAYER_BASE.attackArcRad,
    knockbackPower: PLAYER_BASE.baseKnockback,
    defense: 0,
    moveSpeed: PLAYER_BASE.moveSpeed,
    dashCooldownMs: PLAYER_BASE.dashCooldownMs,
    dashDurationMs: PLAYER_BASE.dashDurationMs,
    dashSpeed: PLAYER_BASE.dashSpeed,
    pickupRadius: PLAYER_BASE.pickupRadius,
    soulGainMult: 1,
    weaponStyle: 'sword',
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    level: 1,
    upgrades: {
      damage: 0,
      attackSpeed: 0,
      maxHp: 0,
      dashCooldown: 0,
      pickupRadius: 0,
      heal: 0,
    },
  };
}

export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(65 + (safeLevel - 1) * 42 + Math.pow(safeLevel - 1, 1.35) * 16);
}

export function addExperience(
  xp: number,
  xpToNext: number,
  level: number,
  gained: number
): { xp: number; xpToNext: number; level: number; levelsGained: number } {
  let nextXp = xp + Math.max(0, gained);
  let nextLevel = level;
  let req = xpToNext;
  let levelsGained = 0;

  while (nextXp >= req) {
    nextXp -= req;
    nextLevel += 1;
    levelsGained += 1;
    req = xpRequiredForLevel(nextLevel);
  }

  return { xp: nextXp, xpToNext: req, level: nextLevel, levelsGained };
}

export function getAttackCooldownMs(attackSpeedMultiplier: number): number {
  const clamped = Math.max(0.6, Math.min(3.0, attackSpeedMultiplier));
  return Math.round(PLAYER_BASE.attackCooldownMs / clamped);
}

export function applyUpgradeToStats(stats: PlayerStats, id: UpgradeId): PlayerStats {
  const next: PlayerStats = {
    ...stats,
    upgrades: { ...stats.upgrades, [id]: stats.upgrades[id] + 1 },
  };

  switch (id) {
    case 'damage':
      next.damage = Math.round(next.damage * 1.2 + 4);
      break;
    case 'attackSpeed':
      next.attackSpeed = Number(Math.min(2.6, next.attackSpeed + 0.16).toFixed(2));
      break;
    case 'maxHp': {
      const gain = 25;
      next.maxHp += gain;
      next.hp = Math.min(next.maxHp, next.hp + gain);
      break;
    }
    case 'dashCooldown':
      next.dashCooldownMs = Math.max(520, Math.round(next.dashCooldownMs * 0.8));
      break;
    case 'pickupRadius':
      next.pickupRadius = Math.min(320, Math.round(next.pickupRadius + 46));
      break;
    case 'heal': {
      const restore = Math.round(next.maxHp * 0.4);
      next.hp = Math.min(next.maxHp, next.hp + restore);
      break;
    }
  }

  return next;
}

export function getWaveConfig(elapsedSec: number, bossActive: boolean): WaveConfig {
  if (bossActive) {
    return {
      phase: 4,
      label: 'El Sacristán',
      spawnIntervalMs: 5600,
      maxEnemies: 6,
      weights: { hollow: 0.25, larva: 0.65, wraith: 0.1 },
      hpScale: 1.25,
      speedScale: 1.08,
      damageScale: 1.1,
    };
  }

  if (elapsedSec < 24) {
    return {
      phase: 1,
      label: 'Ceniza Inicial',
      spawnIntervalMs: 2150,
      maxEnemies: 8,
      weights: { hollow: 0.62, larva: 0.38, wraith: 0 },
      hpScale: 1.0,
      speedScale: 1.0,
      damageScale: 1.0,
    };
  }

  if (elapsedSec < 56) {
    return {
      phase: 2,
      label: 'Vigilia Oscura',
      spawnIntervalMs: 1650,
      maxEnemies: 14,
      weights: { hollow: 0.42, larva: 0.36, wraith: 0.22 },
      hpScale: 1.16,
      speedScale: 1.06,
      damageScale: 1.08,
    };
  }

  return {
    phase: 3,
    label: 'Doble de Campana',
    spawnIntervalMs: 1320,
    maxEnemies: 19,
    weights: { hollow: 0.32, larva: 0.38, wraith: 0.3 },
    hpScale: 1.32,
    speedScale: 1.12,
    damageScale: 1.15,
  };
}

export function pickEnemyKind(
  weights: Record<EnemyKind, number>,
  roll: number
): EnemyKind {
  const total = weights.hollow + weights.larva + weights.wraith;
  if (total <= 0) return 'hollow';
  const target = Math.max(0, Math.min(0.9999, roll)) * total;
  if (target < weights.hollow) return 'hollow';
  if (target < weights.hollow + weights.larva) return 'larva';
  return 'wraith';
}

export function shouldSpawnBoss(elapsedSec: number, bossSpawned: boolean): boolean {
  return !bossSpawned && elapsedSec >= BOSS_CONFIG.spawnTimeSec;
}

export function calculateScore(
  kills: number,
  elapsedSec: number,
  level: number,
  bossDefeated: boolean
): number {
  return Math.round(
    kills * 110 +
      Math.floor(elapsedSec) * 6 +
      (level - 1) * 180 +
      (bossDefeated ? BOSS_CONFIG.score : 0)
  );
}

export function determineReward(
  outcome: RunOutcome,
  elapsedSec: number,
  level: number
): string {
  if (outcome === 'victory') {
    if (elapsedSec <= 180) return 'Reliquia de la Campana intacta';
    return 'Sello del Sacristán Hueco';
  }
  if (outcome === 'extracted') {
    return 'Botín asegurado en el Refugio';
  }
  if (elapsedSec >= BOSS_CONFIG.spawnTimeSec) return 'Ecos de la Última Campana';
  if (level >= 4) return 'Ceniza Consagrada';
  return 'Fragmentos de la Abadía';
}

export function computeDamageAfterInvuln(
  currentHp: number,
  incomingDamage: number,
  isInvulnerable: boolean
): { nextHp: number; applied: number; died: boolean } {
  if (isInvulnerable || incomingDamage <= 0) {
    return { nextHp: currentHp, applied: 0, died: currentHp <= 0 };
  }
  const applied = Math.max(1, Math.round(incomingDamage));
  const nextHp = Math.max(0, currentHp - applied);
  return { nextHp, applied, died: nextHp <= 0 };
}

export function isPointInMeleeArc(
  originX: number,
  originY: number,
  aimAngleRad: number,
  arcWidthRad: number,
  maxRange: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > maxRange + targetRadius) return false;
  if (dist <= targetRadius + 18) return true; // point-blank hits always connect

  const angleToTarget = Math.atan2(dy, dx);
  const diff = normalizeAngle(angleToTarget - aimAngleRad);
  return Math.abs(diff) <= arcWidthRad * 0.5 + Math.asin(Math.min(0.95, targetRadius / dist));
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function getBossPhase(hp: number, maxHp: number): 1 | 2 {
  if (maxHp <= 0) return 1;
  return hp / maxHp <= BOSS_CONFIG.phase2Threshold ? 2 : 1;
}

export function selectBossAttack(
  lastAttack: 'slam' | 'volley' | null,
  phase: 1 | 2,
  roll: number
): 'slam' | 'volley' {
  if (lastAttack === 'slam') {
    return roll < (phase === 2 ? 0.72 : 0.8) ? 'volley' : 'slam';
  }
  if (lastAttack === 'volley') {
    return roll < 0.78 ? 'slam' : 'volley';
  }
  return roll < 0.5 ? 'slam' : 'volley';
}

export function updateSaveWithRun(
  prev: SaveData,
  run: {
    runId?: string;
    outcome: RunOutcome;
    elapsedSec: number;
    score: number;
    level: number;
    kills: number;
    roomsCleared?: number;
    secretsFound?: number;
  }
): { next: SaveData; newBestTime: boolean; newBestScore: boolean; alreadyProcessed: boolean } {
  const existingIds = prev.expeditionStats?.processedRunIds ?? [];
  if (run.runId && existingIds.includes(run.runId)) {
    return { next: prev, newBestTime: false, newBestScore: false, alreadyProcessed: true };
  }

  const roundedTime = Math.floor(run.elapsedSec);
  const newBestTime = roundedTime > prev.bestTimeSec;
  const newBestScore = run.score > prev.bestScore;
  const roomsCleared = Math.max(0, Math.floor(run.roomsCleared ?? 0));
  const secretsFound = Math.max(0, Math.floor(run.secretsFound ?? 0));
  const prevExp = prev.expeditionStats;

  const nextProcessed = run.runId
    ? [...existingIds, run.runId].slice(-24)
    : existingIds;

  return {
    next: {
      ...prev,
      bestTimeSec: Math.max(prev.bestTimeSec, roundedTime),
      bestScore: Math.max(prev.bestScore, run.score),
      bestLevel: Math.max(prev.bestLevel, run.level),
      totalKills: prev.totalKills + run.kills,
      totalRuns: prev.totalRuns + 1,
      victories: prev.victories + (run.outcome === 'victory' ? 1 : 0),
      expeditionStats: {
        ...prevExp,
        expeditionsStarted: prevExp.expeditionsStarted,
        expeditionsCompleted: prevExp.expeditionsCompleted + (run.outcome === 'victory' ? 1 : 0),
        expeditionsExtracted: prevExp.expeditionsExtracted + (run.outcome === 'extracted' ? 1 : 0),
        expeditionsFailed: prevExp.expeditionsFailed + (run.outcome === 'defeat' ? 1 : 0),
        bestRoomsCleared: Math.max(prevExp.bestRoomsCleared, roomsCleared),
        totalRoomsCleared: prevExp.totalRoomsCleared + roomsCleared,
        totalSecretsFound: prevExp.totalSecretsFound + secretsFound,
        processedRunIds: nextProcessed,
      },
    },
    newBestTime,
    newBestScore,
    alreadyProcessed: false,
  };
}

export function getEnemyBaseStats(kind: EnemyKind) {
  return ENEMY_BASE[kind];
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
