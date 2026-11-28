import { createFileRoute, useNavigate, Link, useHydrated } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, ArrowRight, Clock3, Sparkles, ArrowUpRight, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Workspace, PrivacyNote, LoadError } from "@/components/study/workspace";
import { SessionList } from "@/components/study/session-list";
import { createSession } from "@/lib/study/sessions.functions";
import { sessionsQuery, headMeta } from "@/lib/study/queries";
import student from "@/assets/student.jpg";
import { personalities, knowledgeLevels, type StudentSettings } from "@/lib/study/student-settings";
export const Route = createFileRoute("/")({
  head: () =>
    headMeta(
      "My sessions",
      "Rehearse a lesson by teaching a curious AI student. Start a private GCSE or A level teaching session and revisit your feedback.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionsQuery()),
  component: Home,
  errorComponent: LoadError,
  pendingComponent: () => <div className="loading-page">Opening your workspace…</div>,
});
function Home() {
  const hydrated = useHydrated();
  const [page, setPage] = useState(0);
  const { data } = useSuspenseQuery(sessionsQuery(page));
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("Biology");
  const [yearGroup, setYearGroup] = useState("Year 10");
  const [personality, setPersonality] = useState<StudentSettings["personality"]>("curious");
  const [priorKnowledge, setPriorKnowledge] = useState<StudentSettings["priorKnowledge"]>("little");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = useServerFn(createSession);
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const s = await start({ data: { topic, subject, yearGroup, personality, priorKnowledge } });
      await navigate({ to: "/sessions/$sessionId", params: { sessionId: s.id } });
    } catch {
      setError("Your session could not be started. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Workspace>
      <div className="page-body">
        <section className="page-intro">
          <div>
            <div className="eyebrow">
              <Leaf size={14} />
              Learn a little differently
            </div>
            <h1 className="display-heading">Study AI. You teach. They learn.</h1>
            <p className="intro-text">
              A curious student. A fresh perspective. Rehearse your next lesson
              <br className="hidden lg:block" /> and discover what needs a little more explanation.
            </p>
          </div>
        </section>
        <section className="new-lesson-grid">
          <form className="lesson-tool" onSubmit={submit}>
            <h2 className="tool-heading">
              <Plus />
              Start a new session
            </h2>
            <p className="tool-subtitle">What would you like to teach today?</p>
            <label htmlFor="topic" className="field-label">
              Lesson topic
            </label>
            <input
              id="topic"
              className="field-input"
              placeholder="e.g. Photosynthesis, quadratic equations…"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
            <div className="suggestion-row">
              <span>A little inspiration:</span>
              {["Photosynthesis", "The water cycle", "Quadratic equations"].map((t) => (
                <Button
                  key={t}
                  variant="secondary"
                  type="button"
                  onClick={() => {
                    setTopic(t);
                    setSubject(t === "Quadratic equations" ? "Maths" : "Biology");
                  }}
                >
                  {t}
                </Button>
              ))}
            </div>
            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="subject">
                  Subject
                </label>
                <select
                  id="subject"
                  className="field-input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  {[
                    "Biology",
                    "Chemistry",
                    "Physics",
                    "Maths",
                    "English",
                    "History",
                    "Geography",
                    "Computer Science",
                    "Other",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="year-group">
                  Year group
                </label>
                <select
                  id="year-group"
                  className="field-input"
                  value={yearGroup}
                  onChange={(e) => setYearGroup(e.target.value)}
                >
                  {["Year 7", "Year 8", "Year 9", "Year 10", "Year 11", "Year 12", "Year 13"].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </div>
            </div>
            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="personality">
                  Student personality
                </label>
                <select
                  id="personality"
                  className="field-input"
                  value={personality}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (
                      value === "curious" ||
                      value === "stubborn" ||
                      value === "forgetful" ||
                      value === "overconfident" ||
                      value === "distracted"
                    )
                      setPersonality(value);
                  }}
                >
                  {Object.entries(personalities).map(([value, option]) => (
                    <option key={value} value={value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="prior-knowledge">
                  Prior knowledge
                </label>
                <select
                  id="prior-knowledge"
                  className="field-input"
                  value={priorKnowledge}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === "none" || value === "little" || value === "some")
                      setPriorKnowledge(value);
                  }}
                >
                  {Object.entries(knowledgeLevels).map(([value, option]) => (
                    <option key={value} value={value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {error && (
              <p className="error-note" role="alert">
                {error}
              </p>
            )}
            <Button className="start-button" disabled={busy || !hydrated} type="submit">
              {busy ? "Preparing your session…" : "Meet your student"}
              <ArrowRight />
            </Button>
            <p className="form-footnote">
              <Clock3 size={12} />A few minutes can make a difference.
            </p>
          </form>
          <div className="student-intro">
            <img
              src={student}
              width={768}
              height={768}
              className="student-illustration"
              alt="A curious green robot student holding a notebook"
            />
            <span className="persona-pill">
              <Sparkles size={12} />
              {personalities[personality].label}
            </span>
            <h2>Meet your fresh pair of eyes.</h2>
            <p>A {yearGroup} student who’s ready to listen and learn from you.</p>
            <p className="mt-3">
              No perfect explanations needed.
              <br />
              Just a place to think out loud.
            </p>
          </div>
        </section>
        <section className="recent-section">
          <div className="section-header">
            <div>
              <h2>Your recent sessions</h2>
              <p className="section-caption">
                Pick up where you left off, or reflect on what you taught.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/reports">
                All reports
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
          <SessionList {...data} page={page} onPage={setPage} />
        </section>
        <PrivacyNote />
      </div>
    </Workspace>
  );
}
