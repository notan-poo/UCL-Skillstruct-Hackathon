import { z } from "zod";
import { buildStudentContext, studentSettingsSchema } from "./student-settings";
import { studentSchema } from "../ai/schemas";
export const classroomStudentSchema = z
  .object({
    id: z.string().regex(/^student-[1-5]$/),
    name: z.enum(["Alex", "Sam", "Priya", "Jamie", "Morgan"]),
  })
  .extend(studentSettingsSchema.shape);
export type ClassroomStudent = z.infer<typeof classroomStudentSchema>;
export const rosterSchema = z
  .array(classroomStudentSchema)
  .min(2)
  .max(5)
  .refine(
    (s) =>
      new Set(s.map((x) => x.id)).size === s.length &&
      new Set(s.map((x) => x.name)).size === s.length,
    "Each simulated student must be distinct.",
  );
export const lessonModeSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("single"),
    classroomStudents: z.array(classroomStudentSchema).max(0).default([]),
  }),
  z.object({ mode: z.literal("classroom"), classroomStudents: rosterSchema }),
]);
export const defaultRoster: ClassroomStudent[] = [
  { id: "student-1", name: "Alex", personality: "curious", priorKnowledge: "little" },
  { id: "student-2", name: "Sam", personality: "overconfident", priorKnowledge: "some" },
  { id: "student-3", name: "Priya", personality: "forgetful", priorKnowledge: "none" },
  { id: "student-4", name: "Jamie", personality: "stubborn", priorKnowledge: "little" },
  { id: "student-5", name: "Morgan", personality: "distracted", priorKnowledge: "little" },
];
export function selectResponders(roster: ClassroomStudent[], turn: number, content: string) {
  const addressed = roster.filter((s) => new RegExp(`\\b${s.name}\\b`, "i").test(content));
  if (addressed.length) return addressed.slice(0, 2);
  return [
    roster[((Math.max(1, turn) - 1) * 2) % roster.length],
    roster[((Math.max(1, turn) - 1) * 2 + 1) % roster.length],
  ].filter((s): s is ClassroomStudent => Boolean(s));
}
export function splitClassroomReply(content: string, roster: ClassroomStudent[]) {
  if (!roster.length) return [];
  const pattern = new RegExp(`(?:^|\\n\\n)(${roster.map((s) => s.name).join("|")}): `, "g");
  const matches = [...content.matchAll(pattern)];
  return matches.map((m, i) => ({
    name: m[1] ?? "Classroom",
    reply: content.slice((m.index ?? 0) + m[0].length, matches[i + 1]?.index ?? content.length),
  }));
}
export function agentContext(
  lesson: {
    topic: string;
    subject: string;
    yearGroup: string;
    summary: string;
    conversation: { role: string; content: string }[];
  },
  student: ClassroomStudent,
  roster: ClassroomStudent[],
  responsePosition: number,
) {
  const conversation = lesson.conversation.flatMap((m) => {
    if (m.role !== "student") return [m];
    const parts = splitClassroomReply(m.content, roster);
    return parts.length
      ? parts.map((r) => ({
          role: r.name === student.name ? "student" : "peer",
          content: r.name === student.name ? r.reply : `${r.name}: ${r.reply}`,
        }))
      : [{ role: "system", content: m.content }];
  });
  return JSON.stringify({
    ...JSON.parse(
      buildStudentContext({ ...lesson, ...student, conversation, attributedBeliefs: [] }),
    ),
    classroom: { name: student.name, roster: roster.map((s) => s.name), responsePosition },
  });
}
export async function classroomTurn(
  roster: ClassroomStudent[],
  turn: number,
  content: string,
  lesson: Parameters<typeof agentContext>[0],
  respond: (
    context: string,
    onText: (text: string) => Promise<void>,
  ) => Promise<{ result: z.infer<typeof studentSchema>; usage: { input: number; output: number } }>,
  onText: (text: string) => Promise<void>,
) {
  const selected = selectResponders(roster, turn, content);
  const live = selected.map((s) => ({ name: s.name, reply: "" }));
  const render = () =>
    live
      .filter((r) => r.reply)
      .map((r) => `${r.name}: ${r.reply}`)
      .join("\n\n");
  const outcomes = await Promise.allSettled(
    selected.map(async (s, i) => {
      const response = await respond(agentContext(lesson, s, roster, i), async (text) => {
        const item = live[i];
        if (item) item.reply = text;
        await onText(render());
      });
      const item = live[i];
      if (item) item.reply = response.result.reply;
      return response;
    }),
  );
  if (outcomes.some((r) => r.status === "rejected"))
    throw new Error("A classroom reply was interrupted.");
  const responses = outcomes.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  return {
    result: studentSchema.parse({
      reply: render(),
      confusion: responses.reduce((n, r) => n + r.result.confusion, 0) / responses.length,
      conceptsMentioned: [...new Set(responses.flatMap((r) => r.result.conceptsMentioned))].slice(
        0,
        30,
      ),
    }),
    usage: responses.reduce(
      (n, r) => ({ input: n.input + r.usage.input, output: n.output + r.usage.output }),
      { input: 0, output: 0 },
    ),
  };
}
