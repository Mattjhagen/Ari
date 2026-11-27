# MMG Field native design standard

Phase 1.5 uses a quiet OLED-black surface, metallic gold emphasis, restrained purple highlights and translucent charcoal panels. The approved `assets/branding/Pulse_app_logo.jpeg` is the in-app identity source; committed launcher icon derivatives remain unchanged.

Navigation uses four equal-width items with complete labels, a minimum 48dp touch target, safe-area-aware bottom placement and content padding below the floating dock. The background is non-interactive and mounts only in Today behind its content and orb.

The Today screen gives the intelligence orb visual priority. Activity uses a compact timeline and human-readable dispositions. Coaching uses honest capability-gated empty states. Settings exposes persisted appearance preferences and Phase 1.5 capability disclosures.

No recording, location, external AI, CRM, paid service or production capability is implied by the visual layer.

## Reference review

The library at `branding/references/` was inventoried recursively by SHA-256 and media type. It contained 48 files representing 34 unique assets, including 28 still images and six recordings. FFmpeg representative frames from all six recordings and still contact sheets were reviewed. The inventory and working frames are outside the Git tree at `/home/matt/MMG-Field-build.eCJhAA/reference-review/`.

The supplied `branding/references/logos/Pulse_app_logo.jpeg` matches the approved app asset byte for byte. Use its gold geometry, chrome, purple pulse and charcoal treatment as the branding source. Keep the adaptive launcher mask readable and keep the source library and extracted frames out of Git.

| Reference | Observed pattern and Field decision |
| --- | --- |
| Super Ivy 16:20:32 | Proactive cards sit above durable actions. Playing or focused cards gain a distinct highlight. Field separates suggestion, focus, playback and approval, with preparation and reflection always reachable. |
| Super Ivy 16:31:17 | Talk, Actions, Intel and Goals retain recognizable navigation. Intel pairs imagery and editorial labels with playback and sharing. Goal intake moves from start to a pause control. Talk uses a changing particle orb with independent mic and speaker controls. Field adapts these patterns to its own visual language and uses actual transport state. |
| Super Ivy 11:38:50 and 11:48:47 | Onboarding and connector consent are separate from conversation. Idle, connecting and listening have distinct visual treatments. Rounded settings list provider status and permissions. These screens establish affordances, while grants and backend behavior need separate validation. |
| Earlier Field and Teams recordings | Earlier Field footage shows an authenticated blank result and establishes a recovery regression check. Teams demonstrates keeping attachment choices contextual and leaving the underlying conversation recognizable. |
| Brief, Coach and Intel concepts | Brief leads with a spoken summary and prioritized rows. Coach places an orb above evidence-backed dialogue and reflection. Intel uses image-led cards with source, date and relevance. Keep playable briefings, conversation cues and ordinary navigation distinguishable. |
| Editorial, onboarding and connector stills | Show the selected agent name separately from session status. Prefer concise status rows, plain-language permissions and progressive disclosure. Use approved article assets only. |

### Latest Pulse screenshot findings

- `5357.png` Today: the promotional hero dominates the first viewport, the solid orb reads as decoration, and the floating dock crowds the save confirmation. Prioritize the live state and next action with measured dock clearance.
- `5359.png` Coaching: the large placeholder block and unused vertical space weaken hierarchy. Use compact evidence, practice and review sections with honest empty states.
- `5361.png` Activity: the internal disposition and trailing separator are visible. Render friendly status, meaningful time and flexible multiline rows.
- `5363.png` Settings: the account card dominates an otherwise empty screen. Group account, appearance, privacy, application and future connector controls. Give state changes visible and accessible feedback.
- Across the four screenshots, verify complete Activity and Settings labels, equal-width targets and the final content row above the system navigation area. These screenshots predate the Phase 1.5 APK, so repeat the checks on the actual build.

### Required motion acceptance

The ambient field must visibly contain fine gold glitter and sparse purple glints behind Today and its intelligence orb. Test forward/back tilt, left/right tilt and gentle movement on the Pixel. Both colors must participate in depth parallax, avoid jitter and settle smoothly. Keep text readable and verify the field stops on other screens and returns on Today. Verify reduced motion and the animation toggle, plus suspension when backgrounded. Track frame timing separately. A correct launcher, static screenshot or successful compile cannot establish motion acceptance.

### Centered intelligence orb

The orb is the primary content in Today’s first viewport. Keep it horizontally centered near the viewport midpoint, with a short text status beneath it and operational content below. The supplied 16:44:27 recording demonstrates a quiet resting sphere and expansion during activation. Field adapts the pacing with original continuous rotation, gentle breathing and fine gold and purple particles. Listening to the person uses purple and gold. Speaking uses gold alone. Combine state and bounded audio level with device movement when the session supplies authorized audio events.

### Orb workspace and first-run tutorial

Today is a quiet orb workspace with a history affordance above and no dashboard content below. The agent name sits beneath the orb with a short tap instruction. The listening animation preview hides the dock and offers a back control and access to conversation history. Historic Activity remains on its dedicated tab.

First-run setup saves the agent name locally after sign-in. Each Android permission has a separate explanation and opt-in action, with a skip option. Location is approximate and foreground only, and calendar is read-only. Permissions do not activate collection in the local development build. History displays an empty state until a real transcript source is available.
