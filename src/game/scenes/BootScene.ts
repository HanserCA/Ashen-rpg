import Phaser from 'phaser';
import { IMAGE_PATHS } from '../config';
import { generateProceduralTextures, processChromaSprite } from '../assetProcessor';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    // Load compact local WebP assets directly from /src/assets/images (offline-ready, PWA-precached)
    this.load.image('raw_floor', IMAGE_PATHS.arenaFloor);
    this.load.image('raw_exiled', IMAGE_PATHS.exiled);
    this.load.image('raw_hollow', IMAGE_PATHS.hollow);
    this.load.image('raw_wraith', IMAGE_PATHS.wraith);
    this.load.image('raw_larva', IMAGE_PATHS.larva);
    this.load.image('raw_sacristan', IMAGE_PATHS.sacristan);
    this.load.image('raw_column', IMAGE_PATHS.column);
    this.load.image('raw_tomb', IMAGE_PATHS.tomb);
    this.load.image('raw_brazier', IMAGE_PATHS.brazier);

    this.load.on('loaderror', (file: { key: string }) => {
      // Missing/failed textures are handled safely via procedural fallbacks
      void file;
    });
  }

  create(): void {
    generateProceduralTextures(this);

    // Chroma-key generated WebP sprites into tight, low-RAM textures for 2 GB RAM Android
    const processedPairs: Array<[string, string, number]> = [
      ['raw_exiled', 'sprite_exiled', 192],
      ['raw_hollow', 'sprite_hollow', 180],
      ['raw_wraith', 'sprite_wraith', 180],
      ['raw_larva', 'sprite_larva', 128],
      ['raw_sacristan', 'sprite_sacristan', 280],
      ['raw_column', 'prop_column', 156],
      ['raw_tomb', 'prop_tomb', 148],
      ['raw_brazier', 'prop_brazier', 128],
    ];

    for (const [rawKey, targetKey, maxDim] of processedPairs) {
      const ok = processChromaSprite(this, rawKey, targetKey, maxDim);
      // Immediately release temporary source canvas/bitmap to minimize RAM footprint
      if (ok && this.textures.exists(rawKey)) {
        this.textures.remove(rawKey);
      }
    }

    this.scene.start('AbbeyScene');
  }
}
