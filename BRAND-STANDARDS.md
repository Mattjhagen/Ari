# Ari Ai Brand Standards

## Official assets

- Product display name: **Ari Ai**. Keep the Android package `com.mmg.field.dev`, signer, installed data, permissions and backend configuration unchanged.
- Launcher mark: four-point champagne-gold star centered on obsidian black. No text in the icon. Master artwork is sourced from Ari Web `public/brand/star-transparent.svg` and `ari-ai-app-icon-master.png`; this repository carries a reviewed local copy in `assets/branding/ari-ai/`.
- Android adaptive foreground/background, monochrome themed icon and legacy icon derive from that same geometry. Keep the star inside the platform safe zone.
- The star is brand identity. The animated particle orb remains Ari's interactive presence and must not be replaced by the launcher symbol.
- Keep the Ari AI wordmark in appropriate in-app brand locations. Use the approved brand artwork without redrawing or approximating the geometry.

## Visual language and voice

Maintain OLED black, white, muted champagne gold and subtle amethyst accents in dark mode; high-contrast light surfaces and darker gold/purple tones in light mode. Use premium spacing, restrained motion, accessible dynamic type and native controls. Headlines may be bold; body copy should be calm and readable.

Ari is intelligent, curious, thoughtful and calm. Prefer concise, human language. Coaching must distinguish transcript evidence from recommendation and state uncertainty. Never claim memory, listening, provider success or conversation knowledge that is unavailable.

## Verification

For each icon/display-name release, verify Expo config, generated Android resources, APK package/version/signer and embedded JS. Physical verification should inspect launcher masks, drawer, app information, recents and notifications while preserving app data. Source asset correctness is not proof of installed-device presentation. iOS icon generation/build remains a future Mac/Xcode task.
