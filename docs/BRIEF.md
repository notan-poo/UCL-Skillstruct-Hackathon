# Build "Study AI": a web app where you learn by teaching an AI student

## What it is
Study AI flips the usual AI tutor. The user is the teacher, and the AI plays a student who only knows what it has been taught. The AI student asks questions and gets confused when an explanation is unclear. When the session ends, a separate evaluator produces a report on what was taught well, what was missing, and any misconceptions.

Two kinds of user:
- **Teachers (main focus):** rehearse a lesson or explanation quickly and see where a real class might get stuck before teaching it. This adds to feedback from real pupils; it doesn't replace it.
- **Students:** revise by teaching a topic, which exposes gaps in their own understanding.

Context: aimed at secondary schools in the London Borough of Camden (UK curriculum, GCSE and A level). Use UK spelling and terms (Year 10, GCSE, exam board).

## How to work
1. Save this brief as `docs/BRIEF.md` so you can come back to it in later phases.
2. Read the whole brief. Then propose a plan covering the stack, folder structure, data model, AI prompts and screens. Wait for my approval before writing code.
3. Build Phase 1 only. Later phases are listed so the design doesn't block them. Don't build them yet.
4. When Phase 1 is done, run the tests and the app, fix what fails, and update the README. Then give me a short summary and tell me anything I need to do, such as adding an API key.
5. If a decision isn't covered here and would be expensive to change later, ask me. Otherwise pick a sensible default and note it in the README.

## Stack (change only with a strong reason, and tell me why)
- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma with SQLite for local development, kept swappable for Postgres
- Anthropic TypeScript SDK, called only from server routes. Settings go in `.env`: `ANTHROPIC_API_KEY`, `STUDENT_MODEL` (default `claude-haiku-5-5`, cheaper, runs every turn) and `EVALUATOR_MODEL` (default `claude-sonnet-5-5`, runs once per session). Never expose the key to the browser.
- zod to validate every structured AI response
- Vitest for tests, with the AI SDK mocked

## Core design
Keep the AI roles separate, each with its own prompt file in `lib/ai/prompts/`.

1. **AI student** (runs every turn). Its prompt combines a persona, a prior-knowledge level and its current beliefs (what it has been taught so far). It:
   - asks questions, admits confusion, asks for examples and tries to apply what it was taught
   - never lectures, never supplies the correct answer itself, and never claims more knowledge than its level allows
   - may believe something it was taught wrongly, but phrases it as "you told me…", never as fact
   - returns JSON: `{ reply, confusion: 0-1, conceptsMentioned: string[], coachNote?: string }`. `coachNote` is an occasional short tip for the teacher, shown in a side panel (e.g. "You used 'diffusion' without defining it").
2. **Evaluator / moderator** (runs once when the session ends). It reads the transcript and any uploaded notes and returns a structured report (see Phase 1). It is the only role allowed to judge correctness. It must state its confidence and quote the part of the transcript or source it relied on.
3. **Knowledge model** (data, not a prompt). This is what the AI student "knows", and it is updated from the evaluator's output:
   - `Concept { id, label, subject }`
   - `Belief { conceptId, statement, status: understood | partial | misconception | unknown, strength 0-1, lastReinforcedAt }`
   - `ConceptLink { fromId, toId, strength 0-1 }` (stored from Phase 1, visualised in Phase 3)

Other tables: `Session` (with token usage), `Message`, `Report`, `StudentPersona`.

## Phase 1: build now (MVP)
Acceptance criteria:
- **Home screen:** start a new session (topic, subject, year group) or reopen a past one.
- **Teaching screen:** chat with the AI student, with replies streaming in. A coach panel sits beside the chat, and there's a "Finish session" button.
- **AI student behaviour:** it asks questions and reacts to unclear explanations. Use one default persona: a curious Year 10 student with little prior knowledge of the topic.
- **Persistence:** every message is saved as it's sent. Refreshing or reopening a session restores it. The AI student remembers its beliefs from earlier sessions on the same topic.
- **Report:** on finish, generate and save a report showing:
  - each concept covered, with its status
  - gaps: questions the student asked that weren't answered, and important prerequisites that were skipped
  - possible misconceptions, each with the evaluator's confidence and the quote it relates to
  - 2-3 suggestions for what to teach or clarify next
  - a short "How this was worked out" section explaining the rubric in plain language
- **Data management:** a page listing reports, and a delete button for any session that removes its messages, its report and the beliefs that came from it.
- **Accessibility:** the UI works by keyboard, has visible focus, good contrast and labelled controls, and stays readable at 200% zoom.
- **README:** beginner-friendly setup steps (install, `.env`, database, run).
- **Tests:** parsing of AI responses (valid and malformed JSON), session save and restore, and report generation with a mocked SDK.

## Later phases: design for these, don't build them
- **Phase 2:**
  - personalities (stubborn, forgetful, overconfident, easily distracted, curious)
  - choosing the student's prior knowledge
  - voice teaching via the browser Web Speech API, which is free and keeps costs down (recommend speaking aloud as the main mode)
  - a whiteboard whose snapshot is sent to the AI only when the user clicks "Show the student"
  - document uploads (PDF, DOCX, TXT) used as the evaluator's reference
  - live misconception detection
  - analysis of teaching style (explanation vs examples, checks for understanding)
  - richer reports
  - an "AI exam" where the student answers questions using only its beliefs
  - progress tracking
- **Phase 3:**
  - persistent student profile
  - interactive knowledge tree: concepts are nodes; links strengthen when related topics are taught and weaken over time or with contradictory or confusing teaching
  - marking topics as already known
  - correcting a belief
  - inspecting what the AI believes and why
  - recommendations for what to teach next
- **Phase 4:**
  - teacher accounts and teacher mode
  - simulated student profiles (e.g. EAL learner, high attainer, weak prior knowledge)
  - curriculum alignment against an uploaded exam-board specification
  - teaching-effectiveness reports
  - class overview dashboard
  - learning-gap identification
  - group sessions
- **Phase 5:**
  - account management and cloud sync
  - data export and deletion
  - subscriptions and per-user AI usage limits
  - multi-language support
  - integrations (e.g. Google Classroom, Microsoft Teams)
  - checking AI claims against sources

## Non-functional requirements (apply from Phase 1)
- **Accuracy:** only the evaluator judges correctness. It flags uncertainty rather than asserting, and the AI student's beliefs are never presented as facts.
- **Reliability:** save each message immediately. Handle API errors and timeouts with a retry and a clear message. A refresh never loses a session.
- **Performance:** stream replies and show a typing indicator. The first words should normally appear within a few seconds.
- **Privacy:**
  - API key server-side only, and no third-party analytics
  - no transcripts in production logs
  - no data sent anywhere except the AI API
  - a plain note in the UI explaining what is stored
- **Cost:**
  - set `max_tokens` on every call
  - limit turns per session (configurable, default 40)
  - summarise older turns instead of resending the full history
  - record token usage per session and show it in a small developer panel
- **Transparency:** every report explains how its statuses and suggestions were produced.
- **Safeguarding:** users may be under 18. The AI student:
  - stays on educational topics and declines anything inappropriate
  - never asks for personal information
  - pauses the role-play if a user mentions harm or distress, and suggests talking to a trusted adult or the school's safeguarding lead
- **Usability:** plain language that works for users with low technical confidence.
- **Copyright:** don't bundle exam-board materials. Users upload their own specifications and notes.