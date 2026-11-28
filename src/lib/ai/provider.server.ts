import { generateMessage, streamMessage } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import {
  parseJSON,
  partialReply,
  studentSchema,
  reportSchema,
  validateEvidence,
  OUTPUT_LIMITS,
} from "./schemas";
import { studentPrompt } from "./prompts/student";
import { evaluatorPrompt } from "./prompts/evaluator";
import { summaryPrompt } from "./prompts/summary";
export const STUDENT_MODEL = "anthropic/claude-haiku-5-5";
export const EVALUATOR_MODEL = "anthropic/claude-sonnet-5-5";
export type Usage = { input: number; output: number };
// The SDK currently exposes unknown for this stream surface; validate native events at the boundary.
const eventSchema = z.union([
  z.object({
    type: z.literal("message_start"),
    message: z.object({ usage: z.object({ input_tokens: z.number() }) }),
  }),
  z.object({ type: z.literal("message_delta"), usage: z.object({ output_tokens: z.number() }) }),
  z.object({
    type: z.literal("content_block_delta"),
    delta: z.object({ type: z.literal("text_delta"), text: z.string() }),
  }),
]);
export async function studentResponse(context: string, onText: (text: string) => Promise<void>) {
  const stream = await streamMessage(
    {
      model: STUDENT_MODEL,
      max_tokens: OUTPUT_LIMITS.student,
      system: studentPrompt,
      messages: [{ role: "user", content: context }],
    },
    { signal: AbortSignal.timeout(90000) },
  );
  let raw = "";
  let input = 0;
  let output = 0;
  for await (const rawEvent of stream) {
    const parsed = eventSchema.safeParse(rawEvent);
    if (!parsed.success) continue;
    const event = parsed.data;
    if (event.type === "message_start") input = event.message.usage.input_tokens;
    if (event.type === "message_delta") output = event.usage.output_tokens;
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      raw += event.delta.text;
      await onText(partialReply(raw));
    }
  }
  let result;
  try {
    result = parseJSON(raw, studentSchema);
  } catch {
    const repair = await generateMessage(
      {
        model: STUDENT_MODEL,
        max_tokens: OUTPUT_LIMITS.student,
        system: studentPrompt,
        messages: [
          {
            role: "user",
            content: `Repair malformed JSON without adding content. Return student JSON only:\n${raw}`,
          },
        ],
      },
      { signal: AbortSignal.timeout(60000) },
    );
    input += repair.usage.input_tokens;
    output += repair.usage.output_tokens;
    result = parseJSON(
      repair.content
        .filter((x) => x.type === "text")
        .map((x) => x.text)
        .join(""),
      studentSchema,
    );
  }
  return { result, usage: { input, output } };
}
export async function evaluateTranscript(
  messages: { id: string; role: string; content: string }[],
  lesson: string,
) {
  const content = JSON.stringify({ lesson, messages });
  if (content.length > 220000)
    throw new Error("This lesson is too long for a reliable report. Your transcript is saved.");
  const response = await generateMessage(
    {
      model: EVALUATOR_MODEL,
      max_tokens: OUTPUT_LIMITS.evaluator,
      system: evaluatorPrompt,
      messages: [{ role: "user", content }],
    },
    { signal: AbortSignal.timeout(120000) },
  );
  const raw = response.content
    .filter((x) => x.type === "text")
    .map((x) => x.text)
    .join("");
  let report;
  let input = response.usage.input_tokens;
  let output = response.usage.output_tokens;
  try {
    report = validateEvidence(parseJSON(raw, reportSchema), messages);
  } catch {
    const repair = await generateMessage(
      {
        model: EVALUATOR_MODEL,
        max_tokens: OUTPUT_LIMITS.repair,
        system: evaluatorPrompt,
        messages: [
          {
            role: "user",
            content: `Correct JSON structure and evidence quotes against this transcript; do not add claims.\n${content}\nInvalid report:\n${raw}`,
          },
        ],
      },
      { signal: AbortSignal.timeout(120000) },
    );
    input += repair.usage.input_tokens;
    output += repair.usage.output_tokens;
    report = validateEvidence(
      parseJSON(
        repair.content
          .filter((x) => x.type === "text")
          .map((x) => x.text)
          .join(""),
        reportSchema,
      ),
      messages,
    );
  }
  return { report, usage: { input, output } };
}
export async function summarise(content: string) {
  const response = await generateMessage(
    {
      model: STUDENT_MODEL,
      max_tokens: OUTPUT_LIMITS.summary,
      system: summaryPrompt,
      messages: [{ role: "user", content }],
    },
    { signal: AbortSignal.timeout(60000) },
  );
  return {
    text: z
      .string()
      .max(12000)
      .parse(
        response.content
          .filter((x) => x.type === "text")
          .map((x) => x.text)
          .join(""),
      ),
    usage: { input: response.usage.input_tokens, output: response.usage.output_tokens },
  };
}
