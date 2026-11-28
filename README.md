# Study AI — Phase 1 and the first Phase 2 additions

Learn by teaching a curious AI student. Teachers can rehearse a lesson; students can revise by explaining a topic. The student asks questions rather than teaching. A separate evaluator produces an evidence-based report when the session ends.

The original brief is preserved in [docs/BRIEF.md](docs/BRIEF.md). Phase 1 is implemented; Phase 2 has begun with personalities, prior knowledge, browser voice teaching and improved student reactions.

## Teacher-practice classrooms

Choose **Teacher practice** separately from **Student learning** when starting a lesson. Select 2–5 simulated pupils (three by default), with each pupil's own personality and prior knowledge. These are fictional names, not real pupil profiles.

The teacher's explanation reaches independently contextualised student agents. Normally two pupils respond per teaching turn, rotating participation; naming a pupil addresses that pupil, with at most two named responders. Each agent receives its own response history, clearly attributed peer claims and the teacher's explanations. Classroom knowledge is not recalled into single-student sessions or other classrooms. Replies need not end with questions; the second responder is steered towards a brief reflection. Prompt steering cannot guarantee realistic behaviour or prevent every repeated question.

Class rosters, named replies, token usage and reports save privately to the owning browser. A classroom explanation counts as one database-enforced teacher turn, not one turn per pupil. Each responding agent keeps the existing 900-token budget and model, so a two-pupil response can cost more than a single-student response. Reports distinguish named pupils' evidence and classroom-practice suggestions without treating one pupil's answer as whole-class understanding. This is a teacher rehearsal simulation, not a real-pupil assessment, full class dashboard or multi-user classroom.

## Start in Lovable

1. Open the preview. Lovable Cloud is already connected and the database has been provisioned.
2. Enter a lesson topic, subject and year group, choose a personality and prior knowledge, then choose **Meet your student**.
3. Explain an idea or answer the student's question. Each explanation is saved before AI generation begins.
4. Choose **Finish session** for concept statuses, gaps, possible misconceptions, quoted evidence and next steps.
5. Reopen lessons from **My sessions**, or reports from **Reports**. The bin button deletes the lesson, conversation, report and its knowledge contributions.

**No Anthropic API key is needed.** The app uses the managed Lovable AI gateway and workspace credits. The exact requested models were confirmed in the workspace catalog: `anthropic/claude-haiku-5-5` for the student and summaries; `anthropic/claude-sonnet-5-5` for evaluation. Model choices are centralised in `src/lib/ai/provider.server.ts`; switching requires verifying availability and regenerating types, not changing a browser key.

## Run locally

### First Phase 2 additions

- Each new lesson saves one of five personalities: curious, stubborn, forgetful, overconfident or easily distracted. Existing lessons retain curious/little familiarity. Settings are lesson-specific, not a persistent pupil profile.
- Prior knowledge offers new to the topic, a little familiarity or some familiarity. This changes vocabulary and questioning, never permits untaught facts or changes the evaluator's authority.
- The student responds to the latest explanation, avoids answered questions and stays within the lesson. Acknowledgements and tentative applications are welcome: after two questioning replies, the next explanation receives a reflection rather than another question. A teacher question takes priority. This is prompt steering, not a guarantee of model behaviour.
- The existing Haiku model and token budget remain unchanged. Its generated contract only permits temperature 1, so behaviour is improved through role instructions and conversation-aware response intent rather than an unsupported temperature setting.
- Voice teaching uses the browser Web Speech API **only in verified on-device mode** (`processLocally=true`, UK English). Browsers that support local recognition can download their English language pack when the user chooses the download button. No audio is stored by Study AI or sent to an additional speech processor; there is no remote fallback. Unsupported browsers or embedded-preview permission restrictions show an unavailable state, with typing still available. Stop recording, review the recognised explanation, then send it; only sent text counts as a teaching turn. Do not dictate personal information.

For someone comfortable with a terminal:

1. Install [Bun](https://bun.sh) and download/clone this repository.
2. In the project folder run `bun install`.
3. The generated `.env` contains **public** Cloud browser configuration and is committed. It does not contain private credentials.
4. For server operations outside Lovable you need an authorised Cloud server environment. The managed privileged database credential is injected by Lovable and is not available to copy from its dashboard. A plain source clone without an equivalent authorised backend is not a self-contained offline application. Do not invent or commit private credentials.
5. Run `bun run dev` and open the address printed in the terminal (the Lovable sandbox uses port 8080).
6. Run `bun run test -- --maxWorkers=2` for tests.

In a separately provisioned local-development environment, secret values belong in an uncommitted `.dev.vars` or `.env.local`, never the committed `.env`. Hosted secrets use Project Settings → Secrets. `LOVABLE_API_KEY` and private Cloud bindings are managed automatically in Lovable.

### Database

Lovable Cloud PostgreSQL replaces the requested local Prisma/SQLite setup because this project's supported hosting cannot persist a SQLite file. TanStack Start replaces Next.js because it is this project's supported framework. Database changes are applied by Lovable's migration tool; generated migrations are recorded in `drizzle/migrations/`. Do not manually rewrite managed migration metadata. A fresh Cloud project needs these migrations applied through Lovable before using the app. The default curious persona is seeded by the first migration; user lessons are never seeded on page load.

### Limits and model contracts

- Default: **40 teacher turns** per lesson. Optional server setting `SESSION_TURN_LIMIT` accepts an integer from 1 to 100 and affects newly created lessons. Invalid values use 40.
- Teacher explanations are limited to 6,000 characters; topic to 120 characters.
- Student output: 900 tokens; summary: 1,200; evaluator/repair: 6,000. Student repair keeps the student cap.
- Older conversations are compacted periodically after 12 messages, preserving attribution and unresolved questions. Original messages remain saved for reports.
- An evaluator transcript over 220,000 characters is rejected visibly rather than silently truncated.
- Owner request limit: 100 per hour. Browser creation: 30 per hashed IP per hour. These are abuse brakes, not subscriptions.
- Each operation has a bounded timeout. Safe transport retry is provided by the SDK. No automatic replay of ambiguous or delivered generation; users may explicitly retry an interrupted response. A five-minute lease prevents overlapping generations.
- Report completion is idempotent; database transactions save reports and knowledge together. Student retries retain their original request ID and do not add another teaching turn.
- Token usage includes student, summary, evaluator and repair calls when available. Interrupted failures are marked as incomplete; missing provider usage is not represented as a confirmed zero total.

Regenerate both models together after an authorised model change:

```sh
bunx ai-gateway generate --model anthropic/claude-haiku-5-5 --model anthropic/claude-sonnet-5-5
```

## Privacy and safeguarding

**Same-browser, not signed-in identity.** A server-issued HttpOnly cookie grants access to that browser's lessons; only a credential hash is stored. Each server operation checks the owner. The database denies direct anonymous/authenticated reads. A known lesson/report URL is not sufficient to access it.

Anyone sharing a browser profile can see that profile's lessons. Clearing cookies or choosing **Leave this browser** permanently loses access from it; this action revokes access but does not delete stored lessons. Delete unwanted lessons first. No cross-device recovery, teacher accounts, exports or cloud-sync interface exists in Phase 1. Cookie security depends on HTTPS when hosted; localhost development uses an HTTP-compatible cookie. Hosted preview/published cookie behaviour must be checked before a school pilot; this turn verified localhost isolation, not a published domain.

Lesson content is stored in Lovable Cloud and processed through Lovable's AI gateway to Anthropic. The selected model endpoints are provider-retained; do not assume zero retention. There is no added analytics or production transcript logging. Review provider retention terms and school safeguarding/privacy requirements before use with pupils. Do not enter pupil names, contact details or sensitive personal information. Deleting app records does not assert deletion from provider logs or retention systems.

The AI student stays educational and never requests personal information. Clear harm signals trigger a deterministic pause and signposting to a trusted adult or school safeguarding lead; other cases rely on the AI prompt. Detection is imperfect, not emergency monitoring or school incident reporting. Immediate danger is signposted to 999. The evaluator may make mistakes; reports augment real pupil feedback and professional judgement rather than replace them.

No exam-board content is bundled. Uploads and source checking are later-phase features and are absent now.

## Tests and verification

- `study-ai.test.ts`: valid/malformed/truncated JSON, streaming decoding, 0–1 bounds, exact quotes, 2–3 suggestions, 40-turn rule, safeguards, token caps and mocked student/evaluator calls.
- `study-persistence.test.ts`: real development database save/restore, idempotency, owner isolation, direct-public-read denial, server-side turn cap and cascade deletion preserving other lesson contributions. It skips if private development Cloud bindings are absent; skipped tests do not verify persistence.
- `app-routing.test.tsx`: `/` resolves to the app.
- `study-stage-two.test.ts` and `study-voice.test.tsx`: personality/knowledge validation, question pacing, local-only speech availability, final versus interim dictation, permission denial and microphone cleanup. Persistence tests also read back chosen settings and database defaults.
- `study-classroom.test.ts`: separate modes, distinct personalities, roster validation, bounded rotating/named responders, independent agent contexts, named replies, combined usage and partial-failure handling. Persistence tests verify saved classroom rosters, generation leases and deduplication.

Teacher-practice verification exercised a real two-agent explanation, a directly addressed third pupil, refresh restoring settings and named replies, saved evaluator report, different-browser denial for both lesson and report, and deletion through the UI. Checked 646px, 390px and desktop layouts without horizontal overflow or browser errors.

The first Phase 2 increment was exercised with a real student and evaluator: three explanations, an answer without a follow-up question, refresh restoring both settings and transcript, different-browser denial, saved report and deletion. Checked the controls at 778px and 390px. On-device speech text insertion and stop/review/send behaviour were exercised using a simulated browser recogniser, not a physical microphone; actual recognition and language-pack installation still need checking in a compatible browser. Unsupported recognition never falls back to remote processing.

Verified in a real local browser: a teacher explanation receives an actual Haiku question; refresh restores the transcript; Sonnet generates and saves an evidence-quoted report; the report survives refresh; another isolated browser is denied the lesson/report; deleting via the UI makes the report unavailable. Checked 390px and 640px layouts without horizontal overflow and keyboard focus. 640px reflow approximates a 1280px page at 200% zoom; an actual browser zoom and a published-domain privacy check remain pre-pilot checks.

Database linter information about nine RLS-enabled tables without public policies is intentional: all tables are private and only authorised server operations use privileged access. Do not add public policies to clear those notices.

## Architecture and deferred features

Separate prompts live in `src/lib/ai/prompts/`. Provider calls live in a server-only adapter; Zod/evidence validation is reusable. Client-callable server functions handle ordinary operations, and a same-origin raw HTTP route streams native AI output as validated reply text. There are no new database edge functions.

Beliefs and links retain source-session provenance. Recall is scoped to owner, normalised topic, subject and year group. Deleting a lesson removes only its contributions; orphan concepts are cleaned transactionally.

The rest of Phase 2 remains deferred: whiteboard snapshots, PDF/DOCX/TXT evaluator references, evaluator-led live misconception detection, teaching-style analysis, richer reports, belief-only AI exams and progress tracking. Teacher-practice multi-agent classrooms have been brought forward; other Phases 3–5 features (persistent profiles/knowledge trees, teacher accounts, class dashboards, curriculum alignment, subscriptions, integrations and export) remain unbuilt.
