import { describe, it, expect, vi } from "vitest";
import {
  defaultRoster,
  lessonModeSchema,
  rosterSchema,
  selectResponders,
  agentContext,
  classroomTurn,
  splitClassroomReply,
} from "@/lib/study/classroom";
const roster = defaultRoster.slice(0, 3);
const lesson = {
  topic: "Water cycle",
  subject: "Geography",
  yearGroup: "Year 10",
  summary: "",
  conversation: [
    { role: "teacher", content: "Liquid becomes vapour." },
    { role: "student", content: "Alex: Does it rise?\n\nSam: You told me liquid becomes vapour." },
  ],
};
describe("Teacher-practice multi-agent classrooms", () => {
  it("keeps classroom as a separate choice from single-student learning", () => {
    expect(lessonModeSchema.parse({ mode: "single" })).toEqual({
      mode: "single",
      classroomStudents: [],
    });
    expect(lessonModeSchema.safeParse({ mode: "single", classroomStudents: roster }).success).toBe(
      false,
    );
    expect(lessonModeSchema.parse({ mode: "classroom", classroomStudents: roster }).mode).toBe(
      "classroom",
    );
  });
  it("saves multiple independently selected personalities", () => {
    expect(rosterSchema.parse(roster).map((s) => s.personality)).toEqual([
      "curious",
      "overconfident",
      "forgetful",
    ]);
  });
  it("rejects a classroom without multiple distinct pupils", () => {
    expect(rosterSchema.safeParse(defaultRoster.slice(0, 1)).success).toBe(false);
    const first = defaultRoster[0];
    if (!first) throw new Error("Missing fixture");
    expect(rosterSchema.safeParse([first, first]).success).toBe(false);
  });
  it("rotates participation while bounding each turn to two responders", () => {
    expect(selectResponders(roster, 1, "Listen").map((s) => s.name)).toEqual(["Alex", "Sam"]);
    expect(selectResponders(roster, 2, "Listen").map((s) => s.name)).toEqual(["Priya", "Alex"]);
  });
  it("lets a teacher address a specific pupil without everyone answering", () => {
    expect(selectResponders(roster, 2, "Sam, what did I explain?").map((s) => s.name)).toEqual([
      "Sam",
    ]);
  });
  it("keeps each agent's personality and own history distinct from peer claims", () => {
    const sam = roster[1];
    if (!sam) throw new Error("Missing fixture");
    const context = JSON.parse(agentContext(lesson, sam, roster, 1));
    expect(context.personality).toBe("overconfident");
    expect(context.classroom.name).toBe("Sam");
    expect(context.attributedBeliefs).toEqual([]);
    expect(context.conversation).toContainEqual({ role: "peer", content: "Alex: Does it rise?" });
    expect(context.conversation).toContainEqual({
      role: "student",
      content: "You told me liquid becomes vapour.",
    });
  });
  it("runs distinct agents and preserves named replies and total usage", async () => {
    const respond = vi.fn(async (context: string, onText: (text: string) => Promise<void>) => {
      const name = JSON.parse(context).classroom.name;
      await onText(`${name} response`);
      return {
        result: { reply: `${name} response`, confusion: 0.2, conceptsMentioned: ["vapour"] },
        usage: { input: 10, output: 4 },
      };
    });
    const onText = vi.fn(async () => {});
    const result = await classroomTurn(
      roster,
      1,
      "Liquid becomes vapour.",
      lesson,
      respond,
      onText,
    );
    expect(respond).toHaveBeenCalledTimes(2);
    expect(result.usage).toEqual({ input: 20, output: 8 });
    expect(splitClassroomReply(result.result.reply, roster)).toEqual([
      { name: "Alex", reply: "Alex response" },
      { name: "Sam", reply: "Sam response" },
    ]);
  });
  it("does not mark a partially failed group reply as complete", async () => {
    const respond = vi.fn(async () => {
      throw new Error("Unavailable");
    });
    await expect(
      classroomTurn(roster, 1, "Listen", lesson, respond, async () => {}),
    ).rejects.toThrow("interrupted");
  });
});
