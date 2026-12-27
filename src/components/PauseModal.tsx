import React from 'react';

interface PauseModalProps {
  tempLootCount: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnRefuge: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  tempLootCount,
  onResume,
  onRestart,
  onReturnRefuge,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Juego en pausa"
    >
      <div
        className="w-full max-w-sm p-7 border border-[#B09A69]/50 shadow-[0_16px_40px_rgba(0,0,0,0.8)] animate-modal-in text-center"
        style={{ backgroundColor: 'rgba(20, 18, 25, 0.96)' }}
      >
        <p className="font-mono text-[11px] tracking-[0.26em] text-[#B09A69] uppercase">
          Expedición en pausa
        </p>
        <h2 className="font-display font-bold text-2xl tracking-[0.14em] text-[#E6DFD3] mt-1 mb-6">
          PAUSA
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[44px] py-3 font-display font-semibold text-sm tracking-[0.15em] text-[#100E13] bg-[#C66B38] hover:bg-[#E2884C] border border-[#D6C18B]/70 transition-colors"
          >
            CONTINUAR
          </button>
          <button
            type="button"
            onClick={onReturnRefuge}
            className="w-full min-h-[44px] py-3 font-display text-xs tracking-[0.14em] text-[#8CC4C2] bg-[#162223] hover:bg-[#1E3032] border border-[#639C9A]/50 transition-colors"
          >
            VOLVER AL REFUGIO
          </button>
          {tempLootCount > 0 && (
            <p className="font-mono text-[10px] text-[#E2884C] leading-snug -mt-1">
              Abandonar descarta {tempLootCount} {tempLootCount === 1 ? 'objeto temporal' : 'objetos temporales'}. Tu equipo permanente sigue seguro.
            </p>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[42px] py-2.5 font-display text-xs tracking-[0.15em] text-[#E6DFD3] bg-[#292C39] hover:bg-[#343848] border border-[#B09A69]/35 transition-colors"
          >
            NUEVA EXPEDICIÓN
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 font-display text-xs tracking-[0.15em] text-[#9A958E] hover:text-[#E6DFD3] transition-colors"
          >
            MENÚ PRINCIPAL
          </button>
        </div>
      </div>
    </div>
  );
};
