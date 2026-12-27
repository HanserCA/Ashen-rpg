import React from 'react';
import { SaveData } from '../game/types';
import { formatTime } from '../game/rules';
import { PWAInstallButton } from './pwa/PWAInstallButton';

interface SettingsModalProps {
  save: SaveData;
  onChangeVolume: (v: number) => void;
  onToggleMute: () => void;
  onChangeTouchMode: (mode: 'auto' | 'always' | 'off') => void;
  onClearRecords: () => void;
  onOpenQA?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onChangeVolume,
  onToggleMute,
  onChangeTouchMode,
  onClearRecords,
  onOpenQA,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes del juego"
    >
      <div
        className="w-full max-w-md p-6 sm:p-7 border border-[#B09A69]/45 shadow-[0_18px_42px_rgba(0,0,0,0.85)] animate-modal-in"
        style={{ backgroundColor: 'rgba(20, 18, 25, 0.97)' }}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-bold text-xl tracking-[0.14em] text-[#E6DFD3]">
            AJUSTES
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="text-xs font-mono text-[#9A958E] hover:text-[#E6DFD3] px-2 py-1"
          >
            CERRAR
          </button>
        </div>

        {/* Audio Volume */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <label htmlFor="ashen-volume" className="text-[#E6DFD3] tracking-wider uppercase">
                Volumen general
              </label>
              <span className="text-[#D6C18B] tabular-nums">
                {save.muted ? 'Silenciado' : `${Math.round(save.volume * 100)}%`}
              </span>
            </div>
            <input
              id="ashen-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(save.volume * 100)}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              className="w-full ashen-slider"
            />
          </div>

          <div className="flex items-center justify-between py-2 border-b border-[#B09A69]/20">
            <span className="text-sm font-body text-[#E6DFD3]">Sonido y ambiente</span>
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-3.5 py-1.5 font-mono text-xs border transition-colors ${
                save.muted
                  ? 'border-[#9E344D]/60 text-[#E2884C] bg-[#24161B]'
                  : 'border-[#639C9A]/60 text-[#8CC4C2] bg-[#162223]'
              }`}
            >
              {save.muted ? 'SILENCIADO' : 'ACTIVO'}
            </button>
          </div>

          {/* Touch Controls Mode */}
          <div className="pt-1">
            <div className="text-xs font-mono text-[#E6DFD3] tracking-wider uppercase mb-2.5">
              Controles táctiles en pantalla
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'always', label: 'Siempre' },
                  { id: 'off', label: 'Ocultar' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeTouchMode(opt.id)}
                  className={`py-2 font-mono text-xs border transition-colors ${
                    save.touchMode === opt.id
                      ? 'bg-[#C66B38] text-[#100E13] border-[#D6C18B] font-semibold'
                      : 'bg-[#181A22] text-[#C8C0B4] border-[#B09A69]/25 hover:border-[#B09A69]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Local Records Summary */}
          <div className="pt-4 border-t border-[#B09A69]/20 text-xs font-mono text-[#9A958E] space-y-1">
            <div className="flex justify-between">
              <span>Partidas jugadas</span>
              <span className="text-[#E6DFD3] tabular-nums">{save.totalRuns}</span>
            </div>
            <div className="flex justify-between">
              <span>Victorias</span>
              <span className="text-[#8CC4C2] tabular-nums">{save.victories}</span>
            </div>
            <div className="flex justify-between">
              <span>Enemigos abatidos totales</span>
              <span className="text-[#E6DFD3] tabular-nums">{save.totalKills}</span>
            </div>
            <div className="flex justify-between">
              <span>Mejor tiempo</span>
              <span className="text-[#D6C18B] tabular-nums">{formatTime(save.bestTimeSec)}</span>
            </div>
          </div>
          {/* PWA In-App Install Prompt (auto-hides in standalone/fullscreen mode) */}
          <div className="pt-2 space-y-2">
            <PWAInstallButton />
            {import.meta.env.DEV && onOpenQA && (
              <button
                type="button"
                onClick={onOpenQA}
                className="w-full py-2 px-4 font-mono text-xs tracking-[0.1em] border border-[#8CC4C2]/50 text-[#8CC4C2] bg-[#162223] hover:bg-[#1E3032] transition-colors"
              >
                ABRIR LABORATORIO QA (SOLO DEV)
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClearRecords}
            className="text-xs font-mono text-[#9E344D] hover:text-[#E2884C] transition-colors"
          >
            Borrar récords
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 font-display text-xs tracking-[0.15em] text-[#100E13] bg-[#B09A69] hover:bg-[#D6C18B] font-semibold transition-colors"
          >
            LISTO
          </button>
        </div>
      </div>
    </div>
  );
};
