import React from 'react';
import { BIOME_CATALOG } from '../../game/expedition';
import { BiomeId, ExpeditionStats } from '../../game/types';

interface ExpeditionGateModalProps {
  stats: ExpeditionStats;
  weaponName: string;
  onStart: (biomeId: BiomeId) => void;
  onClose: () => void;
}

export const ExpeditionGateModal: React.FC<ExpeditionGateModalProps> = ({
  stats,
  weaponName,
  onStart,
  onClose,
}) => {
  const biome = BIOME_CATALOG.catacombs_ash;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Puerta de Expedición"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-7 border border-[#B09A69]/60 shadow-[0_22px_54px_rgba(0,0,0,0.88)] animate-modal-in"
        style={{ backgroundColor: 'rgba(18, 16, 23, 0.97)' }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#B09A69]/25 pb-3.5">
          <div>
            <p className="font-mono text-[10px] tracking-[0.24em] text-[#C66B38] uppercase">
              Puerta de Expedición
            </p>
            <h2 className="font-display font-bold text-xl sm:text-2xl tracking-[0.12em] text-[#E6DFD3] mt-0.5">
              {biome.name}
            </h2>
            <p className="font-mono text-[10px] text-[#8CC4C2] mt-0.5">
              {biome.subtitle} · {biome.roomCount} salas · {biome.estimatedMinutes}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 shrink-0 flex items-center justify-center border border-[#B09A69]/35 text-[#C8C0B4] hover:text-[#E6DFD3] hover:bg-[#292C39]"
          >
            ✕
          </button>
        </div>

        <p className="font-body italic text-sm text-[#C8C0B4] leading-relaxed mt-4">
          {biome.description}
        </p>

        {/* Expedition rules — clear permanent vs temporary distinction */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono">
          <div className="p-3 border border-[#639C9A]/40 bg-[#141E20]/80">
            <div className="text-[#8CC4C2] uppercase tracking-wider text-[10px] mb-1">
              Progreso permanente
            </div>
            <p className="font-body text-xs text-[#C8C0B4] leading-snug">
              Tu equipo equipado ({weaponName}), reliquias del jefe y récords nunca se pierden al morir.
            </p>
          </div>
          <div className="p-3 border border-[#C66B38]/40 bg-[#221714]/80">
            <div className="text-[#E2884C] uppercase tracking-wider text-[10px] mb-1">
              Botín temporal
            </div>
            <p className="font-body text-xs text-[#C8C0B4] leading-snug">
              Los objetos de cofres y élites se aseguran al extraer en la Capilla de Vigilia o vencer al Sacristán.
            </p>
          </div>
        </div>

        {/* Expedition History Strip */}
        <div className="mt-4 pt-3.5 border-t border-[#B09A69]/20 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums">
          <div>
            <div className="text-[9px] text-[#9A958E] uppercase tracking-wider">Completadas</div>
            <div className="text-base font-bold text-[#D6C18B]">{stats.expeditionsCompleted}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#9A958E] uppercase tracking-wider">Extracciones</div>
            <div className="text-base font-bold text-[#8CC4C2]">{stats.expeditionsExtracted}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#9A958E] uppercase tracking-wider">Fallidas</div>
            <div className="text-base font-bold text-[#E2884C]">{stats.expeditionsFailed}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#9A958E] uppercase tracking-wider">Secretos</div>
            <div className="text-base font-bold text-[#E6DFD3]">{stats.totalSecretsFound}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-confirm-descent="true"
            onClick={() => onStart(biome.id)}
            className="flex-1 min-h-[46px] py-3 font-display font-semibold text-sm tracking-[0.16em] text-[#100E13] bg-[#C66B38] hover:bg-[#E2884C] border border-[#D6C18B]/80 shadow-[0_6px_22px_rgba(198,107,56,0.35)] transition-colors"
          >
            DESCENDER
          </button>
          <button
            type="button"
            onClick={onClose}
            className="sm:w-36 min-h-[46px] py-3 font-display text-xs tracking-[0.14em] text-[#E6DFD3] bg-[#242632] hover:bg-[#2E3140] border border-[#B09A69]/35 transition-colors"
          >
            PERMANECER
          </button>
        </div>
      </div>
    </div>
  );
};
