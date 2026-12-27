import { PlayerStats, UpgradeId, UpgradeOption } from './types';
import { applyUpgradeToStats } from './rules';

interface UpgradeBlueprint {
  id: UpgradeId;
  title: string;
  shortTag: string;
  description: string;
  effectText: string;
  accent: string;
  repeatable: boolean;
  isHeal?: boolean;
}

const UPGRADE_CATALOG: UpgradeBlueprint[] = [
  {
    id: 'damage',
    title: 'Filo de Ceniza',
    shortTag: 'Ataque',
    description: 'Templa el acero con brasas y aumenta el daño de cada tajo.',
    effectText: '+20% daño +4 plano',
    accent: '#C66B38',
    repeatable: true,
  },
  {
    id: 'attackSpeed',
    title: 'Cadencia del Desterrado',
    shortTag: 'Velocidad',
    description: 'Encadena golpes de espada más veloces contra la horda.',
    effectText: '+16% vel. de ataque',
    accent: '#B09A69',
    repeatable: true,
  },
  {
    id: 'maxHp',
    title: 'Vigor del Juramento',
    shortTag: 'Salud',
    description: 'Refuerza tu resistencia máxima y sana parte de las heridas.',
    effectText: '+25 salud máxima',
    accent: '#9E344D',
    repeatable: true,
  },
  {
    id: 'dashCooldown',
    title: 'Paso Espectral',
    shortTag: 'Esquiva',
    description: 'Acorta la espera entre esquivas para cruzar entre golpes.',
    effectText: '-20% enfriamiento',
    accent: '#639C9A',
    repeatable: true,
  },
  {
    id: 'pickupRadius',
    title: 'Imán de Almas',
    shortTag: 'Esencia',
    description: 'Atrae fragmentos de alma caídos desde una distancia mayor.',
    effectText: '+46 radio de recogida',
    accent: '#8CC4C2',
    repeatable: true,
  },
  {
    id: 'heal',
    title: 'Bálsamo de Musgo',
    shortTag: 'Curación',
    description: 'Restaura de inmediato una parte de tu salud total.',
    effectText: 'Recupera +40% de HP',
    accent: '#596747',
    repeatable: true,
    isHeal: true,
  },
];

export function rollUpgradeChoices(
  stats: PlayerStats,
  count = 3,
  rng: () => number = Math.random
): UpgradeOption[] {
  // Don't offer pure heal if player is already nearly full HP (>92%)
  const needsHeal = stats.hp < stats.maxHp * 0.92;
  const pool = UPGRADE_CATALOG.filter((item) => {
    if (item.id === 'heal' && !needsHeal) return false;
    if (item.id === 'attackSpeed' && stats.attackSpeed >= 2.55) return false;
    if (item.id === 'dashCooldown' && stats.dashCooldownMs <= 530) return false;
    if (item.id === 'pickupRadius' && stats.pickupRadius >= 315) return false;
    return true;
  });

  const mutable = [...pool];
  const chosen: UpgradeOption[] = [];

  while (chosen.length < count && mutable.length > 0) {
    // Slightly boost heal weight when low HP (<55%)
    const weights = mutable.map((u) => {
      if (u.id === 'heal' && stats.hp < stats.maxHp * 0.55) return 1.8;
      return 1.0;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = rng() * totalW;
    let idx = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    const picked = mutable.splice(idx, 1)[0];
    chosen.push({
      ...picked,
      currentStacks: stats.upgrades[picked.id] ?? 0,
    });
  }

  // Safety fill if somehow fewer than 3 remain
  while (chosen.length < count && UPGRADE_CATALOG.length > 0) {
    const fallback = UPGRADE_CATALOG[chosen.length % UPGRADE_CATALOG.length];
    if (!chosen.some((c) => c.id === fallback.id)) {
      chosen.push({ ...fallback, currentStacks: stats.upgrades[fallback.id] ?? 0 });
    } else {
      break;
    }
  }

  return chosen;
}

export { applyUpgradeToStats };
