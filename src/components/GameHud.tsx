import React, { useEffect, useState } from 'react';
import { HudSnapshot } from '../game/types';
import { formatTime } from '../game/rules';
import { BellIcon, PauseIcon, RestartIcon, SkullIcon, VolumeIcon } from './icons/GameIcons';
import { ExpeditionMinimap } from './expedition/ExpeditionMinimap';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onInteract: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onInteract,
}) => {
  // Trailing delayed damage ghost bar for tactile hit feedback
  const [ghostHpPct, setGhostHpPct] = useState(100);
  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const xpPct = hud.xpToNext > 0 ? Math.max(0, Math.min(100, (hud.xp / hud.xpToNext) * 100)) : 0;
  const lowHp = hpPct > 0 && hpPct <= 35;
  const tempLootCount = hud.runLoot.filter((it) => !it.permanent).length;

  useEffect(() => {
    if (hpPct >= ghostHpPct) {
      setGhostHpPct(hpPct);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHpPct(hpPct);
    }, 340);
    return () => window.clearTimeout(timer);
  }, [hpPct, ghostHpPct]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Subtle critical low-HP crimson peripheral vignette */}
      {lowHp && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            boxShadow: 'inset 0 0 110px 28px rgba(100, 31, 50, 0.58)',
          }}
        />
      )}

      {/* Top Perimeter Clusters — leaves central playfield >85% clear */}
      <div
        className="flex items-start justify-between gap-2 sm:gap-3 px-3 pb-2 sm:p-4"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        {/* Top-Left: Vitality, Experience, Level (+ compact mobile Timer & Kills so right edge stays clear) */}
        <div
          className="w-[196px] sm:w-[244px] px-3 py-2 sm:py-2.5 border border-[#B09A69]/35 shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.88)' }}
        >
          <div className="flex items-baseline justify-between mb-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#B09A69] uppercase">NV</span>
              <span className="font-display font-bold text-base sm:text-lg leading-none text-[#E6DFD3] tabular-nums">
                {hud.level}
              </span>
              <span className="sm:hidden text-[#9A958E] font-mono text-[10px] pl-1 tabular-nums inline-flex items-center gap-1">
                <span aria-hidden="true">·</span>
                <span className="text-[#E6DFD3]">{formatTime(hud.elapsedSec)}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#C66B38]">{hud.kills}</span>
              </span>
            </div>
            <span className="font-mono text-[11px] font-medium text-[#E6DFD3] tabular-nums">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          {/* Health bar with delayed trailing drain ghost bar */}
          <div className="relative h-2.5 sm:h-3 w-full bg-[#181A22] border border-[#292C39] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#C66B38] transition-[width] duration-300 ease-out"
              style={{ width: `${ghostHpPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#9E344D] transition-[width] duration-100 ease-out"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* Spectral XP bar */}
          <div className="mt-1.5 relative h-1.5 w-full bg-[#181A22] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#639C9A] transition-[width] duration-150 ease-out"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-[#9A958E] tabular-nums gap-1">
            <span className="truncate">
              ALMAS {hud.xp}/{hud.xpToNext}
              <span aria-hidden="true" className="mx-1">·</span>
              <span className={hud.defense < 0 ? 'text-[#E2884C]' : 'text-[#C8C0B4]'}>
                DEF {hud.defense}
              </span>
            </span>
            <span className={`shrink-0 ${hud.dashReady ? 'text-[#8CC4C2]' : 'text-[#9A958E]'}`}>
              {hud.dashReady ? 'ESQUIVA' : `${(hud.dashCooldownRatio * 100).toFixed(0)}%`}
            </span>
          </div>
          {tempLootCount > 0 && (
            <div className="mt-1 pt-1 border-t border-[#B09A69]/15 flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-[#E2884C] tabular-nums">
              <span>Botín temporal</span>
              <span>{tempLootCount} sin asegurar</span>
            </div>
          )}
        </div>

        {/* Top-Center: Room & Expedition Progress */}
        <div
          className="hidden sm:flex flex-col items-center px-5 py-2 border border-[#B09A69]/30 shadow-[0_6px_18px_rgba(0,0,0,0.6)]"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.84)' }}
        >
          <span className="font-mono text-[9px] tracking-[0.2em] text-[#B09A69] uppercase">
            {hud.biomeName}
          </span>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono text-[#E6DFD3] tabular-nums">
            <span className="font-display font-semibold tracking-wide text-xs">{hud.roomName}</span>
            <span aria-hidden="true" className="text-[#9A958E]">·</span>
            <span>{formatTime(hud.elapsedSec)}</span>
            <span aria-hidden="true" className="text-[#9A958E]">·</span>
            <span className="inline-flex items-center gap-1">
              <SkullIcon className="w-3.5 h-3.5 text-[#C66B38]" />
              {hud.kills}
            </span>
          </div>
        </div>

        {/* Top-Right: Utility Controls + Compact Expedition Minimap */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 flex items-center justify-center border border-[#B09A69]/35 text-[#E6DFD3] hover:bg-[#292C39] transition-colors"
              style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
            >
              <VolumeIcon muted={muted} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reiniciar expedición"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-10 h-10 flex items-center justify-center border border-[#B09A69]/35 text-[#E6DFD3] hover:bg-[#292C39] transition-colors"
              style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
            >
              <RestartIcon />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausar partida"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-10 h-10 flex items-center justify-center border border-[#B09A69]/45 text-[#D6C18B] hover:bg-[#292C39] transition-colors"
              style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
            >
              <PauseIcon />
            </button>
          </div>

          {hud.mode === 'expedition' && hud.minimapRooms.length > 0 && (
            <ExpeditionMinimap
              rooms={hud.minimapRooms}
              currentRoomName={hud.roomName}
              roomsClearedCount={hud.roomsClearedCount}
              totalRoomsCount={hud.totalRoomsCount}
              secretsFound={hud.secretsFound}
              doorsLocked={hud.doorsLocked}
            />
          )}
        </div>
      </div>

      {/* Transient Room Entry Banner (positioned away from north doorway) */}
      {hud.roomBannerText && !hud.bossBannerVisible && (
        <div
          className="absolute bottom-32 sm:bottom-10 left-1/2 -translate-x-1/2 px-5 py-1.5 border-y border-[#B09A69]/45 text-center pointer-events-none animate-modal-in"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.86)' }}
        >
          <span className="font-display font-semibold text-xs sm:text-sm tracking-[0.16em] text-[#E6DFD3] whitespace-nowrap">
            {hud.roomBannerText}
          </span>
        </div>
      )}

      {/* Contextual Interact Prompt (shrine / extraction altar) */}
      {hud.activePrompt && hud.state === 'playing' && (
        <div className="fixed bottom-28 sm:bottom-8 left-1/2 -translate-x-1/2 pointer-events-auto z-25">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="min-h-[44px] px-4 py-2 border border-[#639C9A]/80 shadow-[0_10px_28px_rgba(0,0,0,0.82)] flex items-center gap-2.5 transition-colors hover:bg-[#192829]"
            style={{ backgroundColor: 'rgba(16, 18, 22, 0.94)' }}
          >
            <span className="px-1.5 py-0.5 border border-[#8CC4C2]/65 font-mono text-[10px] font-bold text-[#8CC4C2]">
              {hud.activePrompt.keyLabel}
            </span>
            <span className="text-left">
              <span className="block font-display text-xs sm:text-sm tracking-[0.1em] text-[#E6DFD3] leading-tight">
                {hud.activePrompt.label}
              </span>
              <span className="block font-mono text-[10px] text-[#8CC4C2] leading-tight">
                {hud.activePrompt.hint}
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Boss Arrival Banner */}
      {hud.bossBannerVisible && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 animate-boss-banner flex flex-col items-center text-center px-6 py-3 border-y border-[#B09A69]/70"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.88)' }}
        >
          <span className="font-mono text-[11px] tracking-[0.26em] text-[#C66B38] uppercase">
            La última campana tañe
          </span>
          <span className="font-display font-bold text-2xl sm:text-3xl tracking-[0.14em] text-[#E6DFD3] mt-0.5 whitespace-nowrap">
            EL SACRISTÁN HUECO
          </span>
        </div>
      )}

      {/* Active Boss Health Bar (Top-under-HUD on mobile to clear touch controls, Bottom-Center on desktop) */}
      {hud.boss.active && (
        <div
          className="absolute top-24 sm:top-auto sm:bottom-6 left-1/2 -translate-x-1/2 w-[min(92vw,520px)] px-4 py-2.5 border border-[#B09A69]/55 shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.9)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <BellIcon className="w-4 h-4 shrink-0" />
              <span className="font-display font-semibold text-xs sm:text-sm tracking-[0.14em] text-[#E6DFD3] truncate">
                {hud.boss.name.toUpperCase()}
              </span>
              {hud.boss.phase === 2 && (
                <span className="font-mono text-[10px] text-[#E2884C] whitespace-nowrap">
                  · FASE II
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-[#D6C18B] tabular-nums whitespace-nowrap">
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <div className="relative h-3 w-full bg-[#181A22] border border-[#641F32]/80 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#9E344D] transition-[width] duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%`,
              }}
            />
            {hud.boss.phase === 2 && (
              <div
                className="absolute inset-y-0 left-0 bg-[#C66B38]/40"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%`,
                }}
              />
            )}
          </div>
          {hud.boss.attackLabel && (
            <div className="mt-1 text-center font-mono text-[10px] tracking-[0.18em] text-[#E2884C] uppercase">
              {hud.boss.attackLabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
