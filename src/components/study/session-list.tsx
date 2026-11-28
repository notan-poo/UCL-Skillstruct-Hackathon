import {
  BookOpen,
  ArrowUpRight,
  Trash2,
  NotebookPen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteSession } from "@/lib/study/sessions.functions";
import type { Session } from "@/lib/study/types";
export function SessionList({
  sessions,
  total,
  page,
  onPage,
  reportsOnly = false,
}: {
  sessions: (Session & { reports: { id: string } | null })[];
  total: number;
  page: number;
  onPage: (page: number) => void;
  reportsOnly?: boolean;
}) {
  const remove = useServerFn(deleteSession);
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  async function erase(id: string) {
    if (
      !window.confirm(
        "Permanently delete this session, its conversation, report and student beliefs from this lesson?",
      )
    )
      return;
    setBusy(id);
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries();
      if (sessions.length === 1 && page > 0) onPage(page - 1);
    } catch {
      setError("Could not delete this session. Please retry.");
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      {error && (
        <p className="error-note" role="alert">
          {error}
        </p>
      )}
      {sessions.length === 0 ? (
        <div className="empty-history">
          <span className="empty-icon">
            <NotebookPen size={22} />
          </span>
          <div>
            <h3>
              {reportsOnly
                ? "Your first report is still to come"
                : "A fresh page, ready for your first lesson"}
            </h3>
            <p>
              {reportsOnly
                ? "Finish a teaching session and your report will appear here."
                : "Start a session above. Your conversations will be waiting for you here."}
            </p>
          </div>
        </div>
      ) : (
        <div className="session-list">
          {sessions.map((s) => (
            <div className="session-item" key={s.id}>
              <span className="subject-symbol">
                <BookOpen size={19} />
              </span>
              <div className="min-w-0">
                <h3 className="session-name">{s.topic}</h3>
                <p className="session-details">
                  {s.subject} · {s.year_group} ·{" "}
                  {s.mode === "classroom" ? "Teacher practice · " : ""}{" "}
                  {new Date(s.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="session-actions">
                <span className={`status-tag ${s.status === "completed" ? "complete" : ""}`}>
                  {s.status === "completed" ? "Completed" : "In progress"}
                </span>
                {s.reports ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/reports/$reportId" params={{ reportId: s.reports.id }}>
                      View report
                      <ArrowUpRight />
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/sessions/$sessionId" params={{ sessionId: s.id }}>
                      Resume
                      <ArrowUpRight />
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  title="Delete session"
                  aria-label={`Delete ${s.topic}`}
                  disabled={busy === s.id}
                  onClick={() => erase(s.id)}
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {total > 8 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-xs text-muted-foreground">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <span>
            {page + 1} of {Math.ceil(total / 8)}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={(page + 1) * 8 >= total}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}
