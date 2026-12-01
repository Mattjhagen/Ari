# Ari Foldable and Large-Screen Standard

## Permanent acceptance

Ari adapts to live logical application-window constraints on phones, foldables, tablets, split-screen and desktop windowing. Standard-phone tests do not establish foldable/tablet compatibility. A simulated geometry matrix does not establish physical hardware acceptance.

## Shared layout contract

- The shared React Native layout derives compact, medium, expanded and large modes from current window dimensions, safe areas, font scale and keyboard state.
- Use typed optional posture features through platform adapters. Never make device-model detection or posture API availability a prerequisite for correct core layout.
- Resize, rotate, fold, unfold and multi-window transitions preserve route/navigation state, active conversation identity, selected transcript/evidence, playback position and durable recording/job state. Avoid remounting the root navigator.
- Compact navigation keeps Today, Intel, Coaching and Settings in the floating bottom dock with scroll clearance. Expanded windows may use a rail/sidebar and coordinated multi-pane layout while preserving destinations and selection.
- Constrain editorial, transcript and coaching reading widths. Do not stretch narrow mobile cards across tablets. Ensure controls remain reachable after keyboard and safe-area changes.
- A hinge marked separating or occluding must not cover text, buttons, recording indicators, PTT controls or audio actions.

## Android

Evaluate Android Jetpack WindowManager `FoldingFeature` via an Android-only adapter, including separating/occluding bounds and available posture state. Handle cover display, book/tabletop posture, expanded display, orientation, activity recreation, split-screen and supported DeX/external-display windows. If posture is unavailable, use ordinary adaptive window layout. Preserve recording/audio state across configuration change and safely cancel PTT floor ownership on a posture/window transition that interrupts an active hold.

## iOS and iPadOS

Use supported window dimensions, size classes/traits, safe areas, Dynamic Type, keyboard and multitasking APIs. Do not implement assumptions or private APIs for unannounced Apple foldable hardware. Reuse adaptive window layout without foldable-specific behavior unless Apple ships and documents a supported capability. Keep iOS native integrations on the separate iOS development branch.

## Experience requirements

- **Today/Intelligence:** compact orb-centered layout; expanded layout may place conversation/transcript alongside the orb and relevant intelligence in a secondary pane.
- **Connect:** compact purple orb/channel status; expanded layout may show channel/contact navigation and participant/presence context alongside the orb. A posture change during hold-to-talk disables local mic publication and releases the server floor.
- **Intel:** compact single editorial column; expanded article grids and reading panes where they improve reading. Preserve image provenance and cap line lengths.
- **Coaching:** expanded transcript/audio evidence and coaching panes may be coordinated; keep evidence selection and playback position synchronized.

## Accessibility and test matrix

Follow `RESPONSIVE-DESIGN-STANDARD.md`: widths 320, 360, 390, 430, 480, 600, 768, 840, 1024, 1280 and 1440 logical points; portrait/landscape, constrained split windows and live resize; 100%, 125%, 150% and 200% font scaling where supported; Light, Dark and System; keyboard-visible, loading, empty and error states. Use supported foldable emulator postures and iPad simulators where available.

Test state continuity during active recording, playback, processing, article reading, evidence review, PTT receiving/transmission, onboarding and keyboard entry. Report physical foldable/tablet tests, emulator posture tests, simulated window tests and untested configurations separately. Do not change user display settings to conceal defects.

## Current evidence boundary

Preview 4 was spot-checked on one Pixel 11 phone at 1080×2424, 420 dpi and 1.0 font scale. No foldable, tablet, DeX, iPad multitasking or resized-window test was performed. This standard does not claim any such implementation or acceptance.
