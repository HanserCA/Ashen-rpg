import React, { useEffect, useState } from 'react';
import { ItemRarity, QaDiagnostics, QaScenarioId, RoomKind, RunOutcome } from '../../game/types';

interface DevQAPanelProps {
  onStartScenario: (scenario: QaScenarioId) => void;
  onEnterRefuge: () => void;
  onJumpToRoomKind: (kind: RoomKind) => void;
  onClearCurrentRoom: () => void;
  onOpenLevelUp: () => void;
  onTriggerEnd: (outcome: RunOutcome) => void;
  onSetInvulnerable: (enabled: boolean) => void;
  onSetEnemyAiPaused: (paused: boolean) => void;
  onSpawnLootDrop: (defId: string, rarity: ItemRarity) => void;
  onSpawnChest: () => void;
  onOpenEquipment: () => void;
  onOpenInventory: () => void;
  onGetDiagnostics: () => QaDiagnostics | null;
  onExitQA: () => void;
}

const SCENARIO_BUTTONS: Array<{ id: QaScenarioId; label: string }> = [
  { id: 'player', label: 'El Desterrado' },
  { id: 'hollow', label: 'Hueco Errante' },
  { id: 'larva', label: 'Larva de Ceniza' },
  { id: 'wraith', label: 'Espectro' },
  { id: 'enemies', label: '3 Enemigos juntos' },
  { id: 'boss_p1', label: 'Jefe · Fase I' },
  { id: 'boss_p2', label: 'Jefe · Fase II' },
];

const ROOM_JUMP_BUTTONS: Array<{ kind: RoomKind; label: string }> = [
  { kind: 'entry', label: 'Entrada' },
  { kind: 'combat', label: 'Combate' },
  { kind: 'corridor', label: 'Corredor' },
  { kind: 'treasure', label: 'Tesoro' },
  { kind: 'secret', label: 'Secreta' },
  { kind: 'rest', label: 'Vigilia' },
  { kind: 'elite', label: 'Élite' },
  { kind: 'boss', label: 'Jefe' },
];

const LOOT_TEST_BUTTONS: Array<{ defId: string; rarity: ItemRarity; label: string }> = [
  { defId: 'weapon_axe_gravedigger', rarity: 'epic', label: 'Hacha Épica' },
  { defId: 'weapon_dagger_penitent', rarity: 'rare', label: 'Daga Rara' },
  { defId: 'armor_ash', rarity: 'rare', label: 'Coraza Rara' },
  { defId: 'vestment_heretic', rarity: 'epic', label: 'Vestidura' },
  { defId: 'relic_cracked_bell', rarity: 'legendary', label: 'Campana Leg.' },
  { defId: 'relic_blood_oath', rarity: 'epic', label: 'Juramento' },
];

export const DevQAPanel: React.FC<DevQAPanelProps> = ({
  onStartScenario,
  onEnterRefuge,
  onJumpToRoomKind,
  onClearCurrentRoom,
  onOpenLevelUp,
  onTriggerEnd,
  onSetInvulnerable,
  onSetEnemyAiPaused,
  onSpawnLootDrop,
  onSpawnChest,
  onOpenEquipment,
  onOpenInventory,
  onGetDiagnostics,
  onExitQA,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [diag, setDiag] = useState<QaDiagnostics | null>(() => onGetDiagnostics());

  useEffect(() => {
    const id = window.setInterval(() => {
      setDiag(onGetDiagnostics());
    }, 300);
    return () => window.clearInterval(id);
  }, [onGetDiagnostics]);

  const invuln = diag?.invulnerable ?? true;
  const aiPaused = diag?.enemyAiPaused ?? false;

  if (collapsed) {
    return (
      <div className="fixed bottom-16 left-3 z-[60] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase border border-[#8CC4C2]/60 text-[#8CC4C2] hover:bg-[#1E3032] transition-colors shadow-[0_6px_18px_rgba(0,0,0,0.7)]"
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.94)' }}
        >
          QA LAB (DEV)
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Laboratorio QA de desarrollo"
      className="fixed bottom-3 left-3 z-[60] w-[320px] max-w-[calc(100vw-24px)] max-h-[86vh] overflow-y-auto p-3.5 border border-[#8CC4C2]/55 shadow-[0_14px_34px_rgba(0,0,0,0.85)] font-mono text-[11px] text-[#E6DFD3]"
      style={{ backgroundColor: 'rgba(14, 13, 18, 0.95)' }}
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#B09A69]/25">
        <div>
          <span className="font-bold tracking-[0.14em] text-[#8CC4C2] uppercase">
            Laboratorio QA
          </span>
          <span className="ml-1.5 text-[10px] text-[#9A958E]">DEV</span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="px-2 py-0.5 text-[10px] border border-[#B09A69]/30 text-[#C8C0B4] hover:text-[#E6DFD3]"
        >
          OCULTAR
        </button>
      </div>

      {/* Phase 5 Refuge & Expedition Navigation */}
      <div className="text-[10px] text-[#B09A69] uppercase tracking-wider mb-1.5">
        Refugio y Expedición (Fase 5)
      </div>
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        <button
          type="button"
          onClick={() => {
            onEnterRefuge();
            setDiag(onGetDiagnostics());
          }}
          className="py-1.5 px-2 text-center border border-[#D6C18B]/55 bg-[#241E16] text-[#D6C18B] hover:bg-[#2F271D] text-[10px]"
        >
          Ir al Refugio
        </button>
        <button
          type="button"
          onClick={() => {
            onClearCurrentRoom();
            setDiag(onGetDiagnostics());
          }}
          className="py-1.5 px-2 text-center border border-[#639C9A]/55 bg-[#162223] text-[#8CC4C2] hover:bg-[#1E3032] text-[10px]"
        >
          Despejar sala
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1 mb-2.5">
        {ROOM_JUMP_BUTTONS.map((r) => {
          const active = diag?.mode === 'expedition' && diag.roomKind === r.kind;
          return (
            <button
              key={r.kind}
              type="button"
              onClick={() => {
                onJumpToRoomKind(r.kind);
                setDiag(onGetDiagnostics());
              }}
              className={`py-1 px-1 text-center border text-[9px] transition-colors ${
                active
                  ? 'border-[#8CC4C2] bg-[#162223] text-[#8CC4C2] font-semibold'
                  : 'border-[#B09A69]/25 bg-[#181A22] text-[#C8C0B4] hover:border-[#B09A69]/65'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {/* Entities & Boss */}
      <div className="text-[10px] text-[#B09A69] uppercase tracking-wider mb-1.5">
        Escenarios aislados
      </div>
      <div className="grid grid-cols-2 gap-1.5 mb-2.5">
        {SCENARIO_BUTTONS.map((b) => {
          const active = diag?.scenario === b.id && diag.qaActive;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                onStartScenario(b.id);
                setDiag(onGetDiagnostics());
              }}
              className={`py-1.5 px-2 text-left border transition-colors ${
                active
                  ? 'border-[#8CC4C2] bg-[#162223] text-[#8CC4C2] font-semibold'
                  : 'border-[#B09A69]/25 bg-[#181A22] text-[#E6DFD3] hover:border-[#B09A69]/65'
              }`}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      {/* RPG Gear & Loot Testing */}
      <div className="text-[10px] text-[#B09A69] uppercase tracking-wider mb-1.5">
        Botín y equipo RPG (aislado)
      </div>
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {LOOT_TEST_BUTTONS.map((b) => (
          <button
            key={b.defId}
            type="button"
            onClick={() => {
              onSpawnLootDrop(b.defId, b.rarity);
              setDiag(onGetDiagnostics());
            }}
            className="py-1 px-2 text-left border border-[#B09A69]/25 bg-[#181A22] text-[#C8C0B4] hover:border-[#D6C18B]/70 hover:text-[#E6DFD3] text-[10px]"
          >
            + {b.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            onSpawnChest();
            setDiag(onGetDiagnostics());
          }}
          className="col-span-2 py-1 px-2 text-center border border-[#639C9A]/45 bg-[#162223] text-[#8CC4C2] hover:bg-[#1E3032] text-[10px]"
        >
          Generar cofre cerca
        </button>
        <button
          type="button"
          onClick={onOpenEquipment}
          className="py-1 px-2 border border-[#D6C18B]/40 bg-[#1D1916] text-[#D6C18B] text-[10px]"
        >
          Abrir Equipo
        </button>
        <button
          type="button"
          onClick={onOpenInventory}
          className="py-1 px-2 border border-[#639C9A]/45 bg-[#162223] text-[#8CC4C2] text-[10px]"
        >
          Abrir Inventario
        </button>
      </div>

      {/* Modals & Outcomes */}
      <div className="text-[10px] text-[#B09A69] uppercase tracking-wider mb-1.5">
        Sistemas y pantallas
      </div>
      <div className="grid grid-cols-3 gap-1.5 mb-2.5">
        <button
          type="button"
          onClick={() => {
            onOpenLevelUp();
            setDiag(onGetDiagnostics());
          }}
          className="col-span-3 py-1.5 px-2 text-center border border-[#D6C18B]/45 bg-[#241E16] text-[#D6C18B] hover:bg-[#2E261B] transition-colors"
        >
          Mostrar selección de mejoras
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerEnd('victory');
            setDiag(onGetDiagnostics());
          }}
          className="py-1.5 px-1 border border-[#D6C18B]/45 bg-[#1B1914] text-[#D6C18B] hover:bg-[#2A261B] text-[10px]"
        >
          Victoria
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerEnd('extracted');
            setDiag(onGetDiagnostics());
          }}
          className="py-1.5 px-1 border border-[#639C9A]/55 bg-[#142022] text-[#8CC4C2] hover:bg-[#1C2E30] text-[10px]"
        >
          Extraído
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerEnd('defeat');
            setDiag(onGetDiagnostics());
          }}
          className="py-1.5 px-1 border border-[#9E344D]/60 bg-[#231419] text-[#E2884C] hover:bg-[#311A21] text-[10px]"
        >
          Derrota
        </button>
      </div>

      {/* Safety toggles */}
      <div className="grid grid-cols-2 gap-1.5 mb-2.5">
        <button
          type="button"
          onClick={() => {
            onSetInvulnerable(!invuln);
            setDiag(onGetDiagnostics());
          }}
          className={`py-1 px-2 border text-[10px] ${
            invuln
              ? 'border-[#639C9A]/60 text-[#8CC4C2] bg-[#162223]'
              : 'border-[#B09A69]/25 text-[#9A958E] bg-[#181A22]'
          }`}
        >
          Jugador inmortal: {invuln ? 'SÍ' : 'NO'}
        </button>
        <button
          type="button"
          onClick={() => {
            onSetEnemyAiPaused(!aiPaused);
            setDiag(onGetDiagnostics());
          }}
          className={`py-1 px-2 border text-[10px] ${
            aiPaused
              ? 'border-[#E2884C]/60 text-[#E2884C] bg-[#241B14]'
              : 'border-[#B09A69]/25 text-[#9A958E] bg-[#181A22]'
          }`}
        >
          Congelar IA: {aiPaused ? 'SÍ' : 'NO'}
        </button>
      </div>

      {/* Live Texture, Graph & Stat Telemetry */}
      {diag && (
        <div className="mb-2.5 p-2 border border-[#B09A69]/20 bg-[#100E13] text-[10px] space-y-1 text-[#C8C0B4]">
          <div className="flex justify-between">
            <span>Modo / Sala</span>
            <span className="text-[#8CC4C2] truncate ml-2">
              {diag.mode} · {diag.roomKind} ({diag.roomCleared ? 'OK' : 'Lock'})
            </span>
          </div>
          <div className="flex justify-between">
            <span>Grafo BFS / Progreso</span>
            <span className={diag.graphValid ? 'text-[#8CC4C2]' : 'text-[#E2884C]'}>
              {diag.graphValid ? 'VÁLIDO' : 'ERR'} · {diag.roomsClearedCount}/{diag.totalRoomsCount} · Sec {diag.secretsFound}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Botín temporal / Drops</span>
            <span className="text-[#D6C18B]">
              {diag.tempLootCount} temp · {diag.activeDrops} suelo
            </span>
          </div>
          <div className="flex justify-between">
            <span>Arma</span>
            <span className="text-[#D6C18B] truncate ml-2">{diag.weaponName}</span>
          </div>
          <div className="flex justify-between">
            <span>Daño / Vel. / Def</span>
            <span className="text-[#E6DFD3]">
              {diag.playerDamage} · {diag.playerAttackSpeed.toFixed(2)}x · {diag.playerDefense}
            </span>
          </div>
          <div className="flex justify-between">
            <span>HP · Nivel · Activos</span>
            <span className="text-[#D6C18B]">
              {diag.playerHp}/{diag.playerMaxHp} · NV {diag.playerLevel} · {diag.aliveEnemies}
            </span>
          </div>
          {diag.bossActive && (
            <div className="flex justify-between text-[#E2884C]">
              <span>Sacristán F{diag.bossPhase}</span>
              <span>
                {diag.bossHp}/{diag.bossMaxHp} {diag.bossAttackLabel ? `· ${diag.bossAttackLabel}` : ''}
              </span>
            </div>
          )}
          {diag.graphErrors.length > 0 && (
            <div className="text-[9px] text-[#E2884C] leading-tight">
              Err grafo: {diag.graphErrors.join(' | ')}
            </div>
          )}
          <div className="pt-1 border-t border-[#B09A69]/15 text-[9px] text-[#9A958E] leading-tight">
            Texturas:{' '}
            {diag.textures
              .filter((t) => t.exists)
              .map((t) => `${t.key.replace('sprite_', '').replace('prop_', '')} ${t.width}×${t.height}`)
              .join(' · ')}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onExitQA}
        className="w-full py-2 text-center font-semibold tracking-[0.1em] uppercase border border-[#B09A69]/55 bg-[#292C39] text-[#E6DFD3] hover:bg-[#343848] transition-colors"
      >
        Volver al estado normal
      </button>
      <p className="mt-1.5 text-[9px] text-center text-[#9A958E]">
        Aislado · No modifica récords ni botín guardado
      </p>
    </aside>
  );
};
