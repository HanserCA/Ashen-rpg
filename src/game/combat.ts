import { LIMITS } from './config';
import { isPointInMeleeArc } from './rules';

export interface TargetCandidate {
  id: number;
  x: number;
  y: number;
  radius: number;
  alive: boolean;
}

/**
 * Selects the nearest living enemy inside auto-aim range for touch/mobile controls.
 */
export function findNearestAutoAimAngle(
  originX: number,
  originY: number,
  candidates: TargetCandidate[],
  maxRange: number,
  fallbackAngle: number
): number {
  let bestDist = maxRange;
  let bestAngle: number | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c.alive) continue;
    const dx = c.x - originX;
    const dy = c.y - originY;
    const dist = Math.hypot(dx, dy) - c.radius;
    if (dist <= bestDist) {
      bestDist = dist;
      bestAngle = Math.atan2(dy, dx);
    }
  }

  return bestAngle !== null ? bestAngle : fallbackAngle;
}

export function getMeleeHits(
  originX: number,
  originY: number,
  aimAngleRad: number,
  arcWidthRad: number,
  range: number,
  candidates: TargetCandidate[]
): number[] {
  const hits: number[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c.alive) continue;
    if (
      isPointInMeleeArc(
        originX,
        originY,
        aimAngleRad,
        arcWidthRad,
        range,
        c.x,
        c.y,
        c.radius
      )
    ) {
      hits.push(c.id);
    }
  }
  return hits;
}

/**
 * Token pool to prevent every enemy in a wave from winding up simultaneously.
 */
export class AttackTokenPool {
  private activeOwners = new Set<number>();
  private readonly maxTokens: number;

  constructor(maxTokens: number = LIMITS.maxAttackTokens) {
    this.maxTokens = maxTokens;
  }

  request(ownerId: number): boolean {
    if (this.activeOwners.has(ownerId)) return true;
    if (this.activeOwners.size >= this.maxTokens) return false;
    this.activeOwners.add(ownerId);
    return true;
  }

  release(ownerId: number): void {
    this.activeOwners.delete(ownerId);
  }

  clear(): void {
    this.activeOwners.clear();
  }

  get activeCount(): number {
    return this.activeOwners.size;
  }
}

export function computeKnockbackVector(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  strength: number,
  resistance = 0
): { vx: number; vy: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  const factor = Math.max(0.1, 1 - resistance);
  return {
    vx: (dx / len) * strength * factor,
    vy: (dy / len) * strength * factor,
  };
}
