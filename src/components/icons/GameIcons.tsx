import React from 'react';
import { UpgradeId } from '../../game/types';

export function BrandEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Outer diamond crest */}
      <path
        d="M32 3L57 32L32 61L7 32L32 3Z"
        fill="#141118"
        stroke="#B09A69"
        strokeWidth="2"
      />
      <path
        d="M32 9L51 32L32 55L13 32L32 9Z"
        stroke="#641F32"
        strokeWidth="1.5"
      />
      {/* Stylized Abbey Bell + Sword */}
      <path
        d="M32 14V50"
        stroke="#D6C18B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M23 23H41"
        stroke="#D6C18B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M24 39C24 31 27.5 26 32 26C36.5 26 40 31 40 39L43 43H21L24 39Z"
        fill="#292C39"
        stroke="#B09A69"
        strokeWidth="1.8"
      />
      <circle cx="32" cy="45.5" r="2.6" fill="#C66B38" />
    </svg>
  );
}

export function UpgradeIcon({ id, accent }: { id: UpgradeId; accent: string }) {
  switch (id) {
    case 'damage':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path d="M19.5 4.5L10.5 13.5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14.5 4.5H19.5V9.5" stroke="#D6C18B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.5 11.5L12.5 16.5" stroke="#B09A69" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9.5 14.5L5 19" stroke="#E6DFD3" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'attackSpeed':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path d="M4 16C7.5 9.5 13 6 20 5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M6 19C9.5 13 14 9.5 20.5 9" stroke="#E6DFD3" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 20C14.5 16.5 17 14 21 13.5" stroke="#C66B38" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'maxHp':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path
            d="M12 3L19 6.5V12C19 16.5 15.8 19.7 12 21.5C8.2 19.7 5 16.5 5 12V6.5L12 3Z"
            fill="#2B141B"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M12 8.5V15.5M8.5 12H15.5" stroke="#E6DFD3" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'dashCooldown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path d="M4 12H15" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11 7L17 12L11 17" stroke="#E6DFD3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 7H9M3 17H8" stroke="#639C9A" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'pickupRadius':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke={accent} strokeWidth="1.6" strokeDasharray="3 3" />
          <path d="M12 7L15.5 12L12 17L8.5 12L12 7Z" fill="#639C9A" stroke="#E6DFD3" strokeWidth="1.5" />
        </svg>
      );
    case 'heal':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path
            d="M12 4C8.5 8 6 11.2 6 14.5C6 18 8.7 20.5 12 20.5C15.3 20.5 18 18 18 14.5C18 11.2 15.5 8 12 4Z"
            fill="#2B3424"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M12 11.5V16.5M9.5 14H14.5" stroke="#E6DFD3" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SwordIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M20 4L9 15" stroke="#E6DFD3" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M14 4H20V10" stroke="#E6DFD3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 12.5L11.5 17.5" stroke="#D6C18B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M8.5 15.5L4.5 19.5" stroke="#C66B38" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function DashIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 12H16" stroke="#8CC4C2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 6.5L18.5 12L12 17.5" stroke="#E6DFD3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 7H8.5M3.5 17H7.5" stroke="#639C9A" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function PauseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

export function VolumeIcon({ muted, className = 'w-4 h-4' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9H8L13 5V19L8 15H4V9Z" fill="currentColor" />
      {muted ? (
        <path d="M16.5 9.5L21 14M21 9.5L16.5 14" stroke="#E2884C" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path
          d="M16.5 8.5C18 10 18 14 16.5 15.5M19.5 6C22 9 22 15 19.5 18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function RestartIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 12A7 7 0 1 1 7.2 17.2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M4 8V12.5H8.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SkullIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3C7.6 3 4.5 6.1 4.5 10.2C4.5 12.7 5.8 14.8 7.5 16V19.5H16.5V16C18.2 14.8 19.5 12.7 19.5 10.2C19.5 6.1 16.4 3 12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="9.2" cy="11" r="1.4" fill="currentColor" />
      <circle cx="14.8" cy="11" r="1.4" fill="currentColor" />
      <path d="M10.5 16.5V19M13.5 16.5V19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BellIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3V5M7 15C7 10 9 6 12 6C15 6 17 10 17 15L19 18H5L7 15Z"
        fill="#2E1C22"
        stroke="#C66B38"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="19.5" r="1.8" fill="#D6C18B" />
    </svg>
  );
}
