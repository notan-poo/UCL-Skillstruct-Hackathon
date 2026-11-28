import { useEffect, useRef, useState } from "react";
import {
  createLocalRecognition,
  localSpeechAvailability,
  LOCAL_SPEECH_OPTIONS,
  type LocalRecognition,
  type LocalRecognitionConstructor,
  type SpeechAvailability,
} from "@/lib/study/local-speech";

export function useLocalSpeech(onTranscript: (text: string) => void) {
  const [availability, setAvailability] = useState<SpeechAvailability>("unavailable");
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [installing, setInstalling] = useState(false);
  const constructor = useRef<LocalRecognitionConstructor | undefined>(undefined);
  const active = useRef<LocalRecognition | null>(null);
  const callback = useRef(onTranscript);
  useEffect(() => {
    callback.current = onTranscript;
  }, [onTranscript]);
  useEffect(() => {
    let disposed = false;
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    constructor.current = Recognition;
    void localSpeechAvailability(Recognition).then((value) => {
      if (!disposed) setAvailability(value);
    });
    return () => {
      disposed = true;
      if (active.current) {
        active.current.onresult = null;
        active.current.onerror = null;
        active.current.onend = null;
        active.current.abort();
      }
    };
  }, []);
  async function install() {
    const Recognition = constructor.current;
    if (!Recognition?.install || installing) return;
    setInstalling(true);
    setError("");
    try {
      const installed = await Recognition.install(LOCAL_SPEECH_OPTIONS);
      setAvailability(await localSpeechAvailability(Recognition));
      if (!installed)
        setError("The English speech download did not complete. You can keep typing.");
    } catch {
      setError("The English speech download is unavailable here. You can keep typing.");
    } finally {
      setInstalling(false);
    }
  }
  function start() {
    const Recognition = constructor.current;
    if (!Recognition || availability !== "available" || active.current) return;
    setError("");
    setInterim("");
    try {
      const recognition = createLocalRecognition(Recognition);
      recognition.onresult = (event) => {
        let draft = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? "";
          if (result?.isFinal) callback.current(text);
          else draft += text;
        }
        setInterim(draft);
      };
      recognition.onerror = (event) => {
        setError(
          event.error === "not-allowed"
            ? "Microphone permission was declined. You can keep typing."
            : "On-device speech stopped. Your written explanation is still here.",
        );
        setRecording(false);
      };
      recognition.onend = () => {
        active.current = null;
        setRecording(false);
        setInterim("");
      };
      active.current = recognition;
      recognition.start();
      setRecording(true);
    } catch {
      active.current = null;
      setRecording(false);
      setError("On-device speech could not start. You can keep typing.");
    }
  }
  function stop() {
    active.current?.stop();
  }
  return { availability, recording, interim, error, installing, install, start, stop };
}
