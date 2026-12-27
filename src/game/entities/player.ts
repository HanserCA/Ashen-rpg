import Phaser from 'phaser';
import { ARENA, PALETTE, PLAYER_BASE } from '../config';
import { ComputedEquipmentBonuses, PlayerStats, UpgradeId } from '../types';
import {
  addExperience,
  computeDamageAfterInvuln,
  createInitialPlayerStats,
  getAttackCooldownMs,
} from '../rules';
import {
  computeEffectivePlayerStats,
  computeEquipmentBonuses,
  computeMitigatedDamage,
  createStarterInventory,
} from '../items';

export class PlayerEntity {
  readonly sprite: Phaser.Physics.Arcade.Image;
  readonly shadow: Phaser.GameObjects.Image;
  readonly slashSprite: Phaser.GameObjects.Image;
  readonly aimMarker: Phaser.GameObjects.Graphics;

  stats: PlayerStats;
  equipmentBonuses: ComputedEquipmentBonuses;
  facingAngle = 0;
  facingRight = true;

  private dashRemainingMs = 0;
  private dashCooldownLeftMs = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private attackCooldownLeftMs = 0;
  private slashAnimLeftMs = 0;
  private slashAnimTotalMs = 170;
  private invulnLeftMs = 0;
  private hitFlashLeftMs = 0;
  private gaitDist = 0;
  private slashFlip = 1;
  private ghostTimerMs = 0;
  private baseScale = 0.44;
  private squashX = 1;
  private squashY = 1;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.equipmentBonuses = computeEquipmentBonuses(createStarterInventory());
    this.stats = computeEffectivePlayerStats(
      createInitialPlayerStats().upgrades,
      this.equipmentBonuses
    );

    this.shadow = scene.add.image(x, y + 26, 'shadow_blob').setScale(0.68, 0.62).setDepth(5);

    const tex = scene.textures.exists('sprite_exiled') ? 'sprite_exiled' : 'hero_fallback';
    this.sprite = scene.physics.add.image(x, y, tex);
    this.sprite.setDepth(12);
    this.fitScale(tex, 88);
    this.sprite.setCircle(PLAYER_BASE.bodyRadius / this.baseScale);
    this.refreshBodyOffset();
    this.sprite.setCollideWorldBounds(true);

    this.aimMarker = scene.add.graphics().setDepth(7);

    this.slashSprite = scene.add.image(x, y, 'slash_arc');
    this.slashSprite.setOrigin(0.14, 0.5);
    this.slashSprite.setVisible(false);
    this.slashSprite.setDepth(15);
    this.slashSprite.setBlendMode(Phaser.BlendModes.ADD);
  }

  private fitScale(texKey: string, targetHeight: number): void {
    const tex = this.sprite.scene.textures.get(texKey).getSourceImage() as { width: number; height: number };
    if (tex && tex.height > 0) {
      this.baseScale = targetHeight / tex.height;
    } else {
      this.baseScale = 0.45;
    }
    this.sprite.setScale(this.baseScale);
  }

  private refreshBodyOffset(): void {
    const r = PLAYER_BASE.bodyRadius / this.baseScale;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setCircle(r, this.sprite.width * 0.5 - r, this.sprite.height * 0.66 - r);
  }

  /**
   * Recomputes player stats cleanly from PLAYER_BASE + current upgrades + bonuses.
   * Safe to call repeatedly when equipping/unequipping gear mid-run or in title menu.
   */
  setEquipmentBonuses(bonuses: ComputedEquipmentBonuses, adjustHpByDelta = true): void {
    const prevMaxHp = this.stats.maxHp;
    const prevHp = this.stats.hp;
    this.equipmentBonuses = bonuses;
    const next = computeEffectivePlayerStats(this.stats.upgrades, bonuses, {
      hp: prevHp,
      xp: this.stats.xp,
      xpToNext: this.stats.xpToNext,
      level: this.stats.level,
      preserveHpRatio: true,
    });
    if (adjustHpByDelta) {
      const deltaMax = next.maxHp - prevMaxHp;
      if (deltaMax > 0) {
        next.hp = Math.min(next.maxHp, prevHp + deltaMax);
      } else {
        next.hp = Math.max(1, Math.min(next.maxHp, prevHp));
      }
    }
    this.stats = next;
  }

  reset(bonusesOverride?: ComputedEquipmentBonuses): void {
    if (bonusesOverride) {
      this.equipmentBonuses = bonusesOverride;
    }
    this.stats = computeEffectivePlayerStats(
      createInitialPlayerStats().upgrades,
      this.equipmentBonuses
    );
    this.sprite.setPosition(ARENA.spawnX, ARENA.spawnY);
    this.sprite.setVelocity(0, 0);
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.facingAngle = 0;
    this.facingRight = true;
    this.sprite.setFlipX(false);
    this.dashRemainingMs = 0;
    this.dashCooldownLeftMs = 0;
    this.attackCooldownLeftMs = 0;
    this.slashAnimLeftMs = 0;
    this.invulnLeftMs = 0;
    this.hitFlashLeftMs = 0;
    this.gaitDist = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.slashSprite.setVisible(false);
    this.shadow.setPosition(ARENA.spawnX, ARENA.spawnY + 26);
  }

  setPosition(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    this.sprite.setVelocity(0, 0);
    this.shadow.setPosition(x, y + 26);
    this.slashSprite.setPosition(x, y);
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  get isDashing(): boolean {
    return this.dashRemainingMs > 0;
  }

  get isInvulnerable(): boolean {
    return this.invulnLeftMs > 0 || this.dashRemainingMs > 0;
  }

  get dashCooldownRatio(): number {
    if (this.stats.dashCooldownMs <= 0) return 0;
    return Math.max(0, Math.min(1, this.dashCooldownLeftMs / this.stats.dashCooldownMs));
  }

  get dashReady(): boolean {
    return this.dashCooldownLeftMs <= 0 && this.dashRemainingMs <= 0;
  }

  get canAttack(): boolean {
    return this.attackCooldownLeftMs <= 0;
  }

  update(
    dtMs: number,
    moveX: number,
    moveY: number,
    aimAngle: number,
    spawnGhost: (x: number, y: number, flipX: boolean, scale: number) => void
  ): void {
    const dtSec = dtMs / 1000;
    this.dashCooldownLeftMs = Math.max(0, this.dashCooldownLeftMs - dtMs);
    this.attackCooldownLeftMs = Math.max(0, this.attackCooldownLeftMs - dtMs);
    this.invulnLeftMs = Math.max(0, this.invulnLeftMs - dtMs);
    this.hitFlashLeftMs = Math.max(0, this.hitFlashLeftMs - dtMs);

    const len = Math.hypot(moveX, moveY);
    const nx = len > 0.01 ? moveX / Math.max(1, len) : 0;
    const ny = len > 0.01 ? moveY / Math.max(1, len) : 0;

    if (this.dashRemainingMs > 0) {
      this.dashRemainingMs = Math.max(0, this.dashRemainingMs - dtMs);
      this.sprite.setVelocity(
        this.dashDirX * this.stats.dashSpeed,
        this.dashDirY * this.stats.dashSpeed
      );
      this.ghostTimerMs -= dtMs;
      if (this.ghostTimerMs <= 0) {
        this.ghostTimerMs = 36;
        spawnGhost(this.sprite.x, this.sprite.y, this.sprite.flipX, this.baseScale);
      }
      this.sprite.setAlpha(0.76);
    } else {
      const targetVx = nx * this.stats.moveSpeed;
      const targetVy = ny * this.stats.moveSpeed;
      const body = this.sprite.body as Phaser.Physics.Arcade.Body;
      const blend = Math.min(1, dtSec * 16);
      body.setVelocity(
        Phaser.Math.Linear(body.velocity.x, targetVx, blend),
        Phaser.Math.Linear(body.velocity.y, targetVy, blend)
      );
      this.sprite.setAlpha(this.invulnLeftMs > 0 && Math.floor(this.invulnLeftMs / 55) % 2 === 0 ? 0.55 : 1);
    }

    this.facingAngle = aimAngle;
    const wantsRight = Math.cos(aimAngle) >= -0.05;
    if (wantsRight !== this.facingRight) {
      this.facingRight = wantsRight;
      this.sprite.setFlipX(!this.facingRight);
    }

    const speedNow = Math.hypot(
      (this.sprite.body as Phaser.Physics.Arcade.Body).velocity.x,
      (this.sprite.body as Phaser.Physics.Arcade.Body).velocity.y
    );
    if (speedNow > 20 && this.dashRemainingMs <= 0) {
      this.gaitDist += speedNow * dtSec;
    }
    const bob = speedNow > 20 && this.dashRemainingMs <= 0 ? Math.sin(this.gaitDist * 0.09) * 3.2 : 0;
    const tilt = speedNow > 20 && this.dashRemainingMs <= 0 ? Math.cos(this.gaitDist * 0.09) * 0.055 : 0;

    const damp = Math.min(1, dtSec * 14);
    this.squashX = Phaser.Math.Linear(this.squashX, 1, damp);
    this.squashY = Phaser.Math.Linear(this.squashY, 1, damp);

    this.sprite.setScale(this.baseScale * this.squashX, this.baseScale * this.squashY);
    this.sprite.setRotation(tilt);

    if (this.hitFlashLeftMs > 0) {
      this.sprite.setTintFill(0xffffff);
    } else if (this.dashRemainingMs > 0) {
      this.sprite.setTint(PALETTE.spectralBrightHex);
    } else {
      this.sprite.clearTint();
    }

    this.shadow.setPosition(this.sprite.x, this.sprite.y + 30 - bob * 0.4);
    this.sprite.setDepth(10 + this.sprite.y * 0.01);

    // Weapon-distinct slash arc visuals
    if (this.slashAnimLeftMs > 0) {
      this.slashAnimLeftMs = Math.max(0, this.slashAnimLeftMs - dtMs);
      const t = 1 - this.slashAnimLeftMs / this.slashAnimTotalMs;
      const dist = this.stats.weaponStyle === 'dagger' ? 18 + t * 20 : this.stats.weaponStyle === 'axe' ? 12 + t * 18 : 14 + t * 18;
      this.slashSprite.setPosition(
        this.sprite.x + Math.cos(this.facingAngle) * dist,
        this.sprite.y + Math.sin(this.facingAngle) * dist
      );
      this.slashSprite.setRotation(this.facingAngle);
      this.slashSprite.setFlipY(this.slashFlip < 0);

      if (this.stats.weaponStyle === 'axe') {
        this.slashSprite.setTint(PALETTE.emberBrightHex);
        const s = (this.stats.attackRange / 96) * (0.96 + t * 0.25);
        this.slashSprite.setScale(s, s * 1.15);
      } else if (this.stats.weaponStyle === 'dagger') {
        this.slashSprite.setTint(PALETTE.spectralBrightHex);
        const s = (this.stats.attackRange / 96) * (0.86 + t * 0.22);
        this.slashSprite.setScale(s * 1.15, s * 0.62);
      } else {
        this.slashSprite.clearTint();
        const s = (this.stats.attackRange / 108) * (0.88 + t * 0.22);
        this.slashSprite.setScale(s, s * (0.95 - t * 0.1));
      }

      this.slashSprite.setAlpha(Math.max(0, 1 - t * t));
      this.slashSprite.setVisible(true);
    } else {
      this.slashSprite.setVisible(false);
    }

    // Subtle ground aim arc indicator reflecting weapon arc width
    this.aimMarker.clear();
    const rx = this.sprite.x;
    const ry = this.sprite.y + 10;
    const halfArc = this.stats.weaponStyle === 'axe' ? 0.72 : this.stats.weaponStyle === 'dagger' ? 0.4 : 0.55;
    const markerColor =
      this.stats.weaponStyle === 'axe'
        ? PALETTE.emberHex
        : this.stats.weaponStyle === 'dagger'
        ? PALETTE.spectralBrightHex
        : PALETTE.goldHex;
    this.aimMarker.lineStyle(2, markerColor, 0.34);
    this.aimMarker.beginPath();
    this.aimMarker.arc(rx, ry, 34, this.facingAngle - halfArc, this.facingAngle + halfArc, false);
    this.aimMarker.strokePath();
  }

  tryStartDash(moveX: number, moveY: number): boolean {
    if (!this.dashReady) return false;
    const len = Math.hypot(moveX, moveY);
    if (len > 0.1) {
      this.dashDirX = moveX / len;
      this.dashDirY = moveY / len;
    } else {
      this.dashDirX = Math.cos(this.facingAngle);
      this.dashDirY = Math.sin(this.facingAngle);
    }
    this.dashRemainingMs = this.stats.dashDurationMs;
    this.dashCooldownLeftMs = this.stats.dashCooldownMs;
    this.ghostTimerMs = 0;
    this.squashX = 1.24;
    this.squashY = 0.82;
    return true;
  }

  triggerAttack(angle: number): boolean {
    if (!this.canAttack) return false;
    this.facingAngle = angle;
    this.attackCooldownLeftMs = getAttackCooldownMs(this.stats.attackSpeed);
    this.slashAnimTotalMs =
      this.stats.weaponStyle === 'axe' ? 235 : this.stats.weaponStyle === 'dagger' ? 115 : 170;
    this.slashAnimLeftMs = this.slashAnimTotalMs;
    this.slashFlip *= -1;
    this.squashX = this.stats.weaponStyle === 'axe' ? 1.22 : 1.13;
    this.squashY = this.stats.weaponStyle === 'axe' ? 0.82 : 0.9;
    const lunge = this.stats.weaponStyle === 'axe' ? 130 : this.stats.weaponStyle === 'dagger' ? 115 : 95;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.velocity.x += Math.cos(angle) * lunge;
    body.velocity.y += Math.sin(angle) * lunge;
    return true;
  }

  takeDamage(amount: number, fromX: number, fromY: number): { applied: number; died: boolean } {
    const mitigated = this.isInvulnerable ? 0 : computeMitigatedDamage(amount, this.stats.defense);
    const res = computeDamageAfterInvuln(this.stats.hp, mitigated, this.isInvulnerable);
    if (res.applied <= 0) return { applied: 0, died: false };
    this.stats.hp = res.nextHp;
    this.invulnLeftMs = PLAYER_BASE.invulnAfterHitMs;
    this.hitFlashLeftMs = 80;
    this.squashX = 0.84;
    this.squashY = 1.18;

    const dx = this.sprite.x - fromX;
    const dy = this.sprite.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity((dx / len) * 240, (dy / len) * 240);

    return { applied: res.applied, died: res.died };
  }

  gainXp(amount: number): number {
    const scaled = Math.max(1, Math.round(amount * this.stats.soulGainMult));
    const res = addExperience(this.stats.xp, this.stats.xpToNext, this.stats.level, scaled);
    this.stats.xp = res.xp;
    this.stats.xpToNext = res.xpToNext;
    this.stats.level = res.level;
    return res.levelsGained;
  }

  heal(amount: number): number {
    const before = this.stats.hp;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + Math.round(amount));
    return this.stats.hp - before;
  }

  applyUpgrade(id: UpgradeId): void {
    const prevMaxHp = this.stats.maxHp;
    let nextHp = this.stats.hp;
    const upgrades = { ...this.stats.upgrades, [id]: this.stats.upgrades[id] + 1 };

    const recomputed = computeEffectivePlayerStats(upgrades, this.equipmentBonuses, {
      hp: nextHp,
      xp: this.stats.xp,
      xpToNext: this.stats.xpToNext,
      level: this.stats.level,
    });

    if (id === 'maxHp') {
      const gained = recomputed.maxHp - prevMaxHp;
      nextHp = Math.min(recomputed.maxHp, nextHp + Math.max(0, gained));
    } else if (id === 'heal') {
      nextHp = Math.min(recomputed.maxHp, nextHp + Math.round(recomputed.maxHp * 0.4));
    } else {
      nextHp = Math.min(recomputed.maxHp, nextHp);
    }

    recomputed.hp = nextHp;
    this.stats = recomputed;
  }
}
