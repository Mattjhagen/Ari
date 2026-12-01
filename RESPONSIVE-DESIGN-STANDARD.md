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

## Adaptive and foldable windows

- Derive compact, medium, expanded and large layouts from current logical window width/height, safe-area insets, font scale and available native posture signals. Do not key layout on device model or physical pixel resolution.
- Subscribe to window/layout and safe-area changes. Folding, unfolding, orientation, split-screen, external display and resize changes must update layout without remounting the app root or losing navigation, transcript selection, playback position or authorized recording state.
- Android may use an isolated Jetpack WindowManager adapter for separating/occluding hinge and posture information. Keep the shared layout usable when posture APIs are unavailable. Never place essential controls or text under a separating or occluding hinge.
- iOS uses supported window size classes, traits, safe areas and Dynamic Type. Do not invent APIs or dimensions for unannounced Apple hardware; ordinary adaptive layouts remain the fallback.
- Compact windows retain the four-destination bottom dock and sufficient scroll clearance. Expanded windows may use a sidebar/navigation rail and multi-pane layouts while preserving the same destinations and navigation state. Cap editorial/transcript reading widths instead of stretching text across large displays.
- A posture/window transition during a PTT hold must stop local microphone publication and release the floor. Active sales recording ownership belongs to the native/session layer, not a rendered screen. If OS interruption prevents continuation, finalize or pause recoverably and show the actual state.

## Required test matrix

Portrait logical viewports: 320×568, 360×640, 375×667, 390×844, 393×873, 412×915, 430×932, 600×960, 768×1024, 1024×1366. Add landscape, split-screen/constrained windows, keyboard-visible, and font scales 100%, 125%, 150%, 200%. Check Light, Dark and System. Include long headlines/labels, loading/error/empty states and large values.

Adaptive width sweep: 320, 360, 390, 430, 480, 600, 768, 840, 1024, 1280 and 1440 logical points. Exercise continuous resizing and representative portrait/landscape split windows. Use foldable emulators with cover, book, tabletop and expanded postures when available. These are test widths, not claims about particular device dimensions.

Automated geometry helpers and snapshots are simulated evidence, not rendered-device proof. Release handoffs identify each physically tested model, logical viewport, font scale, orientation, appearance, and font scale restoration. Never change user device display settings without recording and restoring the exact prior values.

No foldable or large-screen acceptance may be inferred from a standard phone test or a simulated geometry test. Handoffs separate physical foldable/tablet tests, emulator posture tests, simulated window resizing and untested configurations.

## v0.7.0 evidence boundary

The responsive geometry helper has unit tests over the specified viewport set and landscape/split/tablet examples. This is not a full UI rendering matrix. The attached Pixel is physically 1080×2424 at 420dpi (about 412×923 logical points), font scale 1.0. This development pass may verify that one physical configuration only; other matrix entries remain simulated or untested unless separately recorded in its handoff. The Intel article action row was enlarged and allowed to wrap; horizontal category rail remains intentionally scrollable. The Pixel reference screenshot defects remain preserved as historical evidence.
