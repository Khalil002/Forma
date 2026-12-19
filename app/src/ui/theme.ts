import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F7F7',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1F0',
  border: '#DDE2E1',
  text: '#121816',
  textMuted: '#5B6663',
  primary: '#0A6E63',
  primaryText: '#FFFFFF',
  primarySoft: '#D7EEEA',
  danger: '#B3261E',
  record: '#B26B00',
  recordSoft: '#FCEBCB',
  doneRow: '#E3F3EF',
};

const dark: typeof light = {
  bg: '#0E1312',
  surface: '#171D1C',
  surfaceAlt: '#212928',
  border: '#2C3634',
  text: '#ECF1EF',
  textMuted: '#9AA6A3',
  primary: '#5FD4C2',
  primaryText: '#04201C',
  primarySoft: '#173B36',
  danger: '#F2B8B5',
  record: '#FFB951',
  recordSoft: '#3A2A10',
  doneRow: '#15302B',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16 };
/** Minimum touch target (NFR accessibility: 48 dp). */
export const TOUCH = 48;
