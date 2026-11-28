import { DEFAULT_HISTORY_SECTION, getVisibleSurface, HISTORY_SECTIONS, PRIMARY_TABS } from '../src/navigation/tabs';

describe('Ari primary navigation', () => {
  it('keeps the approved four destinations in order', () => {
    expect(PRIMARY_TABS).toEqual(['Today', 'Intel', 'Coaching', 'Settings']);
  });

  it('opens History as a Today overlay without replacing a tab destination', () => {
    expect(getVisibleSurface('Today', true)).toBe('History');
    expect(getVisibleSurface('Today', false)).toBe('Today');
    expect(getVisibleSurface('Intel', false)).toBe('Intel');
  });

  it('retains all primary destinations while History is available', () => {
    expect(PRIMARY_TABS.map(tab => getVisibleSurface(tab, false))).toEqual(PRIMARY_TABS);
  });

  it('uses the approved History segment order and defaults to Conversations', () => {
    expect(HISTORY_SECTIONS).toEqual(['Conversations', 'Recordings', 'Activity']);
    expect(DEFAULT_HISTORY_SECTION).toBe('Conversations');
  });
});
