import React, { useEffect, useMemo, useState } from 'react';
import { IMAGE_PATHS } from '../../game/config';
import { chromaKeyImageToDataUrl } from '../../game/assetProcessor';
import { InventoryState, ItemEquipSlot, PlayerStats } from '../../game/types';
import {
  SLOT_LABELS,
  computeEffectivePlayerStats,
  computeEquipmentBonuses,
  describeItemModifiers,
  getEquippedItems,
  getItemDefinition,
} from '../../game/items';
import { ItemIcon } from './ItemIcon';
import { RARITY_THEME } from './rarity';

interface EquipmentModalProps {
  inventory: InventoryState;
  onUnequipSlot: (slot: ItemEquipSlot) => void;
  onOpenInventoryForSlot: (slot: ItemEquipSlot) => void;
  onClose: () => void;
}

const ZERO_UPGRADES: PlayerStats['upgrades'] = {
  damage: 0,
  attackSpeed: 0,
  maxHp: 0,
  dashCooldown: 0,
  pickupRadius: 0,
  heal: 0,
};

const ChromaExiledPortrait: React.FC = () => {
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    chromaKeyImageToDataUrl(IMAGE_PATHS.exiled, 280).then((url) => {
      if (!active) return;
      if (url) setPortraitUrl(url);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (portraitUrl) {
    return (
      <img
        src={portraitUrl}
        alt="El Desterrado"
        className="w-36 h-36 sm:w-44 sm:h-44 object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.85)]"
      />
    );
  }

  return (
    <div
      className="w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center"
      aria-label="El Desterrado"
    >
      {failed ? (
        <svg viewBox="0 0 96 96" className="w-28 h-28 text-[#B09A69]/70" fill="none">
          <circle cx="48" cy="30" r="14" stroke="currentColor" strokeWidth="2.5" fill="#1C1E28" />
          <path
            d="M22 82c3-22 14-34 26-34s23 12 26 34H22Z"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="#1C1E28"
          />
        </svg>
      ) : (
        <div className="w-10 h-10 rounded-full border border-[#B09A69]/35 border-t-[#D6C18B] animate-spin" />
      )}
    </div>
  );
};

export const EquipmentModal: React.FC<EquipmentModalProps> = ({
  inventory,
  onUnequipSlot,
  onOpenInventoryForSlot,
  onClose,
}) => {
  const equipped = useMemo(() => getEquippedItems(inventory), [inventory]);
  const bonuses = useMemo(() => computeEquipmentBonuses(inventory), [inventory]);
  const stats = useMemo(() => computeEffectivePlayerStats(ZERO_UPGRADES, bonuses), [bonuses]);

  const renderSlotCard = (slot: ItemEquipSlot) => {
    const item = equipped[slot];
    const def = item ? getItemDefinition(item.defId) : null;
    const theme = item ? RARITY_THEME[item.rarity] : null;

    return (
      <div
        key={slot}
        className="p-3 border flex flex-col gap-2 min-h-[116px] justify-between transition-colors"
        style={{
          backgroundColor: theme ? theme.bg : 'rgba(20, 21, 27, 0.85)',
          borderColor: theme ? theme.border : 'rgba(176, 154, 105, 0.22)',
          boxShadow: theme && theme.glow !== 'none' ? theme.glow : undefined,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-wider uppercase text-[#9A958E]">
            {SLOT_LABELS[slot]}
          </span>
          {theme && (
            <span className="font-mono text-[10px] uppercase" style={{ color: theme.text }}>
              {theme.label}
            </span>
          )}
        </div>

        {item && def ? (
          <div className="flex items-center gap-2.5">
            <div
              className="w-12 h-12 shrink-0 p-1 bg-[#100E13] border flex items-center justify-center"
              style={{ borderColor: theme!.border }}
            >
              <ItemIcon def={def} className="w-full h-full" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-xs sm:text-[13px] text-[#E6DFD3] truncate">
                {def.name}
              </div>
              <div className="font-mono text-[10px] text-[#C8C0B4] line-clamp-2 mt-0.5 leading-snug">
                {describeItemModifiers(item.modifiers).slice(0, 2).join(' · ')}
              </div>
            </div>
          </div>
        ) : (
          <div className="font-body italic text-xs text-[#9A958E] py-2">Ranura vacía</div>
        )}

        <div className="flex items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => onOpenInventoryForSlot(slot)}
            className="flex-1 min-h-[36px] sm:min-h-[32px] px-2 font-mono text-[10px] uppercase tracking-wider border border-[#B09A69]/35 bg-[#181A22] hover:bg-[#292C39] text-[#E6DFD3] transition-colors whitespace-nowrap"
          >
            {item ? 'Cambiar' : 'Equipar'}
          </button>
          {item && slot !== 'weapon' && (
            <button
              type="button"
              onClick={() => onUnequipSlot(slot)}
              className="min-h-[36px] sm:min-h-[32px] px-2.5 font-mono text-[10px] uppercase tracking-wider border border-[#9E344D]/45 bg-[#201418] hover:bg-[#2E1A20] text-[#E2884C] transition-colors whitespace-nowrap"
            >
              Quitar
            </button>
          )}
        </div>
      </div>
    );
  };

  const statRows: Array<[string, string, string?]> = [
    ['Daño', `${stats.damage}`, '#E2884C'],
    ['Vel. ataque', `${stats.attackSpeed.toFixed(2)}x`],
    ['Alcance', `${stats.attackRange}px`],
    ['Retroceso', `${stats.knockbackPower}`],
    ['Defensa', `${stats.defense}`, stats.defense < 0 ? '#E2884C' : '#8CC4C2'],
    ['HP máx.', `${stats.maxHp}`, '#D6C18B'],
    ['Vel. mov.', `${stats.moveSpeed}`],
    ['Radio de imán', `${stats.pickupRadius}px`],
    ['Almas', `${Math.round(stats.soulGainMult * 100)}%`, '#8CC4C2'],
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Equipamiento del protagonista"
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] overflow-y-auto p-5 sm:p-7 border border-[#B09A69]/40 shadow-[0_22px_54px_rgba(0,0,0,0.9)] animate-modal-in"
        style={{ backgroundColor: '#141319' }}
      >
        <div className="flex items-start justify-between gap-2.5 sm:gap-4 pb-4 mb-5 border-b border-[#B09A69]/25">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] sm:tracking-[0.22em] text-[#B09A69] uppercase truncate">
              El Desterrado · Arsenal
            </p>
            <h2 className="font-display font-bold text-xl sm:text-3xl tracking-[0.08em] sm:tracking-[0.12em] text-[#E6DFD3] mt-0.5">
              EQUIPAMIENTO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 font-display text-[11px] sm:text-xs tracking-[0.1em] sm:tracking-[0.14em] uppercase border border-[#B09A69]/45 bg-[#181A22] hover:bg-[#292C39] text-[#E6DFD3] transition-colors whitespace-nowrap"
          >
            Cerrar
          </button>
        </div>

        {/* Paper-doll layout: slots surrounding El Desterrado on desktop, crisp stacked grid on mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px_1fr] gap-4 items-center">
          {/* Left Slots: Weapon + Armor */}
          <div className="flex flex-col gap-3">
            {renderSlotCard('weapon')}
            {renderSlotCard('armor')}
          </div>

          {/* Center Protagonist Pedestal */}
          <div className="flex flex-col items-center justify-center py-4 px-3 border border-[#B09A69]/20 bg-[radial-gradient(circle_at_50%_58%,rgba(176,154,105,0.16),rgba(16,14,19,0.95)_70%)]">
            <ChromaExiledPortrait />
            <div className="mt-2 font-display font-bold text-sm tracking-[0.14em] text-[#D6C18B]">
              EL DESTERRADO
            </div>
            <div className="font-mono text-[10px] text-[#9A958E] mt-0.5">
              {bonuses.weaponName}
            </div>
          </div>

          {/* Right Slots: 3 Relics */}
          <div className="flex flex-col gap-3">
            {renderSlotCard('relic1')}
            {renderSlotCard('relic2')}
            {renderSlotCard('relic3')}
          </div>
        </div>

        {/* Aggregated Effective Stats Strip */}
        <div className="mt-5 pt-4 border-t border-[#B09A69]/25">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#B09A69]">
              Estadísticas efectivas (Base + Equipo)
            </span>
            <button
              type="button"
              onClick={() => onOpenInventoryForSlot('weapon')}
              className="font-mono text-[11px] text-[#8CC4C2] hover:underline"
            >
              Abrir inventario completo
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 text-center">
            {statRows.map(([label, value, color]) => (
              <div key={label} className="p-2 border border-[#B09A69]/18 bg-[#100E13]">
                <div className="font-mono text-[9px] text-[#9A958E] uppercase truncate">{label}</div>
                <div
                  className="font-mono font-bold text-xs sm:text-sm tabular-nums mt-0.5"
                  style={{ color: color ?? '#E6DFD3' }}
                >
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
