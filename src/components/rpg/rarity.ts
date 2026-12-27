import { ItemRarity } from '../../game/types';

export interface RarityTheme {
  label: string;
  text: string;
  border: string;
  borderStrong: string;
  bg: string;
  glow: string;
  accentHex: string;
}

export const RARITY_THEME: Record<ItemRarity, RarityTheme> = {
  common: {
    label: 'Común',
    text: '#B5AFA6',
    border: 'rgba(154, 149, 142, 0.35)',
    borderStrong: 'rgba(181, 175, 166, 0.65)',
    bg: 'rgba(30, 31, 38, 0.92)',
    glow: 'none',
    accentHex: '#9A958E',
  },
  rare: {
    label: 'Raro',
    text: '#8CC4C2',
    border: 'rgba(99, 156, 154, 0.5)',
    borderStrong: 'rgba(140, 196, 194, 0.85)',
    bg: 'rgba(20, 32, 36, 0.92)',
    glow: '0 0 18px rgba(99, 156, 154, 0.22)',
    accentHex: '#639C9A',
  },
  epic: {
    label: 'Épico',
    text: '#C69CE6',
    border: 'rgba(146, 98, 184, 0.55)',
    borderStrong: 'rgba(198, 156, 230, 0.88)',
    bg: 'rgba(30, 20, 40, 0.92)',
    glow: '0 0 22px rgba(146, 98, 184, 0.28)',
    accentHex: '#A474C9',
  },
  legendary: {
    label: 'Legendario',
    text: '#D6C18B',
    border: 'rgba(214, 193, 139, 0.65)',
    borderStrong: 'rgba(158, 52, 77, 0.92)',
    bg: 'rgba(38, 22, 24, 0.94)',
    glow: '0 0 26px rgba(214, 193, 139, 0.28), inset 0 0 18px rgba(158, 52, 77, 0.2)',
    accentHex: '#D6C18B',
  },
};
