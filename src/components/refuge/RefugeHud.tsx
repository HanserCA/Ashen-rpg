import React from 'react';
import { ExpeditionStats, HudSnapshot } from '../../game/types';
import { VolumeIcon } from '../icons/GameIcons';

interface RefugeHudProps {
  hud: HudSnapshot;
  stats: ExpeditionStats;
  muted: boolean;
  onToggleMute: () => void;
  onOpenEquipment: () => void;
  onOpenInventory: () => void;
  onOpenGate: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
  onInteract: () => void;
}

export const RefugeHud: React.FC<RefugeHudProps> = ({
  hud,
  stats,
  muted,
  onToggleMute,
  onOpenEquipment,
  onOpenInventory,
  onOpenGate,
  onOpenSettings,
  onReturnTitle,
  onInteract,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Top Bar: Quiet Sanctuary Header & Utility Controls */}
      <div
        className="flex items-start justify-between gap-2 px-3 pb-2 sm:p-4"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div
          className="px-3.5 py-2 border border-[#B09A69]/40 shadow-[0_8px_22px_rgba(0,0,0,0.68)]"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
        >
          <p className="font-mono text-[9px] sm:text-[10px] tracking-[0.22em] text-[#B09A69] uppercase">
            Santuario permanente
          </p>
          <h1 className="font-display font-bold text-sm sm:text-lg tracking-[0.12em] text-[#E6DFD3] leading-tight">
            {hud.roomName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-[#9A958E] tabular-nums">
            <span className="text-[#D6C18B] truncate max-w-[140px] sm:max-w-none">{hud.weaponName}</span>
            <span aria-hidden="true">·</span>
            <span>DEF {hud.defense}</span>
            <span aria-hidden="true">·</span>
            <span>HP {hud.maxHp}</span>
          </div>
        </div>

        {/* Right utility buttons */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            onClick={onToggleMute}
            className="w-10 h-10 flex items-center justify-center border border-[#B09A69]/35 text-[#E6DFD3] hover:bg-[#292C39] transition-colors"
            style={{ backgroundColor: 'rgba(16, 14, 19, 0.88)' }}
          >
            <VolumeIcon muted={muted} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={onOpenSettings}
            className="h-10 px-3 font-mono text-[10px] tracking-[0.12em] uppercase border border-[#B09A69]/35 text-[#E6DFD3] hover:bg-[#292C39] transition-colors whitespace-nowrap"
            style={{ backgroundColor: 'rgba(16, 14, 19, 0.88)' }}
          >
            Ajustes
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={onReturnTitle}
            className="h-10 px-3 font-mono text-[10px] tracking-[0.12em] uppercase border border-[#B09A69]/30 text-[#9A958E] hover:text-[#E6DFD3] hover:bg-[#292C39] transition-colors whitespace-nowrap"
            style={{ backgroundColor: 'rgba(16, 14, 19, 0.88)' }}
          >
            Menú
          </button>
        </div>
      </div>

      {/* Contextual Interactive Station Prompt */}
      {hud.activePrompt && (
        <div className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onInteract}
            className="min-h-[44px] px-4 py-2 border border-[#D6C18B]/75 shadow-[0_10px_28px_rgba(0,0,0,0.82)] flex items-center gap-2.5 transition-colors hover:bg-[#2A2218]"
            style={{ backgroundColor: 'rgba(18, 15, 22, 0.94)' }}
          >
            <span className="px-1.5 py-0.5 border border-[#D6C18B]/60 font-mono text-[10px] font-bold text-[#D6C18B]">
              {hud.activePrompt.keyLabel}
            </span>
            <span className="text-left">
              <span className="block font-display text-xs sm:text-sm tracking-[0.1em] text-[#E6DFD3] leading-tight">
                {hud.activePrompt.label}
              </span>
              <span className="block font-mono text-[10px] text-[#B09A69] leading-tight">
                {hud.activePrompt.hint}
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Bottom Quick-Action Sanctuary Dock (always reachable on touch & desktop) */}
      <div
        className="fixed inset-x-0 bottom-0 px-3 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 pointer-events-none"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="hidden sm:flex items-center gap-2.5 font-mono text-[10px] text-[#9A958E] tabular-nums">
          <span>
            Expediciones: <strong className="text-[#E6DFD3]">{stats.expeditionsStarted}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Completadas: <strong className="text-[#D6C18B]">{stats.expeditionsCompleted}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Extracciones: <strong className="text-[#8CC4C2]">{stats.expeditionsExtracted}</strong>
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 w-full sm:w-auto justify-center">
          <button
            type="button"
            onClick={onOpenEquipment}
            className="min-h-[42px] px-3.5 font-display text-[11px] sm:text-xs tracking-[0.12em] text-[#D6C18B] bg-[#1D1916]/94 hover:bg-[#2A241E] border border-[#B09A69]/55 transition-colors whitespace-nowrap flex-1 sm:flex-initial"
          >
            EQUIPAMIENTO
          </button>
          <button
            type="button"
            onClick={onOpenInventory}
            className="min-h-[42px] px-3.5 font-display text-[11px] sm:text-xs tracking-[0.12em] text-[#8CC4C2] bg-[#162223]/94 hover:bg-[#1E3032] border border-[#639C9A]/55 transition-colors whitespace-nowrap flex-1 sm:flex-initial"
          >
            INVENTARIO
          </button>
          <button
            type="button"
            data-start-expedition="true"
            onClick={onOpenGate}
            className="min-h-[42px] px-4 font-display font-semibold text-[11px] sm:text-xs tracking-[0.14em] text-[#100E13] bg-[#C66B38] hover:bg-[#E2884C] border border-[#D6C18B]/80 shadow-[0_6px_18px_rgba(198,107,56,0.35)] transition-colors whitespace-nowrap flex-1 sm:flex-initial"
          >
            EXPEDICIÓN
          </button>
        </div>
      </div>
    </div>
  );
};
