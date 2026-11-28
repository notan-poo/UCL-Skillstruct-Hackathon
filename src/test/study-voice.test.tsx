import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLocalSpeech } from "@/hooks/use-local-speech";
import type { LocalRecognition } from "@/lib/study/local-speech";

class Recognition implements LocalRecognition {
  static latest: Recognition | null = null;
  static available = vi.fn(async () => "available" as const);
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
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() {
    Recognition.latest = this;
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  Recognition.latest = null;
});
function installStub() {
  vi.stubGlobal("SpeechRecognition", Recognition);
}
describe("Voice teaching lifecycle", () => {
  it("keeps interim speech separate and adds only final text to the explanation", async () => {
    installStub();
    const addText = vi.fn();
    const { result } = renderHook(() => useLocalSpeech(addText));
    await waitFor(() => expect(result.current.availability).toBe("available"));
    act(() => result.current.start());
    const recognition = Recognition.latest;
    if (!recognition) throw new Error("No recogniser created");
    expect(recognition.processLocally).toBe(true);
    act(() =>
      recognition.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: "Water evaporates" } }],
      }),
    );
    expect(addText).not.toHaveBeenCalled();
    expect(result.current.interim).toBe("Water evaporates");
    act(() =>
      recognition.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: "Water evaporates." } }],
      }),
    );
    expect(addText).toHaveBeenCalledExactlyOnceWith("Water evaporates.");
    expect(result.current.recording).toBe(true);
    act(() => result.current.stop());
    expect(result.current.recording).toBe(false);
    expect(result.current.interim).toBe("");
  });
  it("does not start a second microphone while recording", async () => {
    installStub();
    const { result } = renderHook(() => useLocalSpeech(vi.fn()));
    await waitFor(() => expect(result.current.availability).toBe("available"));
    act(() => result.current.start());
    const first = Recognition.latest;
    act(() => result.current.start());
    expect(Recognition.latest).toBe(first);
    expect(first?.start).toHaveBeenCalledTimes(1);
  });
  it("stops the listening state after microphone permission is denied", async () => {
    installStub();
    const addText = vi.fn();
    const { result } = renderHook(() => useLocalSpeech(addText));
    await waitFor(() => expect(result.current.availability).toBe("available"));
    act(() => result.current.start());
    act(() => Recognition.latest?.onerror?.({ error: "not-allowed" }));
    expect(result.current.recording).toBe(false);
    expect(addText).not.toHaveBeenCalled();
  });
  it("detaches transcript callbacks and releases the microphone on leaving a lesson", async () => {
    installStub();
    const { result, unmount } = renderHook(() => useLocalSpeech(vi.fn()));
    await waitFor(() => expect(result.current.availability).toBe("available"));
    act(() => result.current.start());
    const recognition = Recognition.latest;
    unmount();
    expect(recognition?.onresult).toBeNull();
    expect(recognition?.abort).toHaveBeenCalledTimes(1);
  });
});
