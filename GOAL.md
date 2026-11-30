# **MMG Field — Unified Technical Architecture and Implementation Plan**

> **Active milestone (2026-11-29): Ari AI v0.8.0 Preview 2.** Continue from Preview 1 without replacing it. Target a genuinely verified synthetic cloud-intelligence vertical slice; no feature-complete or commercial-ready claim. Current archived baseline: Preview 1, versionCode 17. Official user-visible brand is **Ari Ai**. See `PROGRESS.md`, `ACCEPTANCE.md` and the latest handoff for measured evidence.

> **Permanent inference decision:** Ari runtime reasoning and transcription use explicitly authorized cloud providers. R510 is backend, orchestration and testing infrastructure only. Do not benchmark/download additional local language models or require GPU hardware. Runtime configuration rejects local inference. Provider outages must remain truthful, persisted, retryable failures. Historical local Whisper results are development fixture evidence only, not an available runtime path.

> **Permanent commercial architecture:** Ari is intended as subscription-licensed SaaS for individuals and corporations. Server-authoritative licensing, corporate trials, hashed activation keys, configurable entitlements, audited administration, provider-neutral billing, bounded offline grants and personal/corporate privacy boundaries are permanent requirements. They are not implemented merely by documenting them. See `LICENSING-ARCHITECTURE.md`, `SUBSCRIPTION-ENTITLEMENTS.md`, `ACTIVATION-WORKFLOW.md`, `BILLING-ARCHITECTURE.md` and `ENTERPRISE-ARCHITECTURE.md`.

> **Current checkpoint update (2026-11-29):** v0.7.0 Preview 1 is an intentionally partial development checkpoint. It does not claim live reasoning, complete recording intelligence, authorized editorial imagery, full responsive coverage, iOS verification, deployed licensing, or production portability. See `DEVELOPMENT-HANDOFF-LATEST.md` and `ACCEPTANCE.md` for evidence.

**AI-native field sales intelligence, workflow automation and continuous representative coaching.**

*The representative sells. Field listens, understands, organizes and coaches.*

The four reference applications give us complementary architectural patterns. Rather than attempting to reproduce any one application, we can combine their strongest engineering approaches into an original platform.

My recommendation is to **retain React Native and Expo as the cross-platform application foundation, introduce dedicated native modules for performance-sensitive functionality, and build an independent backend intelligence engine that coordinates the entire sales workflow.**

This gives us the visual sophistication of Super Ivy, the conversation intelligence of Siro, the communications architecture of Pronto, and the configuration-driven resilience of Flipboard without maintaining two completely separate mobile applications.

## **1. Reference application synthesis**

| Reference                                                                              | Architectural influence                                                                   | MMG Field application                                                                      |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Super Ivy](https://github.com/Mattjhagen/super-ivy-build-info?utm_source=chatgpt.com) | Native rendering, WebRTC, Metal shaders, contextual memory, modular prompts               | Animated orb, voice assistant, contextual intelligence and coaching                        |
| [Siro](https://github.com/Mattjhagen/siro-build-info?utm_source=chatgpt.com)           | Expo, React Native, Hermes, LiveKit, native audio and OTA updates                         | Conversation recording, transcription, real-time intelligence and mobile distribution      |
| [Pronto](https://github.com/Mattjhagen/pronto-build-info?utm_source=chatgpt.com)       | Real-time communication, socket transport, media sessions, sound cues                     | Workforce messaging, event delivery, team collaboration and notification feedback          |
| [Flipboard](https://github.com/Mattjhagen/flipboard-build-info?utm_source=chatgpt.com) | Configuration-driven layouts, bundled defaults, offline initialization and app extensions | Reliable startup, adaptive interfaces, background synchronization and OS-level integration |

An important distinction: discovering a framework, configuration file or data entity inside an application bundle establishes that the artifact is present. It does not necessarily establish exactly how the application uses it at runtime.

We should adopt the engineering patterns rather than copy proprietary source code, prompts, credentials, assets or private service endpoints.

## **2. Recommended technology stack**

I would not rewrite Field entirely in Swift. Siro's use of React Native and Expo supports our existing cross-platform direction, while Super Ivy demonstrates the value of native modules for audio and graphics.

| Layer                      | Recommended technology                                  |
| -------------------------- | ------------------------------------------------------- |
| Mobile application         | React Native, Expo, TypeScript                          |
| Navigation                 | Expo Router with a stable root navigator                |
| iOS native modules         | Swift, AVFoundation, Core Location                      |
| Android native modules     | Kotlin, Android Audio APIs, Location Services           |
| Particle orb               | React Native Skia; native GPU renderer if needed        |
| Animation                  | Reanimated                                              |
| Local database             | SQLite with versioned migrations                        |
| Secure credentials         | iOS Keychain / Android Keystore                         |
| Real-time voice            | LiveKit / WebRTC                                        |
| Asynchronous transcription | Provider-independent speech-to-text adapter             |
| AI orchestration           | TypeScript backend service                              |
| API                        | Next.js REST endpoints and dedicated background workers |
| Primary database           | PostgreSQL                                              |
| Geographic queries         | PostGIS                                                 |
| Background jobs            | PostgreSQL-backed durable job queue initially           |
| Recording storage          | Encrypted S3-compatible object storage                  |
| Real-time events           | WebSocket transport                                     |
| Remote configuration       | MMG-owned, versioned JSON configuration                 |
| OTA releases               | MMG-owned Expo Updates infrastructure                   |
| Infrastructure             | Existing R510, Ubuntu, Cloudflare Tunnel                |
| Source control             | Existing MMG-Recovery repository                        |

These are proposed technology selections. Dependencies such as Skia and LiveKit should undergo compatibility and performance testing against the actual Expo version before adoption.

## **3. Unified system architecture**

# **MMG FIELD**

React Native application shell

Super Ivy-inspired native experience

Native audio engine

Native location engine

Local SQLite store

Offline sync engine

**Secure API gateway**

Identity · Authorization · Tenant isolation · Validation

## **MMG Intelligence Engine**

Context · Reasoning · Planning · Coaching

Speech processing

Prompt registry

Typed tool registry

Policy engine

Contextual memory

Action executor

Territory

Leads

Calendar

Sales

Coaching

Messaging

**PostgreSQL**

Business data and PostGIS

**Object storage**

Protected audio recordings

**Universal connector framework**

[image](https://www.google.com/s2/favicons?domain=https://salesforce.com\&sz=32)

&#x20;Salesforce

[image](https://www.google.com/s2/favicons?domain=https://hubspot.com\&sz=32)

&#x20;HubSpot

[image](https://www.google.com/s2/favicons?domain=https://calendar.google.com\&sz=32)

&#x20;Google Calendar

[image](https://www.google.com/s2/favicons?domain=https://outlook.com\&sz=32)

&#x20;Outlook

MMG CRM · External sales platforms · Custom adapters

Proposed architecture for the unified Field application. Existing Command and Connect applications remain compatible with the shared backend.

The critical architectural principle is that **the AI coordinates business operations, but does not own unrestricted access to them.** Every action goes through a deterministic policy and validation layer.

## **4. Conversational intelligence architecture**

Super Ivy's inspected artifacts reveal a particularly useful pattern: separate workflows for coaching, task generation, context assembly, memory and goal management.

We should adopt that modular approach rather than create one enormous system prompt responsible for everything.

### **Native audio engine**

Field should have two distinct audio modes.

| Mode                  | Purpose                                                          | Technology                                     |
| --------------------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| Interaction recording | Record authorized customer conversations for subsequent analysis | Native audio capture and encrypted local files |
| Live assistant        | Conversational AI, coaching and roleplay                         | LiveKit/WebRTC and a realtime AI provider      |

Separating these modes means representatives can record conversations without requiring a continuous connection to an AI provider.

On iOS, the native audio module should manage `AVAudioSession`, microphone permissions, recording and playback, route changes, Bluetooth devices and interruptions. Apple provides specific notifications for audio interruptions and route changes, which should be incorporated into the recording lifecycle.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://developer.apple.com\&sz=32)

Apple Developer Documentation+2



On Android, the equivalent native module should manage audio focus, microphone capture, supported foreground recording services and interruption recovery.

The orb subscribes to audio-level measurements from the native engine. It should not independently control the microphone.

**Native microphone capture**

**Audio metering**

Amplitude and smoothingAudio-reactive orb

**Recording pipeline**

Audio encoding

**Encrypted file**

Persistent upload queueTranscription service

The visualizer and recording lifecycle operate independently, using the same authorized audio session.

The recording controller should implement an explicit state machine:

```
type RecordingState =
  | "idle"
  | "requesting_permission"
  | "awaiting_consent"
  | "recording"
  | "paused"
  | "interrupted"
  | "finalizing"
  | "saved_locally"
  | "upload_pending"
  | "uploaded"
  | "failed";
```

If the application navigates to another screen, the recording session should remain owned by the application-level audio service rather than the screen component.

This is especially important given our previous problems with Field's routing architecture.

### **Recording and coaching pipeline**

Capture authorized conversation

Persist encrypted recording

Transcribe and timestamp speech

Extract facts, outcomes and intentions

Generate proposed business actions

Validate consent, permissions and evidence

Execute authorized actions

Generate coaching feedback

The asynchronous pipeline should be our first implementation. Realtime AI voice can follow once recording, persistence and structured extraction are reliable.

## **5. Modular AI agents and playbooks**

Rather than deploying a separate autonomous AI service for every task, initially implement specialized workflows within one intelligence worker.

| Workflow                | Input                             | Output                              |
| ----------------------- | --------------------------------- | ----------------------------------- |
| Transcription           | Audio recording                   | Timestamped transcript              |
| Conversation extraction | Transcript and permitted context  | Structured customer facts           |
| Activity classification | Interaction evidence and location | Proposed door-knock event           |
| Lead extraction         | Customer conversation             | Lead candidate                      |
| Scheduling              | Follow-up commitment              | Callback candidate                  |
| Objection analysis      | Transcript and sales playbook     | Objections and responses            |
| Coaching                | Conversation evidence and goals   | Constructive feedback               |
| Memory consolidation    | Verified interaction history      | Authorized contextual facts         |
| Debriefing              | Activity and performance history  | Periodic or daily summary           |
| Voice assistant         | Representative request            | Response or authorized tool request |

Store original MMG prompts as versioned Markdown and machine-readable configuration.

```
intelligence/
├── prompts/
│   ├── system.md
│   ├── conversation-extraction.md
│   ├── activity-classification.md
│   ├── lead-extraction.md
│   ├── callback-extraction.md
│   ├── objection-analysis.md
│   ├── coaching.md
│   ├── memory-consolidation.md
│   └── daily-debrief.md
├── playbooks/
│   ├── fiber-sales/
│   │   ├── discovery.md
│   │   ├── objection-handling.md
│   │   └── closing.md
│   └── general-direct-sales/
├── schemas/
├── tools/
├── policies/
├── providers/
└── evaluations/
```

Each workflow should have its own input schema, output schema, prompt version, permitted tools and regression test cases.

This is the scalable equivalent of the modular prompt architecture identified in your [Super Ivy reference brief](https://github.com/Mattjhagen/super-ivy-build-info/blob/main/REFERENCE_APP_BRIEF.md?utm_source=chatgpt.com).

### **Contextual memory**

Super Ivy's `UserFactEntity` and `ReminderEntity` artifacts suggest a useful conceptual distinction between remembered information and future commitments.

For Field, I would implement that distinction explicitly.

```
interface ContextFact {
  id: string;
  subjectId: string;
  category: "preference" | "sales_skill" | "customer_fact";
  value: unknown;
  sourceInteractionId: string;
  confidence: number;
  verificationStatus: "proposed" | "verified" | "rejected";
  createdAt: string;
  expiresAt?: string;
}

interface FollowUpCommitment {
  id: string;
  leadId: string;
  interactionId: string;
  requestedTime: string;
  timezone: string;
  addressId?: string;
  status: "proposed" | "confirmed" | "completed" | "cancelled";
}
```

Customer facts, representative preferences and organizational data must remain separately scoped. The assistant should never retrieve another representative's private coaching history simply because it is available in the database.

## **6. Typed AI tool execution**

This is the most important part of the entire intelligence architecture.

Instead of letting an AI directly modify Salesforce, PostgreSQL or a calendar, expose narrowly defined business operations.

```
interface FieldToolMap {
  log_door_knock: {
    interactionId: string;
    addressId?: string;
    occurredAt: string;
    disposition: string;
  };

  create_lead: {
    interactionId: string;
    name?: string;
    addressId?: string;
    phone?: string;
    interest?: string;
  };

  schedule_callback: {
    leadId: string;
    startsAt: string;
    timezone: string;
    addressId?: string;
    notes?: string;
  };

  generate_coaching: {
    interactionId: string;
    playbookVersion: string;
  };
}

type ToolRequest = {
  [K in keyof FieldToolMap]: {
    tool: K;
    arguments: FieldToolMap[K];
    evidenceIds: string[];
    confidence: number;
    idempotencyKey: string;
  }
}[keyof FieldToolMap];
```

The server supplies the authenticated organization and representative identity. The model does not get to choose whose account an action modifies.

Every tool request passes through:

- Runtime schema validation and evidence checking.
- Organization and representative authorization.
- Recording-consent and data-use policies.
- Duplicate detection.
- Automation approval rules.
- Execution and audit logging.

Model-reported confidence is not sufficient by itself to authorize an operation.

For instance, a clearly established callback at 6 PM may be eligible for automatic scheduling under an approved automation policy. An ambiguous address, financial commitment or conflicting appointment should require human review.

### **Action lifecycle**

\#chatgpt-mermaid-\_r_4o9\_{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:14px;fill:rgb(255, 255, 255);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_4o9\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_4o9\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_4o9\_ .error-icon{fill:rgba(255, 255, 255, 0.03137254901960784);}#chatgpt-mermaid-\_r_4o9\_ .error-text{fill:rgb(255, 255, 255);stroke:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_4o9\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_4o9\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_4o9\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_4o9\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_4o9\_ .marker{fill:rgba(255, 253, 251, 0.4980392156862745);stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4o9\_ .marker.cross{stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4o9\_ svg{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:14px;}#chatgpt-mermaid-\_r_4o9\_ p{margin:0;}#chatgpt-mermaid-\_r_4o9\_ .label{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .cluster-label text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .cluster-label span{color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_4o9\_ .label text,#chatgpt-mermaid-\_r_4o9\_ span{fill:rgb(255, 255, 255);color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .node rect,#chatgpt-mermaid-\_r_4o9\_ .node circle,#chatgpt-mermaid-\_r_4o9\_ .node ellipse,#chatgpt-mermaid-\_r_4o9\_ .node polygon,#chatgpt-mermaid-\_r_4o9\_ .node path{fill:rgb(54, 39, 79);stroke:rgb(120, 73, 209);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .rough-node .label text,#chatgpt-mermaid-\_r_4o9\_ .node .label text,#chatgpt-mermaid-\_r_4o9\_ .image-shape .label,#chatgpt-mermaid-\_r_4o9\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_4o9\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .rough-node .label,#chatgpt-mermaid-\_r_4o9\_ .node .label,#chatgpt-mermaid-\_r_4o9\_ .image-shape .label,#chatgpt-mermaid-\_r_4o9\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_4o9\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_4o9\_ .root .anchor path{fill:rgba(255, 253, 251, 0.4980392156862745)!important;stroke-width:0;stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4o9\_ .arrowheadPath{fill:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4o9\_ .edgePath .path{stroke:rgba(255, 253, 251, 0.4980392156862745);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .flowchart-link{stroke:rgba(255, 253, 251, 0.4980392156862745);fill:none;}#chatgpt-mermaid-\_r_4o9\_ .edgeLabel{background-color:rgba(25, 24, 23, 1);text-align:center;}#chatgpt-mermaid-\_r_4o9\_ .edgeLabel p{background-color:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4o9\_ .edgeLabel rect{opacity:0.5;background-color:rgba(25, 24, 23, 1);fill:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4o9\_ .labelBkg{background-color:rgba(25, 24, 23, 0.5);}#chatgpt-mermaid-\_r_4o9\_ .cluster rect{fill:rgba(255, 255, 255, 0.03137254901960784);stroke:rgba(255, 255, 255, 0.082);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .cluster text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ .cluster span{color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:12px;background:rgba(255, 255, 255, 0.03137254901960784);border:1px solid rgba(255, 255, 255, 0.082);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_4o9\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4o9\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_4o9\_ .icon-shape,#chatgpt-mermaid-\_r_4o9\_ .image-shape{background-color:rgba(25, 24, 23, 1);text-align:center;}#chatgpt-mermaid-\_r_4o9\_ .icon-shape p,#chatgpt-mermaid-\_r_4o9\_ .image-shape p{background-color:rgba(25, 24, 23, 1);padding:2px;}#chatgpt-mermaid-\_r_4o9\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_4o9\_ .image-shape .label rect{opacity:0.5;background-color:rgba(25, 24, 23, 1);fill:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4o9\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_4o9\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_4o9\_ .node .neo-node{stroke:rgb(120, 73, 209);}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_4o9\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_4o9\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node .neo-line path{stroke:rgb(120, 73, 209);filter:none;}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_4o9\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_4o9\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4o9\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_4o9\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4o9\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(206, 176, 251);}#chatgpt-mermaid-\_r_4o9\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(206, 176, 251);}#chatgpt-mermaid-\_r_4o9\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_4o9\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_4o9\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(23, 12, 38);stroke:rgb(65, 47, 92);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .node rect,#chatgpt-mermaid-\_r_4o9\_ .node circle,#chatgpt-mermaid-\_r_4o9\_ .node ellipse,#chatgpt-mermaid-\_r_4o9\_ .node polygon,#chatgpt-mermaid-\_r_4o9\_ .node path{fill:rgb(44, 24, 74);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_4o9\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_4o9\_ .mermaid-decision .label-container{fill:rgb(23, 12, 38);stroke:rgb(65, 47, 92);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_4o9\_ .edgePaths .flowchart-link{stroke:rgba(255, 253, 251, 0.498);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_4o9\_ .marker{fill:rgba(255, 253, 251, 0.498);stroke:rgba(255, 253, 251, 0.498);}#chatgpt-mermaid-\_r_4o9\_ :root{--mermaid-font-family:-apple-system,"system-ui","Segoe UI",sans-serif;}AI proposes actionValidate schema andevidenceAuthorized?Reject and auditConfirmation required?Representative reviewsQueue executionExecute idempotentlyStore result and auditRetry queueNoYesYesNoApproveRejectTransient failure

The action queue is also a user-facing feature. Representatives should be able to see what Field has done, what is awaiting approval and what failed to synchronize.

## **7. Geospatial intelligence and field activity tracking**

This is where Field becomes substantially more than a conversation-recording application.

Combining authorized GPS context with conversation intelligence allows Field to associate customer interactions with physical addresses, territories, previous visits and future appointments.

### **iOS region monitoring strategy**

Apple limits each application to 20 simultaneously monitored regions or conditions. Therefore, registering every house in a representative's territory as a native geofence is not a viable architecture.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://developer.apple.com\&sz=32)

Apple Developer Documentation+1



Instead, implement a dynamic region allocation strategy.

Server-defined territory polygon

Currently monitored nearby regions

Representative location and uncertainty

Illustrative geospatial architecture, not an actual representative's location.

**Native geofence allocation**

# **16**

Available nearby regions

# **4**

Reserved regions

Adjust the proposed reservation policy for territory boundaries and important callbacks. The total remains limited to 20 on iOS.

The server can maintain thousands of territory polygons and address points through PostGIS. The device monitors only the most relevant nearby regions.

Recalculate the monitored region set after meaningful location changes, territory changes or scheduled callbacks. Use hysteresis to avoid constantly replacing regions while a representative moves around a neighborhood.

### **Battery-conscious location modes**

| Work state                | Location behavior                            |
| ------------------------- | -------------------------------------------- |
| Off duty                  | Stop work-related tracking                   |
| Active work session       | Adaptive, lower-power location updates       |
| Approaching a callback    | Temporary increase in accuracy               |
| Recording an interaction  | Obtain appropriate location evidence         |
| Representative stationary | Reduce update frequency                      |
| Poor GPS accuracy         | Mark location as uncertain                   |
| Background execution      | Use supported OS-managed location mechanisms |

Background location requires explicit permissions and remains subject to operating-system scheduling and restrictions. Field must not promise uninterrupted tracking when suspended or terminated.

### **Server-side geospatial processing**

Use PostGIS functions such as:

```
ST_Covers(territory.geometry, location_point)
ST_DWithin(address.geography, location_point, distance_meters)
ST_Distance(address.geography, location_point)
```

Maintain spatial indexes and evaluate each event against the territory assignment applicable at the event timestamp.

The server should combine location accuracy, possible address matches, interaction evidence and representative confirmation to establish a visit.

**GPS determines where the representative may be. It does not independently prove that a door was knocked.**

## **8. Offline-first persistence and rendering stability**

Flipboard's bundled defaults and configuration-driven initialization are particularly relevant to our current Field white-screen regression.

The application must have enough local state to render a usable interface without waiting for a network response.

### **Startup architecture**

**Embedded application bundle**

Native shell and safe default configuration

**Initialize persistent root navigator**

Visible startup screen immediately available

**Local database**Schema migration and recovery

**Secure session**Restore identity and authorization

**Login screen**No usable session

**Field Home**Authorized local state

**Asynchronous synchronization**

Remote configuration, data refresh and pending events

The root navigator must mount consistently. Authentication and database initialization should select a visible application state rather than cause components to return `null` indefinitely.

```
type BootstrapState =
  | "initializing"
  | "migrating_database"
  | "restoring_session"
  | "signed_out"
  | "authenticated"
  | "offline_limited"
  | "recoverable_error";
```

Each state needs a corresponding rendered screen.

An offline session must follow an explicit expiry and cached-access policy; local persistence cannot become a way to bypass revoked permissions.

Importantly, SQLite and bundled defaults can eliminate network-dependent startup failures, but they will not automatically resolve a broken Expo Router configuration or native rendering defect. We still need to identify the actual regression.

### **Local persistence**

My recommendation is to use SQLite across Android and iOS instead of adopting Core Data exclusively.

That allows both platforms to share schemas, migrations, synchronization rules and most repository logic.

Store large audio files separately in encrypted application-controlled storage. Keep metadata and upload state in SQLite. Store session secrets in platform-secured storage rather than ordinary database fields.

Proposed local tables:

| Table               | Purpose                                |
| ------------------- | -------------------------------------- |
| `local_profile`     | Authorized cached profile              |
| `local_permissions` | Expiring cached permissions            |
| `app_config`        | Last-known-good configuration          |
| `work_sessions`     | Work-session boundaries                |
| `activity_events`   | Locally captured visits and activity   |
| `location_events`   | Authorized location evidence           |
| `recordings`        | Recording metadata and file references |
| `lead_cache`        | Authorized CRM records                 |
| `callback_cache`    | Local calendar records                 |
| `coaching_cache`    | Previously generated feedback          |
| `outbox`            | Pending server operations              |
| `sync_cursor`       | Incremental synchronization position   |

Use transactional writes so that creating a local event and inserting its synchronization request either both succeed or both fail.

### **Synchronization state machine**

```
type SyncState =
  | "pending"
  | "uploading"
  | "acknowledged"
  | "retry_scheduled"
  | "authentication_required"
  | "permission_denied"
  | "conflict"
  | "validation_failed";
```

A server-side authorization failure must never be displayed as a generic offline error. This directly addresses one of the defects we encountered in Field's earlier APKs.

## **9. Remote configuration and OTA updates**

Your Siro inspection provides a useful release-management pattern: Expo OTA updates, production channels and a nonblocking startup configuration.

We should use our own MMG Expo project and update endpoint. The Siro endpoint is a reference artifact only.

### **Configuration hierarchy**

\#chatgpt-mermaid-\_r_4qk\_{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:14px;fill:rgb(255, 255, 255);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_4qk\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_4qk\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_4qk\_ .error-icon{fill:rgba(255, 255, 255, 0.03137254901960784);}#chatgpt-mermaid-\_r_4qk\_ .error-text{fill:rgb(255, 255, 255);stroke:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_4qk\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_4qk\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_4qk\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_4qk\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_4qk\_ .marker{fill:rgba(255, 253, 251, 0.4980392156862745);stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4qk\_ .marker.cross{stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4qk\_ svg{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:14px;}#chatgpt-mermaid-\_r_4qk\_ p{margin:0;}#chatgpt-mermaid-\_r_4qk\_ .label{font-family:-apple-system,"system-ui","Segoe UI",sans-serif;color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .cluster-label text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .cluster-label span{color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_4qk\_ .label text,#chatgpt-mermaid-\_r_4qk\_ span{fill:rgb(255, 255, 255);color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .node rect,#chatgpt-mermaid-\_r_4qk\_ .node circle,#chatgpt-mermaid-\_r_4qk\_ .node ellipse,#chatgpt-mermaid-\_r_4qk\_ .node polygon,#chatgpt-mermaid-\_r_4qk\_ .node path{fill:rgb(54, 39, 79);stroke:rgb(120, 73, 209);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .rough-node .label text,#chatgpt-mermaid-\_r_4qk\_ .node .label text,#chatgpt-mermaid-\_r_4qk\_ .image-shape .label,#chatgpt-mermaid-\_r_4qk\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_4qk\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .rough-node .label,#chatgpt-mermaid-\_r_4qk\_ .node .label,#chatgpt-mermaid-\_r_4qk\_ .image-shape .label,#chatgpt-mermaid-\_r_4qk\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_4qk\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_4qk\_ .root .anchor path{fill:rgba(255, 253, 251, 0.4980392156862745)!important;stroke-width:0;stroke:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4qk\_ .arrowheadPath{fill:rgba(255, 253, 251, 0.4980392156862745);}#chatgpt-mermaid-\_r_4qk\_ .edgePath .path{stroke:rgba(255, 253, 251, 0.4980392156862745);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .flowchart-link{stroke:rgba(255, 253, 251, 0.4980392156862745);fill:none;}#chatgpt-mermaid-\_r_4qk\_ .edgeLabel{background-color:rgba(25, 24, 23, 1);text-align:center;}#chatgpt-mermaid-\_r_4qk\_ .edgeLabel p{background-color:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4qk\_ .edgeLabel rect{opacity:0.5;background-color:rgba(25, 24, 23, 1);fill:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4qk\_ .labelBkg{background-color:rgba(25, 24, 23, 0.5);}#chatgpt-mermaid-\_r_4qk\_ .cluster rect{fill:rgba(255, 255, 255, 0.03137254901960784);stroke:rgba(255, 255, 255, 0.082);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .cluster text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ .cluster span{color:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system,"system-ui","Segoe UI",sans-serif;font-size:12px;background:rgba(255, 255, 255, 0.03137254901960784);border:1px solid rgba(255, 255, 255, 0.082);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_4qk\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(255, 255, 255);}#chatgpt-mermaid-\_r_4qk\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_4qk\_ .icon-shape,#chatgpt-mermaid-\_r_4qk\_ .image-shape{background-color:rgba(25, 24, 23, 1);text-align:center;}#chatgpt-mermaid-\_r_4qk\_ .icon-shape p,#chatgpt-mermaid-\_r_4qk\_ .image-shape p{background-color:rgba(25, 24, 23, 1);padding:2px;}#chatgpt-mermaid-\_r_4qk\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_4qk\_ .image-shape .label rect{opacity:0.5;background-color:rgba(25, 24, 23, 1);fill:rgba(25, 24, 23, 1);}#chatgpt-mermaid-\_r_4qk\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_4qk\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_4qk\_ .node .neo-node{stroke:rgb(120, 73, 209);}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_4qk\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_4qk\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node .neo-line path{stroke:rgb(120, 73, 209);filter:none;}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_4qk\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_4qk\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4qk\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_4qk\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_4qk\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(206, 176, 251);}#chatgpt-mermaid-\_r_4qk\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(206, 176, 251);}#chatgpt-mermaid-\_r_4qk\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_4qk\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_4qk\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(23, 12, 38);stroke:rgb(65, 47, 92);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .node rect,#chatgpt-mermaid-\_r_4qk\_ .node circle,#chatgpt-mermaid-\_r_4qk\_ .node ellipse,#chatgpt-mermaid-\_r_4qk\_ .node polygon,#chatgpt-mermaid-\_r_4qk\_ .node path{fill:rgb(44, 24, 74);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_4qk\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_4qk\_ .mermaid-decision .label-container{fill:rgb(23, 12, 38);stroke:rgb(65, 47, 92);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_4qk\_ .edgePaths .flowchart-link{stroke:rgba(255, 253, 251, 0.498);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_4qk\_ .marker{fill:rgba(255, 253, 251, 0.498);stroke:rgba(255, 253, 251, 0.498);}#chatgpt-mermaid-\_r_4qk\_ :root{--mermaid-font-family:-apple-system,"system-ui","Segoe UI",sans-serif;}Embedded safe defaultsLast-known-good localconfigurationValidated remoteconfigurationOrganization policy andpermissionsEffective applicationconfiguration

Separate presentation configuration from security policy. Remote feature flags may enable a screen, but they cannot grant authorization to access its underlying data.

Proposed starting configuration:

```
{
  "schemaVersion": 1,
  "configVersion": 12,
  "cacheTtlSeconds": 900,
  "minimumSupportedBuild": 8,
  "features": {
    "recording": false,
    "liveVoice": false,
    "aiCoaching": false,
    "crmConnectors": false,
    "backgroundLocation": false
  },
  "sync": {
    "foregroundRefreshSeconds": 60,
    "batchSize": 50,
    "retryBaseSeconds": 5,
    "retryMaxSeconds": 300
  },
  "coaching": {
    "defaultDebriefIntervalMinutes": 120
  },
  "appearance": {
    "theme": "oled-dark",
    "accent": "#D5AF34",
    "navigation": "floating-dock"
  }
}
```

These are initial engineering defaults, not established production settings. Battery use, network traffic and server capacity should determine the final intervals.

### **OTA release channels**

| Channel       | Purpose                       |
| ------------- | ----------------------------- |
| `development` | Engineering tests             |
| `preview`     | Physical Pixel acceptance     |
| `staging`     | Controlled enterprise testing |
| `production`  | Approved distribution         |

Use a runtime-version policy that prevents JavaScript updates from loading against incompatible native code.

Expo Updates supports runtime compatibility, staged rollouts and rollback mechanisms. Native dependency changes still require a new binary.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.expo.dev\&sz=32)

Expo documentation+2



Retain an embedded recovery bundle, sign production updates, and test rollback behavior before enabling OTA distribution. Database migrations must also be designed so that rolling back the JavaScript bundle does not corrupt persisted data.

This could considerably reduce the number of full APK builds we need during development once the native foundation is stable.

## **10. Real-time communication — Pronto influence**

Pronto's framework inventory includes OpenTok and other communication-related dependencies. The engineering principle to borrow is separation between durable messaging, realtime event delivery and media transport.

Field should use three complementary services.

| Service           | Responsibility                                      |
| ----------------- | --------------------------------------------------- |
| REST API          | Authoritative business writes and history retrieval |
| WebSocket gateway | Low-latency activity, message and processing events |
| LiveKit/WebRTC    | Live voice and future audio/video sessions          |

Example realtime event types:

```
interaction.transcription.completed
interaction.analysis.completed
action.approval_required
action.execution.completed
lead.updated
callback.created
territory.assignment.changed
coaching.debrief.ready
message.received
session.revoked
```

WebSocket delivery should improve responsiveness but never be the only record of a business operation.

Use persistent server-side event IDs and reconciliation cursors so reconnecting devices can retrieve missed events.

For Connect integration, Field can expose an authorized messaging screen backed by the existing communications API without rebuilding the separate Connect APK during this phase.

## **11. Core backend data model**

I would provision a dedicated MMG PostgreSQL database with PostGIS and an independently configured object-storage service.

Do not reuse the existing PurePulse production database.

| Entity                  | Important fields                                |
| ----------------------- | ----------------------------------------------- |
| `organizations`         | ID, name, policies, retention configuration     |
| `users`                 | Identity, organization, status                  |
| `representatives`       | User ID, assigned territories, goals            |
| `territories`           | PostGIS geometry, version                       |
| `territory_assignments` | Representative, territory, effective dates      |
| `work_sessions`         | Representative, start/end, permissions          |
| `location_events`       | Session, geography, accuracy, timestamp         |
| `activity_events`       | Event ID, type, evidence, disposition           |
| `interactions`          | Representative, lead, location, consent status  |
| `recordings`            | Interaction, object key, checksum, duration     |
| `transcript_segments`   | Interaction, speaker label, start/end, text     |
| `context_facts`         | Subject, source evidence, confidence            |
| `leads`                 | Customer details, status, external identifiers  |
| `callbacks`             | Lead, start/end, time zone, status              |
| `sales`                 | Representative, product, installation status    |
| `ai_actions`            | Tool, arguments, policy result, execution state |
| `coaching_sessions`     | Evidence, strengths, recommendations            |
| `integrations`          | Provider, organization, authorization scope     |
| `external_record_links` | Local ID, provider, external ID                 |
| `jobs`                  | Job type, retry state, execution lease          |
| `audit_events`          | Actor, operation, result, timestamp             |

All tenant-scoped tables should enforce organization boundaries, including through composite foreign keys and database-level protection where appropriate.

Audio storage should use short-lived authorized access URLs and explicit retention and deletion policies.

## **12. Concrete API contracts**

Create a versioned Field API while preserving existing authentication compatibility for Command and Connect.

| Endpoint                                | Purpose                                 |
| --------------------------------------- | --------------------------------------- |
| `POST /api/native/login`                | Existing native authentication          |
| `POST /api/native/renew`                | Session renewal                         |
| `POST /api/native/logout`               | Session revocation                      |
| `GET /api/v1/field/bootstrap`           | Profile, permissions and sync metadata  |
| `GET /api/v1/field/config`              | Validated remote configuration          |
| `POST /api/v1/work-sessions`            | Begin authorized work session           |
| `POST /api/v1/sync/events`              | Upload offline event batch              |
| `GET /api/v1/sync/changes`              | Incremental server changes              |
| `POST /api/v1/interactions`             | Create conversation record              |
| `POST /api/v1/recordings/upload-intent` | Authorized upload URL                   |
| `POST /api/v1/recordings/:id/complete`  | Verify completed recording upload       |
| `GET /api/v1/interactions/:id`          | Transcript, extracted facts and actions |
| `GET /api/v1/actions`                   | Review proposed and executed actions    |
| `POST /api/v1/actions/:id/approve`      | Authorize pending action                |
| `POST /api/v1/actions/:id/reject`       | Reject proposed action                  |
| `GET /api/v1/territories`               | Assigned territory information          |
| `GET /api/v1/calendar`                  | Representative callbacks                |
| `POST /api/v1/coaching/debrief`         | Request personalized review             |
| `GET /api/v1/integrations`              | Authorized connection status            |

These are proposed contracts; only the established native authentication paths have been previously reported in the project.

### **Example offline event synchronization**

Request:

```
POST /api/v1/sync/events
Authorization: Bearer <session-token>
Content-Type: application/json
```

```
{
  "schemaVersion": 1,
  "events": [
    {
      "eventId": "019-example-event-id",
      "type": "door_knock.proposed",
      "workSessionId": "ws_001",
      "occurredAt": "2026-11-27T19:30:00Z",
      "payload": {
        "interactionId": "int_001",
        "latitude": 41.25,
        "longitude": -96.01,
        "accuracyMeters": 8,
        "disposition": "callback_requested"
      }
    }
  ]
}
```

Response:

```
{
  "results": [
    {
      "eventId": "019-example-event-id",
      "status": "accepted",
      "serverRecordId": "activity_001",
      "verificationStatus": "pending_review"
    }
  ],
  "nextCursor": "opaque-server-cursor"
}
```

Apply a unique constraint to the organization, authenticated event owner and event ID.

If the same event is submitted after a network timeout, return the original result rather than recording a second door knock. Reject attempts to reuse an idempotency key with different event content.

## **13. Universal CRM integration framework**

The connector architecture is what allows Field to become commercially useful without requiring customers to replace existing software.

```
interface CRMConnector {
  verifyConnection(): Promise<ConnectionStatus>;

  findLead(
    query: LeadLookup
  ): Promise<ExternalLead | null>;

  upsertLead(
    lead: AuthorizedLead,
    idempotencyKey: string
  ): Promise<ExternalRecord>;

  logActivity(
    activity: AuthorizedActivity
  ): Promise<ExternalRecord>;

  syncChanges(
    cursor?: string
  ): Promise<ChangePage>;

  revokeConnection(): Promise<void>;
}
```

Implement providers behind the same contract.

```
connectors/
├── core/
│   ├── contracts.ts
│   ├── field-mapping.ts
│   ├── credentials.ts
│   ├── conflict-resolution.ts
│   └── sync-worker.ts
├── mmg/
├── salesforce/
├── hubspot/
├── google-calendar/
├── microsoft-graph/
└── mock/
```

Salesforce and HubSpot should be initial supported CRM targets. Google Calendar and Microsoft Graph should be initial calendar targets.

Build the mock connector first, followed by a real Salesforce sandbox integration after appropriate authorization.

For two-way synchronization, explicitly designate the authoritative system for each entity or field. Prevent Field and Salesforce from continually overwriting each other's changes.

Calendar integrations also need time-zone handling, daylight-saving transitions, conflict detection and external event IDs.

## **14. Proposed unified repository structure**

Rather than abandoning our existing MMG-Recovery repository, evolve it into a modular monorepo.

```
MMG-Recovery/
│
├── app/                         # Existing Next.js platform
│   ├── admin/
│   ├── rep/
│   ├── connect/
│   └── api/
│       ├── native/
│       └── v1/
│
├── mobile/
│   ├── apps/
│   │   ├── field/
│   │   │   ├── app/
│   │   │   │   ├── _layout.tsx
│   │   │   │   ├── index.tsx
│   │   │   │   ├── (auth)/
│   │   │   │   ├── (workspace)/
│   │   │   │   └── (sheets)/
│   │   │   ├── src/
│   │   │   │   ├── bootstrap/
│   │   │   │   ├── audio/
│   │   │   │   ├── intelligence/
│   │   │   │   ├── location/
│   │   │   │   ├── persistence/
│   │   │   │   ├── synchronization/
│   │   │   │   ├── configuration/
│   │   │   │   ├── features/
│   │   │   │   ├── components/
│   │   │   │   └── theme/
│   │   │   ├── ios/
│   │   │   ├── android/
│   │   │   └── app.config.ts
│   │   ├── command/             # Frozen
│   │   └── connect/             # Frozen
│   ├── modules/
│   │   ├── mmg-audio/
│   │   │   ├── ios/
│   │   │   ├── android/
│   │   │   └── src/
│   │   ├── mmg-location/
│   │   └── mmg-particle-engine/
│   └── packages/
│       ├── core/
│       ├── native-ui/
│       ├── local-storage/
│       └── sync/
│
├── packages/
│   ├── contracts/
│   ├── domain/
│   ├── authorization/
│   └── observability/
│
├── services/
│   ├── intelligence/
│   │   ├── providers/
│   │   ├── prompts/
│   │   ├── playbooks/
│   │   ├── tools/
│   │   └── evaluations/
│   ├── geospatial/
│   ├── connectors/
│   ├── realtime/
│   └── workers/
│
├── db/
│   ├── migrations/
│   ├── seeds/
│   └── policies/
│
├── config/
│   ├── defaults.json
│   └── schema.json
│
├── tests/
│   ├── contracts/
│   ├── integration/
│   ├── security/
│   ├── intelligence/
│   └── mobile/
│
├── deploy/
├── scripts/
└── docs/
    ├── architecture/
    ├── acceptance/
    └── security/
```

This is the target organization, not an instruction to immediately move every existing file. Migration should be incremental to avoid introducing another routing or build regression.

Where Expo generates native projects, preserve native customizations through modules and config plugins instead of relying on undocumented manual edits that can be overwritten by prebuild.

## **15. iOS extensions and operating-system integration**

Flipboard's extension architecture is particularly interesting because it demonstrates how a product can extend beyond its primary interface.

Once we have an active Apple developer account and a functional iOS binary, Field should support the following:

Field today

# **42 / 60**

Doors knocked

6 leads

3 sales

WidgetKit

Daily performance widget

Next callback

# **2:30 PM**

Residential fiber follow-up

Assigned territory

Calendar widget

Upcoming appointments

&#x20;**Field shortcuts**

Log visit

Create lead draft

Add callback

App Intents

Fast capture and Shortcuts

&#x20;**Field notification**

Your coaching debrief is ready.

Review your latest sales interactions.

View coaching

Notification extensions

Contextual notification actions

Illustrative future OS-level experiences using fictional data.

| Extension                      | MMG functionality                                       |
| ------------------------------ | ------------------------------------------------------- |
| WidgetKit                      | Daily performance, goals and upcoming callbacks         |
| App Intents                    | Fast activity capture, assistant shortcuts              |
| Share Extension                | Import authorized addresses, documents or lead drafts   |
| Notification Service Extension | Process approved notification payloads                  |
| Notification Content Extension | Rich coaching or callback notifications                 |
| Live Activities                | Visible active work or recording status where supported |
| App Groups                     | Restricted shared data between the app and extensions   |

App Groups should contain a minimal, sanitized shared snapshot and a bounded capture queue. Do not place raw customer recordings, unrestricted CRM data or session credentials in a broadly shared container.

The equivalent Android experience would use home-screen widgets, app shortcuts, share targets and notification actions.

# **Implementation roadmap**

## **Phase 1 — Stabilize authentication, rendering and offline persistence**

**Objective:** Establish an application that reliably starts, authenticates, renders and retains authorized local state.

This is our immediate engineering priority.

| Workstream           | Deliverable                                               |
| -------------------- | --------------------------------------------------------- |
| Rendering diagnosis  | Identify v6/v7 authenticated white-screen cause           |
| Root architecture    | Persistent navigator and explicit bootstrap state machine |
| Authentication       | Reliable login, renewal, logout and session restoration   |
| Local database       | SQLite migrations and repository interfaces               |
| Secure storage       | Account-isolated session credentials                      |
| Offline persistence  | Durable outbox and transaction-safe event capture         |
| Remote configuration | Embedded defaults and last-known-good cache               |
| UI                   | Premium native shell and animated idle orb                |
| Diagnostics          | Sanitized startup milestones and error boundaries         |
| Distribution         | Reproducible signed local Android builds                  |

**Acceptance criteria:** The physical Pixel must complete cold launch, authenticated rendering, force-stop recovery, session restoration, offline startup, navigation and logout without an indefinite blank screen.

No AI, recording or new native graphics dependency should be allowed to destabilize this foundation.

## **Phase 2 — Conversation capture, coaching and action queue**

**Objective:** Complete the first genuinely intelligent end-to-end Field workflow.

| Workstream            | Deliverable                                     |
| --------------------- | ----------------------------------------------- |
| Native audio          | Recording, metering, pause, resume and playback |
| Particle orb          | Actual audio-reactive rendering                 |
| Recording persistence | Encrypted local files and resilient uploads     |
| Object storage        | Authorized upload and retrieval infrastructure  |
| Transcription         | Provider-independent asynchronous adapter       |
| Intelligence worker   | Modular extraction and coaching workflows       |
| Action queue          | Typed proposals, validation and approval        |
| Lead management       | Internal lead creation and updates              |
| Calendar              | Internal callback scheduling                    |
| History               | Recordings, transcripts, actions and feedback   |
| Coaching              | Interaction reviews and periodic debriefings    |

### **The first complete demonstration**

A representative starts a consented recording.

A fictional customer says:

*"I'm paying $85 a month right now. I might switch, but could you come back Tuesday evening?"*

Field transcribes the interaction, identifies the current service cost, prepares a lead, asks the representative to confirm the callback time, and generates constructive sales coaching.

FIELD · INTERACTION REVIEW

**Conversation analyzed**

Illustrative result

Door knock

Verified in demo

Lead candidate

Ready for review

Tuesday callback

Time required

**Coaching insight**

You uncovered the customer's current spending and established interest. Next time, ask about service reliability and confirm a specific callback time before leaving.

This is the milestone that proves our central product thesis. A polished orb alone does not demonstrate intelligence; the completed workflow does.

## **Phase 3 — Geospatial synchronization, CRM integration and extensions**

**Objective:** Turn Field into an interoperable enterprise sales platform.

| Workstream          | Deliverable                                |
| ------------------- | ------------------------------------------ |
| PostGIS             | Territory polygons and spatial indexes     |
| Native location     | Battery-conscious work-session tracking    |
| Region allocation   | Dynamic iOS geofence monitoring            |
| Activity evaluation | Idempotent server-side classification      |
| Address resolution  | Geocoding and verified address association |
| CRM framework       | Provider-independent connector contracts   |
| Salesforce          | Authorized sandbox integration             |
| Calendar providers  | Google and Microsoft integrations          |
| Realtime transport  | WebSocket event delivery                   |
| Live AI voice       | LiveKit/WebRTC assistant sessions          |
| OTA                 | Signed, controlled update distribution     |
| Android extensions  | Widgets, shortcuts and notifications       |
| iOS extensions      | WidgetKit, App Intents and App Groups      |

Completion requires demonstrating that an authorized recorded interaction can become a verified activity record, a lead and a calendar appointment, and synchronize correctly with a third-party test CRM without duplication.

## **Development milestone tracker**

**Implementation acceptance tracker**Mark milestones only after verification

## **0/21**

**Phase 1**

0/6

Diagnose authenticated rendering

Stable native application shell

SQLite offline persistence

Authentication and session acceptance

Remote configuration defaults

Physical Pixel acceptance

**Phase 2**

0/7

Native recording engine

Audio-reactive particle orb

Secure recording storage

Transcription pipeline

Typed AI action queue

Lead and callback automation

Personalized coaching

**Phase 3**

0/8

PostGIS territory service

Native location tracking

CRM connector framework

Salesforce sandbox synchronization

External calendar integration

Realtime voice and events

OTA distribution

Operating-system extensions

## **16. Immediate unified Codex implementation directive**

I would give Codex this architectural instruction next, rather than asking it to install every framework discovered in the four reference applications.

# MMG Field — Reference-Informed Architecture Directive

Our four reference application research repositories are:

- [https://github.com/Mattjhagen/super-ivy-build-info](https://github.com/Mattjhagen/super-ivy-build-info)
- [https://github.com/Mattjhagen/siro-build-info](https://github.com/Mattjhagen/siro-build-info)
- [https://github.com/Mattjhagen/pronto-build-info](https://github.com/Mattjhagen/pronto-build-info)
- [https://github.com/Mattjhagen/flipboard-build-info](https://github.com/Mattjhagen/flipboard-build-info)

Review the available research artifacts and document observed dependencies separately from inferred runtime behavior.

Use these applications as engineering references, not source-code templates.

Our product philosophy remains:

**The representative sells. Field listens, understands, organizes and coaches.**

## Architectural decisions

Retain React Native, Expo and TypeScript as the cross-platform foundation.

Introduce dedicated Swift and Kotlin native modules where necessary for audio, location, graphics and operating-system integration.

Use Super Ivy as the premium native visual and modular intelligence reference.

Use Siro as the cross-platform conversation intelligence and Expo release-management reference.

Use Pronto as the realtime communication architecture reference.

Use Flipboard as the configuration-driven startup, offline persistence and operating-system extension reference.

Do not copy proprietary prompts, application assets, binaries, credentials or private service endpoints.

## Phase 1 — Application foundation

Current exclusive implementation priority:

- Inspect the latest Field stabilization build and source.
- Resolve authenticated white-screen behavior.
- Establish a persistent root navigator.
- Implement explicit, visible bootstrap states.
- Separate authentication, database initialization and remote synchronization.
- Implement versioned SQLite persistence.
- Implement account-isolated local storage.
- Establish transactional offline event queues.
- Bundle safe default configuration.
- Cache validated remote configuration.
- Preserve secure authentication, authorization and logout.
- Implement bounded startup timeouts and recovery states.
- Establish the premium native mobile shell and idle particle orb after stabilization.

Offline persistence must not bypass authorization or session expiry.

Do not assume SQLite alone will fix the existing rendering regression.

## Phase 2 — Conversation intelligence

After physical acceptance of Phase 1:

- Establish native audio capture modules.
- Implement interruption and route-change handling.
- Implement actual audio metering and native orb rendering.
- Implement consented recording, playback and encrypted persistence.
- Implement durable recording uploads.
- Establish a provider-independent intelligence worker.
- Create original versioned MMG prompt and playbook modules.
- Implement structured transcription and extraction.
- Implement typed business tools with runtime validation.
- Create an auditable AI action queue.
- Implement automatic lead and callback proposals.
- Implement approved automation policies.
- Implement evidence-based coaching and periodic debriefings.

AI must use validated backend tools rather than arbitrary database operations.

## Phase 3 — Geospatial intelligence and interoperability

After conversation workflow acceptance:

- Establish dedicated MMG PostgreSQL and PostGIS infrastructure.
- Implement authorized work-session location collection.
- Implement battery-conscious location modes.
- Respect iOS's 20-region monitoring limit.
- Dynamically prioritize nearby relevant regions.
- Perform server-side polygon and address evaluation.
- Implement idempotent geospatial event synchronization.
- Implement universal CRM and calendar connector contracts.
- Establish mock connectors before authorized external sandboxes.
- Support Salesforce, HubSpot, Google Calendar and Microsoft Graph.
- Implement WebSocket delivery with persistent event reconciliation.
- Introduce LiveKit/WebRTC for future live assistant functionality.
- Establish MMG-owned Expo OTA channels, compatible runtime versions and rollback procedures.
- Prepare Android widgets and shortcuts.
- Prepare future iOS WidgetKit, App Intents, share and notification extensions using restricted App Groups.

Do not use third-party reference application endpoints.

## Documentation

Create or update:

- ARCHITECTURE.md
- FIELD-ROADMAP.md
- FIELD-ACCEPTANCE.md
- NATIVE-DESIGN-STANDARD.md
- AI-ARCHITECTURE.md
- RECORDING-ARCHITECTURE.md
- CONNECTOR-ARCHITECTURE.md
- GEOSPATIAL-ARCHITECTURE.md
- OFFLINE-SYNC-ARCHITECTURE.md
- RELEASE-ARCHITECTURE.md

Define the target monorepo structure, shared contracts, data models, API endpoints, native module responsibilities, server responsibilities, security boundaries and milestone acceptance criteria.

Implement incrementally. Do not perform a destructive repository restructure.

## Execution restrictions

Field remains the only active application.

Preserve Command and Connect.

Preserve the existing Android package ID, approved launcher icon, signing certificate and local Android build pipeline.

Do not consume unnecessary Expo cloud build allowances.

Do not activate recording of real customers, external AI processing, production CRM integrations or continuous location collection before appropriate authorization and privacy safeguards.

Do not deploy production changes without approval.

Checkpoint verified source changes in the private GitHub repository.

Begin by auditing the existing implementation against Phase 1 and identifying the smallest next change needed to establish stable authenticated rendering.

Provide an implementation report, actual test evidence, remaining blockers and the next physical Pixel acceptance procedure.

## **17. Final architectural recommendation**

The most important decision is to treat Field as an **intelligence platform with a native mobile interface**, rather than a mobile application with a large collection of AI dependencies.

We do not need Kubernetes, multiple media providers, several independent databases or dozens of microservices to prove the product.

On the existing R510, I would initially run the following as separately managed processes:

| Process                   | Responsibility                                  |
| ------------------------- | ----------------------------------------------- |
| `mmg-web`                 | Existing platform and API gateway               |
| `mmg-intelligence-worker` | Transcription, extraction and coaching jobs     |
| `mmg-sync-worker`         | External synchronization and retries            |
| PostgreSQL/PostGIS        | Authoritative relational and geospatial records |
| Object storage            | Protected recordings                            |
| Realtime gateway          | Authorized event delivery                       |

These new services are proposed, not currently verified as running. LiveKit and local AI models should only be provisioned when their workloads justify them and after benchmarking the R510.

This keeps operating complexity reasonable while allowing individual services to be separated or scaled later.

### **Reference verification and outstanding limitations**

I located all four private GitHub repositories through the connected GitHub service. I also retrieved the Super Ivy reference brief, confirmed its Core Data entity artifacts, and confirmed OpenTok entries in Pronto's framework inventory.

I could not retrieve equivalent reference briefs from the other three repositories at the attempted file paths, and searches for the specified Siro and Flipboard files returned no matches. Therefore, those portions of this synthesis rely on your supplied extraction findings rather than an independent exhaustive repository audit.

The primary remaining blockers are:

- Field's authenticated rendering regression has not yet received successful physical-device acceptance.
- Dedicated production persistence and secure recording storage remain incomplete.
- AI providers have not been selected or benchmarked.
- MMG's actual third-party CRM has not been confirmed.
- iOS compilation, signing and physical acceptance remain deferred.

No repository files, production services or application configurations were modified in preparing this architecture.

**Ultimately, Super Ivy provides our interaction philosophy, Siro provides our conversation intelligence reference, Pronto provides our communications model, and Flipboard provides our resilience and operating-system integration patterns. MMG Field combines those principles into an original AI-native sales operating environment.**

## Personal AI chief of staff expansion

Field helps the representative prepare, act and develop throughout the workday. The shared intelligence engine supports five proposed experiences: Talk for contextual conversation, Actions for reviewed work, Brief for priorities, Intel for attributed reporting and Coach for evidence-backed practice.

The four primary destinations are Today, Intel, Coaching and Settings. The clock control on Today opens a dedicated History hub containing separate Conversations, Recordings and Activity sections. Move the existing Activity experience into History without rewriting or deleting its persisted account-scoped recording or activity data. Keep current navigation deterministic and accessible. Intel may render only real attributed articles retrieved from its curated source registry; show honest empty states wherever configured sources return no stories. Never render fictional articles as news.

Start with mock read-only connectors and source-linked recommendations. Live access and external actions require separate grants, tenant and employee isolation, evidence provenance and auditable execution. See [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md) for experience contracts, workflow boundaries, schemas and delivery order.

## Interactive intelligence expansion

After Phase 1.5 Pixel acceptance, introduce original Talk, Actions, Brief and Coach experiences incrementally, and implement the personalized Intel feed when its source and privacy gates pass. Use the shared authorized intelligence engine and preserve offline operation, local data and stable rendering.

- **Talk and Actions.** Drive the gold particle orb from explicit idle, listening, processing, speaking and paused states. Expand the orb during active turns and keep reduced-motion behavior. Provide independent microphone and speaker mute, interruption, pause, resume and end. Keep persistent action shortcuts available alongside sourced recommendations.
- **Intel.** Offer role-aware editorial cards, attributable imagery, summaries, publication timestamps, audio briefings with play/pause/resume, sharing, bookmarks, topic preferences and a clear explanation of relevance. Let users ask how an item applies to their work. Include industry, competitive, product, company, territory, sales education, Try this and Big picture categories. Use authorized sources for factual claims and clearly labeled fixtures in the prototype.
- **Coach.** Start goal intake through conversation. Propose measurable milestones, action steps and a review cadence. Let the representative edit or approve the draft. Track verified progress, revisit goals in Brief, and support roleplay and reflection. Keep personal professional goals distinct from authorized organizational targets.
- **Connected applications.** Provide a rounded native settings sheet with per-connector status, granted permissions, disconnect and sync controls. Plan for Gmail, Outlook Mail, Google Contacts, Google Drive, Google Calendar, Microsoft Calendar, Salesforce, HubSpot and MMG internal systems. Display actual grant and sync state. Mock connectors must be clearly labeled.
- **Onboarding.** Let users optionally name their agent after sign-in. Use “Field” as the default, permit skipping and renaming or resetting later in Settings, and save the display name offline per account. The name is a display preference and conveys no permissions.

Carry scoped context from an Intel story to a Talk question, a Coach roleplay and an explicitly approved goal. Recheck access at each handoff and omit unrelated private information. See [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md) for reference observations and implementation contracts.

## Native motion and reference evidence

A subtle gold-and-purple glitter field is a defining requirement for MMG Field. It sits behind the Today screen and its intelligence orb on OLED black, with fine gold particles and quieter but still recognizable purple glints. Both colors respond to physical phone movement with bounded depth parallax that settles smoothly. Keep the field independent of the conversational orb and stop it when leaving Today. Verify the effect on the actual Pixel before accepting Phase 1.5. Reduced motion must leave a legible static composition, and backgrounding must suspend motion work.

Use the Super Ivy recordings for interaction patterns: distinguish proactive recommendations from persistent actions, show the voice session's state through native transitions and accessible controls, and attach briefings, editorial audio and goal intake to the same authorized context. Employee email and connected-app controls must reflect actual grants and synchronization. Use the supplied Field concepts for original briefings and coaching layouts, with fictional data until authorized sources are available. See [Native design standard](NATIVE-DESIGN-STANDARD.md) for the reference audit and [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md) for implementation boundaries.

## Permanent Ari visual reference library

Treat `branding/references/` as the permanent, local visual-reference library. Before implementing or redesigning any screen, consult `DESIGN-REFERENCES.md`, inspect the corresponding image in `branding/references/approved-designs/`, and respect the source and approval status recorded in that pack's `REFERENCE-INDEX.md`. `DESIGN-SYSTEM.md` defines reusable visual tokens and component behavior. The Daily Debrief image is the exact conversation upload identified as approved; the other original library mockups have no individually verified approval, and all static recreations are illustrative concepts. Existing APK screenshots document Ari's visual evolution, while third-party application references are inspiration only. None proves feature implementation, provider availability, factual content, or approval of sample controls. Preserve all source media unchanged and locally; the reference directory is Git-ignored. Never include private screenshots or recordings in a source checkpoint, APK, handoff, or GitHub release without operator review. Never reproduce fictional news, recordings, conversations, citations, dates, metrics, or intelligence output as real data.

## Master product directive — Ari

Product name: **Ari**. MMG Field is the underlying enterprise platform. The representative sells; Ari listens, understands, organizes, informs, connects and coaches. Ari is an independent AI-native enterprise field-sales companion, informed by Super Ivy (conversation and memory), Siro (sales conversation intelligence), Dreambeans (personalized research), Flipboard (editorial presentation), Zello (push-to-talk) and Pronto (team collaboration). Implement original code and visual language; these products are architectural inspiration only.

### Permanent APK release rule

Every future APK release is a versioned bundle containing the APK, a version-specific sanitized development handoff, its SHA-256 checksum file, complete release notes containing the sanitized handoff, the exact corresponding Git source commit, automated test results, physical-device acceptance status, known limitations and unresolved blockers. Development builds must be GitHub prereleases. Build only from a clean, committed source tree when claiming APK-to-commit correspondence; otherwise state that correspondence is unverified and do not publish it as a source-linked release. Never overwrite prior artifacts, reports, tags or releases. Before publication, scan the APK, handoff, checksum metadata, release notes and reachable Git history for credentials, access tokens, signing private material, private customer information and sensitive infrastructure details. Follow `RELEASE-WORKFLOW.md`.

### Active priority: v0.3.1 security and cloud integration

Resolve the security and operational gaps recorded in `DEVELOPMENT-HANDOFF.md` before expanding product scope. Processing must fail closed on the server at upload, schedule, startup recovery, retry and immediately before each provider call. Synthetic testing requires a server-enabled switch, an explicitly allowlisted development identity and a scoped token; a client header alone is never authorization. Live customer processing remains off. Enforce token expiry and revocation foundations, request/upload limits, account isolation and validated identifiers/metadata. Provider credentials stay on the backend.

Finalize recordings into account-bound AES-GCM encrypted local queue files, bound duration and local storage, minimize plaintext staging, remove unsafe plaintext after encryption failure while retaining session metadata and never silently discard queued content. Verify provider storage and checksums before queue acknowledgement/deletion. Prepare a dedicated Ari loopback API on port 8787 with persistent storage outside the repository, operator-only secret handling, sanitized logs, service monitoring and backup/recovery instructions. A new public endpoint, proxy or tunnel requires separate approval. Do not modify unrelated R510 services.

Gemini models must be tested for actual generation capability, not inferred from discovery. Remove known unavailable model IDs, use bounded retries/fallback, validate transcript-grounded structured coaching and never fabricate output. Keep Sia as the intended production default and River as the verified development voice; honor account voice/speed selection. The synthetic release gate is a real mobile recording → encrypted queue → authenticated upload → verified private R2 object → actual Gemini transcript and coaching → ElevenLabs speech → private storage → authenticated playback path. Mock integration tests are supporting evidence only.

### Later product direction, gated by release acceptance

The complete sequenced vision is maintained in `ROADMAP.md` and `INTELLIGENCE-ARCHITECTURE.md`. The four primary destinations are Today, Intel, Coaching and Settings; Today opens History for Conversations, Recordings and Activity. The Expo Audio crash remediation and the preservation of existing Activity data take precedence over feature expansion. Do not begin dependent product phases until the applicable release and physical acceptance gates pass:

1. **v0.4.0 Premium native experience:** OLED-black, white, graphite, gold and amethyst native design; resumable onboarding; provider-independent MMG authentication boundary; assistant naming; voice/interests/goals; individually explained permissions; privacy consent; schedule and notification preferences. Background recording requires platform-native support, visible recording status and deliberate stop protection. Do not assume MMG's SSO vendor.
2. **v0.5.0 Personal intelligence:** separate private AI conversations, durable consent-controlled personal memory with provenance and correction/deletion, and useful scheduled/event-driven notifications with quiet hours, deduplication, frequency limits and timezone handling. Personal context is not management-visible by default.
3. **v0.6.0 Ari Intel:** a personalized editorial feed of real attributable reporting and approved company information, privacy-preserving topic research, summaries clearly distinguished from source content, user controls and no fabricated current events.
4. **v0.7.0 Ari Connect:** accessible dual-orb navigation, genuine native LiveKit team/district PTT with server floor grants, explicit microphone arbitration, and durable authorized team messaging. Navigation gestures never activate audio.
5. **Enterprise integration:** confirmed SSO, organization/district/territory authorization and approved CRM, calendar, email, promotion, commission, financial and management integrations. External writes require typed policy checks, audit and explicit authorization.

### Universal constraints

Use synthetic test content only until separate approval and compliance review. Never purchase subscriptions, activate billable services, deploy production changes, expose credentials, fabricate provider results, or modify unrelated MMG-Recovery infrastructure. Preserve `com.mmg.field.dev`, existing signing identity, installed data and local persistence. Maintain reproducible local builds, run security/secret scans before publishing, and report verified evidence separately from untested implementations. Keep source checkpoints and APKs tied to their actual commits when Git access is available.

### Unified navigation and History

The approved primary tabs are **Today, Intel, Coaching and Settings**. Today’s upper-right clock opens a dedicated History hub. Its safe-area-aware header has a left-aligned gold back arrow, a prominent History title and top-right search. Beneath it, three horizontal pill tabs—**Conversations**, **Recordings** and **Activity**—show only the selected section, with Conversations selected by default. Selected tabs use a fine gold outline and gold text; inactive tabs use neutral outlines and secondary text. Animate transitions subtly and honor haptics settings. Preserve each section’s scroll position. Search filters available local history and must not imply that unavailable conversation data can be searched. Move existing Activity functionality into History without rewriting or deleting existing recording or event data.

Conversations will contain actual private Ari voice and text conversations, with resume-in-context, generated titles, chronological grouping, search, pin, rename, archive, delete and new-conversation actions. Cross-device continuity requires authenticated durable sync. Never seed fabricated conversations. Until private conversations are implemented, show an elegant empty state; the outlined New conversation control must respond truthfully without creating a fake session or suggesting unavailable functionality. When implemented, conversation rows show title, timestamp, chat identity and only authorized overflow actions. Recordings contain employer-authorized sessions, original playback, transcripts, coaching, chronological status, retry and deletion. Activity contains work events, follow-ups, completed tasks, reminders and relevant history as a chronological timeline.

Keep private conversation history and employer-authorized recordings separate across authorization, persistence, APIs, presentation, retention and management access. Conversation history and long-term personal memory are distinct user-controlled systems: memory is not a transcript archive, and conversations are not automatically retained as memory. Context can pass between them only through explicit authorized memory operations and policy checks. Intel's initial curated public feeds and deterministic preference ranking are now implemented in source; AI summaries, article Q&A, briefings and categories without configured source coverage remain honest unavailable/empty states. Never fabricate news, citations or dates.

### Adaptive appearance

The permanent appearance requirement is Light, Dark and System modes, with System as the default and live response to OS appearance changes. Onboarding will offer a dedicated mode picker with interactive previews and immediate application. Settings will expose the same modes, optional high-contrast outdoor mode and reduced motion. Persist choices locally and later sync through authenticated user preferences. A centralized semantic token provider must cover all screens, overlays, status/navigation bars, recording and PTT surfaces, onboarding, notifications where supported, and loading/empty/error states. Dark uses OLED black, white, muted gold and amethyst; Light uses soft white, near-black text, darker gold and deeper purple. Adapt particles for contrast. Meet WCAG AA text contrast, support font scaling, avoid clipped content, and do not convey state by color alone. Theme changes must preserve active recording and playback ownership. Implement these requirements in v0.3.3 as an application-wide adaptive appearance layer. Keep the root audio playback provider and recorder mounted during preference changes. Verify theme persistence, appearance updates, accessibility contrast and all navigation/history surfaces before release; physical visual acceptance remains required.

## Ari v0.4.0 — recording reliability and Conversation Intelligence

This is the current development milestone. Preserve all archived releases, local recordings, application data, package identity `com.mmg.field.dev`, signing continuity and adaptive appearance. The v0.3.3 physical-device appearance gate remains pending.

### Native capture

- Retain one hook-managed Expo Audio recorder across internal tabs, History, appearance and orientation changes. Android uses the Expo Audio microphone foreground service with a persistent notification and explicit open-app/Stop actions; iOS uses its configured background-audio capability. Do not claim physical background recording until verified on actual devices.
- Capture starts only after clear synthetic role-play consent and microphone authorization. Maintain exclusive microphone ownership, serialize start/stop/finalization, and require a deliberate confirmed in-app stop. Backgrounding checkpoints metadata but does not stop capture. OS interruptions, route changes and notification stop must be recoverable when the app-private recording file survives.
- Keep a clear recording indicator and elapsed duration in Ari while active. Preserve native system indicators. Never bypass privacy controls or promise capture after force-stop/OS process termination.
- Bound storage and duration. Current limits are 10 minutes, Android file cap 14 MiB, local encrypted queue cap 512 MiB with reserve, and backend single-upload default 15 MiB. Do not relax one independently. Longer sessions require bounded recording segments or resumable transfer with matching backend limits, integrity, idempotency and persistence contracts.
- Encrypt and verify local audio before queueing. Keep metadata after recoverable interruptions. Remove local encrypted data only after server-confirmed checksum verification. Never silently discard failed/unuploaded audio or upload plaintext after encryption failure.

### Conversation Intelligence foundations

- Review current R2, Gemini and ElevenLabs availability using synthetic fixtures and approved free-tier limits. Keep credentials on the backend and processing fail-closed. Do not activate external exposure or process real customer audio.
- Store real provider-returned transcript segments with bounded retries and timestamp/duration validation. Keep transcript, title, outcome, training relevance, categories and coaching absent when providers fail; never fabricate output.
- Version and validate independent outcome and training-relevance classifications. Coaching evidence must quote actual transcript text, carry confidence/uncertainty and reference valid original audio ranges. Commercial outcome alone does not establish training quality.
- Build personalized spoken debrief sequencing with the selected narration voice and original audio snippets under the root-owned serialized playback lifecycle. Prevent overlapping/stale players and duplicate permanent audio copies.
- Serialize upload, retry, verified local deletion, remote delete and cancellation per account/recording; preserve account isolation.

### v0.4.0 acceptance and release

Run source tests for recording command gating, audio ownership, local recovery, upload/delete races, provider schema validation, timestamp bounds, account isolation, authorization and provider failure. Verify TypeScript, Android export and native Android compilation with existing signing identity; increment Android versionCode to 13 and never overwrite older APKs. Archive a versioned sanitized handoff and checksum following `RELEASE-WORKFLOW.md`. Physical recording, notification, screen-off, route/interruption, navigation, theme, playback, privacy and data-preservation checks remain device-only acceptance until performed. Mocks, adapters and earlier provider smoke results do not establish current live provider success.

## Ari v0.5.0 — Live Conversation Intelligence and AI Coaching

The first intelligent product milestone is a verified synthetic-only vertical slice: authorized native recording, durable encrypted queue, checksum-verified private R2 upload, actual timestamped speech transcription, evidence-grounded structured analysis, independently classified outcome/training value, coaching, selected voice narration, secure generated-audio storage/streaming and original evidence playback.

Keep speech-to-text, reasoning/analysis, speech synthesis and future research provider interfaces independent. Gemini is optional until generation is demonstrably callable. A local Whisper-compatible transcriber may be used only with bounded CPU/memory/disk/time, offline model files and verified model licensing. Local speaker attribution must remain `Unknown` unless a diarization provider supplies evidence. Provider/model and processing provenance persist with results.

Only provider-returned outputs may become transcript, titles, classifications, coaching, quotes or timestamps. A failure preserves the recording and completed earlier stages, persists retry status, and never substitutes fictional output. Narration failure retains text coaching for a speech-only retry. Every evidence range is validated against both transcript segment and original duration; original clips use centralized native audio ownership.

The active source milestone includes a local Whisper benchmark and backend/mobile data foundations. Gemini generation did not return an HTTP response in the latest bounded probe. Backend processing remains disabled and no approved development account is allowlisted; therefore no actual upload-to-coaching pipeline is accepted yet. Continue independent implementation, then keep v0.5 classified as partial until a real authorized synthetic end-to-end result and physical-device playback review pass. See `INTELLIGENCE-ARCHITECTURE.md`, `ACCEPTANCE.md` and `PROGRESS.md` for measured evidence and open gates.

## Ari v0.6.0 — Live Intel and Intelligence Pipeline (current source milestone)

Maintain all previous account isolation, synthetic-only recording, server processing authorization, privacy, identity, signing, data preservation and release controls. The v0.5 synthetic conversation-intelligence gate and physical-device acceptance remain pending; work in this milestone does not satisfy either gate.

Build a real, curated RSS/Atom ingestion path with HTTPS host allowlists, pinned public DNS resolution, bounded response sizes and redirects, safe XML parsing, date validation, canonical URL deduplication and source attribution. The initial registry is configurable and currently includes TechCrunch, Broadband Breakfast and NASA. Persist shared public article cache separately from per-account interests, saved articles, follows, feedback, time zone and briefing preferences. Rank locally and deterministically by explicit topic/source preference and freshness; label the method honestly. Respect publisher rights and never send raw transcripts, customer identity or personal conversation text to source providers.

Provide the four-tab Intel experience as an editorial presentation of retrieved stories, with category navigation, permitted source images, publisher/date/link, device and backend caching, save/follow/not-interested actions, personalization controls, offline and empty/error states, and source reading. Do not render fictional content. Do not claim AI summaries, article Q&A, spoken briefings, overnight workers or live scheduled execution unless their real provider and service stages are verified. The scheduling foundation is durable and idempotent but remains dormant unless an operator explicitly activates a worker.

Structured reasoning remains provider-interchangeable. Local Whisper transcription is an independently verified prior stage; bounded CPU reasoning probes against local Qwen/Ollama timed out without output, and Gemini generation has repeatedly timed out without an HTTP response. Preserve these results and retryability; never invent transcript, analysis, summary, citation or coaching content. Update release acceptance, automated evidence, provider limitations and physical-device status in `PROGRESS.md`, `ACCEPTANCE.md` and versioned handoff files.
