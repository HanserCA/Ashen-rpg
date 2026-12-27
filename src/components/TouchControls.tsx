import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VirtualInputState } from '../game/types';
import { DashIcon, SwordIcon } from './icons/GameIcons';

interface TouchControlsProps {
  visible: boolean;
  dashCooldownRatio: number;
  interactLabel?: string | null;
  onInteract?: () => void;
  onChange: (input: VirtualInputState) => void;
}

const JOY_RADIUS = 48;

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  dashCooldownRatio,
  interactLabel,
  onInteract,
  onChange,
}) => {
  const inputRef = useRef<VirtualInputState>({
    moveX: 0,
    moveY: 0,
    attackPressed: false,
    dashPressed: false,
  });
  const joyPointerRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [attackActive, setAttackActive] = useState(false);
  const [dashActive, setDashActive] = useState(false);

  const emit = useCallback(() => {
    onChange({ ...inputRef.current });
  }, [onChange]);

  // Clear stuck virtual input whenever overlay hides (pause, level-up, game over)
  useEffect(() => {
    if (!visible) {
      joyPointerRef.current = null;
      inputRef.current = { moveX: 0, moveY: 0, attackPressed: false, dashPressed: false };
      setKnobOffset({ x: 0, y: 0 });
      setAttackActive(false);
      setDashActive(false);
      onChange({ moveX: 0, moveY: 0, attackPressed: false, dashPressed: false });
    }
  }, [visible, onChange]);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    inputRef.current.moveX = clamped > 6 ? ox / JOY_RADIUS : 0;
    inputRef.current.moveY = clamped > 6 ? oy / JOY_RADIUS : 0;
    emit();
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
    inputRef.current.moveY = 0;
    emit();
  };

  if (!visible) return null;

  const dashReady = dashCooldownRatio <= 0.01;
  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(1, dashCooldownRatio)));

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-25 pointer-events-none flex items-end justify-between px-4 sm:px-7"
      style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
    >
      {/* Left: Large Responsive Virtual Joystick */}
      <div
        role="group"
        aria-label="Joystick de movimiento"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto relative w-[114px] h-[114px] sm:w-[124px] sm:h-[124px] rounded-full border-2 border-[#B09A69]/45 touch-none flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
        style={{ backgroundColor: 'rgba(16, 14, 19, 0.56)' }}
      >
        <div className="absolute w-18 h-18 sm:w-20 sm:h-20 rounded-full border border-[#B09A69]/20" />
        <div
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-[#D6C18B]/80 shadow-[0_4px_14px_rgba(0,0,0,0.7)]"
          style={{
            backgroundColor: 'rgba(41, 44, 57, 0.9)',
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right: Optional Interact + Attack & Dash Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 touch-none">
        {interactLabel && onInteract && (
          <button
            type="button"
            aria-label={interactLabel}
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className="min-h-[42px] px-3.5 border border-[#8CC4C2]/80 text-[#E6DFD3] font-mono text-[10px] tracking-[0.14em] uppercase shadow-[0_8px_20px_rgba(0,0,0,0.72)] active:scale-95 transition-transform"
            style={{ backgroundColor: 'rgba(20, 36, 38, 0.92)' }}
          >
            USAR · {interactLabel}
          </button>
        )}
        <div className="flex items-end gap-4">
        {/* Dash Button with Radial Cooldown */}
        <button
          type="button"
          aria-label="Esquivar"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDashActive(true);
            inputRef.current.dashPressed = true;
            emit();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setDashActive(false);
            inputRef.current.dashPressed = false;
            emit();
          }}
          onPointerCancel={() => {
            setDashActive(false);
            inputRef.current.dashPressed = false;
            emit();
          }}
          className={`relative w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center border-2 transition-transform touch-none ${
            dashActive ? 'scale-95' : 'scale-100'
          } ${dashReady ? 'border-[#8CC4C2]/80 text-[#E6DFD3]' : 'border-[#639C9A]/35 text-[#9A958E]'}`}
          style={{ backgroundColor: 'rgba(16, 14, 19, 0.72)' }}
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 68 68">
            <circle
              cx="34"
              cy="34"
              r="30"
              fill="none"
              stroke="rgba(99, 156, 154, 0.25)"
              strokeWidth="3"
            />
            <circle
              cx="34"
              cy="34"
              r="30"
              fill="none"
              stroke="#639C9A"
              strokeWidth="3"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <DashIcon className="w-6 h-6" />
          <span className="font-mono text-[9px] tracking-wider mt-0.5">ESQUIVA</span>
        </button>

        {/* Primary Attack Button */}
        <button
          type="button"
          aria-label="Atacar"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setAttackActive(true);
            inputRef.current.attackPressed = true;
            emit();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setAttackActive(false);
            inputRef.current.attackPressed = false;
            emit();
          }}
          onPointerCancel={() => {
            setAttackActive(false);
            inputRef.current.attackPressed = false;
            emit();
          }}
          className={`w-[84px] h-[84px] rounded-full flex flex-col items-center justify-center border-2 transition-transform touch-none shadow-[0_8px_24px_rgba(198,107,56,0.3)] ${
            attackActive ? 'scale-95 border-[#E2884C]' : 'scale-100 border-[#D6C18B]/80'
          }`}
          style={{ backgroundColor: 'rgba(100, 31, 50, 0.85)' }}
        >
          <SwordIcon className="w-7 h-7" />
          <span className="font-mono text-[10px] font-semibold tracking-wider text-[#E6DFD3] mt-0.5">
            ATACAR
          </span>
        </button>
        </div>
      </div>
    </div>
  );
};
