import React from 'react';
import { DoorDirection, ExpeditionRoomSummary } from '../../game/types';

interface ExpeditionMinimapProps {
  rooms: ExpeditionRoomSummary[];
  currentRoomName: string;
  roomsClearedCount: number;
  totalRoomsCount: number;
  secretsFound: number;
  doorsLocked: boolean;
}

const CELL = 20;
const GAP = 7;
const STEP = CELL + GAP;

const DOOR_OFFSET: Record<DoorDirection, { x: number; y: number; w: number; h: number }> = {
  north: { x: CELL / 2 - 2, y: -GAP, w: 4, h: GAP },
  south: { x: CELL / 2 - 2, y: CELL, w: 4, h: GAP },
  east: { x: CELL, y: CELL / 2 - 2, w: GAP, h: 4 },
  west: { x: -GAP, y: CELL / 2 - 2, w: GAP, h: 4 },
};

export const ExpeditionMinimap: React.FC<ExpeditionMinimapProps> = ({
  rooms,
  currentRoomName,
  roomsClearedCount,
  totalRoomsCount,
  secretsFound,
  doorsLocked,
}) => {
  if (rooms.length === 0) return null;

  const visibleRooms = rooms.filter((r) => r.discovered);
  const pool = visibleRooms.length > 0 ? visibleRooms : rooms;

  let minGx = Infinity;
  let maxGx = -Infinity;
  let minGy = Infinity;
  let maxGy = -Infinity;
  for (const r of pool) {
    if (r.gx < minGx) minGx = r.gx;
    if (r.gx > maxGx) maxGx = r.gx;
    if (r.gy < minGy) minGy = r.gy;
    if (r.gy > maxGy) maxGy = r.gy;
  }

  const cols = Math.max(1, maxGx - minGx + 1);
  const rows = Math.max(1, maxGy - minGy + 1);
  const pad = 6;
  const svgW = cols * STEP - GAP + pad * 2;
  const svgH = rows * STEP - GAP + pad * 2;

  return (
    <div
      className="px-2.5 py-2 border border-[#B09A69]/35 shadow-[0_6px_18px_rgba(0,0,0,0.68)] flex flex-col items-end"
      style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
      aria-label="Minimapa de la expedición"
    >
      <div className="w-full flex items-center justify-between gap-2 mb-1.5 text-[9px] font-mono tracking-[0.12em] uppercase text-[#B09A69] tabular-nums">
        <span className="truncate max-w-[100px] sm:max-w-[130px]">{currentRoomName}</span>
        <span className={doorsLocked ? 'text-[#E2884C]' : 'text-[#8CC4C2]'}>
          {roomsClearedCount}/{totalRoomsCount}
        </span>
      </div>

      <svg
        width={Math.min(svgW, 132)}
        height={Math.min(svgH, 108)}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="overflow-visible"
        role="img"
        aria-label={`Salas descubiertas: ${visibleRooms.length} de ${totalRoomsCount}`}
      >
        {/* Connectors drawn under nodes */}
        {visibleRooms.map((r) => {
          const x = pad + (r.gx - minGx) * STEP;
          const y = pad + (r.gy - minGy) * STEP;
          return r.doors.map((dir) => {
            const off = DOOR_OFFSET[dir];
            return (
              <rect
                key={`${r.id}_${dir}`}
                x={x + off.x}
                y={y + off.y}
                width={off.w}
                height={off.h}
                fill={r.cleared ? 'rgba(176,154,105,0.55)' : 'rgba(158,52,77,0.5)'}
              />
            );
          });
        })}

        {/* Room squares */}
        {visibleRooms.map((r) => {
          const x = pad + (r.gx - minGx) * STEP;
          const y = pad + (r.gy - minGy) * STEP;
          const fill = r.isCurrent
            ? '#3B2820'
            : r.kind === 'boss'
            ? '#381620'
            : r.kind === 'rest'
            ? '#182A2A'
            : r.kind === 'secret' || r.kind === 'treasure'
            ? '#292216'
            : r.cleared
            ? '#21222C'
            : '#16141B';
          const stroke = r.isCurrent
            ? '#D6C18B'
            : r.kind === 'boss'
            ? '#9E344D'
            : r.hasExtraction
            ? '#639C9A'
            : r.cleared
            ? '#8B7B56'
            : '#4A4652';

          return (
            <g key={r.id}>
              <rect
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                fill={fill}
                stroke={stroke}
                strokeWidth={r.isCurrent ? 2 : 1.15}
              />
              {/* Boss crimson center */}
              {r.kind === 'boss' && (
                <circle cx={x + CELL / 2} cy={y + CELL / 2} r={4} fill="#9E344D" stroke="#D6C18B" strokeWidth="0.9" />
              )}
              {/* Rest / Extraction cyan diamond */}
              {r.kind !== 'boss' && r.hasExtraction && (
                <polygon
                  points={`${x + CELL / 2},${y + 4} ${x + CELL - 4},${y + CELL / 2} ${x + CELL / 2},${y + CELL - 4} ${x + 4},${y + CELL / 2}`}
                  fill="#639C9A"
                />
              )}
              {/* Treasure / Secret unopened amber dot */}
              {(r.kind === 'treasure' || r.kind === 'secret') && !r.chestOpened && (
                <circle cx={x + CELL / 2} cy={y + CELL / 2} r={3.2} fill="#D6C18B" />
              )}
              {/* Elite amber chevron dot */}
              {r.kind === 'elite' && !r.cleared && (
                <polygon
                  points={`${x + CELL / 2},${y + 5} ${x + CELL - 5},${y + CELL - 5} ${x + 5},${y + CELL - 5}`}
                  fill="#C66B38"
                />
              )}
              {/* Current player marker */}
              {r.isCurrent && (
                <circle cx={x + CELL / 2} cy={y + CELL / 2} r={3} fill="#E6DFD3" />
              )}
            </g>
          );
        })}
      </svg>

      {secretsFound > 0 && (
        <div className="mt-1 font-mono text-[9px] text-[#8CC4C2] tracking-wider uppercase tabular-nums">
          Secretos: {secretsFound}
        </div>
      )}
    </div>
  );
};
