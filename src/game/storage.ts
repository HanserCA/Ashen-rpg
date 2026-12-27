import { STORAGE_KEY } from './config';
import { createStarterInventory, sanitizeInventory } from './items';
import { BiomeId, ExpeditionStats, SaveData } from './types';

export const CURRENT_SAVE_VERSION = 3;
export const MAX_PROCESSED_RUN_IDS = 24;

export function createDefaultExpeditionStats(): ExpeditionStats {
  return {
    expeditionsStarted: 0,
    expeditionsCompleted: 0,
    expeditionsExtracted: 0,
    expeditionsFailed: 0,
    bestRoomsCleared: 0,
    totalRoomsCleared: 0,
    totalSecretsFound: 0,
    unlockedBiomes: ['catacombs_ash'],
    processedRunIds: [],
    visitedRefuge: false,
  };
}

function sanitizeExpeditionStats(raw: unknown): ExpeditionStats {
  const base = createDefaultExpeditionStats();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<ExpeditionStats>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

  const unlocked: BiomeId[] = Array.isArray(s.unlockedBiomes)
    ? s.unlockedBiomes.filter((b): b is BiomeId => b === 'catacombs_ash')
    : ['catacombs_ash'];
  if (!unlocked.includes('catacombs_ash')) unlocked.unshift('catacombs_ash');

  const processed = Array.isArray(s.processedRunIds)
    ? Array.from(new Set(s.processedRunIds.filter((id): id is string => typeof id === 'string' && id.length > 0))).slice(
        -MAX_PROCESSED_RUN_IDS
      )
    : [];

  return {
    expeditionsStarted: num(s.expeditionsStarted),
    expeditionsCompleted: num(s.expeditionsCompleted),
    expeditionsExtracted: num(s.expeditionsExtracted),
    expeditionsFailed: num(s.expeditionsFailed),
    bestRoomsCleared: num(s.bestRoomsCleared),
    totalRoomsCleared: num(s.totalRoomsCleared),
    totalSecretsFound: num(s.totalSecretsFound),
    unlockedBiomes: unlocked,
    processedRunIds: processed,
    visitedRefuge: Boolean(s.visitedRefuge),
  };
}

export function createDefaultSave(): SaveData {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    bestTimeSec: 0,
    bestScore: 0,
    bestLevel: 1,
    totalKills: 0,
    totalRuns: 0,
    victories: 0,
    volume: 0.65,
    muted: false,
    touchMode: 'auto',
    inventory: createStarterInventory(),
    expeditionStats: createDefaultExpeditionStats(),
  };
}

export const DEFAULT_SAVE: SaveData = createDefaultSave();

/**
 * Migrates legacy v1 and v2 saves safely to v3 while keeping STORAGE_KEY unchanged.
 * Preserves all player records, audio/touch preferences, permanent inventory, and expedition stats.
 */
export function migrateSaveData(raw: unknown): SaveData {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<SaveData>;

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    bestTimeSec:
      typeof parsed.bestTimeSec === 'number' && parsed.bestTimeSec >= 0 ? parsed.bestTimeSec : 0,
    bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? parsed.bestScore : 0,
    bestLevel: typeof parsed.bestLevel === 'number' && parsed.bestLevel >= 1 ? parsed.bestLevel : 1,
    totalKills:
      typeof parsed.totalKills === 'number' && parsed.totalKills >= 0 ? parsed.totalKills : 0,
    totalRuns: typeof parsed.totalRuns === 'number' && parsed.totalRuns >= 0 ? parsed.totalRuns : 0,
    victories: typeof parsed.victories === 'number' && parsed.victories >= 0 ? parsed.victories : 0,
    volume:
      typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
        ? parsed.volume
        : fallback.volume,
    muted: Boolean(parsed.muted),
    touchMode:
      parsed.touchMode === 'always' || parsed.touchMode === 'off' || parsed.touchMode === 'auto'
        ? parsed.touchMode
        : 'auto',
    inventory: parsed.inventory ? sanitizeInventory(parsed.inventory) : createStarterInventory(),
    expeditionStats: sanitizeExpeditionStats(parsed.expeditionStats),
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as unknown;
    const migrated = migrateSaveData(parsed);
    const version = (parsed as { saveVersion?: number } | null)?.saveVersion ?? 1;
    if (version < CURRENT_SAVE_VERSION) {
      persistSaveData(migrated);
    }
    return migrated;
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...data, saveVersion: CURRENT_SAVE_VERSION })
    );
  } catch {
    // Storage quota or private browsing restrictions ignored gracefully
  }
}

export function clearSaveRecords(current: SaveData): SaveData {
  // Keeps audio preferences, permanent unlocked gear, and unlocked biomes intact!
  const cleared: SaveData = {
    ...createDefaultSave(),
    volume: current.volume,
    muted: current.muted,
    touchMode: current.touchMode,
    inventory: current.inventory,
    expeditionStats: {
      ...createDefaultExpeditionStats(),
      unlockedBiomes: current.expeditionStats.unlockedBiomes,
      visitedRefuge: current.expeditionStats.visitedRefuge,
    },
  };
  persistSaveData(cleared);
  return cleared;
}
