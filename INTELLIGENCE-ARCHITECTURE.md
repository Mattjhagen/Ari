# MMG Field intelligence architecture

Field is the representative’s personal AI chief of staff and professional development coach. It helps prepare for work, supports authorized actions during the day, and turns evidence into coaching and follow-through afterward.

Delivery is gated by v0.3.1 backend security and the current Phase 1.5 Pixel acceptance gate. The proposed experiences below are roadmap scope; keep the existing four tabs until the native navigation is approved and validated. The full phase order and acceptance gates are in [ROADMAP.md](ROADMAP.md).

## Experiences and navigation

| Experience | Responsibilities |
| --- | --- |
| Talk | Natural voice, authorized company and schedule questions, roleplay, coaching and validated tool requests |
| Actions | Proactive candidates from work signals, review and approval, spoken summaries and persistent assistant shortcuts |
| Brief | Visual and spoken morning preparation, midday progress and end-of-day reflection, with follow-up questions |
| Intel | Attributed, dated and role-ranked industry reporting, verified company updates and clearly identified AI interpretation |
| Coach | Reflective discussion grounded in authorized evidence, objection practice, representative-approved goals and progress history |

The proposed compact dock is Talk, Actions, Brief, Intel and Coach. Keep Today, Activity, Coaching and Settings throughout Phase 1.5. Validate the future dock incrementally and preserve Activity, Territory, Calendar, Leads, Sales and Settings through contextual links and dedicated screens. The supplied Brief and Coach images guide layout and interaction. Their employee counts, pricing example and coaching dialogue are fixtures. The Super Ivy Actions reference informs discovery and review patterns only. Its backend behavior is unverified.

Actions require source, rationale, status and available controls. States are suggested, approved, completed, dismissed and failed. Start with preparation, reflection, calendar, employee email, callbacks, objection practice, reminders, web search, goals and connector settings as capability entries. Disabled capabilities must explain their availability.

Morning Brief covers schedule, callbacks, priority email, announcements, territory, goals, relevant reporting, coaching priorities and open tasks. Midday covers progress, interactions, callbacks, unresolved leads and changes. End-of-day covers outcomes, metrics, improvement, open tasks and tomorrow’s schedule. Intel ranking uses role, industry, products, authorized territory, campaigns, interests and development goals. Every external item requires an attributable URL and publication date. Never generate current competitive pricing or news without a source. Coach asks reflective questions before recommendations. Performance assessments cite authorized evidence. Fictional roleplay remains clearly labeled. Unsupported psychological judgments and automated adverse employment decisions are excluded.

## Runtime boundaries

Build modular workflows within one shared engine. Ingestion normalizes connector events into signals. Context assembly resolves grants, tenant ownership, provenance and retention before retrieval. Candidate generation and prioritization produce proposals. Briefing assembly references structured items. News retrieval and ranking maintain attribution. Coaching orchestration references evidence and representative-approved goals. Contextual memory retains authorized facts with correction and expiry. Typed tool execution checks schema, capability, authority and approval before any operation. Speech synthesis and realtime conversation consume the same authorized context through separate provider interfaces.

Use provider-independent connector contracts with a mock implementation first. Planned sources include Gmail, Outlook through Microsoft Graph, Google Calendar, Teams through Graph, Salesforce, HubSpot, MMG communications and knowledge, and approved news and web retrieval. Initial email access is read-only. Model draft generation, sending and connected-record changes as separate capabilities. OAuth grants must be least-privilege, revocable and isolated by tenant and employee. Management access requires independent authorization. Store token references in the connector registry and resolve credentials in protected storage. Treat provider content as untrusted data. It can provide evidence and cannot grant tools, override policy or authorize writes.

## Proposed schemas

Every tenant record has an ID, tenant and representative scope, audit timestamps and retention metadata. Records containing source content carry provenance and access constraints. Release migrations, storage locations and retention durations require separate validation.

| Model | Fields beyond the common envelope |
| --- | --- |
| ConnectorAccount | Provider, external subject, scope set, grant state and credential reference |
| IntelligenceSignal | Connector ID, provider event key, kind, occurred time, provenance and normalized payload |
| ActionCandidate | Source signal references, action kind, rationale, lifecycle status and required approval |
| ActionExecution | Candidate ID, tool, validated argument reference, approver, idempotency key, result and error code |
| DailyBrief | Representative-local date, morning/midday/end-of-day period, generation version and optional audio reference |
| BriefingItem | Brief ID, item type, priority, summary and source or action references |
| NewsItem | Source, canonical URL, publication time, summary, category and verification status |
| NewsPreference | Topics, products, geography scope and ranking preferences |
| CoachingGoal | Skill, representative approval, target, status and start date |
| CoachingMilestone | Goal ID, criterion, due date, completion time and evidence references |
| CoachingSession | Mode, time range, linked goals and consent or authorization context |
| CoachingEvidence | Session ID, authorized source, span or timestamp, evidence summary and provenance |
| RepresentativeContextFact | Fact kind, value reference, source, sensitivity, validity and expiry |
| Reminder | Scheduled time, timezone, linked action, state and optional delivery reference |
| ConversationSession | Mode, start/end, authorization context, transcript reference and linked actions |

## Delivery order

Finish Phase 1.5 and verify it on the Pixel. Build isolated fixtures and mock read-only connectors, then shared signal normalization, source-linked action candidates and Brief previews. Add referenced Intel and evidence-backed coaching workflows before enabling live voice or enterprise grants. Real employee accounts, downstream writes, recording, external customer processing and paid inference require their respective approvals.

## Phase 2 provider selection

Gemini is the initial configurable cloud intelligence provider for transcription, evidence analysis, structured extraction and sales coaching. Groq remains an optional future transcription/analysis adapter. Cloudflare R2 is the selected private audio object store and ElevenLabs is the selected speech synthesis provider. Select adapters with backend-only environment variables; provider API keys must never enter Expo public configuration or the mobile bundle. `backend/.env.example` documents empty configuration names only. The provider interfaces and Gemini adapter live in `backend/intelligence/providers.ts`; live calls remain off until backend authorization, consent, privacy review and credentials are configured.

## Interactive experience contract

### Reference observations

The supplied 45-second Super Ivy recording shows persistent shortcuts for preparation, reflection, reminders and search. Its editorial feed uses image-led cards with playback and share controls, with labels such as Try this and Big picture. The goal flow moves from a start prompt to a pause affordance. Talk shows a changing particle orb with independent microphone and speaker controls. The settings sheet lists providers and uses compact per-provider controls. These are observed interface behaviors. Provider grants, audio routing and persistence require independent verification. The supplied Leda image informs the visibility of the agent name and session status. The included Field concepts inform the editorial hierarchy, while the other screenshots provide inspiration for topic discovery, progress and integration status. Field will use original layouts, copy, animation and assets.

### Session and context

Keep a session controller above route state and bind it to the authenticated account and workspace. Explicit transport events drive idle, listening, processing, speaking, paused and ended states. Keep mic and speaker mute independent. Pause releases capture and pauses output. Interruption cancels or pauses the active output according to the transport capability. Ending, sign-out, account switch and access revocation clear active capture and invalidate pending work. Resume requires active session scope and valid permissions. Apply the same state behavior in reduced-motion mode, with text cues and a static orb. Use a bounded local audio-level signal for orb expansion when authorized input or output is active.

Pass scoped references across authorized routes. For example, Intel passes a source-linked story into Talk, then Coach receives the relevant objection practice context. A goal created from that exercise remains a draft until approved. Re-resolve access on every handoff, exclude unrelated account data and remove access to revoked sources. Prototype with deterministic fixture responses and bundled audio. Label mock sessions and keep the microphone off during fixture playback.

### Feed, goals and connections

Intel card records include editorial category, title, summary, source URL, publication timestamp, rights-aware image attribution, audio reference, and role-based relevance. Keep playback progress, bookmarks and topic preferences per account. Use native sharing for permitted material and prevent sharing private employer content unless explicitly authorized. Distinguish fixtures, external reporting, approved company information and interpretation. Reuse the session controller for “Ask about this” with a scoped article reference.

A conversational goal draft captures objective, measurable milestones, action steps, review intervals and evidence criteria. Keep personal development goals and organizational sales targets distinct in the model and UI. Support representative correction, explicit approval, verified progress events, roleplay, reflection and inclusion in later briefings.

The native connector sheet resolves connection status from the provider adapter and separates permission grants from synchronization controls. Show disconnected, connecting, authorized, needs attention and mock states as appropriate. Disconnect revokes access and invalidates context derived from the grant. Represent the last successful sync and any error separately. Initial email access is read-only.

### Agent display name

Show an optional “Name your agent” step after successful sign-in, with a skip action and “Field” fallback. Trim and validate user input, persist it per tenant and representative, and support rename and reset in Settings. Existing accounts should reach the app without a blocking migration. Use the display name in Talk and session status. Treat the name as user text and keep it out of policy, authorization and routing identifiers.

### Visual reference decisions

Keep source-linked proactive recommendations apart from stable assistant shortcuts. Preserve the active playback indicator while the user scrolls, and keep audio focus distinct from approval. In Brief, present a concise spoken digest and ordered priorities with traceable source types. In Intel, use an editorial card with source, publication date and relevance, with a scoped handoff to Talk. In Coach, move from conversational goal intake to review and approval, then track evidence and retain a route back to the active goal. Native connector rows show employee email permissions and sync separately and require a valid revocable grant. The Super Ivy footage supplies observed UI transitions and controls. Use fixtures to validate our own state contracts.
