export const RESPONSIVE_VIEWPORTS = [
  [320, 568], [360, 640], [375, 667], [390, 844], [393, 873], [412, 915], [430, 932], [600, 960], [768, 1024], [1024, 1366],
] as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function getResponsiveLayout(width: number, height: number, fontScale = 1) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const scale = clamp(Number.isFinite(fontScale) ? fontScale : 1, 1, 2);
  const horizontalGutter = clamp(safeWidth * 0.05, 12, safeWidth < 360 ? 18 : 28);
  const maxContentWidth = safeWidth >= 600 ? 960 : safeWidth;
  const orbDiameter = clamp(Math.min(safeWidth * 0.61, safeHeight * 0.31), 160, 300);
  return {
    horizontalGutter,
    contentWidth: Math.min(safeWidth, maxContentWidth),
    maxContentWidth,
    orbDiameter,
    isCompact: safeWidth < 360,
    isWide: safeWidth >= 600,
    columnCount: safeWidth >= 768 ? 2 : 1,
    minimumTouchTarget: 48,
    fontScale: scale,
  };
}
