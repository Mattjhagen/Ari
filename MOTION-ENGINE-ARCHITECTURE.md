# MMG Field motion engine

## Rendering

`GoldParticleBackground` is mounted only on the Today tab in `app/index.tsx`. It renders a deterministic, viewport-scaled ambient field in one SVG surface split into three depth layers, avoiding hundreds of independently animated React Native views. The `ParticleOrb` uses a separate 72-particle Fibonacci-sphere arrangement, perspective projection and depth shading; it never renders a solid center or microphone icon.

## Motion controller

`MotionProvider` owns one Today-scoped Accelerometer subscription at 12.5Hz, low-pass filters readings, clamps input and exposes shared values to both background and orb. A generation token prevents stale async availability checks from installing listeners or mutating state. Listeners are removed on unmount and while the app is backgrounded; disabled/reduced motion resets parallax. Unsupported web/device paths remain static.

`useReducedMotion` combines the system accessibility setting with the persisted Settings preference before motion starts. Reduced motion disables sensor subscription and cancels looping orb rotation/twinkle. Ambient particles, motion-reactivity, haptics and low/medium/high intensity persist through validated SecureStore serialization with rejection rollback.

## Performance boundary

The current implementation is intentionally conservative: 42 ambient particles plus 72 orb particles, 12.5Hz sensor sampling and one shared SVG surface per depth layer. No physical Pixel FPS or battery benchmark has been collected in this source-only pass; human tilt acceptance must be completed on the supervisor’s APK. Density and timing are centralized in `src/theme/motion.ts` for later tuning.

Today owns both the ambient field and the orb. The shared motion profile maps session state and bounded audio level to orb expansion and glitter movement. Listening uses gold and purple, and speaking uses gold alone. The current development build provides idle state only. Future authorized voice events can drive the same profile.
