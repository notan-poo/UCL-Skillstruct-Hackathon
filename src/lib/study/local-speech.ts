export type SpeechAvailability = "available" | "downloadable" | "downloading" | "unavailable";
type SpeechOptions = { langs: string[]; processLocally: true };
export interface LocalRecognition {
  processLocally: boolean;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export interface LocalRecognitionConstructor {
  new (): LocalRecognition;
  available?: (options: SpeechOptions) => Promise<SpeechAvailability>;
  install?: (options: SpeechOptions) => Promise<boolean>;
}
declare global {
  interface Window {
    SpeechRecognition?: LocalRecognitionConstructor;
    webkitSpeechRecognition?: LocalRecognitionConstructor;
  }
}
export const LOCAL_SPEECH_OPTIONS: SpeechOptions = { langs: ["en-GB"], processLocally: true };
export async function localSpeechAvailability(
  Recognition: LocalRecognitionConstructor | undefined,
): Promise<SpeechAvailability> {
  if (!Recognition?.available || !("processLocally" in Recognition.prototype)) return "unavailable";
  try {
    return await Recognition.available(LOCAL_SPEECH_OPTIONS);
  } catch {
    return "unavailable";
  }
}
export function createLocalRecognition(Recognition: LocalRecognitionConstructor) {
  if (!("processLocally" in Recognition.prototype))
    throw new Error("On-device speech is unavailable.");
  const recognition = new Recognition();
  recognition.processLocally = true;
  recognition.lang = "en-GB";
  recognition.continuous = true;
  recognition.interimResults = true;
  return recognition;
}
