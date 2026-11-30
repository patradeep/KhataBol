import { createMongoStore } from '../lib/mongoStore.js';
import {
  executeUndoLast,
  executeVoicePayload,
  normalizeIndicDigits,
  parseCommandHeuristic,
  previewVoicePayload,
} from '../lib/ledgerEngine.js';
import {
  parseIntentWithGemini,
  parseIntentWithGroq,
  transcribeWithGroq,
  transcribeWithWisprFlow,
  warmupWisprFlow,
} from '../lib/voiceAi.js';

const store = createMongoStore();

export async function warmupVoice(_req, res) {
  await warmupWisprFlow(process.env.WISPR_FLOW_API_KEY);
  res.json({ ok: true, wispr_configured: Boolean(process.env.WISPR_FLOW_API_KEY) });
}

export async function handleVoiceCommand(req, res) {
  try {
    const mode = req.body.mode === 'preview' ? 'preview' : 'commit';
    const language = ['en', 'hi', 'bn', 'auto'].includes(req.body.language)
      ? req.body.language
      : 'auto';

    let pendingPayload = req.body.pendingPayload ?? null;
    if (typeof pendingPayload === 'string') {
      pendingPayload = JSON.parse(pendingPayload);
    }

    if (pendingPayload) {
      const result =
        mode === 'preview'
          ? await previewVoicePayload(pendingPayload, store)
          : await executeVoicePayload(pendingPayload, store);
      return res.json(result);
    }

    const [products, customers] = await Promise.all([
      store.getProducts(),
      store.getCustomers(),
    ]);

    let transcript = String(req.body.textCommand || '').trim();
    let sttProvider = 'text';
    let detectedLanguage = language === 'auto' ? undefined : language;

    const wisprKey = process.env.WISPR_FLOW_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    // Step 1: Speech-to-Text (Wispr Flow primary, Groq Whisper fallback)
    if (req.file?.buffer?.length && !transcript) {
      if (wisprKey) {
        try {
          const wisprRes = await transcribeWithWisprFlow(
            req.file.buffer,
            wisprKey,
            products,
            customers,
            language
          );
          if (wisprRes.text) {
            transcript = wisprRes.text;
            sttProvider = 'wispr-flow';
            detectedLanguage = wisprRes.detectedLanguage ?? detectedLanguage;
          }
        } catch {
          // Fall back to Groq Whisper if Wispr Flow fails
        }
      }

      if (!transcript && groqKey) {
        const groqRes = await transcribeWithGroq(
          req.file.buffer,
          req.file.originalname || 'command.wav',
          req.file.mimetype || 'audio/wav',
          groqKey,
          products,
          customers,
          language
        );
        transcript = groqRes.text;
        sttProvider = 'groq-whisper';
        detectedLanguage = groqRes.detectedLanguage ?? detectedLanguage;
      }

      if (!transcript && !wisprKey && !groqKey) {
        return res.status(503).json({
          status: 'ERROR',
          transcript: '',
          spoken_reply:
            'Voice API key not set (WISPR_FLOW_API_KEY / GROQ_API_KEY). Use the Type box below or add a key to test live mic audio.',
          error_message: 'API key not set',
        });
      }
    }

    if (!transcript) {
      return res.status(400).json({
        status: 'ERROR',
        transcript: '',
        spoken_reply: 'I did not hear anything. Please tap Speak and try again.',
        error_message: 'Empty transcript',
      });
    }

    // Step 2: Structured Intent Extraction (Groq LLM -> Gemini -> Heuristic fallback)
    const normalizedTranscript = normalizeIndicDigits(transcript);

    let payload = null;
    if (groqKey) {
      try {
        payload = await parseIntentWithGroq(
          normalizedTranscript,
          products,
          customers,
          groqKey
        );
      } catch {
        payload = null;
      }
    }
    if (!payload && geminiKey) {
      try {
        payload = await parseIntentWithGemini(
          normalizedTranscript,
          products,
          customers,
          geminiKey
        );
      } catch {
        payload = null;
      }
    }
    if (!payload) {
      payload = parseCommandHeuristic(normalizedTranscript, products, customers);
    }

    payload.raw_transcript = transcript;

    // Step 3: Preview (verify before DB write) or Commit
    const result =
      mode === 'preview'
        ? await previewVoicePayload(payload, store)
        : await executeVoicePayload(payload, store);

    return res.json({
      ...result,
      stt_provider: sttProvider,
      language_hint: detectedLanguage,
    });
  } catch (err) {
    return res.status(500).json({
      status: 'ERROR',
      transcript: '',
      spoken_reply: 'Something went wrong processing your command. Please try again.',
      error_message: err.message,
    });
  }
}

export async function undoLast(_req, res) {
  try {
    const result = await executeUndoLast(store);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      success: false,
      spoken_reply: 'Could not undo the last entry.',
      error_message: err.message,
    });
  }
}
