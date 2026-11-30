import type { ColorSchemeName } from 'react-native';

export type AppearanceMode = 'system' | 'light' | 'dark';

export type ThemeColors = {
  black: string; panel: string; panelRaised: string; cream: string; muted: string; line: string;
  goldBright: string; goldMuted: string; purpleMuted: string;
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  textSecondary: string;
  gold: string;
  goldStrong: string;
  goldBorder: string;
  purple: string;
  outline: string;
  success: string;
  danger: string;
  buttonBackground: string;
  buttonText: string;
  navigation: string;
  overlay: string;
};

export const themes: Record<'dark' | 'light', ThemeColors> = {
  dark: {
    black: '#050505', panel: '#11100E', panelRaised: '#191714', cream: '#FFFFFF', muted: '#B9B3A9', line: '#38332A',
    goldBright: '#F3D46A', goldMuted: '#8B7124', purpleMuted: '#B28AE4',
    background: '#050505', surface: '#11100E', surfaceRaised: '#191714',
    text: '#FFFFFF', textSecondary: '#B9B3A9', gold: '#D5AF34', goldStrong: '#F3D46A',
    goldBorder: '#8B7124', purple: '#B28AE4', outline: '#38332A', success: '#A5D6A7',
    danger: '#F29B96', buttonBackground: '#080808', buttonText: '#FFFFFF', navigation: '#151413',
    overlay: 'rgba(0,0,0,0.72)',
  },
  light: {
    black: '#FFFFFF', panel: '#FFFFFF', panelRaised: '#F0EEE8', cream: '#171613', muted: '#514D45', line: '#C9C3B5',
    goldBright: '#735400', goldMuted: '#927327', purpleMuted: '#63418F',
    background: '#F7F6F2', surface: '#FFFFFF', surfaceRaised: '#F0EEE8',
    text: '#171613', textSecondary: '#514D45', gold: '#795A00', goldStrong: '#735400',
    goldBorder: '#927327', purple: '#63418F', outline: '#C9C3B5', success: '#216B37',
    danger: '#A82D25', buttonBackground: '#FFFFFF', buttonText: '#171613', navigation: '#FFFFFF',
    overlay: 'rgba(15,14,12,0.48)',
  },
};

export function resolveAppearance(mode: AppearanceMode, system: ColorSchemeName): 'dark' | 'light' {
  return mode === 'system' ? system === 'light' ? 'light' : 'dark' : mode;
}

// Kept as the dark palette for static particle art and non-screen constants.
export const colors = {
  black: '#050505',
  panel: '#11100E',
  panelRaised: '#191714',
  gold: '#D5AF34',
  goldBright: '#F3D46A',
  goldMuted: '#8B7124',
  purpleMuted: '#9A7DCB',
  cream: '#F6F1E7',
  muted: '#978F82',
  line: '#2A251B',
  success: '#87B58B',
};
