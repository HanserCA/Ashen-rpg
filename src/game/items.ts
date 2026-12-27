import { IMAGE_PATHS, PLAYER_BASE } from './config';
import {
  ComputedEquipmentBonuses,
  EnemyKind,
  EquipmentLoadout,
  InventoryState,
  ItemCategory,
  ItemDefinition,
  ItemEquipSlot,
  ItemInstance,
  ItemModifiers,
  ItemRarity,
  PlayerStats,
  RunOutcome,
  StatDiffEntry,
  WeaponStyle,
} from './types';

export const RARITY_ORDER: ItemRarity[] = ['common', 'rare', 'epic', 'legendary'];

export const RARITY_MULTIPLIER: Record<ItemRarity, number> = {
  common: 1.0,
  rare: 1.22,
  epic: 1.45,
  legendary: 1.7,
};

export const RARITY_LABELS: Record<ItemRarity, string> = {
  common: 'Común',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Legendario',
};

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  weapon: 'Arma',
  armor: 'Armadura',
  relic: 'Reliquia',
};

export const SLOT_LABELS: Record<ItemEquipSlot, string> = {
  weapon: 'Arma principal',
  armor: 'Armadura',
  relic1: 'Reliquia I',
  relic2: 'Reliquia II',
  relic3: 'Reliquia III',
};

export const RELIC_SLOTS: ItemEquipSlot[] = ['relic1', 'relic2', 'relic3'];

export const MAX_INVENTORY_ITEMS = 40;

export const EQUIPMENT_CAPS = {
  minDefense: -12,
  maxDefense: 35,
  maxDamageReduction: 0.55,
  maxDamageIncrease: 0.35,
  minDamagePct: -0.25,
  maxDamagePct: 0.85,
  minAttackSpeedPct: -0.35,
  maxAttackSpeedPct: 0.85,
  minMoveSpeedPct: -0.18,
  maxMoveSpeedPct: 0.32,
  maxSoulGainPct: 0.75,
  minRange: 64,
  maxRange: 155,
  minKnockback: 110,
  maxKnockback: 520,
} as const;

export const LOOT_RULES = {
  maxGroundDrops: 4,
  enemyDropCooldownSec: 14,
  enemyDropChance: {
    hollow: 0.065,
    larva: 0.025,
    wraith: 0.105,
  } as Record<EnemyKind, number>,
} as const;

/**
 * Centralized, typed item catalog. All base stats, rarities, artwork paths, and
 * narrative copy live here — never hardcoded inside React UI components.
 */
export const ITEM_CATALOG: Record<string, ItemDefinition> = {
  // ---- WEAPONS (3) ----
  weapon_sword_exiled: {
    id: 'weapon_sword_exiled',
    name: 'Espada del Desterrado',
    description:
      'Hoja recta mellada por incontables vigilias en la abadía. Equilibrada entre alcance, ritmo y empuje.',
    category: 'weapon',
    defaultRarity: 'common',
    imagePath: IMAGE_PATHS.itemSwordExiled,
    weaponStyle: 'sword',
    baseModifiers: {
      damageFlat: 0,
      attackSpeedPct: 0,
      attackRangeFlat: 0,
      attackArcFlat: 0,
      knockbackFlat: 0,
    },
    specialNote: 'Estilo equilibrado de tajo amplio.',
  },
  weapon_axe_gravedigger: {
    id: 'weapon_axe_gravedigger',
    name: 'Hacha del Sepulturero',
    description:
      'Hacha de ejecución marcada con cruces del osario. Sacrifica velocidad por golpes devastadores y gran retroceso.',
    category: 'weapon',
    defaultRarity: 'rare',
    imagePath: IMAGE_PATHS.itemAxeGravedigger,
    weaponStyle: 'axe',
    baseModifiers: {
      damageFlat: 12,
      attackSpeedPct: -0.22,
      attackRangeFlat: 14,
      attackArcFlat: 0.34,
      knockbackFlat: 150,
    },
    specialNote: 'Barrido pesado con fuerte retroceso.',
  },
  weapon_dagger_penitent: {
    id: 'weapon_dagger_penitent',
    name: 'Daga del Penitente',
    description:
      'Filo curvo ennegrecido de plata y reflejo espectral. Encadena estocadas vertiginosas a costa de menor daño por golpe.',
    category: 'weapon',
    defaultRarity: 'rare',
    imagePath: IMAGE_PATHS.itemDaggerPenitent,
    weaponStyle: 'dagger',
    baseModifiers: {
      damageFlat: -8,
      attackSpeedPct: 0.45,
      attackRangeFlat: -16,
      attackArcFlat: -0.44,
      knockbackFlat: -70,
      moveSpeedPct: 0.06,
    },
    specialNote: 'Ataques veloces y paso ligero.',
  },

  // ---- ARMORS (3) ----
  armor_pilgrim: {
    id: 'armor_pilgrim',
    name: 'Armadura del Peregrino',
    description:
      'Cuero curtido, cota de malla y capa de viaje gastada por la ceniza. Protección confiable sin restar agilidad.',
    category: 'armor',
    defaultRarity: 'common',
    imagePath: IMAGE_PATHS.itemArmorPilgrim,
    baseModifiers: {
      defenseFlat: 4,
      maxHpFlat: 8,
      moveSpeedPct: 0.02,
    },
  },
  armor_ash: {
    id: 'armor_ash',
    name: 'Coraza de Ceniza',
    description:
      'Pechera gótica forjada en acero ennegrecido de la catedral. Resiste embates brutales con un ligero peso.',
    category: 'armor',
    defaultRarity: 'rare',
    imagePath: IMAGE_PATHS.itemArmorAsh,
    baseModifiers: {
      defenseFlat: 9,
      maxHpFlat: 22,
      moveSpeedPct: -0.05,
    },
  },
  vestment_heretic: {
    id: 'vestment_heretic',
    name: 'Vestidura del Hereje',
    description:
      'Manto violeta bordado en oro viejo y sellado con cera carmesí. Favorece la movilidad, el daño y la cosecha de almas.',
    category: 'armor',
    defaultRarity: 'epic',
    imagePath: IMAGE_PATHS.itemVestmentHeretic,
    baseModifiers: {
      defenseFlat: 5,
      maxHpFlat: 10,
      moveSpeedPct: 0.08,
      damagePct: 0.06,
      soulGainPct: 0.1,
    },
  },

  // ---- RELICS (4) ----
  relic_cracked_bell: {
    id: 'relic_cracked_bell',
    name: 'Campana Agrietada',
    description:
      'Badajo silenciado vinculado a El Sacristán Hueco. Su eco atrae con fuerza los fragmentos de alma caídos.',
    category: 'relic',
    defaultRarity: 'legendary',
    svgIconId: 'cracked_bell',
    baseModifiers: {
      soulGainPct: 0.2,
      pickupRadiusFlat: 22,
      attackSpeedPct: 0.04,
    },
    specialNote: 'Reliquia del Sacristán Hueco.',
  },
  relic_ash_heart: {
    id: 'relic_ash_heart',
    name: 'Corazón de Ceniza',
    description:
      'Ascua fría encerrada en bronce sacro que todavía late al ritmo de la vigilia. Refuerza la vitalidad del portador.',
    category: 'relic',
    defaultRarity: 'rare',
    svgIconId: 'ash_heart',
    baseModifiers: {
      maxHpFlat: 16,
      defenseFlat: 2,
    },
  },
  relic_pilgrim_eye: {
    id: 'relic_pilgrim_eye',
    name: 'Ojo del Peregrino',
    description:
      'Amuleto de vidrio ceniciento que revela ecos y reliquias ocultas entre la niebla de la abadía.',
    category: 'relic',
    defaultRarity: 'common',
    svgIconId: 'pilgrim_eye',
    baseModifiers: {
      pickupRadiusFlat: 44,
      moveSpeedPct: 0.04,
    },
  },
  relic_blood_oath: {
    id: 'relic_blood_oath',
    name: 'Juramento de Sangre',
    description:
      'Sello pactado en el altar quebrado. Incrementa el daño infligido a cambio de sacrificar parte de tu defensa.',
    category: 'relic',
    defaultRarity: 'epic',
    svgIconId: 'blood_oath',
    baseModifiers: {
      damagePct: 0.16,
      defenseFlat: -4,
    },
    specialNote: 'Pacto de riesgo y recompensa.',
  },
};

export const ALL_ITEM_DEFS: ItemDefinition[] = Object.values(ITEM_CATALOG);

export function getItemDefinition(defId: string): ItemDefinition | null {
  return ITEM_CATALOG[defId] ?? null;
}

export function isValidRarity(value: unknown): value is ItemRarity {
  return value === 'common' || value === 'rare' || value === 'epic' || value === 'legendary';
}

export function rarityRank(rarity: ItemRarity): number {
  return RARITY_ORDER.indexOf(rarity);
}

/**
 * Scales positive stat modifiers by rarity tier while preserving balanced tradeoffs
 * (negative stats never explode as rarity climbs).
 */
export function computeScaledModifiers(def: ItemDefinition, rarity: ItemRarity): ItemModifiers {
  const mult = RARITY_MULTIPLIER[rarity];
  const bonusTier = rarityRank(rarity); // 0..3
  const base = def.baseModifiers;
  const out: ItemModifiers = {};

  if (base.damageFlat !== undefined) {
    if (base.damageFlat > 0) {
      out.damageFlat = Math.round(base.damageFlat * mult);
    } else if (base.damageFlat === 0 && def.category === 'weapon' && bonusTier > 0) {
      // Gives higher-rarity balanced swords real scaling power
      out.damageFlat = bonusTier * 3;
    } else if (base.damageFlat < 0) {
      // Slight mitigation of negative base penalty on rarer daggers
      out.damageFlat = Math.min(-3, Math.round(base.damageFlat + bonusTier));
    }
  } else if (def.category === 'weapon' && bonusTier > 0) {
    out.damageFlat = bonusTier * 3;
  }

  if (base.damagePct !== undefined) {
    out.damagePct =
      base.damagePct >= 0
        ? Number((base.damagePct * mult).toFixed(2))
        : base.damagePct;
  }

  if (base.attackSpeedPct !== undefined) {
    if (base.attackSpeedPct > 0) {
      out.attackSpeedPct = Number((base.attackSpeedPct * (1 + (mult - 1) * 0.45)).toFixed(2));
    } else if (base.attackSpeedPct === 0 && def.category === 'weapon' && bonusTier > 0) {
      out.attackSpeedPct = Number((bonusTier * 0.03).toFixed(2));
    } else if (base.attackSpeedPct < 0) {
      // Slightly less sluggish on higher-rarity axes
      out.attackSpeedPct = Math.min(-0.1, Number((base.attackSpeedPct + bonusTier * 0.025).toFixed(2)));
    }
  }

  if (base.attackRangeFlat !== undefined) {
    if (base.attackRangeFlat > 0) {
      out.attackRangeFlat = Math.round(base.attackRangeFlat + bonusTier * 4);
    } else if (base.attackRangeFlat === 0 && def.category === 'weapon' && bonusTier > 0) {
      out.attackRangeFlat = bonusTier * 3;
    } else if (base.attackRangeFlat < 0) {
      out.attackRangeFlat = base.attackRangeFlat;
    }
  }

  if (base.attackArcFlat !== undefined && base.attackArcFlat !== 0) {
    out.attackArcFlat = Number(base.attackArcFlat.toFixed(2));
  }

  if (base.knockbackFlat !== undefined) {
    if (base.knockbackFlat > 0) {
      out.knockbackFlat = Math.round(base.knockbackFlat * (1 + (mult - 1) * 0.35));
    } else if (base.knockbackFlat < 0) {
      out.knockbackFlat = base.knockbackFlat;
    }
  }

  if (base.defenseFlat !== undefined) {
    out.defenseFlat =
      base.defenseFlat > 0
        ? Math.round(base.defenseFlat * mult)
        : base.defenseFlat; // Negative defense from Juramento stays fair
  }

  if (base.maxHpFlat !== undefined) {
    out.maxHpFlat =
      base.maxHpFlat > 0
        ? Math.round(base.maxHpFlat * mult)
        : base.maxHpFlat;
  }

  if (base.moveSpeedPct !== undefined) {
    out.moveSpeedPct =
      base.moveSpeedPct > 0
        ? Number((base.moveSpeedPct * (1 + (mult - 1) * 0.4)).toFixed(2))
        : base.moveSpeedPct;
  }

  if (base.pickupRadiusFlat !== undefined) {
    out.pickupRadiusFlat = Math.round(base.pickupRadiusFlat * (1 + (mult - 1) * 0.5));
  }

  if (base.soulGainPct !== undefined) {
    out.soulGainPct = Number((base.soulGainPct * (1 + (mult - 1) * 0.45)).toFixed(2));
  }

  return out;
}

let fallbackUidCounter = 1;

export function generateItemUid(defId: string): string {
  const rand = Math.floor(Math.random() * 1e6).toString(36);
  return `${defId}_${Date.now().toString(36)}_${(fallbackUidCounter++).toString(36)}_${rand}`;
}

export function createItemInstance(
  defId: string,
  rarity?: ItemRarity,
  permanent = false,
  uidOverride?: string
): ItemInstance | null {
  const def = getItemDefinition(defId);
  if (!def) return null;
  const finalRarity = rarity && isValidRarity(rarity) ? rarity : def.defaultRarity;
  return {
    uid: uidOverride || generateItemUid(defId),
    defId: def.id,
    rarity: finalRarity,
    permanent,
    obtainedAt: Date.now(),
    modifiers: computeScaledModifiers(def, finalRarity),
  };
}

export function createEmptyLoadout(): EquipmentLoadout {
  return {
    weapon: null,
    armor: null,
    relic1: null,
    relic2: null,
    relic3: null,
  };
}

export function createStarterInventory(): InventoryState {
  const sword = createItemInstance('weapon_sword_exiled', 'common', true, 'starter_sword_exiled')!;
  const armor = createItemInstance('armor_pilgrim', 'common', true, 'starter_armor_pilgrim')!;
  const eye = createItemInstance('relic_pilgrim_eye', 'common', true, 'starter_relic_pilgrim_eye')!;
  return {
    items: [sword, armor, eye],
    loadout: {
      weapon: sword.uid,
      armor: armor.uid,
      relic1: null,
      relic2: null,
      relic3: null,
    },
  };
}

export function getEquippedItems(inventory: InventoryState): Partial<Record<ItemEquipSlot, ItemInstance>> {
  const byUid = new Map(inventory.items.map((it) => [it.uid, it]));
  const result: Partial<Record<ItemEquipSlot, ItemInstance>> = {};
  (Object.keys(inventory.loadout) as ItemEquipSlot[]).forEach((slot) => {
    const uid = inventory.loadout[slot];
    if (uid && byUid.has(uid)) {
      result[slot] = byUid.get(uid)!;
    }
  });
  return result;
}

export function findEquippedSlot(inventory: InventoryState, uid: string): ItemEquipSlot | null {
  const slots: ItemEquipSlot[] = ['weapon', 'armor', 'relic1', 'relic2', 'relic3'];
  for (const s of slots) {
    if (inventory.loadout[s] === uid) return s;
  }
  return null;
}

export function computeEquipmentBonuses(inventory: InventoryState): ComputedEquipmentBonuses {
  const equipped = getEquippedItems(inventory);
  let weaponStyle: WeaponStyle = 'sword';
  let weaponName = 'Espada del Desterrado';

  let damageFlat = 0;
  let damagePct = 0;
  let attackSpeedPct = 0;
  let attackRangeFlat = 0;
  let attackArcFlat = 0;
  let knockbackFlat = 0;
  let defense = 0;
  let maxHpFlat = 0;
  let moveSpeedPct = 0;
  let pickupRadiusFlat = 0;
  let soulGainPct = 0;

  const slots: ItemEquipSlot[] = ['weapon', 'armor', 'relic1', 'relic2', 'relic3'];
  for (const slot of slots) {
    const item = equipped[slot];
    if (!item) continue;
    const def = getItemDefinition(item.defId);
    if (!def) continue;

    if (slot === 'weapon' && def.weaponStyle) {
      weaponStyle = def.weaponStyle;
      weaponName = def.name;
    }

    const m = item.modifiers;
    damageFlat += m.damageFlat ?? 0;
    damagePct += m.damagePct ?? 0;
    attackSpeedPct += m.attackSpeedPct ?? 0;
    attackRangeFlat += m.attackRangeFlat ?? 0;
    attackArcFlat += m.attackArcFlat ?? 0;
    knockbackFlat += m.knockbackFlat ?? 0;
    defense += m.defenseFlat ?? 0;
    maxHpFlat += m.maxHpFlat ?? 0;
    moveSpeedPct += m.moveSpeedPct ?? 0;
    pickupRadiusFlat += m.pickupRadiusFlat ?? 0;
    soulGainPct += m.soulGainPct ?? 0;
  }

  return {
    weaponStyle,
    weaponName,
    damageFlat,
    damagePct: clamp(Number(damagePct.toFixed(2)), EQUIPMENT_CAPS.minDamagePct, EQUIPMENT_CAPS.maxDamagePct),
    attackSpeedPct: clamp(
      Number(attackSpeedPct.toFixed(2)),
      EQUIPMENT_CAPS.minAttackSpeedPct,
      EQUIPMENT_CAPS.maxAttackSpeedPct
    ),
    attackRangeFlat,
    attackArcFlat,
    knockbackFlat,
    defense: clamp(Math.round(defense), EQUIPMENT_CAPS.minDefense, EQUIPMENT_CAPS.maxDefense),
    maxHpFlat: Math.max(-20, Math.round(maxHpFlat)),
    moveSpeedPct: clamp(
      Number(moveSpeedPct.toFixed(2)),
      EQUIPMENT_CAPS.minMoveSpeedPct,
      EQUIPMENT_CAPS.maxMoveSpeedPct
    ),
    pickupRadiusFlat: Math.round(pickupRadiusFlat),
    soulGainPct: clamp(Number(soulGainPct.toFixed(2)), 0, EQUIPMENT_CAPS.maxSoulGainPct),
  };
}

/**
 * Recomputes final effective PlayerStats cleanly from PLAYER_BASE + in-run upgrades + equipment.
 * Always idempotent — impossible to double-apply stats when swapping gear repeatedly!
 */
export function computeEffectivePlayerStats(
  upgrades: PlayerStats['upgrades'],
  bonuses: ComputedEquipmentBonuses,
  existing?: { hp?: number; xp?: number; xpToNext?: number; level?: number; preserveHpRatio?: boolean }
): PlayerStats {
  // 1. Base + level-up upgrades
  let baseDmg: number = PLAYER_BASE.damage;
  for (let i = 0; i < upgrades.damage; i++) {
    baseDmg = Math.round(baseDmg * 1.2 + 4);
  }
  const upgradeAtkSpd = Number(Math.min(2.6, 1 + upgrades.attackSpeed * 0.16).toFixed(2));
  const upgradeMaxHp = PLAYER_BASE.hp + upgrades.maxHp * 25;
  let upgradeDashCd: number = PLAYER_BASE.dashCooldownMs;
  for (let i = 0; i < upgrades.dashCooldown; i++) {
    upgradeDashCd = Math.max(520, Math.round(upgradeDashCd * 0.8));
  }
  const upgradePickup = Math.min(320, Math.round(PLAYER_BASE.pickupRadius + upgrades.pickupRadius * 46));

  // 2. Apply equipment modifiers once cleanly on top
  const maxHp = Math.max(50, upgradeMaxHp + bonuses.maxHpFlat);
  const damage = Math.max(6, Math.round((baseDmg + bonuses.damageFlat) * (1 + bonuses.damagePct)));
  const attackSpeed = Number(clamp(upgradeAtkSpd * (1 + bonuses.attackSpeedPct), 0.65, 2.85).toFixed(2));
  const attackRange = clamp(
    Math.round(PLAYER_BASE.attackRange + bonuses.attackRangeFlat),
    EQUIPMENT_CAPS.minRange,
    EQUIPMENT_CAPS.maxRange
  );
  const attackArcRad = clamp(
    PLAYER_BASE.attackArcRad + bonuses.attackArcFlat,
    Math.PI * 0.42,
    Math.PI * 1.05
  );
  const knockbackPower = clamp(
    Math.round(PLAYER_BASE.baseKnockback + bonuses.knockbackFlat),
    EQUIPMENT_CAPS.minKnockback,
    EQUIPMENT_CAPS.maxKnockback
  );
  const moveSpeed = Math.round(PLAYER_BASE.moveSpeed * (1 + bonuses.moveSpeedPct));
  const pickupRadius = clamp(upgradePickup + bonuses.pickupRadiusFlat, 64, 380);
  const soulGainMult = Number((1 + bonuses.soulGainPct).toFixed(2));

  let hp = maxHp;
  if (existing?.hp !== undefined) {
    hp = existing.preserveHpRatio
      ? Math.max(1, Math.min(maxHp, Math.round(existing.hp)))
      : Math.max(0, Math.min(maxHp, Math.round(existing.hp)));
  }

  return {
    hp,
    maxHp,
    damage,
    attackSpeed,
    attackRange,
    attackArcRad,
    knockbackPower,
    defense: bonuses.defense,
    moveSpeed,
    dashCooldownMs: upgradeDashCd,
    dashDurationMs: PLAYER_BASE.dashDurationMs,
    dashSpeed: PLAYER_BASE.dashSpeed,
    pickupRadius,
    soulGainMult,
    weaponStyle: bonuses.weaponStyle,
    xp: existing?.xp ?? 0,
    xpToNext: existing?.xpToNext ?? 65,
    level: existing?.level ?? 1,
    upgrades: { ...upgrades },
  };
}

/**
 * Mitigates incoming enemy/boss damage using player defense.
 * Positive defense gives smooth diminishing reduction (capped at 55%).
 * Negative defense (e.g. Juramento de Sangre) raises damage taken moderately (capped at +35%).
 */
export function computeMitigatedDamage(rawDamage: number, defense: number): number {
  if (rawDamage <= 0) return 0;
  let mult = 1;
  if (defense > 0) {
    const red = Math.min(EQUIPMENT_CAPS.maxDamageReduction, defense / (defense + 22));
    mult = 1 - red;
  } else if (defense < 0) {
    const inc = Math.min(EQUIPMENT_CAPS.maxDamageIncrease, Math.abs(defense) * 0.045);
    mult = 1 + inc;
  }
  return Math.max(1, Math.round(rawDamage * mult));
}

export function equipItem(
  inventory: InventoryState,
  uid: string,
  preferredSlot?: ItemEquipSlot
): InventoryState {
  const item = inventory.items.find((it) => it.uid === uid);
  if (!item) return inventory;
  const def = getItemDefinition(item.defId);
  if (!def) return inventory;

  const nextLoadout: EquipmentLoadout = { ...inventory.loadout };

  if (def.category === 'weapon') {
    nextLoadout.weapon = uid;
  } else if (def.category === 'armor') {
    nextLoadout.armor = uid;
  } else {
    // Relic: validate slot and prevent equipping the same relic defId twice simultaneously
    const targetSlot: ItemEquipSlot =
      preferredSlot && RELIC_SLOTS.includes(preferredSlot)
        ? preferredSlot
        : RELIC_SLOTS.find((s) => !nextLoadout[s]) ?? 'relic1';

    // Remove uid if already sitting in another relic slot
    for (const s of RELIC_SLOTS) {
      if (nextLoadout[s] === uid) nextLoadout[s] = null;
    }
    // Remove duplicate defId from any other relic slot so controlled stacking stays balanced
    for (const s of RELIC_SLOTS) {
      if (s === targetSlot) continue;
      const otherUid = nextLoadout[s];
      if (!otherUid) continue;
      const other = inventory.items.find((it) => it.uid === otherUid);
      if (other && other.defId === item.defId) {
        nextLoadout[s] = null;
      }
    }
    nextLoadout[targetSlot] = uid;
  }

  return {
    items: inventory.items,
    loadout: nextLoadout,
  };
}

export function unequipSlot(inventory: InventoryState, slot: ItemEquipSlot): InventoryState {
  if (inventory.loadout[slot] === null) return inventory;
  return {
    items: inventory.items,
    loadout: {
      ...inventory.loadout,
      [slot]: null,
    },
  };
}

export function addItemToInventory(
  inventory: InventoryState,
  newItem: ItemInstance
): { next: InventoryState; added: boolean; replacedLower: boolean } {
  const existingIdx = inventory.items.findIndex((it) => it.uid === newItem.uid);
  if (existingIdx >= 0) {
    return { next: inventory, added: false, replacedLower: false };
  }

  // Avoid clogging inventory with identical lower/equal-rarity duplicates of the same defId
  const sameDefIdx = inventory.items.findIndex((it) => it.defId === newItem.defId);
  if (sameDefIdx >= 0) {
    const existing = inventory.items[sameDefIdx];
    const betterRarity = rarityRank(newItem.rarity) > rarityRank(existing.rarity);
    const shouldPromotePerm = newItem.permanent && !existing.permanent;
    if (betterRarity) {
      const upgraded: ItemInstance = {
        ...newItem,
        uid: existing.uid, // Keep equipped slot reference intact seamlessly!
        permanent: existing.permanent || newItem.permanent,
      };
      const items = [...inventory.items];
      items[sameDefIdx] = upgraded;
      return {
        next: { items, loadout: inventory.loadout },
        added: true,
        replacedLower: true,
      };
    }
    if (shouldPromotePerm) {
      const items = [...inventory.items];
      items[sameDefIdx] = { ...existing, permanent: true };
      return {
        next: { items, loadout: inventory.loadout },
        added: false,
        replacedLower: false,
      };
    }
    return { next: inventory, added: false, replacedLower: false };
  }

  const nextItems = [...inventory.items, newItem];
  if (nextItems.length > MAX_INVENTORY_ITEMS) {
    // Drop oldest non-equipped non-permanent item, or refuse
    const equippedSet = new Set(Object.values(inventory.loadout).filter(Boolean));
    const dropIdx = nextItems.findIndex((it) => !it.permanent && !equippedSet.has(it.uid));
    if (dropIdx >= 0) nextItems.splice(dropIdx, 1);
    else return { next: inventory, added: false, replacedLower: false };
  }

  return {
    next: { items: nextItems, loadout: inventory.loadout },
    added: true,
    replacedLower: false,
  };
}

/**
 * Merges temporary expedition items with permanent unlocked inventory safely on run end.
 * Defeat keeps ALL already-owned permanent items and unique permanent finds, discarding ONLY temporary drops.
 * Victory and Extraction promote ALL temporary expedition drops earned during the run to permanent unlocks.
 * Protected by processedRunIds so the exact same expedition runId can NEVER be rewarded twice.
 */
export function resolveRunLootPersistence(
  permanentInventory: InventoryState,
  runLoot: ItemInstance[],
  outcome: RunOutcome,
  runId?: string,
  processedRunIds?: string[]
): {
  nextInventory: InventoryState;
  promotedIds: string[];
  discardedTempCount: number;
  alreadyProcessed: boolean;
} {
  if (runId && processedRunIds && processedRunIds.includes(runId)) {
    return {
      nextInventory: permanentInventory,
      promotedIds: [],
      discardedTempCount: 0,
      alreadyProcessed: true,
    };
  }

  let inv = permanentInventory;
  const promotedIds: string[] = [];
  let discardedTempCount = 0;

  for (const drop of runLoot) {
    const shouldPersist = outcome === 'victory' || outcome === 'extracted' || drop.permanent;
    if (!shouldPersist) {
      discardedTempCount += 1;
      continue;
    }
    const permItem: ItemInstance = { ...drop, permanent: true };
    const res = addItemToInventory(inv, permItem);
    inv = res.next;
    if (res.added) promotedIds.push(permItem.defId);
  }

  return { nextInventory: inv, promotedIds, discardedTempCount, alreadyProcessed: false };
}

/**
 * Returns formatted Spanish modifier lines directly from ItemModifiers.
 */
export function describeItemModifiers(m: ItemModifiers): string[] {
  const lines: string[] = [];
  if (m.damageFlat) lines.push(`${m.damageFlat > 0 ? '+' : ''}${m.damageFlat} daño base`);
  if (m.damagePct) lines.push(`${m.damagePct > 0 ? '+' : ''}${Math.round(m.damagePct * 100)}% daño`);
  if (m.attackSpeedPct) {
    lines.push(`${m.attackSpeedPct > 0 ? '+' : ''}${Math.round(m.attackSpeedPct * 100)}% vel. ataque`);
  }
  if (m.attackRangeFlat) lines.push(`${m.attackRangeFlat > 0 ? '+' : ''}${m.attackRangeFlat}px alcance`);
  if (m.knockbackFlat) lines.push(`${m.knockbackFlat > 0 ? '+' : ''}${m.knockbackFlat} retroceso`);
  if (m.defenseFlat) lines.push(`${m.defenseFlat > 0 ? '+' : ''}${m.defenseFlat} defensa`);
  if (m.maxHpFlat) lines.push(`${m.maxHpFlat > 0 ? '+' : ''}${m.maxHpFlat} HP máx.`);
  if (m.moveSpeedPct) lines.push(`${m.moveSpeedPct > 0 ? '+' : ''}${Math.round(m.moveSpeedPct * 100)}% vel. mov.`);
  if (m.pickupRadiusFlat) {
    lines.push(`${m.pickupRadiusFlat > 0 ? '+' : ''}${m.pickupRadiusFlat}px radio de imán`);
  }
  if (m.soulGainPct) lines.push(`${m.soulGainPct > 0 ? '+' : ''}${Math.round(m.soulGainPct * 100)}% almas`);
  if (lines.length === 0) lines.push('Estadísticas base equilibradas');
  return lines;
}

/**
 * Compares effective total hero stats between current loadout and equipping candidate item.
 */
export function compareItemWithEquipped(
  inventory: InventoryState,
  candidate: ItemInstance,
  targetRelicSlot?: ItemEquipSlot
): StatDiffEntry[] {
  const def = getItemDefinition(candidate.defId);
  if (!def) return [];
  const baseUpgrades: PlayerStats['upgrades'] = {
    damage: 0,
    attackSpeed: 0,
    maxHp: 0,
    dashCooldown: 0,
    pickupRadius: 0,
    heal: 0,
  };

  const curBonuses = computeEquipmentBonuses(inventory);
  const curStats = computeEffectivePlayerStats(baseUpgrades, curBonuses);

  const previewInv = equipItem(inventory, candidate.uid, targetRelicSlot);
  const nextBonuses = computeEquipmentBonuses(previewInv);
  const nextStats = computeEffectivePlayerStats(baseUpgrades, nextBonuses);

  const specs: Array<{
    key: string;
    label: string;
    cur: number;
    next: number;
    fmt: (v: number) => string;
    higherIsBetter?: boolean;
  }> = [
    { key: 'damage', label: 'Daño', cur: curStats.damage, next: nextStats.damage, fmt: (v) => `${v}` },
    {
      key: 'attackSpeed',
      label: 'Vel. ataque',
      cur: curStats.attackSpeed,
      next: nextStats.attackSpeed,
      fmt: (v) => `${v.toFixed(2)}x`,
    },
    {
      key: 'attackRange',
      label: 'Alcance',
      cur: curStats.attackRange,
      next: nextStats.attackRange,
      fmt: (v) => `${v}px`,
    },
    {
      key: 'knockback',
      label: 'Retroceso',
      cur: curStats.knockbackPower,
      next: nextStats.knockbackPower,
      fmt: (v) => `${v}`,
    },
    { key: 'defense', label: 'Defensa', cur: curStats.defense, next: nextStats.defense, fmt: (v) => `${v}` },
    { key: 'maxHp', label: 'HP máx.', cur: curStats.maxHp, next: nextStats.maxHp, fmt: (v) => `${v}` },
    {
      key: 'moveSpeed',
      label: 'Vel. mov.',
      cur: curStats.moveSpeed,
      next: nextStats.moveSpeed,
      fmt: (v) => `${v}`,
    },
    {
      key: 'pickupRadius',
      label: 'Imán',
      cur: curStats.pickupRadius,
      next: nextStats.pickupRadius,
      fmt: (v) => `${v}px`,
    },
    {
      key: 'soulGain',
      label: 'Almas',
      cur: Math.round(curStats.soulGainMult * 100),
      next: Math.round(nextStats.soulGainMult * 100),
      fmt: (v) => `${v}%`,
    },
  ];

  const entries: StatDiffEntry[] = [];
  for (const s of specs) {
    const diff = Number((s.next - s.cur).toFixed(2));
    if (Math.abs(diff) < 0.001) continue;
    const isBetter = (s.higherIsBetter ?? true) ? diff > 0 : diff < 0;
    const sign = diff > 0 ? '+' : '';
    const deltaText =
      s.key === 'attackSpeed'
        ? `${sign}${diff.toFixed(2)}x`
        : s.key === 'attackRange' || s.key === 'pickupRadius'
        ? `${sign}${diff}px`
        : s.key === 'soulGain'
        ? `${sign}${diff}%`
        : `${sign}${diff}`;

    entries.push({
      key: s.key,
      label: s.label,
      currentText: s.fmt(s.cur),
      candidateText: s.fmt(s.next),
      deltaText,
      trend: isBetter ? 'better' : 'worse',
    });
  }
  return entries;
}

// ---- Controlled Loot Rolling ----

export function rollRarityForSource(
  source: 'enemy' | 'chest' | 'boss',
  elapsedSec: number,
  rng: () => number = Math.random
): ItemRarity {
  const r = rng();
  if (source === 'boss') {
    return elapsedSec <= 155 ? 'legendary' : 'epic';
  }
  if (source === 'chest') {
    if (r < 0.08 && elapsedSec >= 55) return 'legendary';
    if (r < 0.36) return 'epic';
    if (r < 0.82) return 'rare';
    return 'common';
  }
  // Regular enemy drop
  if (elapsedSec >= 60 && r < 0.04) return 'epic';
  if (r < 0.32) return 'rare';
  return 'common';
}

export function rollEnemyLootDrop(
  kind: EnemyKind,
  elapsedSec: number,
  rng: () => number = Math.random
): ItemInstance | null {
  const chance = LOOT_RULES.enemyDropChance[kind];
  if (rng() > chance) return null;

  // Enemies drop varied non-boss items (Campana Agrietada stays sacred to El Sacristán / rare chests)
  const pool = [
    'weapon_axe_gravedigger',
    'weapon_dagger_penitent',
    'weapon_sword_exiled',
    'armor_pilgrim',
    'armor_ash',
    'relic_ash_heart',
    'relic_pilgrim_eye',
    'relic_blood_oath',
  ];
  const defId = pool[Math.floor(rng() * pool.length) % pool.length];
  const rarity = rollRarityForSource('enemy', elapsedSec, rng);
  return createItemInstance(defId, rarity, false);
}

export function rollChestLoot(
  elapsedSec: number,
  rng: () => number = Math.random
): ItemInstance {
  const pool = [
    'weapon_axe_gravedigger',
    'weapon_dagger_penitent',
    'armor_ash',
    'vestment_heretic',
    'relic_ash_heart',
    'relic_blood_oath',
    'relic_pilgrim_eye',
  ];
  const defId = pool[Math.floor(rng() * pool.length) % pool.length];
  const rarity = rollRarityForSource('chest', elapsedSec, rng);
  // Expedition chest gear is temporary until extracted or victory is secured
  return createItemInstance(defId, rarity, false)!;
}

export function rollEliteLoot(
  elapsedSec: number,
  rng: () => number = Math.random
): ItemInstance {
  const pool = [
    'weapon_axe_gravedigger',
    'weapon_dagger_penitent',
    'armor_ash',
    'vestment_heretic',
    'relic_ash_heart',
    'relic_blood_oath',
  ];
  const defId = pool[Math.floor(rng() * pool.length) % pool.length];
  const r = rng();
  const rarity: ItemRarity = r < 0.14 && elapsedSec >= 40 ? 'legendary' : r < 0.56 ? 'epic' : 'rare';
  return createItemInstance(defId, rarity, false)!;
}

export function createBossRelicDrop(elapsedSec: number): ItemInstance {
  const rarity: ItemRarity = elapsedSec <= 180 ? 'legendary' : 'epic';
  return createItemInstance('relic_cracked_bell', rarity, true)!;
}

export function sanitizeInventory(raw: unknown): InventoryState {
  const starter = createStarterInventory();
  if (!raw || typeof raw !== 'object') return starter;
  const candidate = raw as Partial<InventoryState>;
  if (!Array.isArray(candidate.items)) return starter;

  const validItems: ItemInstance[] = [];
  const seenUids = new Set<string>();
  for (const entry of candidate.items) {
    if (!entry || typeof entry !== 'object') continue;
    const it = entry as Partial<ItemInstance>;
    if (typeof it.defId !== 'string' || typeof it.uid !== 'string') continue;
    if (seenUids.has(it.uid)) continue;
    const def = getItemDefinition(it.defId);
    if (!def) continue;
    const rarity = isValidRarity(it.rarity) ? it.rarity : def.defaultRarity;
    seenUids.add(it.uid);
    validItems.push({
      uid: it.uid,
      defId: def.id,
      rarity,
      permanent: true, // Saved collection entries are always permanent unlocks
      obtainedAt: typeof it.obtainedAt === 'number' ? it.obtainedAt : Date.now(),
      // Recompute modifiers from centralized catalog so stale/tampered saves never break balance
      modifiers: computeScaledModifiers(def, rarity),
    });
  }

  // Ensure starter weapon and armor always exist
  if (!validItems.some((it) => getItemDefinition(it.defId)?.category === 'weapon')) {
    validItems.unshift(createItemInstance('weapon_sword_exiled', 'common', true, 'starter_sword_exiled')!);
  }
  if (!validItems.some((it) => getItemDefinition(it.defId)?.category === 'armor')) {
    validItems.push(createItemInstance('armor_pilgrim', 'common', true, 'starter_armor_pilgrim')!);
  }

  const byUid = new Map(validItems.map((it) => [it.uid, it]));
  const rawLoadout = (candidate.loadout ?? {}) as Partial<EquipmentLoadout>;

  const validSlot = (uid: unknown, category: ItemCategory): string | null => {
    if (typeof uid !== 'string') return null;
    const found = byUid.get(uid);
    if (!found) return null;
    const def = getItemDefinition(found.defId);
    return def && def.category === category ? uid : null;
  };

  let weaponUid = validSlot(rawLoadout.weapon, 'weapon');
  if (!weaponUid) {
    weaponUid = validItems.find((it) => getItemDefinition(it.defId)?.category === 'weapon')?.uid ?? null;
  }
  let armorUid = validSlot(rawLoadout.armor, 'armor');
  if (!armorUid) {
    armorUid = validItems.find((it) => getItemDefinition(it.defId)?.category === 'armor')?.uid ?? null;
  }

  const usedRelicDefs = new Set<string>();
  const usedRelicUids = new Set<string>();
  const cleanRelic = (uid: unknown): string | null => {
    const valid = validSlot(uid, 'relic');
    if (!valid || usedRelicUids.has(valid)) return null;
    const defId = byUid.get(valid)!.defId;
    if (usedRelicDefs.has(defId)) return null;
    usedRelicUids.add(valid);
    usedRelicDefs.add(defId);
    return valid;
  };

  return {
    items: validItems,
    loadout: {
      weapon: weaponUid,
      armor: armorUid,
      relic1: cleanRelic(rawLoadout.relic1),
      relic2: cleanRelic(rawLoadout.relic2),
      relic3: cleanRelic(rawLoadout.relic3),
    },
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
