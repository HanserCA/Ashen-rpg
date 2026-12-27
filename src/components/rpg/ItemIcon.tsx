import React, { useState } from 'react';
import { ItemDefinition, RelicSvgId } from '../../game/types';

interface ItemIconProps {
  def: ItemDefinition;
  className?: string;
}

const RelicArtwork: React.FC<{ id: RelicSvgId; className?: string }> = ({ id, className = 'w-full h-full' }) => {
  switch (id) {
    case 'cracked_bell':
      return (
        <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="bellMetal" x1="20" y1="14" x2="76" y2="80" gradientUnits="userSpaceOnUse">
              <stop stopColor="#E6DFD3" />
              <stop offset="0.38" stopColor="#B09A69" />
              <stop offset="0.78" stopColor="#5D4D2E" />
              <stop offset="1" stopColor="#261F15" />
            </linearGradient>
            <radialGradient id="bellHalo" cx="0.5" cy="0.5" r="0.5">
              <stop stopColor="#9E344D" stopOpacity="0.45" />
              <stop offset="1" stopColor="#100E13" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="48" r="40" fill="url(#bellHalo)" />
          <path d="M40 16H56L54 24H42L40 16Z" fill="#7C6942" stroke="#100E13" strokeWidth="2" />
          <circle cx="48" cy="14" r="5" stroke="#D6C18B" strokeWidth="3" fill="none" />
          <path
            d="M48 22C34 22 28 36 27 52L20 68H76L69 52C68 36 62 22 48 22Z"
            fill="url(#bellMetal)"
            stroke="#100E13"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <ellipse cx="48" cy="68" rx="28" ry="6" fill="#2A2116" stroke="#D6C18B" strokeWidth="1.6" />
          <circle cx="48" cy="75" r="6" fill="#B09A69" stroke="#100E13" strokeWidth="2.2" />
          {/* Glowing crimson crack */}
          <path
            d="M52 25L45 39L51 48L44 61L48 67"
            stroke="#E2884C"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M52 25L45 39L51 48L44 61L48 67"
            stroke="#641F32"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M34 38C34 34 36 30 39 28" stroke="#E6DFD3" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'ash_heart':
      return (
        <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="heartCore" x1="48" y1="20" x2="48" y2="80" gradientUnits="userSpaceOnUse">
              <stop stopColor="#E2884C" />
              <stop offset="0.48" stopColor="#9E344D" />
              <stop offset="1" stopColor="#2A1219" />
            </linearGradient>
            <radialGradient id="emberGlow" cx="0.5" cy="0.5" r="0.5">
              <stop stopColor="#C66B38" stopOpacity="0.5" />
              <stop offset="1" stopColor="#100E13" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="50" r="38" fill="url(#emberGlow)" />
          <path
            d="M48 78C48 78 22 61 20 39C18.5 25 30 17 41 22C44.5 23.6 46.8 26.5 48 29C49.2 26.5 51.5 23.6 55 22C66 17 77.5 25 76 39C74 61 48 78 48 78Z"
            fill="url(#heartCore)"
            stroke="#100E13"
            strokeWidth="2.8"
          />
          {/* Bronze gothic cage ribs */}
          <path d="M48 27V75" stroke="#B09A69" strokeWidth="2.4" />
          <path d="M27 36C36 42 60 42 69 36" stroke="#D6C18B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M28 51C39 58 57 58 68 51" stroke="#B09A69" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="48" cy="46" r="5" fill="#FFDE8A" stroke="#100E13" strokeWidth="1.6" />
          <path d="M42 20L48 11L54 20" stroke="#B09A69" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );

    case 'pilgrim_eye':
      return (
        <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="eyeIris" cx="0.5" cy="0.5" r="0.5">
              <stop stopColor="#E6DFD3" />
              <stop offset="0.35" stopColor="#8CC4C2" />
              <stop offset="0.78" stopColor="#356666" />
              <stop offset="1" stopColor="#122124" />
            </radialGradient>
            <radialGradient id="eyeAura" cx="0.5" cy="0.5" r="0.5">
              <stop stopColor="#639C9A" stopOpacity="0.4" />
              <stop offset="1" stopColor="#100E13" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="48" r="38" fill="url(#eyeAura)" />
          {/* Aged iron gothic eye setting */}
          <path
            d="M48 16L62 28L82 48L62 68L48 80L34 68L14 48L34 28L48 16Z"
            fill="#1E212B"
            stroke="#B09A69"
            strokeWidth="2.2"
          />
          <path
            d="M16 48C26 32 37 26 48 26C59 26 70 32 80 48C70 64 59 70 48 70C37 70 26 64 16 48Z"
            fill="#12141A"
            stroke="#8CC4C2"
            strokeWidth="2"
          />
          <circle cx="48" cy="48" r="15" fill="url(#eyeIris)" stroke="#100E13" strokeWidth="2" />
          <ellipse cx="48" cy="48" rx="4.5" ry="10" fill="#100E13" />
          <circle cx="43" cy="43" r="3" fill="#E6DFD3" fillOpacity="0.88" />
        </svg>
      );

    case 'blood_oath':
      return (
        <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="oathGlow" cx="0.5" cy="0.5" r="0.5">
              <stop stopColor="#9E344D" stopOpacity="0.55" />
              <stop offset="1" stopColor="#100E13" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="waxSeal" x1="24" y1="22" x2="72" y2="78" gradientUnits="userSpaceOnUse">
              <stop stopColor="#B83E59" />
              <stop offset="0.55" stopColor="#641F32" />
              <stop offset="1" stopColor="#260A13" />
            </linearGradient>
          </defs>
          <circle cx="48" cy="48" r="38" fill="url(#oathGlow)" />
          {/* Broken parchment oath strips */}
          <path d="M36 58L28 84L40 77L46 86V58" fill="#B5A68E" stroke="#100E13" strokeWidth="2" strokeLinejoin="round" />
          <path d="M60 58L68 84L56 77L50 86V58" fill="#9E8F78" stroke="#100E13" strokeWidth="2" strokeLinejoin="round" />
          {/* Scalloped crimson wax seal */}
          <circle cx="48" cy="43" r="26" fill="url(#waxSeal)" stroke="#100E13" strokeWidth="2.8" />
          <circle cx="48" cy="43" r="19" stroke="#C69CE6" strokeOpacity="0.7" strokeWidth="1.6" />
          {/* Golden inverted sword & drop sigil */}
          <path d="M48 27V56M38 35H58" stroke="#D6C18B" strokeWidth="3" strokeLinecap="round" />
          <path d="M48 59L43 52H53L48 59Z" fill="#D6C18B" />
          <circle cx="48" cy="35" r="3" fill="#E6DFD3" />
        </svg>
      );
  }
};

/**
 * Renders original item artwork: WebP raster illustration for weapons/armors
 * (with safe SVG fallback) and bespoke hand-crafted SVG emblems for relics.
 */
export const ItemIcon: React.FC<ItemIconProps> = ({ def, className = 'w-full h-full' }) => {
  const [failed, setFailed] = useState(false);

  if (def.svgIconId) {
    return <RelicArtwork id={def.svgIconId} className={className} />;
  }

  if (def.imagePath && !failed) {
    return (
      <img
        src={def.imagePath}
        alt={def.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} object-contain select-none pointer-events-none`}
        draggable={false}
      />
    );
  }

  // Zero-broken-image fallback for offline/corrupted raster icons
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <rect x="8" y="8" width="48" height="48" stroke="#B09A69" strokeWidth="1.5" strokeOpacity="0.5" fill="#181A22" />
      <path d="M32 16V48M22 38H42" stroke="#D6C18B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
};
