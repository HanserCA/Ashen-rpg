import React from 'react';
import { LootDropNotification } from '../../game/types';
import { CATEGORY_LABELS, describeItemModifiers, getItemDefinition } from '../../game/items';
import { ItemIcon } from './ItemIcon';
import { RARITY_THEME } from './rarity';

interface LootToastProps {
  notification: LootDropNotification;
}

export const LootToast: React.FC<LootToastProps> = ({ notification }) => {
  const def = getItemDefinition(notification.item.defId);
  if (!def) return null;

  const theme = RARITY_THEME[notification.item.rarity];
  const statLines = describeItemModifiers(notification.item.modifiers).slice(0, 2);
  const originLabel =
    notification.source === 'boss'
      ? 'Reliquia del Sacristán'
      : notification.source === 'elite'
      ? 'Trofeo de élite'
      : notification.source === 'chest'
      ? 'Hallazgo de cofre'
      : notification.source === 'qa'
      ? 'Prueba QA'
      : 'Botín obtenido';

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,390px)] pointer-events-none animate-modal-in"
    >
      <div
        className="flex items-center gap-3.5 p-3 border"
        style={{
          backgroundColor: theme.bg,
          borderColor: theme.borderStrong,
          boxShadow: theme.glow === 'none' ? '0 12px 28px rgba(0,0,0,0.78)' : `0 12px 28px rgba(0,0,0,0.78), ${theme.glow}`,
        }}
      >
        <div
          className="w-14 h-14 shrink-0 p-1.5 flex items-center justify-center border bg-[#100E13]"
          style={{ borderColor: theme.border }}
        >
          <ItemIcon def={def} className="w-full h-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-mono tracking-[0.14em] uppercase" style={{ color: theme.text }}>
            {originLabel} · {theme.label} · {CATEGORY_LABELS[def.category]}
          </div>
          <div className="font-display font-bold text-sm sm:text-[15px] text-[#E6DFD3] truncate mt-0.5">
            {def.name}
          </div>
          <div className="font-mono text-[11px] text-[#C8C0B4] truncate mt-0.5">
            {statLines.join(' · ')}
          </div>
          <div className="text-[10px] font-body italic text-[#9A958E] mt-0.5">
            {notification.isNewPermanent ? 'Guardado permanente' : 'Botín temporal de expedición'}
          </div>
        </div>
      </div>
    </aside>
  );
};
