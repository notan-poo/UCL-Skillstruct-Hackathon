import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileText } from "lucide-react";
import { Workspace, PrivacyNote, LoadError } from "@/components/study/workspace";
import { SessionList } from "@/components/study/session-list";
import { sessionsQuery, headMeta } from "@/lib/study/queries";
export const Route = createFileRoute("/reports/")({
  head: () =>
    headMeta(
      "Your reports",
      "Revisit your teaching reports, concept understanding, evidence and suggested next steps.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionsQuery(0, true)),
  component: Reports,
  errorComponent: LoadError,
});
function Reports() {
  const [page, setPage] = useState(0);
  const { data } = useSuspenseQuery(sessionsQuery(page, true));
  return (
    <Workspace title="Your reports">
      <div className="page-body">
        <div className="eyebrow">
          <FileText size={14} />A moment to reflect
        </div>
        <h1 className="display-heading">Your teaching, in perspective.</h1>
        <p className="intro-text mb-8">
          What came across clearly, what’s still uncertain, and where to go next.
        </p>
        <SessionList {...data} page={page} onPage={setPage} reportsOnly />
        <PrivacyNote />
      </div>
    </Workspace>
  );
}
