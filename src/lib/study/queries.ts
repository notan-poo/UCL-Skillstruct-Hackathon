import { queryOptions } from "@tanstack/react-query";
import { listSessions, getSession, getReport } from "./sessions.functions";
export const sessionsQuery = (page = 0, reportsOnly = false) =>
  queryOptions({
    queryKey: ["sessions", page, reportsOnly],
    queryFn: () => listSessions({ data: { page, reportsOnly } }),
    staleTime: 0,
  });
export const sessionQuery = (id: string) =>
  queryOptions({
    queryKey: ["session", id],
    queryFn: () => getSession({ data: { id } }),
    staleTime: 0,
  });
export const reportQuery = (id: string) =>
  queryOptions({
    queryKey: ["report", id],
    queryFn: () => getReport({ data: { id } }),
    staleTime: 0,
  });
export function headMeta(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | Study AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Study AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
