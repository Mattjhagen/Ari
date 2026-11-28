export const PRIMARY_TABS = ['Today', 'Intel', 'Coaching', 'Settings'] as const;

export type PrimaryTab = (typeof PRIMARY_TABS)[number];

export const PRIMARY_TAB_ICONS = {
  Today: 'home-outline',
  Intel: 'newspaper-outline',
  Coaching: 'bulb-outline',
  Settings: 'settings-outline',
} as const;

export function getVisibleSurface(tab: PrimaryTab, historyOpen: boolean) {
  return historyOpen ? 'History' : tab;
}
