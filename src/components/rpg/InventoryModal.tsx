import React, { useMemo, useState } from 'react';
import {
  InventoryState,
  ItemCategory,
  ItemEquipSlot,
  ItemInstance,
} from '../../game/types';
import {
  CATEGORY_LABELS,
  RELIC_SLOTS,
  SLOT_LABELS,
  compareItemWithEquipped,
  describeItemModifiers,
  findEquippedSlot,
  getItemDefinition,
  rarityRank,
} from '../../game/items';
import { ItemIcon } from './ItemIcon';
import { RARITY_THEME } from './rarity';

interface InventoryModalProps {
  inventory: InventoryState;
  initialFilter?: 'all' | ItemCategory;
  preferredRelicSlot?: ItemEquipSlot | null;
  onEquipItem: (uid: string, slot?: ItemEquipSlot) => void;
  onUnequipSlot: (slot: ItemEquipSlot) => void;
  onOpenEquipment: () => void;
  onClose: () => void;
}

const FILTER_TABS: Array<{ id: 'all' | ItemCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'armor', label: 'Armaduras' },
  { id: 'relic', label: 'Reliquias' },
];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  initialFilter = 'all',
  preferredRelicSlot = null,
  onEquipItem,
  onUnequipSlot,
  onOpenEquipment,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | ItemCategory>(initialFilter);
  const [targetRelicSlot, setTargetRelicSlot] = useState<ItemEquipSlot>(
    preferredRelicSlot && RELIC_SLOTS.includes(preferredRelicSlot) ? preferredRelicSlot : 'relic1'
  );

  const sortedFiltered = useMemo(() => {
    const list = inventory.items.filter((it) => {
      if (filter === 'all') return true;
      const def = getItemDefinition(it.defId);
      return def?.category === filter;
    });
    return [...list].sort((a, b) => {
      const aEq = findEquippedSlot(inventory, a.uid) ? 1 : 0;
      const bEq = findEquippedSlot(inventory, b.uid) ? 1 : 0;
      if (aEq !== bEq) return bEq - aEq;
      const rDiff = rarityRank(b.rarity) - rarityRank(a.rarity);
      if (rDiff !== 0) return rDiff;
      return b.obtainedAt - a.obtainedAt;
    });
  }, [inventory, filter]);

  const [selectedUid, setSelectedUid] = useState<string | null>(() => sortedFiltered[0]?.uid ?? null);

  const selectedItem: ItemInstance | null =
    sortedFiltered.find((it) => it.uid === selectedUid) ?? sortedFiltered[0] ?? null;
  const selectedDef = selectedItem ? getItemDefinition(selectedItem.defId) : null;
  const selectedSlot = selectedItem ? findEquippedSlot(inventory, selectedItem.uid) : null;
  const selectedTheme = selectedItem ? RARITY_THEME[selectedItem.rarity] : null;

  const statDiffs = useMemo(() => {
    if (!selectedItem || !selectedDef) return [];
    if (selectedSlot) return [];
    return compareItemWithEquipped(
      inventory,
      selectedItem,
      selectedDef.category === 'relic' ? targetRelicSlot : undefined
    );
  }, [inventory, selectedItem, selectedDef, selectedSlot, targetRelicSlot]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ backgroundColor: 'rgba(10, 8, 13, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Inventario"
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] flex flex-col p-4 sm:p-6 border border-[#B09A69]/40 shadow-[0_22px_54px_rgba(0,0,0,0.9)] animate-modal-in overflow-y-auto lg:overflow-hidden"
        style={{ backgroundColor: '#141319' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-[#B09A69]/25 shrink-0">
          <div>
            <p className="font-mono text-[10px] tracking-[0.22em] text-[#B09A69] uppercase">
              Colección · {inventory.items.length} objetos
            </p>
            <h2 className="font-display font-bold text-xl sm:text-3xl tracking-[0.1em] sm:tracking-[0.12em] text-[#E6DFD3] mt-0.5">
              INVENTARIO
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenEquipment}
              className="min-h-[40px] px-3.5 font-display text-xs tracking-[0.12em] uppercase border border-[#8CC4C2]/45 bg-[#162223] hover:bg-[#1E3032] text-[#8CC4C2] transition-colors whitespace-nowrap"
            >
              Equipamiento
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 font-display text-xs tracking-[0.12em] uppercase border border-[#B09A69]/45 bg-[#181A22] hover:bg-[#292C39] text-[#E6DFD3] transition-colors whitespace-nowrap"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 py-3.5 shrink-0">
          {FILTER_TABS.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[38px] px-3.5 font-mono text-[11px] uppercase tracking-wider border transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D6C18B] bg-[#262018] text-[#D6C18B] font-semibold'
                    : 'border-[#B09A69]/25 bg-[#181A22] text-[#9A958E] hover:text-[#E6DFD3]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Main Split: Scrollable Card Grid + Comparison Inspector */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_340px] gap-4 lg:overflow-hidden">
          {/* Card Grid */}
          <div className="overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start max-h-[34vh] lg:max-h-[58vh] shrink-0 lg:shrink">
            {sortedFiltered.length === 0 ? (
              <div className="col-span-full p-8 text-center font-body italic text-sm text-[#9A958E] border border-[#B09A69]/15 bg-[#100E13]">
                No tienes objetos en esta categoría todavía. Explora la abadía o abre cofres para obtener botín.
              </div>
            ) : (
              sortedFiltered.map((it) => {
                const def = getItemDefinition(it.defId);
                if (!def) return null;
                const theme = RARITY_THEME[it.rarity];
                const eqSlot = findEquippedSlot(inventory, it.uid);
                const isSelected = selectedItem?.uid === it.uid;

                return (
                  <button
                    key={it.uid}
                    type="button"
                    onClick={() => setSelectedUid(it.uid)}
                    className="text-left p-3 border flex items-center gap-3 transition-all"
                    style={{
                      backgroundColor: isSelected ? theme.bg : 'rgba(20, 20, 26, 0.92)',
                      borderColor: isSelected ? theme.borderStrong : theme.border,
                      boxShadow: isSelected && theme.glow !== 'none' ? theme.glow : undefined,
                    }}
                  >
                    <div
                      className="w-14 h-14 shrink-0 p-1 bg-[#100E13] border flex items-center justify-center"
                      style={{ borderColor: theme.border }}
                    >
                      <ItemIcon def={def} className="w-full h-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase">
                        <span style={{ color: theme.text }}>{theme.label}</span>
                        <span aria-hidden="true" className="text-[#9A958E]">·</span>
                        <span className="text-[#9A958E]">{CATEGORY_LABELS[def.category]}</span>
                      </div>
                      <div className="font-display font-bold text-sm text-[#E6DFD3] truncate mt-0.5">
                        {def.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#C8C0B4] truncate mt-0.5">
                        {describeItemModifiers(it.modifiers)[0]}
                      </div>
                      <div className="font-mono text-[10px] mt-0.5 text-[#8CC4C2]">
                        {eqSlot
                          ? `Equipado · ${SLOT_LABELS[eqSlot]}`
                          : it.permanent
                          ? 'Permanente'
                          : 'Temporal'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Detail & Stat Comparison Panel */}
          <aside className="p-3.5 sm:p-4 border border-[#B09A69]/30 bg-[#100E13] flex flex-col gap-3 lg:overflow-y-auto lg:max-h-[58vh]">
            {selectedItem && selectedDef && selectedTheme ? (
              <>
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-18 h-18 shrink-0 p-1.5 border bg-[#141319] flex items-center justify-center"
                    style={{ borderColor: selectedTheme.borderStrong, boxShadow: selectedTheme.glow }}
                  >
                    <ItemIcon def={selectedDef} className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider" style={{ color: selectedTheme.text }}>
                      {selectedTheme.label} · {CATEGORY_LABELS[selectedDef.category]}
                    </div>
                    <h3 className="font-display font-bold text-base text-[#E6DFD3] leading-snug mt-0.5">
                      {selectedDef.name}
                    </h3>
                    <div className="font-mono text-[10px] text-[#9A958E] mt-0.5">
                      {selectedItem.permanent ? 'Desbloqueado permanente' : 'Botín de expedición'}
                    </div>
                  </div>
                </div>

                <p className="font-body text-xs sm:text-[13px] text-[#C8C0B4] leading-relaxed">
                  {selectedDef.description}
                </p>

                {selectedDef.specialNote && (
                  <p className="font-body italic text-xs text-[#D6C18B]">
                    {selectedDef.specialNote}
                  </p>
                )}

                {/* Modifiers */}
                <div className="pt-2.5 border-t border-[#B09A69]/20">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#B09A69] mb-1.5">
                    Modificadores
                  </div>
                  <ul className="space-y-1 font-mono text-xs text-[#E6DFD3]">
                    {describeItemModifiers(selectedItem.modifiers).map((line) => (
                      <li key={line} className={line.startsWith('-') ? 'text-[#E2884C]' : 'text-[#E6DFD3]'}>
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Relic Slot Selector when equipping a Relic */}
                {selectedDef.category === 'relic' && !selectedSlot && (
                  <div className="pt-2.5 border-t border-[#B09A69]/20">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#9A958E] mb-1.5">
                      Ranura de reliquia
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {RELIC_SLOTS.map((rs, idx) => (
                        <button
                          key={rs}
                          type="button"
                          onClick={() => setTargetRelicSlot(rs)}
                          className={`min-h-[36px] px-2 font-mono text-[10px] uppercase border transition-colors ${
                            targetRelicSlot === rs
                              ? 'border-[#D6C18B] bg-[#262018] text-[#D6C18B]'
                              : 'border-[#B09A69]/25 bg-[#181A22] text-[#9A958E]'
                          }`}
                        >
                          Ranura {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live Comparison vs Equipped */}
                {!selectedSlot && statDiffs.length > 0 && (
                  <div className="pt-2.5 border-t border-[#B09A69]/20">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#8CC4C2] mb-1.5">
                      Comparación al equipar
                    </div>
                    <div className="space-y-1 font-mono text-[11px] tabular-nums">
                      {statDiffs.map((d) => (
                        <div key={d.key} className="flex items-center justify-between gap-2">
                          <span className="text-[#9A958E]">{d.label}</span>
                          <span>
                            <span className="text-[#9A958E]">{d.currentText} → </span>
                            <span className="text-[#E6DFD3]">{d.candidateText}</span>
                            <span
                              className={`ml-1.5 font-semibold ${
                                d.trend === 'better' ? 'text-[#8BBF78]' : 'text-[#E2884C]'
                              }`}
                            >
                              ({d.deltaText})
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Equip / Unequip Action */}
                <div className="mt-auto pt-3">
                  {selectedSlot ? (
                    <div className="space-y-2">
                      <div className="text-center font-mono text-[10px] uppercase tracking-wider text-[#8CC4C2]">
                        Equipado en {SLOT_LABELS[selectedSlot]}
                      </div>
                      {selectedSlot !== 'weapon' && (
                        <button
                          type="button"
                          onClick={() => onUnequipSlot(selectedSlot)}
                          className="w-full min-h-[44px] font-display font-semibold text-xs tracking-[0.14em] uppercase border border-[#9E344D]/60 bg-[#231419] hover:bg-[#311A21] text-[#E2884C] transition-colors"
                        >
                          Desequipar
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onEquipItem(
                          selectedItem.uid,
                          selectedDef.category === 'relic' ? targetRelicSlot : undefined
                        )
                      }
                      className="w-full min-h-[44px] font-display font-semibold text-xs tracking-[0.16em] uppercase border border-[#D6C18B]/70 bg-[#C66B38] hover:bg-[#E2884C] text-[#100E13] transition-colors"
                    >
                      Equipar ahora
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="m-auto text-center font-body italic text-sm text-[#9A958E]">
                Selecciona un objeto para consultar sus estadísticas y compararlo con tu equipo.
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
