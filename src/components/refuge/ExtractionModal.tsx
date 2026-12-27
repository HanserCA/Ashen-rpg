import React from 'react';
import { ItemInstance } from '../../game/types';
import { getItemDefinition } from '../../game/items';
import { RARITY_THEME } from '../rpg/rarity';

interface ExtractionModalProps {
  runLoot: ItemInstance[];
  roomsCleared: number;
  totalRooms: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ExtractionModal: React.FC<ExtractionModalProps> = ({
  runLoot,
  roomsCleared,
  totalRooms,
  onConfirm,
  onCancel,
}) => {
  const tempItems = runLoot.filter((it) => !it.permanent);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sello de Regreso"
    >
      <div
        className="w-full max-w-md p-6 border border-[#639C9A]/65 shadow-[0_22px_54px_rgba(0,0,0,0.88)] animate-modal-in text-center"
        style={{ backgroundColor: 'rgba(17, 19, 24, 0.97)' }}
      >
        <p className="font-mono text-[10px] tracking-[0.24em] text-[#8CC4C2] uppercase">
          Sello de Regreso
        </p>
        <h2 className="font-display font-bold text-2xl tracking-[0.12em] text-[#E6DFD3] mt-1">
          ¿Extraer al Refugio?
        </h2>
        <p className="font-body italic text-sm text-[#C8C0B4] mt-2 leading-snug">
          Saldrás con vida de las Catacumbas ({roomsCleared}/{totalRooms} salas despejadas) y todo tu botín temporal quedará asegurado permanentemente.
        </p>

        <div className="mt-4 pt-3 border-t border-[#639C9A]/25 text-left">
          <div className="font-mono text-[10px] tracking-wider uppercase text-[#8CC4C2] mb-2 text-center">
            Objetos a asegurar ({tempItems.length})
          </div>
          {tempItems.length === 0 ? (
            <p className="font-mono text-[11px] text-[#9A958E] text-center py-2">
              Sin botín temporal pendiente. Conservarás tu progreso de exploración.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {tempItems.map((it) => {
                const def = getItemDefinition(it.defId);
                if (!def) return null;
                const th = RARITY_THEME[it.rarity];
                return (
                  <div
                    key={it.uid}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 border bg-[#100E13]/85 text-[11px] font-mono"
                    style={{ borderColor: th.border }}
                  >
                    <span className="truncate" style={{ color: th.text }}>
                      {def.name}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#9A958E]">{th.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-confirm-extract="true"
            onClick={onConfirm}
            className="w-full min-h-[46px] py-3 font-display font-semibold text-sm tracking-[0.15em] text-[#100E13] bg-[#639C9A] hover:bg-[#8CC4C2] border border-[#C6EAE8]/70 transition-colors"
          >
            EXTRAER AHORA
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[42px] py-2.5 font-display text-xs tracking-[0.14em] text-[#C8C0B4] bg-[#21232E] hover:bg-[#2C2F3E] border border-[#B09A69]/30 transition-colors"
          >
            SEGUIR EXPLORANDO
          </button>
        </div>
      </div>
    </div>
  );
};
