import React, { useEffect, useState } from 'react';
import { IMAGE_PATHS } from '../game/config';
import { SaveData } from '../game/types';
import { formatTime } from '../game/rules';
import { BrandEmblem } from './icons/GameIcons';
import { PWAInstallButton } from './pwa/PWAInstallButton';

interface TitleScreenProps {
  save: SaveData;
  disabled?: boolean;
  onStart: () => void;
  onOpenEquipment: () => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  disabled = false,
  onStart,
  onOpenEquipment,
  onOpenInventory,
  onOpenSettings,
  onOpenCredits,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, disabled]);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#100E13]"
      role="region"
      aria-label="Menú principal de Ashen Veil"
    >
      {/* Illustrated Key-Art Backdrop with safe CSS fallback */}
      <div className="absolute inset-0 pointer-events-none">
        {!imgFailed ? (
          <img
            src={IMAGE_PATHS.titleBg}
            alt="La Abadía de la Última Campana"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-[72%_center] sm:object-right"
          />
        ) : (
          <div className="w-full h-full bg-[radial-gradient(circle_at_75%_45%,rgba(99,156,154,0.22),rgba(16,14,19,1)_62%)]" />
        )}
        {/* Measured scrim protecting left-side typography while leaving knight & bell tower vivid */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#100E13] via-[#100E13]/82 to-[#100E13]/15 sm:to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100E13]/92 via-transparent to-[#100E13]/45" />
      </div>

      {/* Main Left-Aligned Title Composition (respects 35-45% negative space) */}
      <main className="relative z-10 flex-1 flex items-center px-6 sm:px-14 lg:px-20 pt-10 pb-6">
        <div className="max-w-lg w-full">
          {/* Bespoke SVG Crest Lockup */}
          <div className="flex items-center gap-4 mb-5">
            <BrandEmblem className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
            <div className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-[#B09A69]/70 to-transparent" />
          </div>

          <h1
            className="font-display font-bold text-[#E6DFD3] tracking-[0.14em] leading-[1.04] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]"
            style={{ fontSize: 'clamp(2.5rem, 6vw, 4.35rem)', textWrap: 'balance' }}
          >
            ASHEN VEIL
          </h1>

          <p className="font-display text-sm sm:text-base tracking-[0.34em] text-[#B09A69] mt-2.5">
            THE HOLLOW BELOW
          </p>

          <p className="font-body italic text-sm sm:text-[15px] text-[#C8C0B4] leading-relaxed mt-5 max-w-md">
            La ceniza cubre la Abadía de la Última Campana. Desenvaina tu acero y enfrenta lo que aún respira bajo el velo.
          </p>

          {/* Menu Actions (5 requested RPG sections) */}
          <div className="mt-7 flex flex-col items-start gap-2.5 w-full max-w-[290px]">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full py-3.5 px-6 font-display font-semibold tracking-[0.16em] text-sm text-[#100E13] bg-[#C66B38] hover:bg-[#E2884C] active:scale-[0.99] transition-all border border-[#D6C18B]/70 shadow-[0_6px_22px_rgba(198,107,56,0.35)] whitespace-nowrap"
            >
              ENTRAR AL REFUGIO
            </button>

            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                onClick={onOpenEquipment}
                className="min-h-[42px] py-2 px-3 font-display text-[11px] sm:text-xs tracking-[0.13em] text-[#D6C18B] bg-[#1D1916]/90 hover:bg-[#2A241E] transition-colors border border-[#B09A69]/50 whitespace-nowrap"
              >
                EQUIPAMIENTO
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                className="min-h-[42px] py-2 px-3 font-display text-[11px] sm:text-xs tracking-[0.13em] text-[#8CC4C2] bg-[#162223]/90 hover:bg-[#1E3032] transition-colors border border-[#639C9A]/50 whitespace-nowrap"
              >
                INVENTARIO
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[40px] py-2 px-3 font-display text-[11px] sm:text-xs tracking-[0.15em] text-[#E6DFD3] bg-[#181A22]/85 hover:bg-[#292C39] transition-colors border border-[#B09A69]/35 whitespace-nowrap"
              >
                AJUSTES
              </button>
              <button
                type="button"
                onClick={onOpenCredits}
                className="min-h-[40px] py-2 px-3 font-display text-[11px] sm:text-xs tracking-[0.15em] text-[#E6DFD3] bg-[#181A22]/85 hover:bg-[#292C39] transition-colors border border-[#B09A69]/35 whitespace-nowrap"
              >
                CRÉDITOS
              </button>
            </div>
          </div>

          {/* Quiet Unboxed Best Record Strip */}
          {save.totalRuns > 0 && (
            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#9A958E]">
              <span>
                Mejor tiempo <strong className="text-[#D6C18B] font-semibold">{formatTime(save.bestTimeSec)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Récord <strong className="text-[#D6C18B] font-semibold">{save.bestScore}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Victorias <strong className="text-[#8CC4C2] font-semibold">{save.victories}</strong>
              </span>
              {save.expeditionStats.expeditionsExtracted > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Extracciones <strong className="text-[#8CC4C2] font-semibold">{save.expeditionStats.expeditionsExtracted}</strong>
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Flat Single-Line Control Hint in Safe Bottom Margin */}
      <footer className="relative z-10 px-6 sm:px-14 lg:px-20 pb-5 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9A958E]">
        <span className="font-mono tracking-wide hidden sm:inline">
          WASD Mover · Clic Atacar · Espacio Esquivar · Esc Pausa
        </span>
        <span className="font-mono tracking-wide sm:hidden">
          Joystick Mover · Botones Atacar y Esquivar
        </span>
        <div className="flex items-center gap-4">
          <PWAInstallButton compact />
          <span className="font-body italic text-[#B09A69]/80">
            La Abadía de la Última Campana
          </span>
        </div>
      </footer>
    </div>
  );
};
