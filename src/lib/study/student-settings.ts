import { z } from "zod";

export const personalities = {
  curious: {
    label: "Curious",
    guidance: "Be interested and attentive, without always asking a question.",
  },
  stubborn: {
    label: "Stubborn",
    guidance:
      "Occasionally hesitate to change an attributed belief; accept clear explanations rather than arguing endlessly.",
  },
  forgetful: {
    label: "Forgetful",
    guidance:
      "Occasionally need a brief reminder of an earlier taught point. Never repeatedly forget the same answer.",
  },
  overconfident: {
    label: "Overconfident",
    guidance:
      "Occasionally try an application with more confidence than your evidence supports. Frame it as a tentative attempt, not an authoritative answer.",
  },
  distracted: {
    label: "Easily distracted",
    guidance:
      "Occasionally lose the thread within the current lesson, then return to the latest point. Never introduce unrelated topics.",
  },
} as const;
export const knowledgeLevels = {
  none: {
    label: "New to the topic",
    guidance:
      "Assume no topic vocabulary. Use only explanations and attributed saved beliefs supplied here.",
  },
  little: {
    label: "A little familiarity",
    guidance:
      "Recognise ordinary vocabulary but do not assume understanding of specialist terms or untaught facts.",
  },
  some: {
    label: "Some familiarity",
    guidance:
      "Be comfortable with vocabulary already present in the lesson or saved beliefs. Focus on connections and applications of supplied knowledge, never invent prior facts.",
  },
} as const;
export const studentSettingsSchema = z.object({
  personality: z
    .enum(["curious", "stubborn", "forgetful", "overconfident", "distracted"])
    .default("curious"),
  priorKnowledge: z.enum(["none", "little", "some"]).default("little"),
});
export type StudentSettings = z.infer<typeof studentSettingsSchema>;
type Turn = { role: string; content: string };

export function responseIntent(
  conversation: Turn[],
): "respond-to-teacher" | "reflect-without-question" | "react-naturally" {
  const latest = conversation.filter((m) => m.role === "teacher").at(-1);
  if (latest?.content.includes("?")) return "respond-to-teacher";
  const recent = conversation.filter((m) => m.role === "student").slice(-2);
  if (recent.length === 2 && recent.every((m) => m.content.includes("?")))
    return "reflect-without-question";
  return "react-naturally";
}

export function buildStudentContext(lesson: {
  topic: string;
  subject: string;
  yearGroup: string;
  personality: string;
  priorKnowledge: string;
  attributedBeliefs: unknown;
  summary: string;
  conversation: Turn[];
}) {
  const settings = studentSettingsSchema.parse(lesson);
  return JSON.stringify({
    ...lesson,
    personalityGuidance: personalities[settings.personality].guidance,
    priorKnowledgeGuidance: knowledgeLevels[settings.priorKnowledge].guidance,
    responseIntent: responseIntent(lesson.conversation),
  });
}
