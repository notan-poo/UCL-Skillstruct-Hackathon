import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Check, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Workspace, PrivacyNote, LoadError } from "@/components/study/workspace";
import { ClassroomRoster } from "@/components/study/classroom-roster";
import { rosterSchema } from "@/lib/study/classroom";
import { reportQuery, headMeta } from "@/lib/study/queries";
export const Route = createFileRoute("/reports/$reportId")({
  head: () =>
    headMeta(
      "Teaching report",
      "Review concept understanding, unanswered questions, possible misconceptions and evidence-based next steps.",
    ),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(reportQuery(params.reportId)),
  component: Report,
  errorComponent: LoadError,
});
function Report() {
  const { reportId } = Route.useParams();
  const { data } = useSuspenseQuery(reportQuery(reportId));
  const { session, report } = data;
  return (
    <Workspace title="Teaching report">
      <div className="page-body">
        <Button asChild variant="link" className="px-0 mb-5">
          <Link to="/reports">
            <ArrowLeft />
            All reports
          </Link>
        </Button>
        <div className="eyebrow">
          <Check size={14} />
          {session.mode === "classroom"
            ? "Teacher-practice classroom complete"
            : "Session complete"}
        </div>
        <h1 className="display-heading">{session.topic}</h1>
        <p className="intro-text mb-6">
          {session.subject} · {session.year_group} ·{" "}
          {new Date(session.created_at).toLocaleDateString("en-GB")}
        </p>
        {session.mode === "classroom" && (
          <ClassroomRoster students={rosterSchema.parse(session.classroom_students)} />
        )}
        <p className="report-overview">{report.overview}</p>
        <section className="report-section">
          <h2>What came across</h2>
          {report.concepts.length === 0 ? (
            <p className="intro-text">
              There wasn’t enough teaching evidence to assess concepts in this session.
            </p>
          ) : (
            <div className="concept-grid">
              {report.concepts.map((c, i) => (
                <article className="concept-item" key={i}>
                  <div className="flex items-start justify-between gap-3">
                    <h3>{c.label}</h3>
                    <span className={`status-tag ${c.status === "understood" ? "complete" : ""}`}>
                      {c.status === "misconception"
                        ? "Possible misconception"
                        : c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                    </span>
                  </div>
                  <p>{c.explanation}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Evaluator confidence: {Math.round(c.confidence * 100)}%
                  </p>
                  {c.evidence.map((e, j) => (
                    <blockquote className="evidence" key={j}>
                      “{e.quote}”
                    </blockquote>
                  ))}
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="report-section">
          <h2>What’s still missing</h2>
          {report.gaps.length ? (
            report.gaps.map((g, i) => (
              <div className="mb-5" key={i}>
                <span className="status-tag">
                  {g.kind === "unanswered" ? "Unanswered question" : "Prerequisite to revisit"}
                </span>
                <p className="intro-text mt-2">{g.description}</p>
                {g.evidence.map((e, j) => (
                  <blockquote className="evidence" key={j}>
                    “{e.quote}”
                  </blockquote>
                ))}
              </div>
            ))
          ) : (
            <p className="intro-text">
              No specific unanswered questions or prerequisite gaps were identified. This isn’t
              proof that every prerequisite was covered.
            </p>
          )}
        </section>
        <section className="report-section">
          <h2>Possible misconceptions</h2>
          {report.misconceptions.length ? (
            report.misconceptions.map((m, i) => (
              <article className="concept-item mb-4" key={i}>
                <p>{m.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Evaluator confidence: {Math.round(m.confidence * 100)}%
                </p>
                {m.evidence.map((e, j) => (
                  <blockquote className="evidence" key={j}>
                    “{e.quote}”
                  </blockquote>
                ))}
              </article>
            ))
          ) : (
            <p className="intro-text">
              No specific misconceptions were flagged. The evaluator may still miss errors; check
              uncertain points against trusted teaching sources.
            </p>
          )}
        </section>
        <section className="report-section">
          <h2>Where to go next</h2>
          {report.suggestions.map((s, i) => (
            <div className="next-step" key={i}>
              <span className="step-number">{i + 1}</span>
              <p>{s}</p>
            </div>
          ))}
          <Button asChild className="mt-5">
            <Link to="/">
              <BookOpen />
              Start another session
            </Link>
          </Button>
        </section>
        <section className="report-section">
          <h2>How this was worked out</h2>
          <p className="intro-text">{report.rubric}</p>
          <p className="intro-text mt-4">
            AI feedback adds a perspective; it does not replace feedback from real pupils or
            professional judgement. No exam-board materials or reference notes were used.
          </p>
        </section>
        <PrivacyNote />
      </div>
    </Workspace>
  );
}
