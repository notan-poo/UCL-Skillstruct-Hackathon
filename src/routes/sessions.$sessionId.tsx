import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  Mic,
  Square,
  Download,
} from "lucide-react";
import { z } from "zod";
import { Workspace, PrivacyNote, LoadError } from "@/components/study/workspace";
import { Button } from "@/components/ui/button";
import { sessionQuery, headMeta } from "@/lib/study/queries";
import { finishSession } from "@/lib/study/sessions.functions";
import { studentSchema } from "@/lib/ai/schemas";
import student from "@/assets/student.jpg";
import {
  personalities,
  knowledgeLevels,
  studentSettingsSchema,
} from "@/lib/study/student-settings";
import { useLocalSpeech } from "@/hooks/use-local-speech";
const frameSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("done"), metadata: studentSchema.optional() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export const Route = createFileRoute("/sessions/$sessionId")({
  head: () =>
    headMeta(
      "Teaching session",
      "Teach your AI student, explore their questions and receive feedback when you finish.",
    ),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(sessionQuery(params.sessionId)),
  component: Teaching,
  errorComponent: LoadError,
});
function Teaching() {
  const { sessionId } = Route.useParams();
  const { data } = useSuspenseQuery(sessionQuery(sessionId));
  const { session, messages, reportId } = data;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const finish = useServerFn(finishSession);
  const [input, setInput] = useState("");
  const speech = useLocalSpeech((text) =>
    setInput((previous) => `${previous}${previous ? " " : ""}${text}`.slice(0, 6000)),
  );
  const settings = studentSettingsSchema.parse({
    personality: session.personality,
    priorKnowledge: session.prior_knowledge,
  });
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [live, setLive] = useState("");
  const [pendingTeacher, setPendingTeacher] = useState("");
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const failed = messages
    .filter((m) => m.role === "student" && (m.state === "failed" || m.state === "streaming"))
    .at(-1);
  const lastCoach = messages
    .map((m) => studentSchema.safeParse(m.metadata))
    .filter((r) => r.success)
    .at(-1);
  const coach = lastCoach?.success ? lastCoach.data.coachNote : undefined;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [messages.length, live, pendingTeacher]);
  async function send(retry = false) {
    const content = retry
      ? messages.find((m) => m.request_id === failed?.request_id && m.role === "teacher")?.content
      : input.trim();
    if (!content || sending || speech.recording) return;
    const requestId = retry && failed ? failed.request_id : crypto.randomUUID();
    setSending(true);
    setError("");
    setLive("");
    setPendingTeacher(retry ? "" : content);
    if (!retry) setInput("");
    try {
      const response = await fetch("/api/public/student-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, requestId, content }),
      });
      if (!response.ok) {
        const value = z.object({ error: z.string() }).parse(await response.json());
        throw new Error(value.error);
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("The reply did not arrive.");
      let buffer = "";
      let done = false;
      const decoder = new TextDecoder();
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        buffer += decoder.decode(result.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const frame = frameSchema.parse(JSON.parse(line));
          if (frame.type === "text") setLive(frame.text);
          if (frame.type === "error") throw new Error(frame.message);
          if (frame.type === "done") done = true;
        }
      }
      if (!done)
        throw new Error("The reply was interrupted. Your saved explanation can be retried.");
    } catch (e) {
      if (!retry) setInput(content);
      setError(e instanceof Error ? e.message : "The reply could not be completed. Please retry.");
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
      setPendingTeacher("");
      setLive("");
      setSending(false);
    }
  }
  async function finishLesson() {
    if (sending || finishing || speech.recording) return;
    if (!window.confirm("Finish this session and prepare your teaching report?")) return;
    setFinishing(true);
    setError("");
    try {
      const report = await finish({ data: { id: sessionId } });
      await queryClient.invalidateQueries();
      await navigate({ to: "/reports/$reportId", params: { reportId: report.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your report could not be prepared. Please retry.");
    } finally {
      setFinishing(false);
    }
  }
  const complete = session.status === "completed";
  return (
    <Workspace title="Teaching session">
      <div className="page-body">
        <div className="page-intro">
          <div>
            <Button asChild variant="link" className="px-0 mb-3">
              <Link to="/">
                <ArrowLeft />
                My sessions
              </Link>
            </Button>
            <h1 className="display-heading">{session.topic}</h1>
            <p className="intro-text">
              {session.subject} · {session.year_group} · {personalities[settings.personality].label}{" "}
              student · {knowledgeLevels[settings.priorKnowledge].label}
            </p>
          </div>
          {complete && reportId ? (
            <Button asChild>
              <Link to="/reports/$reportId" params={{ reportId }}>
                View report
              </Link>
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={sending || finishing || speech.recording}
              onClick={finishLesson}
            >
              <Check />
              {finishing ? "Preparing report…" : "Finish session"}
            </Button>
          )}
        </div>
        <div className="teaching-grid">
          <section className="conversation" aria-label="Teaching conversation">
            <header className="conversation-header">
              <img src={student} alt="" width={40} height={40} className="chat-avatar" />
              <div>
                <strong>
                  Your {personalities[settings.personality].label.toLowerCase()} student
                </strong>
                <p className="text-xs text-muted-foreground mt-1">
                  A fresh perspective, ready to learn
                </p>
              </div>
            </header>
            <div className="messages" aria-label="Messages">
              {messages.length === 0 && (
                <div className="chat-message student">
                  <div className="message-label">YOUR STUDENT</div>I’m ready to learn about{" "}
                  {session.topic.toLowerCase()}. I’m listening.
                </div>
              )}
              {messages
                .filter((m) => m.content && !(sending && m.id === failed?.id))
                .map((m) => (
                  <div
                    key={m.id}
                    className={`chat-message ${m.role === "teacher" ? "teacher" : "student"}`}
                  >
                    <div className="message-label">
                      {m.role === "teacher" ? "YOU" : "YOUR STUDENT"}
                      {m.state === "failed" ? " · INTERRUPTED" : ""}
                    </div>
                    {m.content}
                  </div>
                ))}
              {pendingTeacher && (
                <div className="chat-message teacher">
                  <div className="message-label">YOU · SAVING</div>
                  {pendingTeacher}
                </div>
              )}
              {sending && (
                <div className="chat-message student">
                  <div className="message-label">YOUR STUDENT</div>
                  {live || "Thinking about your explanation…"}
                </div>
              )}
              <div ref={end} />
            </div>
            <div className="chat-composer">
              {error && (
                <p className="error-note" role="alert">
                  {error}
                </p>
              )}
              {failed && !sending && !complete && (
                <Button variant="outline" size="sm" className="mb-3" onClick={() => send(true)}>
                  <RotateCcw />
                  Retry student reply
                </Button>
              )}
              {complete ? (
                <p className="text-sm text-muted-foreground">
                  This lesson is complete. Your report is saved.
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send();
                  }}
                >
                  <label htmlFor="explanation" className="field-label">
                    Your explanation
                  </label>
                  <textarea
                    id="explanation"
                    className="field-input"
                    placeholder="Explain an idea, share an example, or answer their question…"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={6000}
                    disabled={sending || finishing || session.turn_count >= session.turn_limit}
                    required
                  />
                  <div className="composer-footer">
                    <div className="flex items-center gap-2">
                      {speech.availability === "downloadable" ||
                      speech.availability === "downloading" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void speech.install()}
                          disabled={
                            speech.installing ||
                            speech.availability === "downloading" ||
                            sending ||
                            finishing
                          }
                        >
                          <Download />
                          {speech.installing || speech.availability === "downloading"
                            ? "Downloading English…"
                            : "Download English speech"}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant={speech.recording ? "default" : "outline"}
                          size="icon"
                          aria-label={
                            speech.recording ? "Stop voice teaching" : "Start voice teaching"
                          }
                          title={
                            speech.recording
                              ? "Stop voice teaching"
                              : "Start voice teaching (on-device)"
                          }
                          disabled={
                            speech.availability !== "available" ||
                            sending ||
                            finishing ||
                            session.turn_count >= session.turn_limit
                          }
                          onClick={speech.recording ? speech.stop : speech.start}
                        >
                          {speech.recording ? <Square /> : <Mic />}
                        </Button>
                      )}
                      <span>
                        {session.turn_count} / {session.turn_limit} teaching turns
                      </span>
                    </div>
                    <Button
                      type="submit"
                      disabled={
                        sending ||
                        finishing ||
                        speech.recording ||
                        !input.trim() ||
                        session.turn_count >= session.turn_limit
                      }
                    >
                      Send explanation
                      <ArrowUp />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3" role="status">
                    {speech.recording
                      ? "Listening on this device…"
                      : speech.availability === "unavailable"
                        ? "On-device speech is unavailable in this browser. Typing is available."
                        : "Speech stays on this device. Only your sent explanation is saved and processed by AI."}
                  </p>
                  {speech.interim && (
                    <p className="text-sm text-muted-foreground mt-2" aria-live="polite">
                      {speech.interim}
                    </p>
                  )}
                  {speech.error && (
                    <p className="error-note" role="alert">
                      {speech.error}
                    </p>
                  )}
                  {session.turn_count >= session.turn_limit && (
                    <p className="error-note">
                      You’ve reached this session’s turn limit. Finish to see your report.
                    </p>
                  )}
                </form>
              )}
              <p className="sr-only" role="status" aria-live="polite">
                {sending
                  ? "The student is replying."
                  : finishing
                    ? "Your report is being prepared."
                    : "Ready."}
              </p>
            </div>
          </section>
          <aside className="coach-panel">
            <h2>
              <Lightbulb size={18} />
              Your teaching coach
            </h2>
            {coach ? (
              <p className="coach-note">{coach}</p>
            ) : (
              <p className="coach-muted">
                A little space for reflection. Clarity tips will appear as your lesson unfolds.
              </p>
            )}
            <div className="coach-divider">
              <h2>
                <ShieldCheck size={17} />A safe place to practise
              </h2>
              <p className="coach-muted">
                The student’s replies reflect what you’ve taught, not checked facts. Correctness is
                reviewed separately when you finish.
              </p>
            </div>
            <details className="coach-divider text-xs text-muted-foreground">
              <summary className="cursor-pointer">Developer · token usage</summary>
              <p className="mt-3 leading-7">
                Input: {session.input_tokens.toLocaleString("en-GB")}
                <br />
                Output: {session.output_tokens.toLocaleString("en-GB")}
                <br />
                {session.usage_incomplete
                  ? "Some interrupted usage is unavailable."
                  : "Recorded for this session."}
              </p>
            </details>
          </aside>
        </div>
        <PrivacyNote />
      </div>
    </Workspace>
  );
}
