import Phaser from 'phaser';
import { ARENA, PALETTE } from './config';

/**
 * Shared chroma-key processor: removes pure magenta (#FF00FF) backgrounds and enclosed gaps,
 * despills anti-aliased edges, crops tight bounds, and downscales to a low-RAM canvas.
 */
function buildChromaKeyCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  maxDim: number
): HTMLCanvasElement | null {
  const w = source.width;
  const h = source.height;
  if (!w || !h) return null;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  // Sample average corner color (JPEG/WebP-compressed magenta)
  let kr = 0;
  let kg = 0;
  let kb = 0;
  const samples = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  for (const idx of samples) {
    kr += data[idx];
    kg += data[idx + 1];
    kb += data[idx + 2];
  }
  kr /= samples.length;
  kg /= samples.length;
  kb /= samples.length;

  // Remove magenta chroma pixels (also catches enclosed magenta gaps inside cloaks/chains)
  const isMagenta = (r: number, g: number, b: number): boolean => {
    const dist = Math.hypot(r - kr, g - kg, b - kb);
    if (dist < 105) return true;
    const minRB = Math.min(r, b);
    const magentaExcess = minRB - g;
    return magentaExcess > 65 && r > 120 && b > 120 && g < 130;
  };

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (isMagenta(r, g, b)) {
        data[i + 3] = 0;
      } else {
        // Gentle magenta despill on anti-aliased fringe pixels
        const minRB = Math.min(r, b);
        const excess = minRB - g;
        if (excess > 24 && r > 90 && b > 90) {
          const strength = Math.min(1, (excess - 24) / 70);
          data[i] = Math.round(r - (r - g) * strength * 0.55);
          data[i + 2] = Math.round(b - (b - g) * strength * 0.55);
          if (excess > 45) {
            data[i + 3] = Math.round(255 * (1 - strength * 0.65));
          }
        }
        if (data[i + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  // Soft 1-pass cleanup of isolated 1px bright magenta edge artifacts
  for (let y = Math.max(1, minY); y < Math.min(h - 1, maxY); y++) {
    for (let x = Math.max(1, minX); x < Math.min(w - 1, maxX); x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] === 0) continue;
      const hasTransparentNeighbor =
        data[((y - 1) * w + x) * 4 + 3] === 0 ||
        data[((y + 1) * w + x) * 4 + 3] === 0 ||
        data[(y * w + (x - 1)) * 4 + 3] === 0 ||
        data[(y * w + (x + 1)) * 4 + 3] === 0;
      if (hasTransparentNeighbor) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > g + 18 && b > g + 18) {
          const lum = (r + g + b) * 0.33;
          data[i] = Math.round(lum * 0.62);
          data[i + 1] = Math.round(lum * 0.62);
          data[i + 2] = Math.round(lum * 0.65);
          data[i + 3] = Math.round(data[i + 3] * 0.8);
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);

  if (maxX <= minX || maxY <= minY) return null;

  const pad = 8;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + pad * 2);

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(16, Math.round(sw * scale));
  const dh = Math.max(16, Math.round(sh * scale));

  const out = document.createElement('canvas');
  out.width = dw;
  out.height = dh;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(work, sx, sy, sw, sh, 0, 0, dw, dh);
  return out;
}

/**
 * Chroma-keys pure magenta (#FF00FF) backgrounds from generated illustrations,
 * removes enclosed magenta gaps, despills edge pixels, crops tight bounds,
 * and downscales to a low-RAM texture suitable for modest Android devices.
 */
export function processChromaSprite(
  scene: Phaser.Scene,
  rawKey: string,
  targetKey: string,
  maxDim: number
): boolean {
  if (scene.textures.exists(targetKey)) return true;
  if (!scene.textures.exists(rawKey)) return false;

  const source = scene.textures.get(rawKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  if (!source || !source.width || !source.height) return false;

  const out = buildChromaKeyCanvas(source, maxDim);
  if (!out) return false;

  scene.textures.addCanvas(targetKey, out);
  return true;
}

const chromaDataUrlCache = new Map<string, string>();

/**
 * Loads a magenta-keyed sprite image outside Phaser (e.g. Equipment paper-doll UI),
 * strips the background once using the exact same algorithm as Phaser sprites,
 * and caches the resulting transparent PNG data URL in memory.
 */
export function chromaKeyImageToDataUrl(src: string, maxDim = 256): Promise<string | null> {
  const cacheKey = `${src}|${maxDim}`;
  const cached = chromaDataUrlCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const out = buildChromaKeyCanvas(img, maxDim);
        if (!out) {
          resolve(null);
          return;
        }
        const dataUrl = out.toDataURL('image/png');
        chromaDataUrlCache.set(cacheKey, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Generates crisp, painterly offscreen textures for arena props, articulated larva,
 * VFX slashes, lighting halos, soul shards, and fallback sprites.
 */
export function generateProceduralTextures(scene: Phaser.Scene): void {
  // Contact shadow ellipse
  if (!scene.textures.exists('shadow_blob')) {
    const [c, ctx] = makeCanvas(96, 48);
    const g = ctx.createRadialGradient(48, 24, 6, 48, 24, 44);
    g.addColorStop(0, 'rgba(6, 5, 8, 0.72)');
    g.addColorStop(0.6, 'rgba(6, 5, 8, 0.36)');
    g.addColorStop(1, 'rgba(6, 5, 8, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(48, 24, 44, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas('shadow_blob', c);
  }

  // Soft radial light halos
  const makeGlow = (key: string, inner: string, mid: string) => {
    if (scene.textures.exists(key)) return;
    const [c, ctx] = makeCanvas(160, 160);
    const g = ctx.createRadialGradient(80, 80, 4, 80, 80, 78);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 160, 160);
    scene.textures.addCanvas(key, c);
  };
  makeGlow('glow_ember', 'rgba(226, 136, 76, 0.45)', 'rgba(198, 107, 56, 0.14)');
  makeGlow('glow_spectral', 'rgba(140, 196, 194, 0.42)', 'rgba(99, 156, 154, 0.13)');
  makeGlow('glow_crimson', 'rgba(158, 52, 77, 0.42)', 'rgba(100, 31, 50, 0.14)');

  // Gothic cracked stone column
  if (!scene.textures.exists('abbey_column')) {
    const [c, ctx] = makeCanvas(108, 138);
    // Ground contact shadow
    ctx.fillStyle = 'rgba(6, 5, 8, 0.72)';
    ctx.beginPath();
    ctx.ellipse(54, 114, 44, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    // Carved base plinth
    const baseGrad = ctx.createLinearGradient(16, 76, 92, 118);
    baseGrad.addColorStop(0, '#323644');
    baseGrad.addColorStop(1, '#14161D');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = '#09080C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(16, 76, 76, 40, 6);
    ctx.fill();
    ctx.stroke();
    // Upper plinth bevel
    ctx.fillStyle = '#3C4152';
    ctx.beginPath();
    ctx.roundRect(22, 70, 64, 14, 4);
    ctx.fill();
    ctx.stroke();
    // Fluted broken pillar shaft
    const shaftGrad = ctx.createLinearGradient(26, 0, 82, 0);
    shaftGrad.addColorStop(0, '#1B1E28');
    shaftGrad.addColorStop(0.28, '#464C5E');
    shaftGrad.addColorStop(0.62, '#2E3240');
    shaftGrad.addColorStop(1, '#12141B');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(25, 76);
    ctx.lineTo(27, 26);
    ctx.lineTo(39, 18);
    ctx.lineTo(54, 27);
    ctx.lineTo(68, 15);
    ctx.lineTo(81, 24);
    ctx.lineTo(83, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fluting shadows & highlights
    [38, 54, 70].forEach((x) => {
      ctx.strokeStyle = 'rgba(10, 9, 14, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, 26);
      ctx.lineTo(x, 72);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210, 204, 194, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 2, 28);
      ctx.lineTo(x + 2, 70);
      ctx.stroke();
    });
    // Fracture cracks
    ctx.strokeStyle = '#0E0C12';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(31, 44);
    ctx.lineTo(44, 52);
    ctx.lineTo(40, 66);
    ctx.moveTo(74, 38);
    ctx.lineTo(63, 46);
    ctx.stroke();
    // Worn aged-gold collar
    ctx.strokeStyle = 'rgba(176, 154, 105, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(25, 72);
    ctx.lineTo(83, 72);
    ctx.stroke();
    // Top fractured stone surface
    ctx.fillStyle = '#4B5163';
    ctx.beginPath();
    ctx.moveTo(27, 26);
    ctx.lineTo(39, 18);
    ctx.lineTo(54, 27);
    ctx.lineTo(68, 15);
    ctx.lineTo(81, 24);
    ctx.lineTo(67, 34);
    ctx.lineTo(38, 33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Individual moss patches (each with its own beginPath so no wedge connects them)
    ctx.fillStyle = 'rgba(89, 103, 71, 0.78)';
    [
      [40, 24, 8, 3.5, -0.2],
      [64, 21, 6.5, 3, 0.25],
      [27, 94, 9, 4, 0.1],
      [78, 102, 7.5, 3.5, -0.15],
    ].forEach(([mx, my, rx, ry, rot]) => {
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    });
    scene.textures.addCanvas('abbey_column', c);
  }

  // Ancient cracked abbey tomb
  if (!scene.textures.exists('abbey_tomb')) {
    const [c, ctx] = makeCanvas(96, 86);
    ctx.fillStyle = 'rgba(6, 5, 8, 0.7)';
    ctx.beginPath();
    ctx.ellipse(48, 68, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20232E';
    ctx.strokeStyle = '#09080C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 28, 72, 40, 5);
    ctx.fill();
    ctx.stroke();
    // Sarcophagus stone lid
    const lid = ctx.createLinearGradient(14, 14, 82, 48);
    lid.addColorStop(0, '#464C5E');
    lid.addColorStop(0.55, '#2E3240');
    lid.addColorStop(1, '#1A1C26');
    ctx.fillStyle = lid;
    ctx.beginPath();
    ctx.roundRect(15, 16, 66, 32, 4);
    ctx.fill();
    ctx.stroke();
    // Stone inner bevel
    ctx.strokeStyle = 'rgba(210, 204, 194, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(20, 21, 56, 22, 2);
    ctx.stroke();
    // Carved aged-gold gothic cross
    ctx.strokeStyle = 'rgba(176, 154, 105, 0.5)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(48, 22);
    ctx.lineTo(48, 42);
    ctx.moveTo(36, 30);
    ctx.lineTo(60, 30);
    ctx.stroke();
    // Cracks
    ctx.strokeStyle = '#0D0B10';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(24, 18);
    ctx.lineTo(32, 32);
    ctx.lineTo(29, 46);
    ctx.stroke();
    // Individual moss patches
    ctx.fillStyle = 'rgba(89, 103, 71, 0.78)';
    [
      [23, 52, 9, 4, 0],
      [70, 22, 8, 3.5, 0.2],
      [62, 58, 7, 3, -0.1],
    ].forEach(([mx, my, rx, ry, rot]) => {
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    });
    scene.textures.addCanvas('abbey_tomb', c);
  }

  // Iron ember brazier with gothic prongs
  if (!scene.textures.exists('abbey_brazier')) {
    const [c, ctx] = makeCanvas(76, 80);
    ctx.fillStyle = 'rgba(6, 5, 8, 0.68)';
    ctx.beginPath();
    ctx.ellipse(38, 60, 25, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Iron tripod legs
    ctx.strokeStyle = '#181A22';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 44);
    ctx.lineTo(17, 62);
    ctx.moveTo(54, 44);
    ctx.lineTo(59, 62);
    ctx.moveTo(38, 46);
    ctx.lineTo(38, 64);
    ctx.stroke();
    // Iron bowl
    const bowlGrad = ctx.createLinearGradient(16, 26, 60, 50);
    bowlGrad.addColorStop(0, '#363A48');
    bowlGrad.addColorStop(1, '#14161D');
    ctx.fillStyle = bowlGrad;
    ctx.strokeStyle = '#09080C';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(38, 42, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gold riveted rim
    ctx.strokeStyle = '#B09A69';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(38, 39, 19, 9.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Iron grate prongs
    ctx.strokeStyle = '#252834';
    ctx.lineWidth = 2.6;
    [22, 30, 38, 46, 54].forEach((px) => {
      ctx.beginPath();
      ctx.moveTo(px, 38);
      ctx.lineTo(px + (px - 38) * 0.16, 27);
      ctx.stroke();
    });
    // Hot ember coals bed
    const coal = ctx.createRadialGradient(38, 38, 2, 38, 38, 16);
    coal.addColorStop(0, '#FFE49E');
    coal.addColorStop(0.52, '#C66B38');
    coal.addColorStop(1, '#641F32');
    ctx.fillStyle = coal;
    ctx.beginPath();
    ctx.ellipse(38, 38, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas('abbey_brazier', c);
  }

  // Reliquary soul chest
  if (!scene.textures.exists('abbey_chest')) {
    const [c, ctx] = makeCanvas(64, 56);
    ctx.fillStyle = 'rgba(6,5,8,0.55)';
    ctx.beginPath();
    ctx.ellipse(32, 46, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332421';
    ctx.strokeStyle = '#0A080C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 18, 44, 28, 5);
    ctx.fill();
    ctx.stroke();
    // Lid highlight
    ctx.fillStyle = '#4A342E';
    ctx.beginPath();
    ctx.roundRect(11, 14, 42, 14, 5);
    ctx.fill();
    ctx.stroke();
    // Aged gold straps & spectral lock
    ctx.fillStyle = '#B09A69';
    ctx.fillRect(18, 14, 5, 32);
    ctx.fillRect(41, 14, 5, 32);
    ctx.fillStyle = '#8CC4C2';
    ctx.beginPath();
    ctx.arc(32, 28, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D6C18B';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    scene.textures.addCanvas('abbey_chest', c);
  }

  // Articulated Larva de Ceniza sprites (head + carapace segments)
  if (!scene.textures.exists('larva_head')) {
    const [c, ctx] = makeCanvas(56, 48);
    // Mandibles
    ctx.strokeStyle = '#E2884C';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(36, 17);
    ctx.quadraticCurveTo(49, 13, 52, 20);
    ctx.moveTo(36, 31);
    ctx.quadraticCurveTo(49, 35, 52, 28);
    ctx.stroke();
    // Carapace
    const g = ctx.createRadialGradient(24, 24, 3, 24, 24, 18);
    g.addColorStop(0, '#5A3A36');
    g.addColorStop(0.7, '#2A232B');
    g.addColorStop(1, '#120F14');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#09070B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(24, 24, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ember fissure & glowing eyes
    ctx.fillStyle = '#E2884C';
    ctx.beginPath();
    ctx.arc(33, 18, 3, 0, Math.PI * 2);
    ctx.arc(33, 30, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C66B38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(28, 24);
    ctx.stroke();
    scene.textures.addCanvas('larva_head', c);
  }

  if (!scene.textures.exists('larva_seg')) {
    const [c, ctx] = makeCanvas(32, 32);
    const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 12);
    g.addColorStop(0, '#4E3733');
    g.addColorStop(0.65, '#251F26');
    g.addColorStop(1, '#100D12');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#09070B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(16, 16, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C66B38';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(16, 16, 3, 0, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas('larva_seg', c);
  }

  // Luminous spectral soul shard
  if (!scene.textures.exists('soul_shard')) {
    const [c, ctx] = makeCanvas(36, 36);
    const glow = ctx.createRadialGradient(18, 18, 2, 18, 18, 17);
    glow.addColorStop(0, 'rgba(140, 196, 194, 0.85)');
    glow.addColorStop(0.5, 'rgba(99, 156, 154, 0.25)');
    glow.addColorStop(1, 'rgba(99, 156, 154, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 36, 36);
    ctx.fillStyle = '#8CC4C2';
    ctx.strokeStyle = '#0E2426';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 6);
    ctx.lineTo(26, 18);
    ctx.lineTo(18, 30);
    ctx.lineTo(10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E6F7F6';
    ctx.beginPath();
    ctx.moveTo(18, 10);
    ctx.lineTo(22, 17);
    ctx.lineTo(18, 20);
    ctx.lineTo(14, 17);
    ctx.closePath();
    ctx.fill();
    scene.textures.addCanvas('soul_shard', c);
  }

  // Spectral Wraith projectile
  if (!scene.textures.exists('proj_wraith')) {
    const [c, ctx] = makeCanvas(36, 36);
    const g = ctx.createRadialGradient(18, 18, 2, 18, 18, 16);
    g.addColorStop(0, '#E8FFFF');
    g.addColorStop(0.35, '#639C9A');
    g.addColorStop(0.75, 'rgba(99, 156, 154, 0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 36, 36);
    ctx.strokeStyle = '#D6C18B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(18, 18, 7, 0, Math.PI * 2);
    ctx.stroke();
    scene.textures.addCanvas('proj_wraith', c);
  }

  // Boss ember-crimson projectile
  if (!scene.textures.exists('proj_boss')) {
    const [c, ctx] = makeCanvas(40, 40);
    const g = ctx.createRadialGradient(20, 20, 2, 20, 20, 18);
    g.addColorStop(0, '#FFE4B0');
    g.addColorStop(0.35, '#C66B38');
    g.addColorStop(0.7, 'rgba(100, 31, 50, 0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 40, 40);
    ctx.strokeStyle = '#D6C18B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(20, 20, 8, 0, Math.PI * 2);
    ctx.stroke();
    scene.textures.addCanvas('proj_boss', c);
  }

  // Sword slash crescent arc
  if (!scene.textures.exists('slash_arc')) {
    const [c, ctx] = makeCanvas(160, 180);
    ctx.save();
    ctx.translate(18, 90);
    const outer = 122;
    const inner = 78;
    const startA = -1.05;
    const endA = 1.05;
    const g = ctx.createLinearGradient(60, -80, 110, 80);
    g.addColorStop(0, 'rgba(230, 223, 211, 0.15)');
    g.addColorStop(0.42, 'rgba(230, 223, 211, 0.92)');
    g.addColorStop(0.72, 'rgba(226, 136, 76, 0.85)');
    g.addColorStop(1, 'rgba(100, 31, 50, 0.05)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, outer, startA, endA, false);
    ctx.arc(-8, 0, inner, endA, startA, true);
    ctx.closePath();
    ctx.fill();
    // Sharp inner steel glint
    ctx.strokeStyle = 'rgba(255, 245, 224, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, outer - 6, -0.78, 0.78, false);
    ctx.stroke();
    ctx.restore();
    scene.textures.addCanvas('slash_arc', c);
  }

  // Crisp particle dot
  if (!scene.textures.exists('particle_dot')) {
    const [c, ctx] = makeCanvas(16, 16);
    const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
    scene.textures.addCanvas('particle_dot', c);
  }

  // Fallback arena floor if image somehow fails
  if (!scene.textures.exists('floor_fallback')) {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = PALETTE.obsidian;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#292C39';
    ctx.lineWidth = 2;
    for (let x = 0; x < 512; x += 64) {
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = (x + y) % 128 === 0 ? '#1B1D26' : '#20232E';
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    ctx.strokeStyle = 'rgba(176,154,105,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 110, 0, Math.PI * 2);
    ctx.stroke();
    scene.textures.addCanvas('floor_fallback', c);
  }

  // Fallback character silhouettes (Zero-Broken-Image safeguard)
  const makeFallbackUnit = (key: string, bodyColor: string, accent: string, r: number) => {
    if (scene.textures.exists(key)) return;
    const [c, ctx] = makeCanvas(96, 96);
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#09080C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(48, 50, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(48, 34, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas(key, c);
  };
  makeFallbackUnit('hero_fallback', '#292C39', '#B09A69', 26);
  makeFallbackUnit('hollow_fallback', '#641F32', '#C66B38', 24);
  makeFallbackUnit('wraith_fallback', '#25393D', '#639C9A', 22);
  makeFallbackUnit('boss_fallback', '#2E181E', '#C66B38', 36);

  // Subtle ambient vignette edge ring for framing the abbey courtyard
  if (!scene.textures.exists('arena_wall_frame')) {
    const [c, ctx] = makeCanvas(ARENA.worldSize / 2, ARENA.worldSize / 2);
    const sz = c.width;
    ctx.clearRect(0, 0, sz, sz);
    ctx.fillStyle = 'rgba(10, 8, 13, 0.88)';
    ctx.fillRect(0, 0, sz, 28);
    ctx.fillRect(0, sz - 28, sz, 28);
    ctx.fillRect(0, 0, 28, sz);
    ctx.fillRect(sz - 28, 0, 28, sz);
    ctx.strokeStyle = 'rgba(176, 154, 105, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, sz - 60, sz - 60);
    scene.textures.addCanvas('arena_wall_frame', c);
  }
}
