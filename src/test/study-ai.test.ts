import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  studentSchema,
  reportSchema,
  parseJSON,
  partialReply,
  turnAllowed,
  DEFAULT_TURN_LIMIT,
  safetyReply,
  topicKey,
  validateEvidence,
  OUTPUT_LIMITS,
} from "@/lib/ai/schemas";
import type { StudyReport } from "@/lib/ai/schemas";
const messageId = "11111111-1111-4111-8111-111111111111";
const report: StudyReport = {
  overview: "A short lesson",
  concepts: [
    {
      label: "Evaporation",
      status: "partial",
      statement: "Water becomes vapour",
      strength: 0.5,
      confidence: 0.6,
      explanation: "An explanation without application",
      evidence: [{ messageId, quote: "Water becomes vapour" }],
    },
  ],
  gaps: [],
  misconceptions: [],
  suggestions: ["Show an example", "Check application"],
  rubric: "Evidence distinguishes explanation from application.",
  links: [],
};
vi.mock("@lovable.dev/ai-gateway", () => ({ generateMessage: vi.fn(), streamMessage: vi.fn() }));
import { generateMessage, streamMessage } from "@lovable.dev/ai-gateway";
import { evaluateTranscript, studentResponse } from "@/lib/ai/provider.server";
describe("AI parsing and educational rules", () => {
  it("parses valid student JSON", () =>
    expect(
      parseJSON(
        '{"reply":"Can you give an example?","confusion":0.6,"conceptsMentioned":["diffusion"]}',
        studentSchema,
      ).confusion,
    ).toBe(0.6));
  it("rejects malformed JSON", () => expect(() => parseJSON("{reply:", studentSchema)).toThrow());
  it("rejects truncated JSON", () =>
    expect(() => parseJSON('{"reply":"why', studentSchema)).toThrow());
  it("enforces confusion between zero and one", () => {
    expect(
      studentSchema.safeParse({ reply: "Why?", confusion: 1.1, conceptsMentioned: [] }).success,
    ).toBe(false);
    expect(
      studentSchema.safeParse({ reply: "Why?", confusion: -0.1, conceptsMentioned: [] }).success,
    ).toBe(false);
  });
  it("decodes reply text incrementally without metadata", () =>
    expect(partialReply('{"reply":"What does \\"energy\\" mean?\\n","confusion":.6}')).toBe(
      'What does "energy" mean?\n',
    ));
  it("waits for a complete escaped Unicode codepoint", () =>
    expect(partialReply('{"reply":"Hi \\u00')).toBe("Hi "));
  it("defaults to 40 teaching turns", () => {
    expect(DEFAULT_TURN_LIMIT).toBe(40);
    expect(turnAllowed(39)).toBe(true);
    expect(turnAllowed(40)).toBe(false);
  });
  it("allows configured turn limits", () => {
    expect(turnAllowed(2, 3)).toBe(true);
    expect(turnAllowed(3, 3)).toBe(false);
  });
  it("requires two or three suggestions", () => {
    expect(reportSchema.safeParse({ ...report, suggestions: ["one"] }).success).toBe(false);
    expect(
      reportSchema.safeParse({ ...report, suggestions: ["one", "two", "three"] }).success,
    ).toBe(true);
    expect(reportSchema.safeParse({ ...report, suggestions: ["a", "b", "c", "d"] }).success).toBe(
      false,
    );
  });
  it("requires confidence and evidence for assessed concepts", () => {
    expect(
      reportSchema.safeParse({ ...report, concepts: [{ ...report.concepts[0], evidence: [] }] })
        .success,
    ).toBe(false);
    expect(
      reportSchema.safeParse({ ...report, concepts: [{ ...report.concepts[0], confidence: 1.2 }] })
        .success,
    ).toBe(false);
  });
  it("rejects fabricated quotes", () =>
    expect(() =>
      validateEvidence(report, [{ id: messageId, content: "A different lesson" }]),
    ).toThrow());
  it("accepts exact saved evidence", () =>
    expect(
      validateEvidence(report, [{ id: messageId, content: "Water becomes vapour when heated." }])
        .concepts[0]?.status,
    ).toBe("partial"));
  it("pauses role-play for clear harm signals", () => {
    const result = safetyReply("I want to kill myself");
    expect(result).toContain("Let's pause");
    expect(result).toContain("trusted adult");
    expect(result).toContain("safeguarding lead");
  });
  it("does not pause ordinary educational topics", () =>
    expect(safetyReply("Explain the water cycle")).toBeNull());
  it("normalises topics for same-topic recall", () =>
    expect(topicKey("  Water   CYCLE ")).toBe("water cycle"));
});
describe("AI provider with mocked SDK", () => {
  beforeEach(() => vi.clearAllMocks());
  it("generates and validates a report using the evaluator only", async () => {
    vi.mocked(generateMessage).mockResolvedValueOnce({
      content: [{ type: "text", text: JSON.stringify(report) }],
      usage: { input_tokens: 120, output_tokens: 80 },
    } as Awaited<ReturnType<typeof generateMessage>>);
    const result = await evaluateTranscript(
      [{ id: messageId, role: "teacher", content: "Water becomes vapour" }],
      "Water cycle",
    );
    expect(result.report.suggestions).toHaveLength(2);
    expect(result.usage).toEqual({ input: 120, output: 80 });
    expect(generateMessage).toHaveBeenCalledWith(
      expect.objectContaining({ model: "anthropic/claude-sonnet-5-5", max_tokens: 6000 }),
      expect.any(Object),
    );
  });
  it("streams a questioning student and records token usage", async () => {
    const raw = JSON.stringify({
      reply: "Could you give an example?",
      confusion: 0.4,
      conceptsMentioned: [],
    });
    const stream = {
      async *[Symbol.asyncIterator]() {
        yield { type: "message_start", message: { usage: { input_tokens: 90 } } };
        yield { type: "content_block_delta", delta: { type: "text_delta", text: raw } };
        yield { type: "message_delta", usage: { output_tokens: 35 } };
      },
      toResponse() {
        return new Response();
      },
    };
    vi.mocked(streamMessage).mockResolvedValueOnce(stream);
    const callback = vi.fn(async () => {});
    const result = await studentResponse("Lesson", callback);
    expect(result.result.reply).toBe("Could you give an example?");
    expect(callback).toHaveBeenCalledWith("Could you give an example?");
    expect(result.usage).toEqual({ input: 90, output: 35 });
    expect(streamMessage).toHaveBeenCalledWith(
      expect.objectContaining({ model: "anthropic/claude-haiku-5-5", max_tokens: 900 }),
      expect.any(Object),
    );
  });
  it("caps every call type including compaction and repair", () =>
    expect(OUTPUT_LIMITS).toEqual({ student: 900, evaluator: 6000, summary: 1200, repair: 6000 }));
  it("accepts a student acknowledgement without a question", async () => {
    const reply = "You told me that water becomes vapour and goes into the air.";
    vi.mocked(streamMessage).mockResolvedValueOnce({
      async *[Symbol.asyncIterator]() {
        yield {
          type: "content_block_delta",
          delta: {
            type: "text_delta",
            text: JSON.stringify({ reply, confusion: 0, conceptsMentioned: ["evaporation"] }),
          },
        };
      },
      toResponse() {
        return new Response();
      },
    });
    const result = await studentResponse("Water cycle", async () => {});
    expect(result.result.reply).toBe(reply);
    expect(result.result.reply.includes("?")).toBe(false);
  });
});
