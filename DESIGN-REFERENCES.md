# Ari visual reference index

## Physical responsive defect mapping

The Pixel captures `branding/references/pixel-11-intel-article-action-labels.png` and `pixel-11-intel-news-topic-labels.png` are prior APK evidence, not approved target mockups. They show clipped Save/Follow topic/Not interested labels and category labels beyond the visible topic rail. v0.7 source increases action label size/touch area and retains an intentionally horizontal rail with edge padding. A single Pixel check is not universal responsive acceptance; see `RESPONSIVE-DESIGN-STANDARD.md`.

Permanent local source: `branding/references/`. Before touching a screen, review the matching entry below, open its image, and follow the approval caveat in `branding/references/approved-designs/REFERENCE-INDEX.md`. All 13 PNGs in the approved-design pack were individually inspected. “Approved-design pack” names the collection; it does not mean every image inside it has approved-target status.

## Approved-design pack: image-by-image mapping

| Image | Provenance / status | Intended feature and interaction | Visual hierarchy / requirement | Milestone |
| --- | --- | --- | --- | --- |
| `approved-designs/originals/daily-debrief.png` | Exact conversation upload; pack index identifies it as approved | Daily coaching debrief; listen to original evidence snippets; practice with Ari | Day summary, coaching moments, separated strengths/opportunities, audio waveform/play controls, evidence-grounded prompt | v0.5 personal coaching; recording intelligence prerequisite |
| `approved-designs/originals/gold-orb-dashboard.png` | R510 library original; individual approval unverified; older MMG Field composition | Dense gold particle orb and Today dashboard concept | High-density spherical gold particles, depth/glow; use the orb treatment only, not MMG identity, metrics, tiles, or layout | Current v0.3.3 orb refinement, then Today evolution |
| `approved-designs/originals/intel-feed.png` | R510 library original; individual approval unverified | Personalized Intel feed and spoken briefing playback | Strong title, concise context, briefing affordance, image-led story, category, headline, summary and listen action | v0.6 Ari Intel after trusted sources and privacy gates |
| `approved-designs/originals/intel-story.png` | R510 library original; individual approval unverified | Intel product-knowledge story and destination state | Article imagery and editorial card hierarchy; source attribution/date and user actions are required by product, even if not shown in this crop | v0.6 Ari Intel |
| `approved-designs/originals/morning-briefing.png` | R510 library original; individual approval unverified | Morning briefing with spoken summary and prioritized work items | Greeting/date, audio summary, concise priority rows grouped by source/type | v0.5 notifications/briefing foundations; v0.6 Intel integration; all shown content illustrative |
| `approved-designs/originals/personal-coaching.png` | R510 library original; individual approval unverified | Private voice coaching conversation | Orb/state, readable speaker turns, distinct mic/speaker/end controls | v0.5 private AI conversations and coaching; requires real provider output and explicit microphone ownership |
| `approved-designs/static-recreations/conversation-intelligence.png` | Static recreation; illustrative content and controls | AI-classified/titled recordings, training relevance, transcript and clip/coaching entry points | Category/title/status metadata; original audio snippet; transcript/coaching actions. Titles and categories must come from verified analysis, not fabricated fixtures | v0.3.x cloud processing gate, then History recording review |
| `approved-designs/static-recreations/private-voice-chat.png` | Static recreation; illustrative dialogue/control state | Private conversational AI with explicit mic and speaker controls | Listening state, transcript turns, separate mic/speaker/end controls, dense gold orb with restrained purple accents | v0.5 private conversation after auth, memory, and audio arbitration gates |
| `approved-designs/static-recreations/history-navigation.png` | Static recreation; illustrative empty state | Segmented History, Conversations selected, search and new-conversation entry | Three horizontal segments, selected gold outline/text, local search, honest empty state | Current navigation/History; continuity actions only when implemented |
| `approved-designs/static-recreations/light-appearance.png` | Static recreation; illustrative appearance picker | Settings appearance in Light mode with preview and outdoor contrast | System/Light/Dark selection, immediate preview, high-contrast option | v0.3.3 adaptive appearance |
| `approved-designs/static-recreations/dark-appearance.png` | Static recreation; illustrative appearance picker | Same appearance controls in Dark mode | OLED black, white text, thin outline, preview and outdoor contrast setting | v0.3.3 adaptive appearance |
| `approved-designs/static-recreations/dual-orb-connect.png` | Static recreation; illustrative workspace and idle channel | Gold private Ari orb plus purple team PTT orb | Separate modes and channel state; hold-to-talk affordance only transmits after authorized floor grant | v0.7 Ari Connect, after central mic arbitration and genuine LiveKit implementation |
| `approved-designs/static-recreations/intelligent-notifications.png` | Static recreation; sample alerts | Calendar, coaching and Intel notifications and settings entry | Source/category/time, concise event, deep link, privacy and notification preferences | v0.5 intelligent notifications, then v0.6 Intel alerts; never seed sample alerts as real |

## Other local reference material

| Material | Classification and use |
| --- | --- |
| `branding/references/logos/Ari-Icon.png` | Previous approved launcher identity, superseded by the official Ari AI four-point star sourced from the Ari Web brand library. Keep historical file unchanged. |
| Ari Web `public/brand/star-transparent.svg` and `ari-ai-app-icon-master.png` | Current official Ari AI launcher mark; four-point champagne-gold star on obsidian, no text. Source copied into `assets/branding/ari-ai/`; Android adaptive/monochrome/legacy variants are derived from this geometry. Physical launcher appearance remains to be verified. |
| `branding/references/logos/Pulse_app_logo.jpeg` | Superseded identity. Do not use for Ari. |
| `branding/references/screenshots/Ari-Home.png`, `Ari-Recording.png` | Existing Ari APK captures; implementation baseline/evolution evidence, not targets. |
| Other files under `branding/references/screenshots/` | Historical APK/application captures unless their provenance is independently verified; preserve and consult only as prior-state evidence. Do not copy sample data into the product. |
| Third-party UI/inspiration images and videos | Behavioral/aesthetic inspiration only. Do not copy source, assets, text, prompts, brand marks or distinctive protected composition. |
| Items whose source or status is not clear from the index | Unverified; do not call an approved target until product owner confirms. |

## v0.6 implementation reference review

| Reference | Review status | Requirements used in current Intel source milestone |
|---|---|---|
| `approved-designs/originals/intel-feed.png` | R510 library original; the pack index marks individual approval unverified | Editorial lead-story hierarchy, category navigation, concise context and image-led story treatment informed `IntelPanel`. The image's sample headlines, metrics, dates and spoken-briefing state are illustrative; current UI renders only live feed records and an honest briefing-unavailable state. |
| `approved-designs/originals/intel-story.png` | R510 library original; approval unverified | Article detail hierarchy informed source attribution/date, source description, original link, save/follow/feedback. No fabricated AI summary, insight or publisher metadata is presented. |
| `approved-designs/originals/morning-briefing.png` | R510 library original; approval unverified | Re-reviewed for a future briefing; current durable schedule preference is opt-in but no briefing worker/content is enabled. Sample priorities/counters remain excluded. |
| Dreambeans and Flipboard repository research | Third-party product inspiration, not Ari targets | Topic selection and feed curation behavior only; no code, content, branding or media copied. |

Implementation evidence and unmet functions are recorded in the v0.6 sections of `ROADMAP.md`, `ACCEPTANCE.md` and `PROGRESS.md`.

## Handling and release controls

- Do not edit or re-encode reference files. Preserve older screenshots and recordings so Ari's visual evolution remains available locally.
- `branding/references/` is Git-ignored. Never unignore, stage, commit, package, attach to a release, or publish private reference media without operator review.
- Before an implementation milestone, inspect the corresponding image itself rather than relying only on its name or this summary. Consult `DESIGN-SYSTEM.md` for shared semantics.
- Visual targets do not authorize the functionality pictured. Keep unimplemented destinations honest and empty; use no fictional news, conversations, recordings, coaching results, sources, dates, activity, statistics or provider status.
