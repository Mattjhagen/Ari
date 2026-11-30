# Ari design system

Official mobile brand is **Ari Ai**. The four-point champagne-gold star on obsidian is the launcher identity and the particle orb remains Ari's interactive presence. Source and safe-zone standards are in `BRAND-STANDARDS.md`; do not infer successful physical branding from asset generation alone.

## Official application brand mark (Ari Ai v0.8.0 source)

- The mobile launcher mark is the official Ari AI four-point champagne-gold star on an obsidian-black background, without text. Use approved source artwork from the Ari brand library; respect Android adaptive-icon safe zones and prepare the corresponding iOS 1024×1024 asset.
- User-visible app display name: **Ari Ai** across Android launcher, application information, recent-apps title, relevant notifications, and future iOS display name. Preserve the official Ari AI wordmark within the application.
- The gold particle orb remains Ari's interactive assistant presence, distinct from the static star brand mark.
- Source assets are present in the v0.8.0 Preview 1 build and its APK metadata/resources were verified. Physical launcher, app drawer, recent-task and notification appearance remains unverified because the Pixel was locked during this checkpoint. Do not retroactively imply that v0.7.0 contains the new launcher icon or display name.

## Responsive editorial controls (v0.7 source)

Intel topic selectors remain horizontally scrollable with 48dp minimum control height. Article actions wrap rather than shrink labels; Save/Follow topic/Not interested use 14sp text, 20sp line height, and minimum 80dp action-row height in current styles. Lead media fills its bounded image stage and overlays attribution; missing/failed/unapproved media uses an original icon fallback. Current publisher registry has image reuse disabled.

This document records Ari's reusable visual direction. It is grounded in the permanent local reference library and the product requirements; it is not a claim that every referenced screen or interaction has shipped. Consult `DESIGN-REFERENCES.md` and `branding/references/approved-designs/REFERENCE-INDEX.md` before work on a corresponding interface.

## Reference authority

The Daily Debrief conversation upload is identified in the pack index as the exact approved image from the Ari Assistant conversation. The other five `originals/` images came from the R510 reference library and their individual approval was not verified. The seven `static-recreations/` images are explicitly illustrative concept states. Existing Ari APK screenshots are implementation history, not target designs. Third-party screenshots are inspiration only. Follow the mapping and cautions in `DESIGN-REFERENCES.md`; never treat reference sample text, numbers, news, dates, controls, or state as real product data.

## Visual principles

- Premium, minimal, native-first interface with generous negative space and deliberate hierarchy.
- Dark appearance retains OLED black, white primary text, quiet graphite surfaces, thin muted-gold outlines, and restrained amethyst accents.
- Light appearance uses soft white surfaces, near-black text, darker gold, and deeper purple for readable contrast.
- System appearance follows the operating-system preference. New installations default to System.
- Use color as an accent, not the only indicator of status. Provide text, icon, shape, or accessibility state as appropriate.
- Favor regular-weight body copy; reserve strong weight for screen titles and the most important labels.
- Avoid heavy stacks of nested cards, large solid yellow controls, generic empty-state filler, and unnecessary explanatory prose.
- Keep all layouts inside safe areas; allow font scaling and content scrolling on narrow screens and outdoors.

## Semantic palette

Use `src/theme/colors.ts` via the centralized theme provider. Do not introduce screen-local color literals for UI surfaces or text.

| Token role | Dark direction | Light direction |
| --- | --- | --- |
| `background` | OLED black | soft white |
| `surface` / `surfaceRaised` | graphite / raised graphite | pale neutral surfaces |
| `text` | white | near-black |
| `textSecondary` | muted light gray | readable dark gray |
| `border` | restrained graphite-gold | soft neutral border |
| `accentGold` | muted gold | darker gold |
| `accentPurple` | amethyst | deeper purple |
| status | paired text/icon and color | paired text/icon and color |

High-contrast outdoor mode strengthens text and control contrast without changing the selected Light, Dark, or System mode. Verify text contrast against WCAG AA (4.5:1 for normal text and 3:1 for large text/UI boundaries as applicable); automated token checks do not replace device inspection in direct sunlight.

## Typography and spacing

- Use native system typography and support user font scaling.
- Establish a clear screen heading, concise supporting text, section labels, then regular-weight detail.
- Keep labels readable and complete; wrap rather than truncate important connection, recording, consent, or privacy information.
- Use consistent spacing based on 4/8 point increments; maintain comfortable touch targets (minimum 44–48 dp where feasible).
- Metadata should remain secondary but legible and not rely on tiny uppercase copy for meaning.

## Controls and motion

- Primary standard buttons: dark mode black/graphite with white text; light mode white or light surface with near-black text; rounded outline and thin gold border. Avoid large solid-yellow primary buttons.
- Selected navigation and segmented controls use gold text and a fine gold outline. Unselected controls use a neutral border and secondary text. Add selected accessibility state.
- Use subtle native transitions and haptics when enabled. Respect reduced motion, system motion preference where supported, and background lifecycle.
- Theme changes must not remount or dispose the root-owned recorder/player. Motion and appearance preferences remain independent.
- Use native controls for dialogs, navigation bars, audio and permission prompts; do not simulate native functionality in a WebView.

## Orb and ambient field

- The gold Ari orb is the primary Today symbol: a dense spherical field of small points, with subtle depth, perspective, rotation, mostly gold particles and sparse purple accents.
- The product target is approximately 1,100–1,500 particles at full quality, adapted downward for small viewports and constrained devices. Current implementation density is documented in `PROGRESS.md`; do not describe a target as device-verified performance.
- Orb rendering and particle palette adapt to appearance. Ambient motion-reactive glitter is restricted to Today and an active orb experience; other destinations stay visually quiet.
- Purple PTT/Connect orb belongs to the future Connect milestone and must not be presented as functioning PTT before genuine authorized LiveKit transport and floor control exist.
- Keep interactions explicit, status understandable without color, and reduced-motion behavior available.

## Navigation and screen patterns

- Primary destinations: Today, Intel, Coaching, Settings. Keep root navigation mounted during bootstrap states.
- Today: safe-area-aware header, History affordance, centered Ari orb, complete unclipped instruction, readable connection state, discreet contextual content, and no fake performance totals. Recordings require authorization and obvious state.
- Intel: use an editorial hierarchy with image-led story treatment and source, publication date, and category. Render only actual attributable items from configured public feeds; show an honest empty/onboarding state for categories without source coverage, and never imply that AI summaries or spoken briefings work before verified providers exist.
- Coaching: present evidence and actionable practice in a calm conversational hierarchy. A coaching insight must derive from persisted provider output and link back to its original audio evidence where supported. Empty states must not imply results.
- Settings: grouped preference sections, real accessible switches, persistent voice and appearance preferences, and concise explanation. Keep provider credential and connectivity controls truthful.
- History: back arrow and title aligned left, search on the right, horizontal Conversations / Recordings / Activity pills, Conversations selected by default, one section visible at a time, independent scroll state, subtle transition/haptic. Preserve local data and privacy separation. Do not generate fake conversation entries.
- Onboarding: resumable native steps, immediate theme preview/application, clear skip and back affordances, one permission explanation before each permission request, and saved progress.
- Conversation intelligence: generated title/classification/training relevance and session status must be based on actual persisted results. Transcript, original clip, and debrief evidence should be distinguishable and independently playable through the centralized audio lifecycle owner.
- Daily debrief: show only verified session-derived statistics. For each coaching moment, visually distinguish strength vs improvement, label its evidence/timestamp, provide access to the original audio snippet, and offer a deliberate practice action. No illustrative mock text should appear as an actual result.
- Notifications: categorize and time-stamp authentic events; lock-screen privacy, notification permission, quiet hours, and user controls are required before proactive delivery.

## Accessibility and acceptance

- Support Android/iOS safe areas, native status/navigation bar contrast, accessible names/roles/selected states, large text and scrolling.
- Do not clip controls or content at narrow widths. Keep bottom scroll content above the navigation dock and system gesture area.
- Use non-color indicators for recording, processing, availability, errors and selection.
- Regression-check all four primary destinations and all History segments in Light, Dark and System. Check appearance changes during onboarding, playback, navigation, and active recording without audio-owner churn.
- Physical sunlight, font scaling, native bar behavior, animation comfort, and device-specific particle performance require physical acceptance; source tests alone cannot certify these.

## Current milestone boundary

The current native shell retains four destinations (Today, Intel, Coaching, Settings), with the segmented Conversations/Recordings/Activity History hub reachable from Today. Adaptive Light/Dark/System is implemented in source. This status does not imply completion of all future coaching, conversation, push-notification or PTT behavior; consult `ROADMAP.md`, `ACCEPTANCE.md` and `PROGRESS.md` for measured evidence.

## v0.6 Intel editorial treatment

Consult `branding/references/approved-designs/originals/intel-feed.png` and `intel-story.png` before changing Intel. The current direction uses a concise editorial masthead, horizontally browsable topic pills, a restrained briefing availability strip, one image-led lead story, compact secondary headlines and clear publisher/date/source attribution. Detail separates the source’s headline/description and source-reading action from Ari-generated analysis. If summary or audio is unavailable, say so; do not show fabricated briefing content, sample engagement metrics or decorative fake stories.

Cards vary by editorial hierarchy rather than repeating identical dashboard tiles. Topic controls explain that the user’s choices are provided only to Ari for feed ranking. Use source imagery only when the feed registry explicitly permits its host. Preserve saved/followed feedback and real publication timestamps. Use native scroll/refresh and skeleton/loading states; empty and offline views describe the actual retrieval state. Dark continues OLED black with white text and muted gold/purple cues; light maintains outdoor-readable near-black text, soft surfaces, deeper gold and purple. Both keep accessible focus, large-text layout, safe-area spacing and stable playback/audio ownership.
