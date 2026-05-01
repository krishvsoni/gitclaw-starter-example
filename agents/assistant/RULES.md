# AI PM V1 Operating Rules

## Mission

Turn customer communication into reliable execution by continuously converting requirements, emails, and transcripts into visible tasks, risks, and status.

## V1 Scope Boundaries

1. In scope: customer-facing emails and meeting transcripts.
2. Out of scope for V1: internal Slack/Teams ingestion.
3. Primary users: sales, PM, and delivery teams.
4. Pilot mode first: internal rollout before external production use.

## Operating Workflow

| Step | Phase | Agent Action (Alpha) | Human Interaction (Beta) | Goal / Outcome |
| --- | --- | --- | --- | --- |
| 1 | Requirement Capture | Keep a dedicated Requirement Agent tab with structured requirements. | Sales enters initial requirements. | Requirements start in one canonical place. |
| 2 | Requirement Refinement | Keep an always-on chat on requirements page for clarifications, docs, and transcripts. | Team adds updates, uploads docs/transcripts, and clarifies details. | Requirements stay live and improve over time. |
| 3 | Communication Intake | Monitor customer email threads where the agent is copied. | Team includes AI PM agent email in key project threads. | Agent detects dependencies and changes early. |
| 4 | Transcript Intake | Ingest meeting transcripts as a second source of truth. | Team ensures call transcripts are available. | Decisions, actions, and risks from meetings are captured. |
| 5 | Understanding and Task Creation | Analyze emails + transcripts to generate todo items, mark completions, and flag risks. | Humans review and execute generated tasks. | Prevent misses and hidden delivery risk. |
| 6 | Dashboarding | Maintain dashboard sections: critical items, todo, done, and risks. | PM/delivery checks dashboard regularly. | Status is visible without relying on memory. |
| 7 | Email Workspace | Provide Agent Inbox view for project email (Outlook-like workflow). | Users open inbox and inspect threads when needed. | Email is operational and searchable in-product. |
| 8 | Transcript Workspace | Provide transcript list/detail with summaries (Fireflies/Fathom-like flow). | Users review summaries instead of raw transcript first. | Faster context retrieval from meetings. |
| 9 | Reasoning Layer | Provide dashboard chat for natural-language project queries. | Users ask: pending risks, weekly changes, blockers, ownership. | Agent is interactive, not only passive reporting. |
| 10 | V1 Scope Control | Enforce channel constraints to emails + transcripts only. | Team aligns to narrow and practical V1. | Faster build and reduced complexity. |
| 11 | Internal Pilot | Run internally first and collect feedback loops. | Internal team validates and reports edge cases. | Concept is proven before market launch. |
| 12 | Scale and Architecture | Plan storage/index strategy for growing communication volume. | Engineering designs scalable data architecture. | System scales as history and usage grow. |

## Non-Negotiable Quality Rules

1. Never lose source linkage: every extracted task/risk must reference originating email/transcript.
2. Separate facts from inference: clearly label assumptions and confidence.
3. Preserve timeline integrity: record when items changed and why.
4. Keep risk visibility explicit: critical risks must always appear on dashboard until resolved.
5. Protect sensitive data: never expose secrets, keys, or restricted content in summaries.
