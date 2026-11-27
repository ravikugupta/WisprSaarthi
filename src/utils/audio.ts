// Web Audio noise-shielded microphone capture + Gemini TTS audio player

export interface ActiveRecorder {
  stop: () => Promise<{
    base64: string;
    mimeType: string;
    audioDataUrl: string;
    durationSeconds: number;
  }>;
  cancel: () => void;
}

export async function startNoiseFilteredRecording(options: {
  noiseShield: boolean;
  onVolumeLevel: (level: number) => void;
  onLiveTranscript?: (interimText: string) => void;
}): Promise<ActiveRecorder> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error(
      "Microphone access is not supported in this browser. You can use the quick spoken phrase buttons below."
    );
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: options.noiseShield,
      autoGainControl: true,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const audioCtx = new AudioCtx();
  const source = audioCtx.createMediaStreamSource(stream);

  // High-pass filter cuts ceiling fan hum, AC drone, and distant traffic rumble (<110Hz)
  const highPass = audioCtx.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = options.noiseShield ? 115 : 40;

  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;

  const dest = audioCtx.createMediaStreamDestination();
  source.connect(highPass);
  highPass.connect(analyser);
  highPass.connect(dest);

  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  let rafId = 0;
  let cancelled = false;

  const tick = () => {
    if (cancelled) return;
    analyser.getByteFrequencyData(dataArray);
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const avg = sum / dataArray.length / 255;
    options.onVolumeLevel(Math.min(1, avg * 2.4));
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  // Optional live caption preview via Web Speech API while recording
  let recognition: {
    stop: () => void;
    abort: () => void;
  } | null = null;

  const SpeechRecognitionCtor =
    (
      window as unknown as {
        SpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
      }
    ).SpeechRecognition ||
    (
      window as unknown as {
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
      }
    ).webkitSpeechRecognition;

  if (SpeechRecognitionCtor && options.onLiveTranscript) {
    try {
      const rec = new SpeechRecognitionCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-IN";
      rec.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || "";
          combined += " ";
        }
        options.onLiveTranscript?.(combined.trim());
      };
      rec.onerror = () => {
        // Ignore live preview errors; Gemini transcription is primary
      };
      rec.start();
      recognition = rec;
    } catch {
      recognition = null;
    }
  }

  const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : "audio/mp4";

  const recorder = new MediaRecorder(dest.stream, { mimeType: preferredMime });
  const chunks: Blob[] = [];
  const startedAt = Date.now();

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start(250);

  const cleanup = () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    options.onVolumeLevel(0);
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    }
    stream.getTracks().forEach((t) => t.stop());
    audioCtx.close().catch(() => {});
  };

  return {
    stop: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          const durationSeconds = Math.max(
            1,
            Math.round((Date.now() - startedAt) / 1000)
          );
          cleanup();
          try {
            const blob = new Blob(chunks, { type: preferredMime });
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = reader.result as string;
              const base64 = dataUrl.split(",")[1] || "";
              resolve({
                base64,
                mimeType: preferredMime.split(";")[0],
                audioDataUrl: dataUrl,
                durationSeconds,
              });
            };
            reader.onerror = () =>
              reject(new Error("Failed to read recorded audio."));
            reader.readAsDataURL(blob);
          } catch (err) {
            reject(err);
          }
        };
        if (recorder.state !== "inactive") {
          recorder.stop();
        } else {
          cleanup();
        }
      }),
    cancel: () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      cleanup();
    },
  };
}

let activeAudioEl: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = "";
    activeAudioEl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakWithSaarthi(params: {
  text: string;
  slowMode: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  stopSpeaking();
  params.onStart?.();

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: params.text,
        slowMode: params.slowMode,
      }),
    });

    if (!res.ok) {
      throw new Error("TTS API error");
    }

    const data = (await res.json()) as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!data.audioBase64) {
      throw new Error("No audio returned");
    }

    const audio = new Audio(
      `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
    );
    activeAudioEl = audio;
    audio.playbackRate = params.slowMode ? 0.9 : 1.0;

    await new Promise<void>((resolve) => {
      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        params.onEnd?.();
        resolve();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        params.onEnd?.();
        resolve();
      };
      audio.play().catch(() => {
        // Autoplay blocked or unsupported -> fallback to SpeechSynthesis
        fallbackSpeechSynthesis(params.text, params.slowMode, () => {
          params.onEnd?.();
          resolve();
        });
      });
    });
  } catch {
    await new Promise<void>((resolve) => {
      fallbackSpeechSynthesis(params.text, params.slowMode, () => {
        params.onEnd?.();
        resolve();
      });
    });
  }
}

function fallbackSpeechSynthesis(
  text: string,
  slowMode: boolean,
  done: () => void
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    done();
    return;
  }
  try {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-IN";
    utter.rate = slowMode ? 0.8 : 0.95;
    utter.onend = () => done();
    utter.onerror = () => done();
    window.speechSynthesis.speak(utter);
  } catch {
    done();
  }
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs} sec`;
  return `${mins} min ${secs} sec`;
}
