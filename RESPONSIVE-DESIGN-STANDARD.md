# Ari Responsive Design and Accessibility Standard

## Acceptance rule

Every screen and reusable control must reflow in logical points/dp, preserve system font scaling, avoid fixed-height text clipping, account for safe areas/keyboards/navigation, and meet 48dp Android / 44pt iOS touch targets. State must not be conveyed by color alone. No universal compatibility claim is permitted without testing the corresponding device class.

## Layout practices

- Use `useWindowDimensions`, flexible rows/columns, content max widths, wrapping, scroll containers and safe-area insets. Avoid hardcoded viewport dimensions; fixed sizes are acceptable for icon geometry or bounded media aspect ratios.
- Let text wrap; use explicit adequate `lineHeight` and `minHeight`, not shrinking or disabled font scaling. Test translated-length copy and 200% font scaling.
- Scrollable pages reserve space for bottom navigation and system gesture insets. Modal/input layouts account for the software keyboard on each platform.
- Horizontal topic rails intentionally scroll, keep 48dp pill targets, have leading/trailing padding, and leave the selected item visible.
- Intel article actions use flexible wrapping, minimum touch height, readable multiline labels, and accessible names/states.
- On tablets and wide windows, constrain reading width and use responsive columns only where supported by the specific screen.

## Required test matrix

Portrait logical viewports: 320×568, 360×640, 375×667, 390×844, 393×873, 412×915, 430×932, 600×960, 768×1024, 1024×1366. Add landscape, split-screen/constrained windows, keyboard-visible, and font scales 100%, 125%, 150%, 200%. Check Light, Dark and System. Include long headlines/labels, loading/error/empty states and large values.

Automated geometry helpers and snapshots are simulated evidence, not rendered-device proof. Release handoffs identify each physically tested model, logical viewport, font scale, orientation, appearance, and font scale restoration. Never change user device display settings without recording and restoring the exact prior values.

## v0.7.0 evidence boundary

The responsive geometry helper has unit tests over the specified viewport set and landscape/split/tablet examples. This is not a full UI rendering matrix. The attached Pixel is physically 1080×2424 at 420dpi (about 412×923 logical points), font scale 1.0. This development pass may verify that one physical configuration only; other matrix entries remain simulated or untested unless separately recorded in its handoff. The Intel article action row was enlarged and allowed to wrap; horizontal category rail remains intentionally scrollable. The Pixel reference screenshot defects remain preserved as historical evidence.
