# MMG Field intelligence architecture

Field is the representative’s personal AI chief of staff and professional development coach. It helps prepare for work, supports authorized actions during the day, and turns evidence into coaching and follow-through afterward.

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
