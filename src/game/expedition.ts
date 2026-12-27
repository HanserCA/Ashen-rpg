import { ARENA, BOSS_CONFIG } from './config';
import {
  BiomeDefinition,
  BiomeId,
  CircleObstacle,
  DoorDirection,
  ExpeditionGraph,
  ExpeditionGraphValidation,
  ExpeditionRoom,
  ExpeditionRoomSummary,
  RoomBounds,
  RoomEnemySpawn,
  RoomKind,
} from './types';

export const BIOME_CATALOG: Record<BiomeId, BiomeDefinition> = {
  catacombs_ash: {
    id: 'catacombs_ash',
    name: 'Las Catacumbas de Ceniza',
    subtitle: 'Criptas Olvidadas · Región I',
    description:
      'Corredores sepulcrales, osarios ocultos y capillas en ruinas bajo la Abadía de la Última Campana. Busca el Sello de Regreso para extraer tu botín o desciende hasta El Sacristán Hueco.',
    floorTintHex: 0xc2c6d4,
    wallAccentHex: 0x639c9a,
    ambientHex: 0x100e13,
    bossName: BOSS_CONFIG.name,
    roomCount: 7,
    estimatedMinutes: '3–5 min',
    unlockedByDefault: true,
  },
};

export const OPPOSITE_DOOR: Record<DoorDirection, DoorDirection> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const DIR_DELTA: Record<DoorDirection, { dx: number; dy: number }> = {
  north: { dx: 0, dy: -1 },
  south: { dx: 0, dy: 1 },
  east: { dx: 1, dy: 0 },
  west: { dx: -1, dy: 0 },
};

const ALL_DIRS: DoorDirection[] = ['north', 'south', 'east', 'west'];

export function createRoomBounds(width: number, height: number): RoomBounds {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const wallPad = 56;
  return {
    width,
    height,
    minX: ARENA.half - halfW + wallPad,
    maxX: ARENA.half + halfW - wallPad,
    minY: ARENA.half - halfH + wallPad,
    maxY: ARENA.half + halfH - wallPad,
  };
}

/**
 * The central permanent Sanctuary (Refugio de la Vigilia).
 * Safe, warm, atmospheric gothic hall with preparation altar and Expedition Gate.
 */
export const REFUGE_ROOM: ExpeditionRoom = {
  id: 'refuge',
  gx: 0,
  gy: 0,
  depth: 0,
  kind: 'refuge',
  name: 'Refugio de la Vigilia',
  subtitle: 'Santuario Permanente',
  bounds: createRoomBounds(960, 720),
  doors: {},
  obstacles: [
    // Four warm sanctuary columns framing the hearth
    { x: ARENA.half - 310, y: ARENA.half - 170, radius: 32, kind: 'column' },
    { x: ARENA.half + 310, y: ARENA.half - 170, radius: 32, kind: 'column' },
    { x: ARENA.half - 310, y: ARENA.half + 170, radius: 32, kind: 'column' },
    { x: ARENA.half + 310, y: ARENA.half + 170, radius: 32, kind: 'column' },
    // Glowing sanctuary braziers
    { x: ARENA.half - 150, y: ARENA.half - 185, radius: 19, kind: 'brazier' },
    { x: ARENA.half + 150, y: ARENA.half - 185, radius: 19, kind: 'brazier' },
    { x: ARENA.half - 245, y: ARENA.half + 55, radius: 19, kind: 'brazier' },
    { x: ARENA.half + 245, y: ARENA.half + 55, radius: 19, kind: 'brazier' },
  ],
  enemySpawns: [],
  floorTintHex: 0xe6d6bc,
  discovered: true,
  cleared: true,
  visited: true,
  chestOpened: false,
  restUsed: false,
};

export const REFUGE_STATIONS = {
  spawn: { x: ARENA.half, y: ARENA.half + 96 },
  hearth: { x: ARENA.half, y: ARENA.half - 4 },
  equipment: { x: ARENA.half - 210, y: ARENA.half - 64 },
  gate: { x: ARENA.half, y: ARENA.half - 252 },
} as const;

export function generateRunId(seed = Math.floor(Math.random() * 1e9)): string {
  return `exp_${Date.now().toString(36)}_${seed.toString(36)}`;
}

function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function getDoorAnchor(bounds: RoomBounds, dir: DoorDirection): { x: number; y: number } {
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  switch (dir) {
    case 'north':
      return { x: cx, y: bounds.minY };
    case 'south':
      return { x: cx, y: bounds.maxY };
    case 'east':
      return { x: bounds.maxX, y: cy };
    case 'west':
      return { x: bounds.minX, y: cy };
  }
}

export function getDoorWorldPosition(room: ExpeditionRoom, dir: DoorDirection): { x: number; y: number } {
  return getDoorAnchor(room.bounds, dir);
}

export function getEntrySpawnFromDoor(room: ExpeditionRoom, enteredThrough: DoorDirection): { x: number; y: number } {
  const door = getDoorAnchor(room.bounds, enteredThrough);
  const inset = 74;
  switch (enteredThrough) {
    case 'north':
      return { x: door.x, y: Math.min(room.bounds.maxY - 40, door.y + inset) };
    case 'south':
      return { x: door.x, y: Math.max(room.bounds.minY + 40, door.y - inset) };
    case 'east':
      return { x: Math.max(room.bounds.minX + 40, door.x - inset), y: door.y };
    case 'west':
      return { x: Math.min(room.bounds.maxX - 40, door.x + inset), y: door.y };
  }
}

function filterClearObstacles(obstacles: CircleObstacle[], bounds: RoomBounds, doors: Partial<Record<DoorDirection, string>>): CircleObstacle[] {
  const anchors = ALL_DIRS.filter((d) => Boolean(doors[d])).map((d) => getDoorAnchor(bounds, d));
  return obstacles.filter((obs) => {
    if (obs.x - obs.radius < bounds.minX + 18 || obs.x + obs.radius > bounds.maxX - 18) return false;
    if (obs.y - obs.radius < bounds.minY + 18 || obs.y + obs.radius > bounds.maxY - 18) return false;
    for (const a of anchors) {
      if (Math.hypot(obs.x - a.x, obs.y - a.y) < 118 + obs.radius) return false;
    }
    return true;
  });
}

function buildRoomTemplate(
  id: string,
  gx: number,
  gy: number,
  depth: number,
  kind: RoomKind,
  doors: Partial<Record<DoorDirection, string>>,
  rng: () => number,
  variantIndex: number
): ExpeditionRoom {
  const cx = ARENA.half;
  const cy = ARENA.half;

  let bounds: RoomBounds;
  let name: string;
  let subtitle: string;
  let rawObstacles: CircleObstacle[] = [];
  let enemySpawns: RoomEnemySpawn[] = [];
  let chestPos: { x: number; y: number } | undefined;
  let restShrinePos: { x: number; y: number } | undefined;
  let extractionPos: { x: number; y: number } | undefined;
  let floorTintHex = 0xc2c6d4;
  let cleared = false;
  let isSecretBranch = false;

  switch (kind) {
    case 'entry':
      bounds = createRoomBounds(880, 680);
      name = 'Atrio de Descenso';
      subtitle = 'Entrada a las Catacumbas';
      floorTintHex = 0xcbd0dc;
      cleared = true;
      rawObstacles = [
        { x: cx - 220, y: cy - 135, radius: 30, kind: 'column' },
        { x: cx + 220, y: cy - 135, radius: 30, kind: 'column' },
        { x: cx - 220, y: cy + 135, radius: 19, kind: 'brazier' },
        { x: cx + 220, y: cy + 135, radius: 19, kind: 'brazier' },
      ];
      break;

    case 'combat':
      bounds = createRoomBounds(1060, 820);
      name = variantIndex % 2 === 0 ? 'Cripta de los Caídos' : 'Galería de Ceniza';
      subtitle = 'Encuentro Hostil';
      floorTintHex = 0xbac0d0;
      rawObstacles = [
        { x: cx - 235, y: cy - 165, radius: 30, kind: 'column' },
        { x: cx + 235, y: cy + 165, radius: 30, kind: 'column' },
        { x: cx - 245, y: cy + 150, radius: 26, kind: 'tomb' },
        { x: cx + 245, y: cy - 150, radius: 19, kind: 'brazier' },
      ];
      enemySpawns = [
        { kind: 'hollow', x: cx - 140, y: cy - 80 },
        { kind: 'hollow', x: cx + 150, y: cy + 60 },
        { kind: 'larva', x: cx + 40, y: cy - 120 },
        { kind: rng() > 0.4 ? 'larva' : 'wraith', x: cx - 90, y: cy + 130 },
      ];
      break;

    case 'corridor': {
      // Orient corridor cleanly along horizontal or vertical axis depending on connected doors
      const horizontal = Boolean(doors.east || doors.west) && !(doors.north && doors.south);
      bounds = horizontal ? createRoomBounds(1140, 560) : createRoomBounds(640, 1020);
      name = 'Corredor Olvidado';
      subtitle = 'Pasaje Subterráneo';
      floorTintHex = 0xadb6c8;
      rawObstacles = horizontal
        ? [
            { x: cx - 210, y: cy - 115, radius: 26, kind: 'column' },
            { x: cx + 210, y: cy + 115, radius: 26, kind: 'column' },
            { x: cx, y: cy - 125, radius: 18, kind: 'brazier' },
            { x: cx, y: cy + 125, radius: 25, kind: 'tomb' },
          ]
        : [
            { x: cx - 135, y: cy - 170, radius: 26, kind: 'column' },
            { x: cx + 135, y: cy + 170, radius: 26, kind: 'column' },
            { x: cx + 145, y: cy - 40, radius: 18, kind: 'brazier' },
            { x: cx - 145, y: cy + 60, radius: 25, kind: 'tomb' },
          ];
      enemySpawns = horizontal
        ? [
            { kind: 'larva', x: cx - 160, y: cy + 20 },
            { kind: 'hollow', x: cx + 130, y: cy - 30 },
            { kind: 'wraith', x: cx + 280, y: cy + 40 },
          ]
        : [
            { kind: 'larva', x: cx + 25, y: cy - 130 },
            { kind: 'hollow', x: cx - 20, y: cy + 100 },
            { kind: 'wraith', x: cx + 40, y: cy + 220 },
          ];
      break;
    }

    case 'treasure':
      bounds = createRoomBounds(820, 680);
      name = 'Cámara del Relicario';
      subtitle = 'Botín de Expedición';
      floorTintHex = 0xd2c8b4;
      isSecretBranch = true;
      cleared = false;
      rawObstacles = [
        { x: cx - 210, y: cy - 130, radius: 19, kind: 'brazier' },
        { x: cx + 210, y: cy - 130, radius: 19, kind: 'brazier' },
        { x: cx - 220, y: cy + 130, radius: 26, kind: 'tomb' },
        { x: cx + 220, y: cy + 130, radius: 26, kind: 'tomb' },
      ];
      chestPos = { x: cx, y: cy - 36 };
      enemySpawns = [
        { kind: 'hollow', x: cx - 90, y: cy + 50 },
        { kind: 'larva', x: cx + 95, y: cy + 35 },
      ];
      break;

    case 'secret':
      bounds = createRoomBounds(780, 640);
      name = 'Osario Oculto';
      subtitle = 'Cámara Secreta';
      floorTintHex = 0x99bebc;
      isSecretBranch = true;
      cleared = true;
      rawObstacles = [
        { x: cx - 190, y: cy - 115, radius: 19, kind: 'brazier' },
        { x: cx + 190, y: cy - 115, radius: 19, kind: 'brazier' },
        { x: cx - 195, y: cy + 110, radius: 28, kind: 'column' },
        { x: cx + 195, y: cy + 110, radius: 28, kind: 'column' },
      ];
      chestPos = { x: cx, y: cy };
      break;

    case 'rest':
      bounds = createRoomBounds(880, 700);
      name = 'Capilla de Vigilia';
      subtitle = 'Descanso y Extracción';
      floorTintHex = 0xdfd0b8;
      cleared = true;
      rawObstacles = [
        { x: cx - 245, y: cy - 155, radius: 28, kind: 'column' },
        { x: cx + 245, y: cy - 155, radius: 28, kind: 'column' },
        { x: cx - 245, y: cy + 155, radius: 28, kind: 'column' },
        { x: cx + 245, y: cy + 155, radius: 28, kind: 'column' },
        { x: cx, y: cy - 195, radius: 19, kind: 'brazier' },
      ];
      restShrinePos = { x: cx - 135, y: cy + 10 };
      extractionPos = { x: cx + 145, y: cy + 10 };
      break;

    case 'elite':
      bounds = createRoomBounds(1080, 820);
      name = 'Nave del Guardia';
      subtitle = 'Encuentro de Élite';
      floorTintHex = 0xb8a3ab;
      rawObstacles = [
        { x: cx - 265, y: cy - 175, radius: 32, kind: 'column' },
        { x: cx + 265, y: cy - 175, radius: 32, kind: 'column' },
        { x: cx - 265, y: cy + 175, radius: 32, kind: 'column' },
        { x: cx + 265, y: cy + 175, radius: 32, kind: 'column' },
        { x: cx, y: cy, radius: 19, kind: 'brazier' },
      ];
      enemySpawns = [
        { kind: 'hollow', x: cx - 170, y: cy - 90, isElite: true },
        { kind: 'wraith', x: cx + 185, y: cy - 100 },
        { kind: 'wraith', x: cx + 185, y: cy + 110 },
        { kind: 'larva', x: cx - 140, y: cy + 120 },
      ];
      break;

    case 'boss':
    default:
      bounds = createRoomBounds(1180, 960);
      name = 'Cámara del Sacristán';
      subtitle = 'Jefe de Región';
      floorTintHex = 0xb29a9e;
      rawObstacles = [
        { x: cx - 300, y: cy - 220, radius: 34, kind: 'column' },
        { x: cx + 300, y: cy - 220, radius: 34, kind: 'column' },
        { x: cx - 300, y: cy + 220, radius: 34, kind: 'column' },
        { x: cx + 300, y: cy + 220, radius: 34, kind: 'column' },
        { x: cx - 250, y: cy, radius: 20, kind: 'brazier' },
        { x: cx + 250, y: cy, radius: 20, kind: 'brazier' },
      ];
      extractionPos = { x: cx, y: cy + 140 };
      break;
  }

  return {
    id,
    gx,
    gy,
    depth,
    kind,
    name,
    subtitle,
    bounds,
    doors,
    obstacles: filterClearObstacles(rawObstacles, bounds, doors),
    enemySpawns,
    chestPos,
    restShrinePos,
    extractionPos,
    floorTintHex,
    discovered: kind === 'entry',
    cleared,
    visited: kind === 'entry',
    chestOpened: false,
    restUsed: false,
    isSecretBranch,
  };
}

/**
 * Generates a guaranteed-playable 7-room connected expedition layout for Las Catacumbas de Ceniza.
 * Spine: entry -> combat -> corridor -> rest (extraction) -> elite -> boss
 * Branch: secret or treasure room off combat/corridor.
 * All doors are strictly bidirectional and verified via BFS.
 */
export function generateExpedition(
  biomeId: BiomeId = 'catacombs_ash',
  seed = Math.floor(Math.random() * 1e6) + 1
): ExpeditionGraph {
  const rng = makeRng(seed);
  const runId = generateRunId(seed);

  // Build non-overlapping 6-room spine using controlled random walk favoring north/east/west
  const coords: Array<{ gx: number; gy: number }> = [{ gx: 0, gy: 0 }];
  const occupied = new Set<string>(['0,0']);

  const spineDirs: DoorDirection[] = ['north', 'east', 'west'];
  let guard = 0;
  while (coords.length < 6 && guard < 80) {
    guard++;
    const last = coords[coords.length - 1];
    const shuffled = [...spineDirs].sort(() => rng() - 0.5);
    // Prefer moving north more often so descent feels upward & coherent on the minimap
    if (rng() < 0.48) {
      shuffled.sort((a, b) => (a === 'north' ? -1 : b === 'north' ? 1 : 0));
    }
    let placed = false;
    for (const d of shuffled) {
      const nx = last.gx + DIR_DELTA[d].dx;
      const ny = last.gy + DIR_DELTA[d].dy;
      const key = `${nx},${ny}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        coords.push({ gx: nx, gy: ny });
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Deterministic safe fallback spine straight north/east
      coords.length = 1;
      occupied.clear();
      occupied.add('0,0');
      const fallback = [
        { gx: 0, gy: -1 },
        { gx: 1, gy: -1 },
        { gx: 1, gy: -2 },
        { gx: 0, gy: -2 },
        { gx: 0, gy: -3 },
      ];
      for (const f of fallback) {
        coords.push(f);
        occupied.add(`${f.gx},${f.gy}`);
      }
      break;
    }
  }

  // Attach 1 side branch (treasure or secret) off combat (idx 1) or corridor (idx 2)
  const branchParents = [2, 1, 3];
  let branchCoord: { gx: number; gy: number } | null = null;
  let branchParentIdx = 1;
  for (const pIdx of branchParents) {
    const p = coords[pIdx];
    const dirs = [...ALL_DIRS].sort(() => rng() - 0.5);
    for (const d of dirs) {
      const nx = p.gx + DIR_DELTA[d].dx;
      const ny = p.gy + DIR_DELTA[d].dy;
      const key = `${nx},${ny}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        branchCoord = { gx: nx, gy: ny };
        branchParentIdx = pIdx;
        break;
      }
    }
    if (branchCoord) break;
  }

  const spineKinds: RoomKind[] = ['entry', 'combat', 'corridor', 'rest', 'elite', 'boss'];
  const doorMaps: Array<Partial<Record<DoorDirection, string>>> = Array.from(
    { length: coords.length + (branchCoord ? 1 : 0) },
    () => ({})
  );

  const linkRooms = (aIdx: number, aCoord: { gx: number; gy: number }, bIdx: number, bCoord: { gx: number; gy: number }) => {
    const dx = bCoord.gx - aCoord.gx;
    const dy = bCoord.gy - aCoord.gy;
    let dir: DoorDirection = 'north';
    if (dx === 1 && dy === 0) dir = 'east';
    else if (dx === -1 && dy === 0) dir = 'west';
    else if (dx === 0 && dy === 1) dir = 'south';
    doorMaps[aIdx][dir] = `room_${bIdx}`;
    doorMaps[bIdx][OPPOSITE_DOOR[dir]] = `room_${aIdx}`;
  };

  for (let i = 0; i < coords.length - 1; i++) {
    linkRooms(i, coords[i], i + 1, coords[i + 1]);
  }

  let branchDirFromParent: DoorDirection | undefined;
  if (branchCoord) {
    const bIdx = coords.length;
    linkRooms(branchParentIdx, coords[branchParentIdx], bIdx, branchCoord);
    for (const d of ALL_DIRS) {
      if (doorMaps[branchParentIdx][d] === `room_${bIdx}`) {
        branchDirFromParent = d;
        break;
      }
    }
  }

  const rooms: ExpeditionRoom[] = coords.map((c, idx) =>
    buildRoomTemplate(`room_${idx}`, c.gx, c.gy, idx, spineKinds[idx], doorMaps[idx], rng, idx)
  );

  if (branchCoord) {
    const bIdx = coords.length;
    const branchKind: RoomKind = rng() < 0.5 ? 'secret' : 'treasure';
    const branchRoom = buildRoomTemplate(
      `room_${bIdx}`,
      branchCoord.gx,
      branchCoord.gy,
      coords[branchParentIdx] ? branchParentIdx + 1 : 2,
      branchKind,
      doorMaps[bIdx],
      rng,
      bIdx
    );
    rooms.push(branchRoom);
    if (branchKind === 'secret' && branchDirFromParent) {
      rooms[branchParentIdx].hasSecretWallHint = branchDirFromParent;
    }
  }

  const extractionRoomIds = rooms.filter((r) => Boolean(r.extractionPos)).map((r) => r.id);

  return {
    runId,
    biomeId,
    seed,
    entryRoomId: rooms[0].id,
    bossRoomId: rooms[5].id,
    extractionRoomIds,
    rooms,
  };
}

/**
 * Validates structural playability: bidirectional doors, full reachability from entry,
 * reachable boss & extraction room, and clear doorway approaches.
 */
export function validateExpeditionGraph(graph: ExpeditionGraph): ExpeditionGraphValidation {
  const errors: string[] = [];
  const byId = new Map(graph.rooms.map((r) => [r.id, r]));

  if (!byId.has(graph.entryRoomId)) {
    errors.push('Falta la habitación de entrada.');
  }
  if (!byId.has(graph.bossRoomId)) {
    errors.push('Falta la cámara del jefe.');
  }

  // Bidirectional door integrity & clearance
  for (const r of graph.rooms) {
    for (const dir of ALL_DIRS) {
      const targetId = r.doors[dir];
      if (!targetId) continue;
      const target = byId.get(targetId);
      if (!target) {
        errors.push(`Puerta ${dir} en ${r.id} apunta a sala inexistente ${targetId}.`);
        continue;
      }
      if (target.doors[OPPOSITE_DOOR[dir]] !== r.id) {
        errors.push(`Conexión no bidireccional entre ${r.id} (${dir}) y ${targetId}.`);
      }
      const anchor = getDoorAnchor(r.bounds, dir);
      for (const obs of r.obstacles) {
        if (Math.hypot(obs.x - anchor.x, obs.y - anchor.y) < 95 + obs.radius) {
          errors.push(`Obstáculo bloqueando puerta ${dir} en ${r.id}.`);
        }
      }
    }
  }

  // BFS reachability from entry
  const visited = new Set<string>();
  const queue: string[] = byId.has(graph.entryRoomId) ? [graph.entryRoomId] : [];
  if (queue.length > 0) visited.add(queue[0]);

  while (queue.length > 0) {
    const curId = queue.shift()!;
    const cur = byId.get(curId);
    if (!cur) continue;
    for (const dir of ALL_DIRS) {
      const nextId = cur.doors[dir];
      if (nextId && !visited.has(nextId) && byId.has(nextId)) {
        visited.add(nextId);
        queue.push(nextId);
      }
    }
  }

  for (const r of graph.rooms) {
    if (!visited.has(r.id)) {
      errors.push(`La sala ${r.id} (${r.name}) es inaccesible desde la entrada.`);
    }
  }

  const bossReachable = visited.has(graph.bossRoomId);
  const extractionReachable = graph.extractionRoomIds.some((id) => visited.has(id));
  if (!bossReachable) errors.push('La cámara del jefe no es alcanzable.');
  if (!extractionReachable) errors.push('No existe un punto de extracción alcanzable.');

  return {
    valid: errors.length === 0,
    errors,
    reachableCount: visited.size,
    totalRooms: graph.rooms.length,
    bossReachable,
    extractionReachable,
  };
}

export function buildMinimapSummaries(
  graph: ExpeditionGraph | null,
  currentRoomId: string
): ExpeditionRoomSummary[] {
  if (!graph) return [];
  return graph.rooms.map((r) => ({
    id: r.id,
    gx: r.gx,
    gy: r.gy,
    kind: r.kind,
    name: r.name,
    discovered: r.discovered || r.id === currentRoomId,
    cleared: r.cleared,
    isCurrent: r.id === currentRoomId,
    doors: ALL_DIRS.filter((d) => Boolean(r.doors[d])),
    hasExtraction: Boolean(r.extractionPos),
    hasRest: Boolean(r.restShrinePos),
    hasChest: Boolean(r.chestPos),
    chestOpened: r.chestOpened,
    isSecretBranch: r.isSecretBranch,
  }));
}
