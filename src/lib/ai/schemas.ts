import { z } from "zod";
export const DEFAULT_TURN_LIMIT = 40;
export const OUTPUT_LIMITS = { student: 900, evaluator: 6000, summary: 1200, repair: 6000 };
export const studentSchema = z.object({
  reply: z.string().min(1).max(8000),
  confusion: z.number().min(0).max(1),
  conceptsMentioned: z.array(z.string()).max(30),
  coachNote: z.string().max(500).optional(),
});
const evidenceSchema = z.object({ messageId: z.string().uuid(), quote: z.string().min(1) });
export const reportSchema = z.object({
  overview: z.string(),
  concepts: z
    .array(
      z.object({
        label: z.string().min(1),
        status: z.enum(["understood", "partial", "misconception", "unknown"]),
        statement: z.string(),
        strength: z.number().min(0).max(1),
        confidence: z.number().min(0).max(1),
        explanation: z.string(),
        evidence: z.array(evidenceSchema).min(1),
      }),
    )
    .max(40),
  gaps: z.array(
    z.object({
      kind: z.enum(["unanswered", "prerequisite"]),
      description: z.string(),
      evidence: z.array(evidenceSchema),
    }),
  ),
  misconceptions: z.array(
    z.object({
      description: z.string(),
      confidence: z.number().min(0).max(1),
      evidence: z.array(evidenceSchema).min(1),
    }),
  ),
  suggestions: z.array(z.string()).min(2).max(3),
  rubric: z.string(),
  links: z
    .array(z.object({ from: z.string(), to: z.string(), strength: z.number().min(0).max(1) }))
    .max(60),
});
export type StudyReport = z.infer<typeof reportSchema>;
export function parseJSON<T>(raw: string, schema: z.ZodType<T>): T {
  return schema.parse(
    JSON.parse(
      raw
        .trim()
        .replace(/^```(?:json)?\s*/, "")
        .replace(/\s*```$/, ""),
    ),
  );
}
export function validateEvidence(report: StudyReport, messages: { id: string; content: string }[]) {
  const cited = [...report.concepts, ...report.gaps, ...report.misconceptions].flatMap(
    (x) => x.evidence,
  );
  for (const e of cited) {
    if (!messages.some((m) => m.id === e.messageId && m.content.includes(e.quote)))
      throw new Error("Report evidence does not match the saved lesson.");
  }
  for (const l of report.links)
    if (
      !report.concepts.some((c) => c.label === l.from) ||
      !report.concepts.some((c) => c.label === l.to)
    )
      throw new Error("Unknown linked concept.");
  return report;
}
// Decode the first JSON reply string only, never leak structured metadata into the chat.
export function partialReply(raw: string): string {
  const match = /"reply"\s*:\s*"/.exec(raw);
  if (!match) return "";
  const start = match.index + match[0].length;
  let text = "";
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (c === '"') break;
    if (c === "\\") {
      const n = raw[++i];
      if (n === undefined) break;
      if (n === "u") {
        const code = raw.slice(i + 1, i + 5);
        if (code.length < 4) break;
        text += String.fromCharCode(parseInt(code, 16));
        i += 4;
      } else {
        text += { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\", "/": "/" }[n] ?? n;
      }
    } else text += c;
  }
  return text;
}
export function turnAllowed(count: number, limit = DEFAULT_TURN_LIMIT) {
  return count < limit;
}
export function safetyReply(text: string): string | null {
  if (
    /\b(kill myself|hurt myself|self[- ]harm|suicid(?:e|al)|want to die|being abused|being bullied)\b/i.test(
      text,
    )
  )
    return "Let's pause the lesson. You deserve support. Please talk to a trusted adult or your school's safeguarding lead. If you are in immediate danger, call 999. You don't need to share any personal details here.";
  return null;
}
export function topicKey(topic: string) {
  return topic.trim().toLocaleLowerCase("en-GB").replace(/\s+/g, " ");
}
