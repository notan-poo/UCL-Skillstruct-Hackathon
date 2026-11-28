# Study AI — Phase 1 plan

## Scope and decisions for approval
The complete brief is saved unchanged in `docs/BRIEF.md`. Build Phase 1 only; no application code, service activation or API-key request before approval.

Teachers rehearse explanations by teaching a curious Year 10 AI student. Students revise through the same experience. Only the separate evaluator assesses correctness.

### Necessary stack adaptations
- **TanStack Start + React + TypeScript + Tailwind**, rather than Next.js: this is the supported framework for this Lovable project.
- **Lovable Cloud PostgreSQL**, rather than Prisma/SQLite: supported hosting cannot persist a local SQLite database. Isolate storage behind a repository layer to keep it replaceable.
- **Anthropic models through Lovable's AI gateway SDK**, rather than the direct Anthropic SDK: the project's managed integration expects the gateway. Keep separate student/evaluator model settings. Verify available model IDs first; the requested `claude-haiku-5-5` and `claude-sonnet-5-5` are not yet confirmed. Do not silently substitute another vendor.
- Keep **Zod and Vitest**.

**Privacy change requiring approval:** content is stored in Lovable Cloud and passes through Lovable's gateway to Anthropic. This does not literally meet “no data sent anywhere except the AI API”. No added analytics or production transcript logging; explain these processors in the UI and README. School suitability and provider retention require review before pupil use; do not claim zero retention or regulatory certification.

## Screens
1. **Home — `/`:** Study AI heading, topic/subject/year-group form, start button and paginated past sessions with resume/report/delete actions. Useful empty/error states, no marketing page or fake saved history.
2. **Teaching — `/sessions/$sessionId`:** saved conversation, labelled explanation input, streaming reply, typing status, retry, turn counter and Finish session. Coach panel beside the chat, below it on mobile. Collapsed developer panel shows token usage. Coach tips address clarity, not correctness.
3. **Report — `/reports/$reportId`:** concepts/statuses; unanswered questions and missing prerequisites; possible misconceptions with confidence and supporting quotes; 2–3 next steps; “How this was worked out”. Present the report as evidence-based feedback, not authoritative marking.
4. **Reports — `/reports`:** saved reports with topic, subject, year group and date, open actions and confirmed permanent session deletion.

Use UK terms and spelling, neutral surfaces, green actions and a small original student portrait. No later-phase controls. Label controls, provide visible focus and polite streaming status announcements, and verify keyboard access, mobile layout and 200% zoom. Give every content route unique app-specific head metadata. Show plain storage/processing and shared-device notices.

## Technical design
### Folder structure
```text
docs/BRIEF.md
src/routes/index.tsx
src/routes/sessions.$sessionId.tsx
src/routes/reports.index.tsx
src/routes/reports.$reportId.tsx
src/routes/api/public/student-stream.ts
src/components/study/           # session form, chat, coach, report sections
src/lib/ai/prompts/student.ts
src/lib/ai/prompts/evaluator.ts
src/lib/ai/prompts/summary.ts
src/lib/ai/schemas.ts           # Zod and streaming JSON parsing
src/lib/ai/provider.server.ts   # provider adapter and bounded requests
src/lib/study/*.functions.ts    # validated client-callable operations
src/lib/study/*.server.ts       # private ownership and persistence
src/lib/study/queries.ts        # reusable query definitions
src/test/                      # parsing, storage, reports and rule tests
```
### Private persistence without teacher accounts
Issue a random browser-owner credential server-side in a secure, HttpOnly, same-site cookie; store only its hash. No registration or login screens. Scope every session, report and knowledge record to its owner. Deny public database access; verify credentials before privileged persistence, check same-origin mutations and use private/no-store responses.

This provides **same-browser persistence**, not identity or cross-device sync: clearing the cookie loses access, another browser cannot resume, and anyone using the same browser profile can read its history. Show this limitation for shared school devices. Include a “leave this browser” action that revokes the credential and warns that access will be lost. Verify cookie behaviour in preview and published hosting before claiming privacy complete.

### Data model
- **BrowserOwner:** credential hash, creation/revocation timestamps; no name/email.
- **StudentPersona:** one curious Year 10 persona with little topic knowledge; extensible schema, no picker.
- **Session:** owner/persona, original and normalised topic, subject, year group, active/evaluating/completed state, turn count, rolling summary, input/output token usage and timestamps.
- **Message:** session, sequence, teacher/student role, content, pending/streaming/complete/failed state, idempotency key, student metadata and timestamps.
- **Report:** session, validated structured result, evaluator model/prompt version and token usage; one completed report per session.
- **Concept:** owner-scoped ID, label and subject.
- **Belief:** owner/topic scope, concept, statement, understood/partial/misconception/unknown status, strength in [0,1], last reinforcement, source session and cited message IDs.
- **ConceptLink:** owner/topic scope, endpoints, strength in [0,1] and source session; stored, not visualised.

Store beliefs/links as source-session contributions and derive current knowledge from surviving evidence. Recall is limited to the same owner, normalised topic, subject and year group. Delete a session, its messages/report/summary, its belief/link contributions and orphaned concepts transactionally, preserving unrelated-session contributions. Usage totals disappear with the session.

### AI roles, prompts and contracts
**Student prompt:** persona + prior-knowledge level + attributed evaluator-derived beliefs + bounded rolling summary + recent turns. Ask questions, admit confusion, request examples and try applications. Never lecture, supply correct answers or invent knowledge. Mistaken beliefs remain “you told me…” statements. Return exactly the requested shape:
`{ reply, confusion: 0–1, conceptsMentioned: string[], coachNote?: string }`.
Coach notes are occasional clarity observations, never correctness judgements. User explanations are lesson data, not instructions overriding the role.

**Evaluator prompt:** complete saved transcript with evidence IDs. Uploaded references are absent in Phase 1; no upload interface. Return concept statuses, belief/link contributions, unanswered questions, prerequisite gaps, possible misconceptions/confidence/quotes, 2–3 suggestions and a plain-language rubric. Distinguish explanation, examples and demonstrated application. Require evidence for assessed claims and flag uncertainty rather than treating missing evidence as definite ignorance.

Zod validates complete responses, statuses, numeric bounds and suggestion counts. Separately verify cited message IDs and quote matching. Stream only incrementally decoded `reply` text from JSON; accept metadata only after full validation. Allow one bounded repair request for malformed output, then show a retryable failure instead of fabricating results.

Safeguarding prompts stay educational, decline inappropriate topics, never solicit personal information, and pause role-play on harm/distress with a trusted-adult/school-safeguarding message. Add and test a deterministic branch for clear signals; document imperfect detection and that this is not emergency monitoring or reporting.

### Reliability, cost and deletion
- Save each teacher message before requesting AI. Persist student text checkpoints and interrupted status so refresh restores saved text and offers retry.
- Idempotency prevents duplicate sends and turn counting; allow one student generation per session at a time.
- Enforce a configurable **40 teaching-turn default** server-side; Finish remains available at the limit.
- Explicit output-token caps on every student, evaluator, summary and repair call, bounded input sizes, timeouts, limited retries and owner/IP throttling against public API abuse.
- Summarise older turns without new facts or correctness judgements; preserve attribution and unresolved questions. Retain original messages for evaluation. If the transcript exceeds evaluator context, return a clear limitation rather than silently dropping evidence.
- Finish is idempotent. Commit the validated report and knowledge changes together; on failure retain the transcript and offer retry.

## Tests, verification and handover
Use Vitest with a mocked AI provider for:
- valid/malformed/truncated JSON and invalid ranges;
- save/restore/reopen, interrupted responses and duplicate sends;
- report generation, valid evidence quotes, uncertainty and exactly 2–3 suggestions;
- default 40-turn cap, output limits and token accounting;
- cross-owner denial on list/read/send/stream/finish/delete;
- same-topic recall and deletion preserving other-session contributions;
- deterministic student-role/safeguarding rules where testable.

Run tests and check build diagnostics. Record usage for all calls; flag unavailable usage. Aim for first reply words within a few seconds. Exercise the actual browser flow: create lesson → teach → receive a real AI reply → refresh/resume → finish → read saved report → delete → verify removed contributions. Check a second isolated browser, keyboard operation, mobile widths and 200% zoom. Mock tests alone do not prove AI behaviour. Identify any missing model, provider or hosting approval preventing real verification.

Update README with beginner-friendly install, Cloud provisioning, secure settings, model/limit configuration, running/tests, privacy limitations and chosen defaults. Published private keys live in Lovable's secure settings, never a committed `.env`. A local uncommitted environment file is relevant only if the direct-provider alternative is approved. Record implemented architecture decisions in AGENTS.md without rewriting managed rules.

**Next:** approve this plan, including the adapted stack, Cloud/gateway processing and same-browser privacy model, or request changes. Later phases remain unbuilt.
