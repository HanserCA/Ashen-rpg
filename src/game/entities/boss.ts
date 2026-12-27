import Phaser from 'phaser';
import { ARENA, BOSS_CONFIG, PALETTE } from '../config';
import { getBossPhase, selectBossAttack } from '../rules';
import { BossSnapshot, RoomBounds } from '../types';

export class BossEntity {
  active = false;
  defeated = false;
  hp: number = BOSS_CONFIG.baseHp;
  maxHp: number = BOSS_CONFIG.baseHp;
  phase: 1 | 2 = 1;

  sprite: Phaser.Physics.Arcade.Image | null = null;
  shadow: Phaser.GameObjects.Image | null = null;
  halo: Phaser.GameObjects.Image | null = null;
  telegraph: Phaser.GameObjects.Graphics | null = null;

  private readonly scene: Phaser.Scene;
  private baseScale = 0.56;
  private state: 'idle' | 'windup_slam' | 'windup_volley' | 'recover' | 'dying' = 'idle';
  private lastAttack: 'slam' | 'volley' | null = null;
  private stateTimerMs = 0;
  private cooldownMs = 1700;
  private hitFlashMs = 0;
  private dyingMs = 0;
  private slamTargetX = 0;
  private slamTargetY = 0;
  private summonedP2 = false;
  private volleyAimAngle = 0;
  private attackLabel: string | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  get x(): number {
    return this.sprite?.x ?? 0;
  }

  get y(): number {
    return this.sprite?.y ?? 0;
  }

  spawn(x: number, y: number): void {
    this.destroy();
    this.active = true;
    this.defeated = false;
    this.hp = BOSS_CONFIG.baseHp;
    this.maxHp = BOSS_CONFIG.baseHp;
    this.phase = 1;
    this.state = 'idle';
    this.lastAttack = null;
    this.cooldownMs = 1500;
    this.hitFlashMs = 0;
    this.summonedP2 = false;
    this.attackLabel = null;

    const texKey = this.scene.textures.exists('sprite_sacristan') ? 'sprite_sacristan' : 'boss_fallback';
    this.halo = this.scene.add.image(x, y, 'glow_crimson').setScale(2.1).setAlpha(0.55).setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
    this.shadow = this.scene.add.image(x, y + 56, 'shadow_blob').setScale(1.45, 1.1).setDepth(5);
    this.telegraph = this.scene.add.graphics().setDepth(6);

    const sprite = this.scene.physics.add.image(x, y, texKey);
    sprite.setCollideWorldBounds(true);
    const src = this.scene.textures.get(texKey).getSourceImage() as { width: number; height: number };
    this.baseScale = src && src.height > 0 ? 156 / src.height : 0.56;
    sprite.setScale(this.baseScale);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const r = BOSS_CONFIG.radius / this.baseScale;
    body.setCircle(r, sprite.width * 0.5 - r, sprite.height * 0.65 - r);
    sprite.setDepth(14);
    sprite.setAlpha(0);
    this.sprite = sprite;

    this.scene.tweens.add({
      targets: sprite,
      alpha: 1,
      duration: 600,
      ease: 'Quad.easeOut',
    });
  }

  destroy(): void {
    this.sprite?.destroy();
    this.shadow?.destroy();
    this.halo?.destroy();
    this.telegraph?.destroy();
    this.sprite = null;
    this.shadow = null;
    this.halo = null;
    this.telegraph = null;
    this.active = false;
  }

  takeDamage(amount: number): { killed: boolean; enteredPhase2: boolean } {
    if (!this.active || this.state === 'dying') return { killed: false, enteredPhase2: false };
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashMs = 70;

    let enteredPhase2 = false;
    const nextPhase = getBossPhase(this.hp, this.maxHp);
    if (nextPhase === 2 && this.phase === 1) {
      this.phase = 2;
      enteredPhase2 = true;
    }

    if (this.hp <= 0) {
      this.state = 'dying';
      this.dyingMs = 900;
      this.attackLabel = null;
      this.telegraph?.clear();
      if (this.sprite?.body) (this.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
      return { killed: true, enteredPhase2 };
    }
    return { killed: false, enteredPhase2 };
  }

  getSnapshot(): BossSnapshot {
    return {
      active: this.active && this.state !== 'dying',
      name: BOSS_CONFIG.name,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      phase: this.phase,
      attackLabel: this.attackLabel,
    };
  }

  update(
    dtMs: number,
    timeSec: number,
    playerX: number,
    playerY: number,
    callbacks: {
      onSlamImpact: (x: number, y: number, radius: number, damage: number) => void;
      onFireVolley: (x: number, y: number, angles: number[], speed: number, damage: number) => void;
      onSummonPhase2: () => void;
      onBellTelegraph: () => void;
      onDefeated: (x: number, y: number) => void;
    },
    roomBounds?: RoomBounds
  ): void {
    const bMinX = roomBounds ? roomBounds.minX : ARENA.minX;
    const bMaxX = roomBounds ? roomBounds.maxX : ARENA.maxX;
    const bMinY = roomBounds ? roomBounds.minY : ARENA.minY;
    const bMaxY = roomBounds ? roomBounds.maxY : ARENA.maxY;
    if (!this.active || !this.sprite || !this.shadow || !this.halo || !this.telegraph) return;

    if (this.state === 'dying') {
      this.dyingMs -= dtMs;
      const t = Math.max(0, this.dyingMs / 900);
      this.sprite.setAlpha(t);
      this.sprite.setTintFill(0xffffff);
      this.sprite.setScale(this.baseScale * (1 + (1 - t) * 0.14));
      this.halo.setAlpha(t * 0.8);
      this.shadow.setAlpha(t * 0.6);
      if (this.dyingMs <= 0) {
        const x = this.sprite.x;
        const y = this.sprite.y;
        this.active = false;
        this.defeated = true;
        this.destroy();
        callbacks.onDefeated(x, y);
      }
      return;
    }

    if (this.phase === 2 && !this.summonedP2) {
      this.summonedP2 = true;
      callbacks.onSummonPhase2();
    }

    this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
    this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
    this.telegraph.clear();

    const dx = playerX - this.sprite.x;
    const dy = playerY - this.sprite.y;
    const dist = Math.hypot(dx, dy) || 1;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;

    let vx = 0;
    let vy = 0;

    if (this.state === 'idle') {
      this.attackLabel = null;
      const speed = BOSS_CONFIG.speed * (this.phase === 2 ? 1.24 : 1.0);
      vx = (dx / dist) * speed;
      vy = (dy / dist) * speed;
      this.sprite.setFlipX(dx < -10);

      if (this.cooldownMs <= 0) {
        const attack = selectBossAttack(this.lastAttack, this.phase, Math.random());
        this.lastAttack = attack;
        callbacks.onBellTelegraph();
        if (attack === 'slam') {
          this.state = 'windup_slam';
          this.stateTimerMs = BOSS_CONFIG.slamWindupMs * (this.phase === 2 ? 0.88 : 1.0);
          // Aim slightly toward player and keep telegraph strictly inside playable abbey bounds
          const lungeDist = Math.min(dist, 165);
          this.slamTargetX = Phaser.Math.Clamp(
            this.sprite.x + (dx / dist) * lungeDist,
            bMinX + 60,
            bMaxX - 60
          );
          this.slamTargetY = Phaser.Math.Clamp(
            this.sprite.y + (dy / dist) * lungeDist,
            bMinY + 60,
            bMaxY - 60
          );
          this.attackLabel = 'Golpe de Incensario';
        } else {
          this.state = 'windup_volley';
          this.stateTimerMs = BOSS_CONFIG.volleyWindupMs * (this.phase === 2 ? 0.86 : 1.0);
          this.volleyAimAngle = Math.atan2(dy, dx);
          this.attackLabel = 'Tañido Profano';
        }
      }
    } else if (this.state === 'windup_slam') {
      this.stateTimerMs -= dtMs;
      const total = BOSS_CONFIG.slamWindupMs * (this.phase === 2 ? 0.88 : 1.0);
      const progress = 1 - Math.max(0, this.stateTimerMs / total);
      // Creep menacingly toward slam marker
      vx = (this.slamTargetX - this.sprite.x) * 1.45;
      vy = (this.slamTargetY - this.sprite.y) * 1.45;

      // Ground ring telegraph expanding inside outer warning ring
      const r = BOSS_CONFIG.slamRadius * (this.phase === 2 ? 1.12 : 1.0);
      this.telegraph.fillStyle(PALETTE.crimsonHex, 0.14 + progress * 0.24);
      this.telegraph.fillCircle(this.slamTargetX, this.slamTargetY, r * progress);
      this.telegraph.lineStyle(3, PALETTE.emberBrightHex, 0.45 + progress * 0.55);
      this.telegraph.strokeCircle(this.slamTargetX, this.slamTargetY, r);
      this.telegraph.lineStyle(1.5, PALETTE.goldBrightHex, 0.5);
      this.telegraph.strokeCircle(this.slamTargetX, this.slamTargetY, r * progress);

      if (this.stateTimerMs <= 0) {
        callbacks.onSlamImpact(this.slamTargetX, this.slamTargetY, r, BOSS_CONFIG.slamDamage);
        this.state = 'recover';
        this.stateTimerMs = 520;
        this.cooldownMs = this.phase === 2 ? BOSS_CONFIG.attackCooldownP2Ms : BOSS_CONFIG.attackCooldownP1Ms;
      }
    } else if (this.state === 'windup_volley') {
      this.stateTimerMs -= dtMs;
      const total = BOSS_CONFIG.volleyWindupMs * (this.phase === 2 ? 0.86 : 1.0);
      const progress = 1 - Math.max(0, this.stateTimerMs / total);
      const count = this.phase === 2 ? BOSS_CONFIG.volleyCountP2 : BOSS_CONFIG.volleyCountP1;
      const spread = this.phase === 2 ? Math.PI * 1.45 : Math.PI * 0.95;

      // Sight-line fan telegraph
      this.telegraph.lineStyle(2, PALETTE.emberBrightHex, 0.22 + progress * 0.55);
      for (let i = 0; i < count; i++) {
        const a = this.volleyAimAngle - spread * 0.5 + (spread * i) / Math.max(1, count - 1);
        this.telegraph.beginPath();
        this.telegraph.moveTo(this.sprite.x, this.sprite.y);
        this.telegraph.lineTo(
          this.sprite.x + Math.cos(a) * (120 + progress * 110),
          this.sprite.y + Math.sin(a) * (120 + progress * 110)
        );
        this.telegraph.strokePath();
      }
      this.telegraph.strokeCircle(this.sprite.x, this.sprite.y, 44 + (1 - progress) * 28);

      if (this.stateTimerMs <= 0) {
        const angles: number[] = [];
        for (let i = 0; i < count; i++) {
          angles.push(this.volleyAimAngle - spread * 0.5 + (spread * i) / Math.max(1, count - 1));
        }
        callbacks.onFireVolley(
          this.sprite.x,
          this.sprite.y,
          angles,
          BOSS_CONFIG.volleySpeed * (this.phase === 2 ? 1.16 : 1.0),
          BOSS_CONFIG.volleyDamage
        );
        this.state = 'recover';
        this.stateTimerMs = 460;
        this.cooldownMs = this.phase === 2 ? BOSS_CONFIG.attackCooldownP2Ms : BOSS_CONFIG.attackCooldownP1Ms;
      }
    } else if (this.state === 'recover') {
      this.stateTimerMs -= dtMs;
      this.attackLabel = null;
      if (this.stateTimerMs <= 0) {
        this.state = 'idle';
      }
    }

    body.setVelocity(vx, vy);
    const pulse = 1 + Math.sin(timeSec * (this.phase === 2 ? 7 : 3.5)) * 0.03;
    this.sprite.setScale(this.baseScale * pulse, this.baseScale * (2 - pulse));
    this.sprite.setDepth(12 + this.sprite.y * 0.01);
    this.shadow.setPosition(this.sprite.x, this.sprite.y + 62);
    this.halo.setPosition(this.sprite.x, this.sprite.y + 10);
    this.halo.setAlpha(this.phase === 2 ? 0.72 + Math.sin(timeSec * 8) * 0.14 : 0.48);

    if (this.hitFlashMs > 0) {
      this.sprite.setTintFill(0xffffff);
    } else if (this.phase === 2 && this.state.startsWith('windup')) {
      this.sprite.setTint(PALETTE.emberBrightHex);
    } else {
      this.sprite.clearTint();
    }
  }
}
