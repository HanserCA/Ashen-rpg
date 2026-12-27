import React from 'react';
import { UpgradeId, UpgradeOption } from '../game/types';
import { UpgradeIcon } from './icons/GameIcons';

interface UpgradeModalProps {
  level: number;
  options: UpgradeOption[];
  onSelect: (id: UpgradeId) => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ level, options, onSelect }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Selección de mejora"
    >
      <div className="w-full max-w-3xl animate-modal-in">
        <div className="text-center mb-5 sm:mb-7">
          <p className="font-mono text-xs tracking-[0.26em] text-[#639C9A] uppercase">
            Ascensión · Nivel {level}
          </p>
          <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[0.12em] text-[#E6DFD3] mt-1">
            ELIGE TU OFRENDA
          </h2>
          <p className="font-body italic text-sm text-[#9A958E] mt-1">
            Las almas de la abadía fortalecen tu acero.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className="group text-left p-5 flex flex-col justify-between min-h-[188px] sm:min-h-[235px] border border-[#B09A69]/40 hover:border-[#D6C18B] transition-all hover:-translate-y-1 active:translate-y-0 shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
              style={{ backgroundColor: 'rgba(24, 26, 34, 0.96)' }}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div
                    className="w-12 h-12 flex items-center justify-center border border-[#B09A69]/35"
                    style={{ backgroundColor: '#100E13' }}
                  >
                    <UpgradeIcon id={opt.id} accent={opt.accent} />
                  </div>
                  <span className="font-mono text-[11px] text-[#9A958E]">
                    [{idx + 1}]
                  </span>
                </div>

                <div className="text-[11px] font-mono tracking-wider uppercase" style={{ color: opt.accent }}>
                  {opt.shortTag}
                  {opt.currentStacks > 0 ? ` · Rango ${opt.currentStacks + 1}` : ''}
                </div>
                <h3 className="font-display font-bold text-lg text-[#E6DFD3] mt-1 leading-snug group-hover:text-[#D6C18B] transition-colors">
                  {opt.title}
                </h3>
                <p className="font-body text-[13px] text-[#C8C0B4] leading-relaxed mt-2">
                  {opt.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#B09A69]/25 font-mono text-xs font-semibold text-[#D6C18B]">
                {opt.effectText}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
