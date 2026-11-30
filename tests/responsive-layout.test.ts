import { getResponsiveLayout, RESPONSIVE_VIEWPORTS } from '@/theme/responsive';

describe('responsive design baseline', () => {
  it('keeps logical content bounds and touch targets across the requested portrait matrix', () => {
    for (const [width, height] of RESPONSIVE_VIEWPORTS) {
      for (const fontScale of [1, 1.25, 1.5, 2]) {
        const layout = getResponsiveLayout(width, height, fontScale);
        expect(layout.contentWidth).toBeLessThanOrEqual(width);
        expect(layout.horizontalGutter).toBeGreaterThanOrEqual(12);
        expect(layout.horizontalGutter * 2).toBeLessThan(width);
        expect(layout.minimumTouchTarget).toBeGreaterThanOrEqual(48);
        expect(layout.orbDiameter).toBeLessThanOrEqual(Math.max(width * 0.61, 300));
        expect(layout.fontScale).toBe(fontScale);
      }
    }
  });

  it('adapts landscape, split-screen, tablet and malformed dimensions without negative geometry', () => {
    for (const [width, height] of [[844, 390], [568, 320], [420, 600], [768, 800], [1024, 768], [0, 0]]) {
      const layout = getResponsiveLayout(width, height, 1.5);
      expect(layout.contentWidth).toBeGreaterThan(0);
      expect(layout.orbDiameter).toBeGreaterThanOrEqual(160);
      expect(layout.columnCount).toBe(width >= 768 ? 2 : 1);
    }
  });
});
