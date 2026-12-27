import React from 'react';
import { RunSummary } from '../game/types';
import { formatTime } from '../game/rules';
import { getItemDefinition } from '../game/items';
import { RARITY_THEME } from './rpg/rarity';

interface EndScreenModalProps {
  summary: RunSummary;
  onReturnRefuge: () => void;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export const EndScreenModal: React.FC<EndScreenModalProps> = ({
  summary,
  onReturnRefuge,
  onPlayAgain,
  onTitle,
}) => {
  const victory = summary.outcome === 'victory';
  const extracted = summary.outcome === 'extracted';
  const survived = victory || extracted;

  const eyebrow = victory
    ? 'La campana ha cesado'
    : extracted
    ? 'Regreso seguro al santuario'
    : 'Tu vela se apaga en la ceniza';

  const heading = victory ? 'VICTORIA' : extracted ? 'EXTRAÍDO' : 'CAÍDO';
  const accentColor = victory ? '#D6C18B' : extracted ? '#8CC4C2' : '#9E344D';
  const borderColor = victory
    ? 'rgba(214, 193, 139, 0.65)'
    : extracted
    ? 'rgba(99, 156, 154, 0.65)'
    : 'rgba(158, 52, 77, 0.65)';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.85)' }}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto p-6 sm:p-7 border shadow-[0_20px_48px_rgba(0,0,0,0.88)] animate-modal-in text-center"
        style={{
          backgroundColor: 'rgba(20, 18, 25, 0.97)',
          borderColor,
        }}
      >
        <p
          className="font-mono text-[10px] sm:text-[11px] tracking-[0.24em] uppercase"
          style={{ color: accentColor }}
        >
          {eyebrow}
        </p>

        <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-[0.14em] text-[#E6DFD3] mt-1">
          {heading}
        </h2>

        <p className="mt-1 font-mono text-[10px] text-[#9A958E]">
          {summary.biomeName}
        </p>

        {import.meta.env.DEV && summary.isDiagnostic && (
          <p className="mt-2 font-mono text-[10px] tracking-[0.14em] uppercase text-[#8CC4C2]">
            Modo diagnóstico · Guardado real protegido
          </p>
        )}

        {(summary.newBestScore || summary.newBestTime) && (
          <p className="mt-2 font-mono text-xs text-[#8CC4C2]">
            Nuevo récord local registrado
          </p>
        )}

        {/* Run Metrics */}
        <div className="mt-5 grid grid-cols-4 gap-2 border-y border-[#B09A69]/25 py-3.5">
          <div>
            <div className="font-mono text-[9px] tracking-wider text-[#9A958E] uppercase">Tiempo</div>
            <div className="font-mono font-bold text-base text-[#E6DFD3] tabular-nums mt-0.5">
              {formatTime(summary.elapsedSec)}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-wider text-[#9A958E] uppercase">Salas</div>
            <div className="font-mono font-bold text-base text-[#8CC4C2] tabular-nums mt-0.5">
              {summary.roomsCleared}/{summary.totalRooms}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-wider text-[#9A958E] uppercase">Nivel</div>
            <div className="font-mono font-bold text-base text-[#D6C18B] tabular-nums mt-0.5">
              {summary.level}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-wider text-[#9A958E] uppercase">Abatidos</div>
            <div className="font-mono font-bold text-base text-[#E2884C] tabular-nums mt-0.5">
              {summary.kills}
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-1 text-xs font-mono text-[#C8C0B4]">
          <div>
            Puntuación: <strong className="text-[#E6DFD3] tabular-nums">{summary.score}</strong>
            <span className="mx-1.5 text-[#9A958E]">·</span>
            Secretos: <strong className="text-[#D6C18B] tabular-nums">{summary.secretsFound}</strong>
          </div>
          {!victory && summary.bossHpRemainingPct < 100 && (
            <div className="text-[#E2884C]">
              Salud restante del Sacristán: {summary.bossHpRemainingPct}%
            </div>
          )}
          <div className="mt-1.5 font-body italic text-sm text-[#D6C18B]">
            {summary.reward}
          </div>

          {!survived && summary.discardedTempCount > 0 && (
            <div className="mt-1 font-mono text-[10px] text-[#E2884C]">
              {summary.discardedTempCount} objeto(s) temporal(es) perdido(s). Tu equipo permanente sigue intacto.
            </div>
          )}

          {summary.runLoot.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[#B09A69]/20 text-left">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#B09A69] mb-1.5 text-center">
                Botín de la expedición ({summary.runLoot.length})
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {summary.runLoot.map((item) => {
                  const def = getItemDefinition(item.defId);
                  if (!def) return null;
                  const th = RARITY_THEME[item.rarity];
                  const kept =
                    survived ||
                    item.permanent ||
                    summary.promotedPermanentIds.includes(item.defId);
                  return (
                    <div key={item.uid} className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="truncate" style={{ color: th.text }}>
                        {def.name} · {th.label}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] ${kept ? 'text-[#8CC4C2]' : 'text-[#E2884C]'}`}
                      >
                        {kept ? 'Asegurado' : 'Perdido'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-return-refuge="true"
            onClick={onReturnRefuge}
            className="w-full min-h-[46px] py-3 font-display font-semibold text-sm tracking-[0.15em] text-[#100E13] bg-[#C66B38] hover:bg-[#E2884C] border border-[#D6C18B]/70 transition-colors"
          >
            REGRESAR AL REFUGIO
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full min-h-[42px] py-2.5 font-display text-xs tracking-[0.14em] text-[#E6DFD3] bg-[#242632] hover:bg-[#2F3242] border border-[#B09A69]/35 transition-colors"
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
