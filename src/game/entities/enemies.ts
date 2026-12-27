import Phaser from 'phaser';
import { ENEMY_BASE, PALETTE } from '../config';
import { EnemyKind, WaveConfig } from '../types';
import { AttackTokenPool, computeKnockbackVector } from '../combat';

let nextEnemyId = 1;

export interface EnemyUnit {
  id: number;
  kind: EnemyKind;
  alive: boolean;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  knockbackRes: number;
  sprite: Phaser.Physics.Arcade.Image;
  shadow: Phaser.GameObjects.Image;
  hpBarBg: Phaser.GameObjects.Graphics;
  telegraph: Phaser.GameObjects.Graphics;
  larvaSegments: Phaser.GameObjects.Image[];
  baseScale: number;

  aiState: 'chase' | 'windup' | 'recover' | 'dying';
  stateTimerMs: number;
  cooldownMs: number;
  hitFlashMs: number;
  dyingMs: number;
  weaveSeed: number;
  knockVx: number;
  knockVy: number;
  aimAngle: number;
  hasHitPlayerThisSwing: boolean;
}

export class EnemyManager {
  readonly units: EnemyUnit[] = [];
  private readonly scene: Phaser.Scene;
  private readonly tokenPool: AttackTokenPool;

  constructor(scene: Phaser.Scene, tokenPool: AttackTokenPool) {
    this.scene = scene;
    this.tokenPool = tokenPool;
  }

  get aliveCount(): number {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].alive) n++;
    }
    return n;
  }

  clear(): void {
    for (const u of this.units) {
      this.tokenPool.release(u.id);
      u.sprite.destroy();
      u.shadow.destroy();
      u.hpBarBg.destroy();
      u.telegraph.destroy();
      u.larvaSegments.forEach((s) => s.destroy());
    }
    this.units.length = 0;
  }

  spawn(kind: EnemyKind, x: number, y: number, wave: WaveConfig): EnemyUnit {
    const cfg = ENEMY_BASE[kind];
    const id = nextEnemyId++;

    const hasLarvaArt = this.scene.textures.exists('sprite_larva');
    const texKey =
      kind === 'hollow'
        ? this.scene.textures.exists('sprite_hollow')
          ? 'sprite_hollow'
          : 'hollow_fallback'
        : kind === 'wraith'
        ? this.scene.textures.exists('sprite_wraith')
          ? 'sprite_wraith'
          : 'wraith_fallback'
        : hasLarvaArt
        ? 'sprite_larva'
        : 'larva_head';

    const shadow = this.scene.add
      .image(x, y + (kind === 'larva' ? 8 : 28), 'shadow_blob')
      .setScale(kind === 'larva' ? (hasLarvaArt ? 0.5 : 0.36) : 0.62, kind === 'larva' ? (hasLarvaArt ? 0.34 : 0.32) : 0.56)
      .setDepth(4)
      .setAlpha(0);

    const sprite = this.scene.physics.add.image(x, y, texKey);
    sprite.setCollideWorldBounds(true);

    const targetHeight = kind === 'hollow' ? 78 : kind === 'wraith' ? 82 : hasLarvaArt ? 46 : 34;
    const src = this.scene.textures.get(texKey).getSourceImage() as { width: number; height: number };
    const baseScale = src && src.height > 0 ? targetHeight / src.height : 0.42;
    sprite.setScale(baseScale);
    sprite.setDepth(10 + y * 0.01);

    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const r = cfg.radius / baseScale;
    body.setCircle(r, sprite.width * 0.5 - r, sprite.height * (kind === 'larva' ? (hasLarvaArt ? 0.56 : 0.5) : 0.64) - r);

    const hpBarBg = this.scene.add.graphics().setDepth(35);
    const telegraph = this.scene.add.graphics().setDepth(6);

    const larvaSegments: Phaser.GameObjects.Image[] = [];
    if (kind === 'larva' && !hasLarvaArt) {
      for (let i = 0; i < 3; i++) {
        const seg = this.scene.add.image(x, y, 'larva_seg');
        seg.setScale(0.76 - i * 0.14);
        seg.setDepth(8 - i * 0.1);
        larvaSegments.push(seg);
      }
    }

    const hp = Math.round(cfg.hp * wave.hpScale);
    const unit: EnemyUnit = {
      id,
      kind,
      alive: true,
      hp,
      maxHp: hp,
      speed: cfg.speed * wave.speedScale,
      damage: Math.round(cfg.damage * wave.damageScale),
      radius: cfg.radius,
      xpValue: cfg.xp,
      knockbackRes: cfg.knockbackRes,
      sprite,
      shadow,
      hpBarBg,
      telegraph,
      larvaSegments,
      baseScale,
      aiState: 'chase',
      stateTimerMs: 0,
      cooldownMs: 350 + Math.random() * 450,
      hitFlashMs: 0,
      dyingMs: 0,
      weaveSeed: Math.random() * Math.PI * 2,
      knockVx: 0,
      knockVy: 0,
      aimAngle: 0,
      hasHitPlayerThisSwing: false,
    };

    // Subtle spawn pop-in
    sprite.setAlpha(0);
    this.scene.tweens.add({
      targets: [sprite, shadow, ...larvaSegments],
      alpha: 1,
      duration: 240,
      ease: 'Quad.easeOut',
    });

    this.units.push(unit);
    return unit;
  }

  damageUnit(
    unit: EnemyUnit,
    amount: number,
    fromX: number,
    fromY: number,
    knockStrength: number
  ): { killed: boolean } {
    if (!unit.alive) return { killed: false };
    unit.hp -= amount;
    unit.hitFlashMs = 75;
    const kv = computeKnockbackVector(fromX, fromY, unit.sprite.x, unit.sprite.y, knockStrength, unit.knockbackRes);
    unit.knockVx = kv.vx;
    unit.knockVy = kv.vy;

    if (unit.hp <= 0) {
      unit.hp = 0;
      unit.alive = false;
      unit.aiState = 'dying';
      unit.dyingMs = 280;
      unit.telegraph.clear();
      unit.hpBarBg.clear();
      this.tokenPool.release(unit.id);
      const body = unit.sprite.body as Phaser.Physics.Arcade.Body;
      body.enable = false;
      return { killed: true };
    }
    return { killed: false };
  }

  updateAll(
    dtMs: number,
    timeSec: number,
    playerX: number,
    playerY: number,
    callbacks: {
      onMeleeHitPlayer: (damage: number, fromX: number, fromY: number) => void;
      onFireWraithOrb: (x: number, y: number, angle: number, speed: number, damage: number) => void;
      onDeathFinished: (unit: EnemyUnit) => void;
      onTelegraphAudio: (kind: EnemyKind) => void;
    }
  ): void {
    const dtSec = dtMs / 1000;

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];

      if (u.aiState === 'dying') {
        u.dyingMs -= dtMs;
        const dxStep = u.knockVx * dtSec * 0.5;
        const dyStep = u.knockVy * dtSec * 0.5;
        u.sprite.x += dxStep;
        u.sprite.y += dyStep;
        u.knockVx *= Math.max(0, 1 - dtSec * 8);
        u.knockVy *= Math.max(0, 1 - dtSec * 8);
        const t = Math.max(0, u.dyingMs / 280);
        u.sprite.setAlpha(t);
        u.sprite.setScale(u.baseScale * (0.7 + t * 0.3), u.baseScale * (0.6 + t * 0.4));
        u.sprite.setRotation((1 - t) * (u.kind === 'wraith' ? 0.15 : 0.6));
        u.sprite.setTintFill(u.kind === 'wraith' ? PALETTE.spectralBrightHex : 0xffffff);
        u.shadow.setPosition(u.sprite.x, u.sprite.y + (u.kind === 'larva' ? 8 : 28));
        u.shadow.setAlpha(t * 0.6);
        u.larvaSegments.forEach((seg) => {
          seg.x += dxStep * 0.85;
          seg.y += dyStep * 0.85;
          seg.setAlpha(t);
        });
        if (u.dyingMs <= 0) {
          callbacks.onDeathFinished(u);
          u.sprite.destroy();
          u.shadow.destroy();
          u.hpBarBg.destroy();
          u.telegraph.destroy();
          u.larvaSegments.forEach((s) => s.destroy());
          this.units.splice(i, 1);
        }
        continue;
      }

      u.hitFlashMs = Math.max(0, u.hitFlashMs - dtMs);
      u.cooldownMs = Math.max(0, u.cooldownMs - dtMs);

      const dx = playerX - u.sprite.x;
      const dy = playerY - u.sprite.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      u.aimAngle = Math.atan2(dy, dx);

      // Decay knockback velocity smoothly
      u.knockVx *= Math.max(0, 1 - dtSec * 10);
      u.knockVy *= Math.max(0, 1 - dtSec * 10);

      let vx = 0;
      let vy = 0;
      u.telegraph.clear();

      if (u.kind === 'hollow') {
        const cfg = ENEMY_BASE.hollow;
        if (u.aiState === 'chase') {
          vx = dirX * u.speed;
          vy = dirY * u.speed;
          if (dist < cfg.attackRange + 16 && u.cooldownMs <= 0 && this.tokenPool.request(u.id)) {
            u.aiState = 'windup';
            u.stateTimerMs = cfg.windupMs;
            u.hasHitPlayerThisSwing = false;
            callbacks.onTelegraphAudio('hollow');
          }
        } else if (u.aiState === 'windup') {
          u.stateTimerMs -= dtMs;
          const progress = 1 - Math.max(0, u.stateTimerMs / cfg.windupMs);
          // Visible crimson ground lunge telegraph
          u.telegraph.lineStyle(2, PALETTE.crimsonBrightHex, 0.4 + progress * 0.5);
          u.telegraph.fillStyle(PALETTE.crimsonHex, 0.14 + progress * 0.25);
          u.telegraph.beginPath();
          u.telegraph.arc(u.sprite.x, u.sprite.y + 8, cfg.attackRange * (0.65 + progress * 0.35), 0, Math.PI * 2);
          u.telegraph.fillPath();
          u.telegraph.strokePath();

          if (u.stateTimerMs <= 0) {
            if (!u.hasHitPlayerThisSwing && dist <= cfg.attackRange + 24) {
              u.hasHitPlayerThisSwing = true;
              callbacks.onMeleeHitPlayer(u.damage, u.sprite.x, u.sprite.y);
            }
            u.aiState = 'recover';
            u.stateTimerMs = 260;
            u.cooldownMs = cfg.cooldownMs;
            this.tokenPool.release(u.id);
          }
        } else if (u.aiState === 'recover') {
          u.stateTimerMs -= dtMs;
          vx = dirX * u.speed * 0.25;
          vy = dirY * u.speed * 0.25;
          if (u.stateTimerMs <= 0) {
            u.aiState = 'chase';
          }
        }
        u.sprite.setFlipX(dx < -4);
      } else if (u.kind === 'larva') {
        const cfg = ENEMY_BASE.larva;
        // Fast erratic weaving swarmer
        const weave = Math.sin(timeSec * 8 + u.weaveSeed) * 0.65;
        const perpX = -dirY;
        const perpY = dirX;
        if (u.aiState === 'chase') {
          vx = (dirX + perpX * weave) * u.speed;
          vy = (dirY + perpY * weave) * u.speed;
          if (dist < cfg.attackRange + 14 && u.cooldownMs <= 0) {
            u.aiState = 'windup';
            u.stateTimerMs = cfg.windupMs;
            u.hasHitPlayerThisSwing = false;
          }
        } else if (u.aiState === 'windup') {
          u.stateTimerMs -= dtMs;
          // Quick ember coil telegraph
          u.telegraph.lineStyle(2, PALETTE.emberBrightHex, 0.75);
          u.telegraph.strokeCircle(u.sprite.x, u.sprite.y, 19);
          if (u.stateTimerMs <= 0) {
            u.knockVx = dirX * 260;
            u.knockVy = dirY * 260;
            if (!u.hasHitPlayerThisSwing && dist <= cfg.attackRange + 28) {
              u.hasHitPlayerThisSwing = true;
              callbacks.onMeleeHitPlayer(u.damage, u.sprite.x, u.sprite.y);
            }
            u.aiState = 'recover';
            u.stateTimerMs = 220;
            u.cooldownMs = cfg.cooldownMs;
          }
        } else {
          u.stateTimerMs -= dtMs;
          vx = dirX * u.speed * 0.35;
          vy = dirY * u.speed * 0.35;
          if (u.stateTimerMs <= 0) u.aiState = 'chase';
        }
        if (u.larvaSegments.length > 0) {
          u.sprite.setRotation(u.aimAngle);
          // Update trailing articulated carapace segments (frame-rate independent damping)
          const segDamp = 1 - Math.exp(-dtSec * 20);
          let prevX = u.sprite.x - Math.cos(u.aimAngle) * 14;
          let prevY = u.sprite.y - Math.sin(u.aimAngle) * 14;
          for (let s = 0; s < u.larvaSegments.length; s++) {
            const seg = u.larvaSegments[s];
            const slither = Math.sin(timeSec * 14 + u.weaveSeed - s * 1.1) * 4;
            const sx = prevX - Math.cos(u.aimAngle) * (10 + s * 2) + perpX * slither;
            const sy = prevY - Math.sin(u.aimAngle) * (10 + s * 2) + perpY * slither;
            seg.setPosition(
              Phaser.Math.Linear(seg.x, sx, segDamp),
              Phaser.Math.Linear(seg.y, sy, segDamp)
            );
            prevX = seg.x;
            prevY = seg.y;
          }
        } else {
          // Illustrated larva faces bottom-left; flip horizontally + organic crawl squash/tilt
          u.sprite.setFlipX(dx > 4);
          const crawlTilt = Math.sin(timeSec * 12 + u.weaveSeed) * 0.11;
          const stretch = 1 + Math.sin(timeSec * 14 + u.weaveSeed) * 0.06;
          u.sprite.setRotation(crawlTilt);
          u.sprite.setScale(u.baseScale * stretch, u.baseScale * (2 - stretch));
        }
      } else {
        // Espectro de Campana — kiting ranged bell caster
        const cfg = ENEMY_BASE.wraith;
        if (u.aiState === 'chase') {
          if (dist > cfg.preferredRange + 30) {
            vx = dirX * u.speed;
            vy = dirY * u.speed;
          } else if (dist < cfg.minRange) {
            vx = -dirX * u.speed * 0.9;
            vy = -dirY * u.speed * 0.9;
          } else {
            // Orbit smoothly around the player
            const orbitDir = u.id % 2 === 0 ? 1 : -1;
            vx = -dirY * orbitDir * u.speed * 0.68;
            vy = dirX * orbitDir * u.speed * 0.68;
          }

          if (dist <= 440 && u.cooldownMs <= 0 && this.tokenPool.request(u.id)) {
            u.aiState = 'windup';
            u.stateTimerMs = cfg.windupMs;
            callbacks.onTelegraphAudio('wraith');
          }
        } else if (u.aiState === 'windup') {
          u.stateTimerMs -= dtMs;
          const progress = 1 - Math.max(0, u.stateTimerMs / cfg.windupMs);
          // Teal bell toll charge ring + thin aim sight line
          u.telegraph.lineStyle(2, PALETTE.spectralBrightHex, 0.45 + progress * 0.5);
          u.telegraph.strokeCircle(u.sprite.x, u.sprite.y, 26 + (1 - progress) * 28);
          u.telegraph.lineStyle(1.5, PALETTE.spectralBrightHex, 0.22 + progress * 0.38);
          u.telegraph.beginPath();
          u.telegraph.moveTo(u.sprite.x, u.sprite.y);
          u.telegraph.lineTo(
            u.sprite.x + Math.cos(u.aimAngle) * Math.min(dist, 260),
            u.sprite.y + Math.sin(u.aimAngle) * Math.min(dist, 260)
          );
          u.telegraph.strokePath();

          if (u.stateTimerMs <= 0) {
            callbacks.onFireWraithOrb(
              u.sprite.x + Math.cos(u.aimAngle) * 22,
              u.sprite.y + Math.sin(u.aimAngle) * 22,
              u.aimAngle,
              cfg.projectileSpeed,
              u.damage
            );
            u.aiState = 'recover';
            u.stateTimerMs = 360;
            u.cooldownMs = cfg.cooldownMs;
            this.tokenPool.release(u.id);
          }
        } else {
          u.stateTimerMs -= dtMs;
          if (u.stateTimerMs <= 0) u.aiState = 'chase';
        }
        u.sprite.setFlipX(dx < -4);
      }

      // Lightweight soft separation steering prevents enemies from stacking into a single blob
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < this.units.length; j++) {
        if (i === j) continue;
        const other = this.units[j];
        if (!other.alive) continue;
        const sdx = u.sprite.x - other.sprite.x;
        const sdy = u.sprite.y - other.sprite.y;
        const minSep = u.radius + other.radius + 10;
        const dSq = sdx * sdx + sdy * sdy;
        if (dSq > 0.01 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) / minSep) * 135;
          sepX += (sdx / d) * push;
          sepY += (sdy / d) * push;
        }
      }

      const body = u.sprite.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(vx + u.knockVx + sepX, vy + u.knockVy + sepY);

      // Depth & hover bob
      const hover = u.kind === 'wraith' ? Math.sin(timeSec * 3.5 + u.weaveSeed) * 4.5 : 0;
      u.shadow.setPosition(u.sprite.x, u.sprite.y + (u.kind === 'larva' ? 8 : 28) - hover * 0.4);
      u.sprite.setDepth(10 + u.sprite.y * 0.01);

      if (u.hitFlashMs > 0) {
        u.sprite.setTintFill(0xffffff);
      } else if (u.aiState === 'windup') {
        u.sprite.setTint(u.kind === 'wraith' ? PALETTE.spectralBrightHex : PALETTE.emberBrightHex);
      } else {
        u.sprite.clearTint();
      }

      // Draw crisp small HP bar only when damaged
      u.hpBarBg.clear();
      if (u.hp < u.maxHp) {
        const bw = u.kind === 'larva' ? 28 : 42;
        const bh = 4;
        const bx = u.sprite.x - bw * 0.5;
        const by = u.sprite.y - (u.kind === 'larva' ? 24 : 48);
        const pct = Math.max(0, u.hp / u.maxHp);
        u.hpBarBg.fillStyle(0x100e13, 0.85);
        u.hpBarBg.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        u.hpBarBg.fillStyle(u.kind === 'wraith' ? PALETTE.spectralBrightHex : PALETTE.crimsonBrightHex, 1);
        u.hpBarBg.fillRect(bx, by, bw * pct, bh);
      }
    }
  }
}
