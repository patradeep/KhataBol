import { useEffect, useRef, useState } from 'react';
import {
  FileDown,
  Keyboard,
  Loader2,
  MessageCircle,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { warmupVoiceSession } from '../lib/api.js';
import { convertAudioBlobTo16kWav } from '../lib/audioWav.js';
import { buildWhatsAppShareUrl, generateInvoicePdf } from '../lib/pdfGenerator.js';

const LANGUAGE_OPTIONS = [
  { id: 'auto', label: 'Auto', bcp47: 'en-IN' },
  { id: 'bn', label: 'বাংলা', bcp47: 'bn-IN' },
  { id: 'hi', label: 'हिन्दी', bcp47: 'hi-IN' },
  { id: 'en', label: 'English', bcp47: 'en-IN' },
];

const SAMPLE_COMMANDS = [
  'Ram Sharma bought 2 units of XYZ for ₹10,000, 3 units of ABC for ₹5,000, and 1 unit of Y for ₹1,000 on credit due December 15',
  'রাম শর্মা ২ কেজি বাসমতী চাল বাকি নিয়েছে',
  'Ram bought 2 units of XYZ on credit',
  'Suresh deposited ₹5,000 advance',
  'Ram Sharma paid ₹10,000',
  'Add 20 pieces of XYZ at ₹5,000 each',
  'How much XYZ is left?',
];

export function VoiceDock({
  processing,
  transcript,
  spokenReply,
  sttProvider,
  statusTone,
  lastOrder,
  lastOrderCustomer,
  onSubmitAudio,
  onSubmitText,
  onUndoLast,
}) {
  const [recording, setRecording] = useState(false);
  const [showTextBar, setShowTextBar] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [muted, setMuted] = useState(false);
  const [livePreview, setLivePreview] = useState('');
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem('khatabol_voice_lang');
      if (saved === 'auto' || saved === 'en' || saved === 'hi' || saved === 'bn') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'auto';
  });

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const speechRecRef = useRef(null);
  const chunksRef = useRef([]);
  const lastSpokenReplyRef = useRef('');
  const activeLanguageRef = useRef(language);

  useEffect(() => {
    activeLanguageRef.current = language;
    try {
      localStorage.setItem('khatabol_voice_lang', language);
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    if (!spokenReply || muted || spokenReply === lastSpokenReplyRef.current) return;
    lastSpokenReplyRef.current = spokenReply;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenReply);
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix =
        language === 'bn' ? 'bn' : language === 'hi' ? 'hi' : 'en-IN';
      const preferredVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix.toLowerCase())) ??
        voices.find((v) => v.lang === 'en-IN') ??
        voices.find((v) => v.lang.startsWith('en'));
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.lang = preferredVoice?.lang ?? 'en-IN';
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis errors
    }
  }, [spokenReply, muted, language]);

  useEffect(() => () => cleanupAudioResources(), []);

  function cleanupAudioResources() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }

  async function startRecording() {
    if (processing) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setShowTextBar(true);
      return;
    }

    warmupVoiceSession();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      setLivePreview('');

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const blobType = recorder.mimeType || 'audio/webm';
        const rawBlob = new Blob(chunksRef.current, { type: blobType });
        const selectedLang = activeLanguageRef.current;
        cleanupAudioResources();
        setLivePreview('');

        if (rawBlob.size > 0) {
          const wavBlob = await convertAudioBlobTo16kWav(rawBlob);
          await onSubmitAudio(wavBlob, selectedLang);
        }
      };

      const SpeechRecCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor();
          rec.lang =
            LANGUAGE_OPTIONS.find((opt) => opt.id === language)?.bcp47 ?? 'en-IN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let full = '';
            for (let i = 0; i < event.results.length; i++) {
              full += event.results[i][0].transcript + ' ';
            }
            setLivePreview(full.trim());
          };
          rec.onerror = () => {};
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // ignore
        }
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);
        let heardSpeech = false;
        let silenceStart = Date.now();
        const startedAt = Date.now();

        const checkAudioLevel = () => {
          if (
            !mediaRecorderRef.current ||
            mediaRecorderRef.current.state !== 'recording'
          ) {
            return;
          }
          analyser.getByteTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSquares += norm * norm;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          const now = Date.now();

          if (rms > 0.028) {
            heardSpeech = true;
            silenceStart = now;
          } else if (heardSpeech && now - silenceStart > 1900) {
            stopRecording();
            return;
          } else if (now - startedAt > 25000) {
            stopRecording();
            return;
          }

          rafRef.current = requestAnimationFrame(checkAudioLevel);
        };
        rafRef.current = requestAnimationFrame(checkAudioLevel);
      }

      recorder.start(250);
      setRecording(true);
    } catch {
      cleanupAudioResources();
      setRecording(false);
      setShowTextBar(true);
    }
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    const cmd = textInput.trim();
    if (!cmd || processing) return;
    setTextInput('');
    await onSubmitText(cmd, language);
  }

  const whatsappUrl = lastOrder
    ? buildWhatsAppShareUrl(lastOrder, lastOrderCustomer)
    : null;

  const toneClasses =
    statusTone === 'success'
      ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950'
      : statusTone === 'warning'
        ? 'border-amber-200 bg-amber-50/95 text-amber-950'
        : statusTone === 'error'
          ? 'border-red-200 bg-red-50/95 text-red-950'
          : 'border-slate-200 bg-white/95 text-slate-800';

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md px-3 pb-safe">
      <div className="rounded-t-3xl border border-b-0 border-slate-200 bg-white/95 p-3 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={recording || processing}
                onClick={() => setLanguage(opt.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                  language === opt.id
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 ring-1 ring-teal-200">
            <Sparkles className="h-3 w-3 text-teal-600" />
            <span>
              {sttProvider === 'groq-whisper' ? 'Whisper Fallback' : 'Wispr Flow'}
            </span>
          </span>
        </div>

        <div className={`rounded-2xl border px-3 py-2.5 text-xs transition ${toneClasses}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {recording ? (
                <div className="flex items-center gap-2 font-bold text-red-600">
                  <span className="h-2 w-2 animate-ping rounded-full bg-red-600" />
                  <span>
                    {livePreview
                      ? `Listening: "${livePreview}"`
                      : 'Listening... Speak in বাংলা, हिन्दी, or English'}
                  </span>
                </div>
              ) : processing ? (
                <div className="flex items-center gap-2 font-semibold text-teal-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Transcribing with Wispr Flow...</span>
                </div>
              ) : (
                <>
                  {transcript && (
                    <p className="truncate text-[11px] opacity-75">
                      Heard: &ldquo;{transcript}&rdquo;
                    </p>
                  )}
                  <p className="mt-0.5 text-xs font-semibold leading-snug">
                    {spokenReply ||
                      'Tap the mic and speak in বাংলা, हिन्दी, or English.'}
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setMuted((m) => !m);
              }}
              title={muted ? 'Unmute voice reply' : 'Mute voice reply'}
              className="shrink-0 rounded-lg p-1.5 opacity-70 hover:bg-black/5 hover:opacity-100"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {lastOrder && !recording && !processing && (
            <div className="mt-2 flex items-center gap-2 border-t border-black/10 pt-2">
              <button
                type="button"
                onClick={() => generateInvoicePdf(lastOrder, lastOrderCustomer)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 shadow-xs ring-1 ring-slate-200 active:scale-95"
              >
                <FileDown className="h-3.5 w-3.5 text-teal-700" />
                <span>Download PDF</span>
              </button>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs active:scale-95"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Send on WhatsApp</span>
                </a>
              )}
            </div>
          )}
        </div>

        {showTextBar && (
          <div className="mt-2.5 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {SAMPLE_COMMANDS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setTextInput(sample)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-teal-50 hover:text-teal-800"
                >
                  {sample.length > 34 ? sample.slice(0, 34) + '…' : sample}
                </button>
              ))}
            </div>
            <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type command in বাংলা, हिन्दी, or English..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={processing || !textInput.trim()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-3 px-2">
          <button
            type="button"
            disabled={processing || recording}
            onClick={() => void onUndoLast()}
            className="flex min-h-[48px] min-w-[76px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700 active:scale-95 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4 text-slate-600" />
            <span className="mt-0.5 text-[11px] font-bold">Undo Last</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={() => (recording ? stopRecording() : void startRecording())}
            aria-label={recording ? 'Stop recording' : 'Tap to speak'}
            className={`flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-50 ${
              recording
                ? 'mic-pulse bg-red-600'
                : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {processing ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : recording ? (
              <Square className="h-6 w-6 fill-white" />
            ) : (
              <Mic className="h-7 w-7" />
            )}
            <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              {recording ? 'Stop' : 'Speak'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowTextBar((s) => !s)}
            className={`flex min-h-[48px] min-w-[76px] flex-col items-center justify-center rounded-2xl border px-3 py-1.5 active:scale-95 ${
              showTextBar
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            <span className="mt-0.5 text-[11px] font-bold">Type</span>
          </button>
        </div>
      </div>
    </div>
  );
}
