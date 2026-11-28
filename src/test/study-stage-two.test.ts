import { describe, it, expect, vi } from "vitest";
import {
  studentSettingsSchema,
  responseIntent,
  buildStudentContext,
} from "@/lib/study/student-settings";
import {
  createLocalRecognition,
  localSpeechAvailability,
  LOCAL_SPEECH_OPTIONS,
  type LocalRecognition,
} from "@/lib/study/local-speech";

describe("Stage two student settings and reply decisions", () => {
  it("keeps the curious/little default for existing lessons", () => {
    expect(studentSettingsSchema.parse({})).toEqual({
      personality: "curious",
      priorKnowledge: "little",
    });
  });
  it.each(["curious", "stubborn", "forgetful", "overconfident", "distracted"])(
    "accepts the %s personality",
    (personality) => {
      expect(studentSettingsSchema.parse({ personality }).personality).toBe(personality);
    },
  );
  it.each(["none", "little", "some"])("accepts %s prior knowledge", (priorKnowledge) => {
    expect(studentSettingsSchema.parse({ priorKnowledge }).priorKnowledge).toBe(priorKnowledge);
  });
  it("rejects unsupported settings", () => {
    expect(studentSettingsSchema.safeParse({ personality: "expert" }).success).toBe(false);
    expect(studentSettingsSchema.safeParse({ priorKnowledge: "all" }).success).toBe(false);
  });
  it("does not require a question on an ordinary explanation", () => {
    expect(responseIntent([{ role: "teacher", content: "Water becomes vapour." }])).toBe(
      "react-naturally",
    );
  });
  it("switches to reflection after two questioning student replies", () => {
    expect(
      responseIntent([
        { role: "student", content: "What is evaporation?" },
        { role: "teacher", content: "Liquid water becomes vapour." },
        { role: "student", content: "Where does it go?" },
        { role: "teacher", content: "Into the air." },
      ]),
    ).toBe("reflect-without-question");
  });
  it("answers the latest teacher question rather than starting another thread", () => {
    expect(
      responseIntent([
        { role: "student", content: "What is evaporation?" },
        { role: "student", content: "Where does it go?" },
        { role: "teacher", content: "What happens to the water?" },
      ]),
    ).toBe("respond-to-teacher");
  });
  it("does not keep blocking questions after an acknowledgement", () => {
    expect(
      responseIntent([
        { role: "student", content: "Where does it go?" },
        { role: "student", content: "You told me it goes into the air." },
        { role: "teacher", content: "It can later condense." },
      ]),
    ).toBe("react-naturally");
  });
  it("passes saved personality, knowledge and current topic to the student", () => {
    const context = JSON.parse(
      buildStudentContext({
        topic: "Water cycle",
        subject: "Geography",
        yearGroup: "Year 11",
        personality: "forgetful",
        priorKnowledge: "none",
        attributedBeliefs: [],
        summary: "",
        conversation: [{ role: "teacher", content: "What is evaporation?" }],
      }),
    );
    expect(context).toMatchObject({
      topic: "Water cycle",
      personality: "forgetful",
      priorKnowledge: "none",
      responseIntent: "respond-to-teacher",
    });
  });
});

class Recognition implements LocalRecognition {
  private local = false;
  get processLocally() {
    return this.local;
  }
  set processLocally(value: boolean) {
    this.local = value;
  }
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: LocalRecognition["onresult"] = null;
  onerror: LocalRecognition["onerror"] = null;
  onend: LocalRecognition["onend"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  static available = vi.fn(async () => "available" as const);
}
describe("Voice processor boundary", () => {
  it("requires verified on-device support and UK English availability", async () => {
    expect(await localSpeechAvailability(Recognition)).toBe("available");
    expect(Recognition.available).toHaveBeenCalledWith({ langs: ["en-GB"], processLocally: true });
  });
  it("never falls back to a remote-only recogniser", async () => {
    class RemoteRecognition extends Recognition {}
    Object.defineProperty(RemoteRecognition, "available", { value: undefined });
    expect(await localSpeechAvailability(RemoteRecognition)).toBe("unavailable");
    expect(await localSpeechAvailability(undefined)).toBe("unavailable");
  });
  it("sets local-only mode before the microphone starts", () => {
    const recognition = createLocalRecognition(Recognition);
    expect(recognition.processLocally).toBe(true);
    expect(recognition.lang).toBe("en-GB");
    expect(recognition.start).not.toHaveBeenCalled();
    expect(LOCAL_SPEECH_OPTIONS.processLocally).toBe(true);
  });
});
