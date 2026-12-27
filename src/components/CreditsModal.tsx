import React from 'react';
import { BrandEmblem } from './icons/GameIcons';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Créditos"
    >
      <div
        className="w-full max-w-md p-7 border border-[#B09A69]/45 shadow-[0_18px_42px_rgba(0,0,0,0.85)] animate-modal-in text-center"
        style={{ backgroundColor: 'rgba(20, 18, 25, 0.97)' }}
      >
        <BrandEmblem className="w-12 h-12 mx-auto mb-3" />
        <h2 className="font-display font-bold text-2xl tracking-[0.14em] text-[#E6DFD3]">
          ASHEN VEIL
        </h2>
        <p className="font-display text-xs tracking-[0.28em] text-[#B09A69] mt-1">
          THE HOLLOW BELOW
        </p>

        <div className="mt-6 space-y-3 text-sm font-body text-[#C8C0B4] border-y border-[#B09A69]/20 py-5">
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-[#9A958E] uppercase">
              Zona jugable inicial
            </div>
            <div className="text-[#E6DFD3] mt-0.5">La Abadía de la Última Campana</div>
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-[#9A958E] uppercase">
              Motor y tecnología
            </div>
            <div className="text-[#E6DFD3] mt-0.5">React · TypeScript · Phaser 3</div>
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-[#9A958E] uppercase">
              Audio y persistencia
            </div>
            <div className="text-[#E6DFD3] mt-0.5">Web Audio API procedural · Guardado local</div>
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-[#9A958E] uppercase">
              Ilustraciones
            </div>
            <div className="text-[#E6DFD3] mt-0.5">Arte original de fantasía oscura integrado localmente</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 px-8 py-2.5 font-display text-xs tracking-[0.16em] text-[#100E13] bg-[#B09A69] hover:bg-[#D6C18B] font-semibold transition-colors"
        >
          VOLVER
        </button>
      </div>
    </div>
  );
};
