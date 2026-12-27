import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addExperience,
  applyUpgradeToStats,
  calculateScore,
  computeDamageAfterInvuln,
  createInitialPlayerStats,
  formatTime,
  getAttackCooldownMs,
  getBossPhase,
  getWaveConfig,
  isPointInMeleeArc,
  pickEnemyKind,
  selectBossAttack,
  shouldSpawnBoss,
  updateSaveWithRun,
  xpRequiredForLevel,
} from './rules';
import { rollUpgradeChoices } from './progression';
import { AttackTokenPool, findNearestAutoAimAngle } from './combat';
import {
  CURRENT_SAVE_VERSION,
  DEFAULT_SAVE,
  clearSaveRecords,
  migrateSaveData,
} from './storage';
import {
  ALL_ITEM_DEFS,
  addItemToInventory,
  compareItemWithEquipped,
  computeEffectivePlayerStats,
  computeEquipmentBonuses,
  computeMitigatedDamage,
  createBossRelicDrop,
  createItemInstance,
  createStarterInventory,
  equipItem,
  resolveRunLootPersistence,
  rollChestLoot,
  rollEliteLoot,
  sanitizeInventory,
  unequipSlot,
} from './items';
import {
  BIOME_CATALOG,
  REFUGE_ROOM,
  buildMinimapSummaries,
  generateExpedition,
  validateExpeditionGraph,
} from './expedition';

test('experience curve increases monotonically and grants multiple levels when flooded', () => {
  assert.ok(xpRequiredForLevel(2) > xpRequiredForLevel(1));
  assert.ok(xpRequiredForLevel(5) > xpRequiredForLevel(4));

  const res = addExperience(0, xpRequiredForLevel(1), 1, 200);
  assert.ok(res.levelsGained >= 2);
  assert.equal(res.level, 1 + res.levelsGained);
  assert.ok(res.xp >= 0 && res.xp < res.xpToNext);
});

test('upgrades stack and modify real player stats', () => {
  let stats = createInitialPlayerStats();
  const baseDamage = stats.damage;
  const baseMaxHp = stats.maxHp;
  const baseDashCd = stats.dashCooldownMs;
  const basePickup = stats.pickupRadius;

  stats = applyUpgradeToStats(stats, 'damage');
  stats = applyUpgradeToStats(stats, 'attackSpeed');
  stats = applyUpgradeToStats(stats, 'maxHp');
  stats = applyUpgradeToStats(stats, 'dashCooldown');
  stats = applyUpgradeToStats(stats, 'pickupRadius');

  assert.ok(stats.damage > baseDamage);
  assert.ok(getAttackCooldownMs(stats.attackSpeed) < getAttackCooldownMs(1));
  assert.equal(stats.maxHp, baseMaxHp + 25);
  assert.ok(stats.dashCooldownMs < baseDashCd);
  assert.ok(stats.pickupRadius > basePickup);

  stats.hp = 20;
  stats = applyUpgradeToStats(stats, 'heal');
  assert.ok(stats.hp > 20);
  assert.ok(stats.hp <= stats.maxHp);
});

test('rollUpgradeChoices returns 3 distinct upgrades and skips heal at full HP', () => {
  const fullHpStats = createInitialPlayerStats();
  const choices = rollUpgradeChoices(fullHpStats, 3, () => 0.42);
  assert.equal(choices.length, 3);
  const ids = new Set(choices.map((c) => c.id));
  assert.equal(ids.size, 3);
  assert.equal(ids.has('heal'), false);
});

test('melee arc hit detection respects direction, range, and point-blank leeway', () => {
  assert.equal(isPointInMeleeArc(0, 0, 0, Math.PI * 0.75, 95, 70, 0, 20), true);
  assert.equal(isPointInMeleeArc(0, 0, 0, Math.PI * 0.75, 95, -70, 0, 20), false);
  assert.equal(isPointInMeleeArc(0, 0, 0, Math.PI * 0.75, 95, 160, 0, 20), false);
  assert.equal(isPointInMeleeArc(0, 0, 0, Math.PI * 0.75, 95, -12, 0, 20), true);
});

test('damage respects invulnerability frames and allows defeat at 0 HP', () => {
  const blocked = computeDamageAfterInvuln(50, 20, true);
  assert.equal(blocked.nextHp, 50);
  assert.equal(blocked.applied, 0);

  const lethal = computeDamageAfterInvuln(10, 25, false);
  assert.equal(lethal.nextHp, 0);
  assert.equal(lethal.died, true);
});

test('wave escalation introduces wraiths and spawns boss on time', () => {
  const early = getWaveConfig(5, false);
  assert.equal(early.phase, 1);
  assert.equal(early.weights.wraith, 0);

  const mid = getWaveConfig(40, false);
  assert.equal(mid.phase, 2);
  assert.ok(mid.weights.wraith > 0);
  assert.equal(pickEnemyKind(mid.weights, 0.99), 'wraith');

  assert.equal(shouldSpawnBoss(30, false), false);
  assert.equal(shouldSpawnBoss(96, false), true);
  assert.equal(shouldSpawnBoss(120, true), false);
});

test('boss transitions to phase 2 at 50% HP and alternates attack patterns', () => {
  assert.equal(getBossPhase(600, 1000), 1);
  assert.equal(getBossPhase(500, 1000), 2);
  assert.equal(selectBossAttack('slam', 1, 0.3), 'volley');
  assert.equal(selectBossAttack('volley', 2, 0.3), 'slam');
});

test('attack token pool caps concurrent attackers fairly', () => {
  const pool = new AttackTokenPool(2);
  assert.equal(pool.request(1), true);
  assert.equal(pool.request(2), true);
  assert.equal(pool.request(3), false);
  pool.release(1);
  assert.equal(pool.request(3), true);
});

test('auto-aim picks nearest alive target within range', () => {
  const angle = findNearestAutoAimAngle(
    0,
    0,
    [
      { id: 1, x: 0, y: 120, radius: 15, alive: true },
      { id: 2, x: 60, y: 0, radius: 15, alive: true },
      { id: 3, x: 10, y: 0, radius: 15, alive: false },
    ],
    200,
    Math.PI
  );
  assert.equal(angle, 0);
});

test('save record updater tracks best time, best score, victories, and formatting', () => {
  const score = calculateScore(18, 120, 5, true);
  assert.ok(score > 2000);
  assert.equal(formatTime(125), '02:05');

  const { next, newBestScore, newBestTime } = updateSaveWithRun(DEFAULT_SAVE, {
    outcome: 'victory',
    elapsedSec: 125.4,
    score,
    level: 5,
    kills: 18,
  });
  assert.equal(newBestScore, true);
  assert.equal(newBestTime, true);
  assert.equal(next.bestTimeSec, 125);
  assert.equal(next.victories, 1);
  assert.equal(next.totalRuns, 1);
  assert.equal(next.totalKills, 18);
});

// ---- Phase 4 RPG Equipment, Inventory, Rarity & Save Migration Tests ----

test('item catalog defines all 3 weapons, 3 armors, and 4 relics with artwork', () => {
  const weapons = ALL_ITEM_DEFS.filter((d) => d.category === 'weapon');
  const armors = ALL_ITEM_DEFS.filter((d) => d.category === 'armor');
  const relics = ALL_ITEM_DEFS.filter((d) => d.category === 'relic');
  assert.equal(weapons.length, 3);
  assert.equal(armors.length, 3);
  assert.equal(relics.length, 4);
  for (const def of ALL_ITEM_DEFS) {
    assert.ok(def.name.length > 0);
    assert.ok(def.description.length > 0);
    assert.ok(def.imagePath || def.svgIconId, `Missing artwork for ${def.id}`);
  }
});

test('rarity scales item stats meaningfully without amplifying negative tradeoffs', () => {
  const commonAxe = createItemInstance('weapon_axe_gravedigger', 'common')!;
  const legendAxe = createItemInstance('weapon_axe_gravedigger', 'legendary')!;
  assert.ok((legendAxe.modifiers.damageFlat ?? 0) > (commonAxe.modifiers.damageFlat ?? 0));
  assert.ok((legendAxe.modifiers.knockbackFlat ?? 0) > (commonAxe.modifiers.knockbackFlat ?? 0));

  const epicOath = createItemInstance('relic_blood_oath', 'epic')!;
  const legOath = createItemInstance('relic_blood_oath', 'legendary')!;
  assert.ok((legOath.modifiers.damagePct ?? 0) > (epicOath.modifiers.damagePct ?? 0));
  assert.equal(legOath.modifiers.defenseFlat, epicOath.modifiers.defenseFlat);
});

test('weapons produce distinct combat stats (sword vs axe vs dagger)', () => {
  const zero = createInitialPlayerStats().upgrades;
  const invBase = createStarterInventory();

  const axe = createItemInstance('weapon_axe_gravedigger', 'rare', true)!;
  const dagger = createItemInstance('weapon_dagger_penitent', 'rare', true)!;
  const withItems = addItemToInventory(addItemToInventory(invBase, axe).next, dagger).next;

  const swordStats = computeEffectivePlayerStats(zero, computeEquipmentBonuses(withItems));
  const axeStats = computeEffectivePlayerStats(zero, computeEquipmentBonuses(equipItem(withItems, axe.uid)));
  const daggerStats = computeEffectivePlayerStats(
    zero,
    computeEquipmentBonuses(equipItem(withItems, dagger.uid))
  );

  assert.ok(axeStats.damage > swordStats.damage);
  assert.ok(axeStats.attackSpeed < swordStats.attackSpeed);
  assert.ok(axeStats.knockbackPower > swordStats.knockbackPower);
  assert.ok(daggerStats.attackSpeed > swordStats.attackSpeed);
  assert.ok(daggerStats.damage < swordStats.damage);
  assert.ok(daggerStats.moveSpeed > swordStats.moveSpeed);
});

test('starter common sword has balanced stats with zero negative modifiers', () => {
  const sword = createItemInstance('weapon_sword_exiled', 'common', true)!;
  assert.equal(sword.modifiers.damageFlat, undefined);
  assert.equal(sword.modifiers.attackSpeedPct, undefined);
  assert.equal(sword.modifiers.attackRangeFlat, undefined);
  assert.equal(sword.modifiers.attackArcFlat, undefined);
  assert.equal(sword.modifiers.knockbackFlat, undefined);

  const zero = createInitialPlayerStats().upgrades;
  const starterStats = computeEffectivePlayerStats(zero, computeEquipmentBonuses(createStarterInventory()));
  assert.equal(starterStats.damage, 24);
  assert.equal(starterStats.attackSpeed, 1);

  const rareSword = createItemInstance('weapon_sword_exiled', 'rare', true)!;
  assert.ok((rareSword.modifiers.damageFlat ?? 0) > 0);
  assert.ok((rareSword.modifiers.attackSpeedPct ?? 0) > 0);
});

test('equipping and unequipping repeatedly never double-applies modifiers', () => {
  const zero = createInitialPlayerStats().upgrades;
  let inv = createStarterInventory();
  const heart = createItemInstance('relic_ash_heart', 'rare', true)!;
  inv = addItemToInventory(inv, heart).next;

  const before = computeEffectivePlayerStats(zero, computeEquipmentBonuses(inv));
  for (let i = 0; i < 6; i++) {
    inv = equipItem(inv, heart.uid, 'relic1');
    inv = unequipSlot(inv, 'relic1');
  }
  const after = computeEffectivePlayerStats(zero, computeEquipmentBonuses(inv));
  assert.deepEqual(after, before);

  inv = equipItem(inv, heart.uid, 'relic1');
  const equippedOnce = computeEffectivePlayerStats(zero, computeEquipmentBonuses(inv));
  assert.ok(equippedOnce.maxHp > before.maxHp);
  assert.ok(equippedOnce.defense > before.defense);
});

test('relics stack across 3 slots but prevent duplicating the exact same relic defId', () => {
  let inv = createStarterInventory();
  const bell = createItemInstance('relic_cracked_bell', 'legendary', true)!;
  const heart = createItemInstance('relic_ash_heart', 'rare', true)!;
  const oath = createItemInstance('relic_blood_oath', 'epic', true)!;
  const oathDup = createItemInstance('relic_blood_oath', 'rare', true, 'manual_dup_oath')!;

  inv = addItemToInventory(inv, bell).next;
  inv = addItemToInventory(inv, heart).next;
  inv = addItemToInventory(inv, oath).next;
  inv = { ...inv, items: [...inv.items, oathDup] };

  inv = equipItem(inv, bell.uid, 'relic1');
  inv = equipItem(inv, heart.uid, 'relic2');
  inv = equipItem(inv, oath.uid, 'relic3');
  const bonuses = computeEquipmentBonuses(inv);
  assert.ok(bonuses.soulGainPct >= 0.2);
  assert.ok(bonuses.maxHpFlat > 16);
  assert.ok(bonuses.damagePct > 0.15);

  // Attempting to equip duplicate defId into relic1 clears previous oath slot
  inv = equipItem(inv, oathDup.uid, 'relic1');
  assert.equal(inv.loadout.relic1, oathDup.uid);
  assert.equal(inv.loadout.relic3, null);
});

test('defense mitigation reduces incoming damage and caps extremes safely', () => {
  assert.ok(computeMitigatedDamage(30, 10) < 30);
  assert.ok(computeMitigatedDamage(30, 35) >= 13); // Max 55% reduction cap keeps boss relevant
  assert.ok(computeMitigatedDamage(30, -4) > 30); // Juramento de Sangre increases risk
  assert.ok(computeMitigatedDamage(30, -20) <= 41); // Capped at +35%
});

test('stat comparison generates accurate better/worse entries', () => {
  let inv = createStarterInventory();
  const axe = createItemInstance('weapon_axe_gravedigger', 'epic', true)!;
  inv = addItemToInventory(inv, axe).next;

  const diffs = compareItemWithEquipped(inv, axe);
  const dmgDiff = diffs.find((d) => d.key === 'damage');
  const spdDiff = diffs.find((d) => d.key === 'attackSpeed');
  assert.ok(dmgDiff && dmgDiff.trend === 'better');
  assert.ok(spdDiff && spdDiff.trend === 'worse');
});

test('save migration v1 -> v2 preserves all legacy records and preferences', () => {
  const legacyV1 = {
    bestTimeSec: 138,
    bestScore: 5420,
    bestLevel: 7,
    totalKills: 145,
    totalRuns: 6,
    victories: 2,
    volume: 0.42,
    muted: true,
    touchMode: 'always',
  };
  const migrated = migrateSaveData(legacyV1);
  assert.equal(migrated.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.bestTimeSec, 138);
  assert.equal(migrated.bestScore, 5420);
  assert.equal(migrated.victories, 2);
  assert.equal(migrated.volume, 0.42);
  assert.equal(migrated.muted, true);
  assert.equal(migrated.touchMode, 'always');
  assert.ok(migrated.inventory.items.length >= 2);
  assert.ok(migrated.inventory.loadout.weapon);
  assert.ok(migrated.inventory.loadout.armor);
});

test('defeat discards temporary expedition drops while keeping permanent gear; victory promotes all', () => {
  const starter = createStarterInventory();
  const tempDrop = createItemInstance('weapon_axe_gravedigger', 'rare', false)!;
  const bossBell = createBossRelicDrop(120);

  const onDefeat = resolveRunLootPersistence(starter, [tempDrop, bossBell], 'defeat');
  assert.equal(
    onDefeat.nextInventory.items.some((it) => it.defId === 'weapon_axe_gravedigger'),
    false
  );
  assert.equal(
    onDefeat.nextInventory.items.some((it) => it.defId === 'relic_cracked_bell'),
    true
  );

  const onVictory = resolveRunLootPersistence(starter, [tempDrop, bossBell], 'victory');
  assert.equal(
    onVictory.nextInventory.items.some((it) => it.defId === 'weapon_axe_gravedigger'),
    true
  );
  assert.equal(
    onVictory.nextInventory.items.some((it) => it.defId === 'relic_cracked_bell'),
    true
  );
});

test('sanitizeInventory safely strips corrupted/unknown items while keeping starter slots', () => {
  const sanitized = sanitizeInventory({
    items: [{ uid: 'bad', defId: 'non_existent_item', rarity: 'mythic', permanent: true }],
    loadout: { weapon: 'bad', armor: null, relic1: null, relic2: null, relic3: null },
  });
  assert.ok(sanitized.items.length >= 2);
  assert.ok(sanitized.loadout.weapon);
  assert.ok(sanitized.loadout.armor);
});

// ---- Phase 5 Refuge, Expeditions, Extraction & Idempotency Tests ----

test('generateExpedition produces valid BFS-connected 7-room Catacombs across 20 seeds', () => {
  assert.equal(BIOME_CATALOG.catacombs_ash.roomCount, 7);
  assert.equal(REFUGE_ROOM.enemySpawns.length, 0);

  for (let seed = 1; seed <= 20; seed++) {
    const graph = generateExpedition('catacombs_ash', seed * 997);
    assert.equal(graph.rooms.length, 7);
    const validation = validateExpeditionGraph(graph);
    assert.equal(
      validation.valid,
      true,
      `Seed ${seed} failed validation: ${validation.errors.join('; ')}`
    );
    assert.equal(validation.reachableCount, 7);
    assert.equal(validation.bossReachable, true);
    assert.equal(validation.extractionReachable, true);

    const summary = buildMinimapSummaries(graph, graph.entryRoomId);
    assert.equal(summary.length, 7);
    assert.equal(summary.filter((r) => r.isCurrent).length, 1);
  }
});

test('save migration v2 -> v3 preserves inventory, records, and adds expeditionStats', () => {
  const starter = createStarterInventory();
  const axe = createItemInstance('weapon_axe_gravedigger', 'epic', true, 'perm_axe_1')!;
  const invWithAxe = equipItem(addItemToInventory(starter, axe).next, axe.uid);
  const legacyV2 = {
    saveVersion: 2,
    bestTimeSec: 112,
    bestScore: 6800,
    bestLevel: 8,
    totalKills: 220,
    totalRuns: 9,
    victories: 3,
    volume: 0.65,
    muted: false,
    touchMode: 'auto',
    inventory: invWithAxe,
  };

  const migrated = migrateSaveData(legacyV2);
  assert.equal(migrated.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.saveVersion, 3);
  assert.equal(migrated.bestTimeSec, 112);
  assert.equal(migrated.bestScore, 6800);
  assert.equal(migrated.victories, 3);
  assert.equal(migrated.inventory.loadout.weapon, axe.uid);
  assert.equal(migrated.expeditionStats.expeditionsCompleted, 0);
  assert.deepEqual(migrated.expeditionStats.unlockedBiomes, ['catacombs_ash']);
  assert.deepEqual(migrated.expeditionStats.processedRunIds, []);

  // Clearing records preserves permanent gear and unlocked biomes
  const cleared = clearSaveRecords(migrated);
  assert.equal(cleared.bestScore, 0);
  assert.equal(cleared.inventory.loadout.weapon, axe.uid);
  assert.deepEqual(cleared.expeditionStats.unlockedBiomes, ['catacombs_ash']);
});

test('chest and elite drops are temporary and safely promote on extraction while discarding on defeat', () => {
  const chestDrop = rollChestLoot(60, () => 0.15);
  assert.ok(chestDrop);
  assert.equal(chestDrop.permanent, false);

  const eliteDrop = rollEliteLoot(90, () => 0.65);
  assert.ok(eliteDrop);
  assert.equal(eliteDrop.permanent, false);
  assert.ok(['rare', 'epic', 'legendary'].includes(eliteDrop.rarity));

  const starter = createStarterInventory();
  const bossBell = createBossRelicDrop(140);

  const onExtract = resolveRunLootPersistence(starter, [chestDrop, eliteDrop], 'extracted', 'run_ext_1', []);
  assert.equal(onExtract.alreadyProcessed, false);
  assert.equal(onExtract.discardedTempCount, 0);
  assert.equal(
    onExtract.nextInventory.items.some((i) => i.defId === chestDrop.defId),
    true
  );
  assert.equal(
    onExtract.nextInventory.items.some((i) => i.defId === eliteDrop.defId),
    true
  );

  const onDefeat = resolveRunLootPersistence(starter, [chestDrop, bossBell], 'defeat', 'run_def_1', []);
  assert.equal(onDefeat.discardedTempCount, 1);
  assert.equal(
    onDefeat.nextInventory.items.some((i) => i.uid === chestDrop.uid),
    false
  );
  assert.equal(
    onDefeat.nextInventory.items.some((i) => i.defId === 'relic_cracked_bell'),
    true
  );
});

test('runId anti-duplication guard prevents double records and double loot merging', () => {
  const runId = 'exp_dedupe_test_001';
  const tempDrop = createItemInstance('weapon_dagger_penitent', 'epic', false, 'temp_dup_dagger')!;

  const firstRun = updateSaveWithRun(DEFAULT_SAVE, {
    runId,
    outcome: 'extracted',
    elapsedSec: 95,
    score: 2100,
    level: 4,
    kills: 15,
    roomsCleared: 4,
    secretsFound: 1,
  });
  const firstLoot = resolveRunLootPersistence(
    firstRun.next.inventory,
    [tempDrop],
    'extracted',
    runId,
    DEFAULT_SAVE.expeditionStats.processedRunIds
  );
  const savedAfterFirst = { ...firstRun.next, inventory: firstLoot.nextInventory };

  assert.equal(firstRun.alreadyProcessed, false);
  assert.equal(savedAfterFirst.expeditionStats.expeditionsExtracted, 1);
  assert.equal(savedAfterFirst.expeditionStats.totalSecretsFound, 1);
  assert.equal(savedAfterFirst.expeditionStats.bestRoomsCleared, 4);
  assert.ok(savedAfterFirst.expeditionStats.processedRunIds.includes(runId));

  // Replay exact same runId
  const secondRun = updateSaveWithRun(savedAfterFirst, {
    runId,
    outcome: 'extracted',
    elapsedSec: 95,
    score: 2100,
    level: 4,
    kills: 15,
    roomsCleared: 4,
    secretsFound: 1,
  });
  const secondLoot = resolveRunLootPersistence(
    savedAfterFirst.inventory,
    [tempDrop],
    'extracted',
    runId,
    savedAfterFirst.expeditionStats.processedRunIds
  );

  assert.equal(secondRun.alreadyProcessed, true);
  assert.equal(secondLoot.alreadyProcessed, true);
  assert.equal(secondRun.next.totalRuns, savedAfterFirst.totalRuns);
  assert.equal(secondRun.next.expeditionStats.expeditionsExtracted, 1);
  assert.equal(secondRun.next.expeditionStats.totalSecretsFound, 1);
  assert.equal(secondLoot.nextInventory.items.length, savedAfterFirst.inventory.items.length);
});
