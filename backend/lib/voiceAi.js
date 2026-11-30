const WISPR_FLOW_API_URL = 'https://platform-api.wisprflow.ai/api/v1/dash/api';
const WISPR_FLOW_WARMUP_URL =
  'https://platform-api.wisprflow.ai/api/v1/dash/warmup_dash';

export async function warmupWisprFlow(wisprApiKey) {
  if (!wisprApiKey) return;
  try {
    await fetch(WISPR_FLOW_WARMUP_URL, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
      headers: { Authorization: `Bearer ${wisprApiKey}` },
    });
  } catch {
    // non-blocking warmup
  }
}

function buildWisprDictionaryContext(products, customers) {
  const terms = new Set(['KhataBol', 'udhaar', 'baki', 'jama', 'advance', 'Rupees']);
  for (const p of products) {
    terms.add(p.name);
    for (const alias of p.aliases ?? []) {
      if (alias) terms.add(alias);
    }
  }
  for (const c of customers) {
    terms.add(c.name);
    if (c.tag_or_location) {
      terms.add(c.tag_or_location);
      terms.add(`${c.name} ${c.tag_or_location}`);
    }
  }
  return Array.from(terms).slice(0, 150);
}

export async function transcribeWithWisprFlow(
  audioBuffer,
  wisprApiKey,
  products,
  customers,
  language = 'auto'
) {
  const payload = {
    audio: audioBuffer.toString('base64'),
    context: {
      app: { type: 'ai', name: 'KhataBol' },
      dictionary_context: buildWisprDictionaryContext(products, customers),
    },
  };
  if (language && language !== 'auto') {
    payload.language = [language];
  }

  const resp = await fetch(WISPR_FLOW_API_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${wisprApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    throw new Error(`Wispr Flow error (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  return {
    text: (data.text ?? '').trim(),
    detectedLanguage: data.detected_language,
  };
}

export async function transcribeWithGroq(
  audioBuffer,
  filename,
  mimeType,
  groqApiKey,
  products,
  customers,
  language = 'auto'
) {
  const productNames = products.map((p) => p.name).slice(0, 20).join(', ');
  const customerNames = customers
    .map((c) => (c.tag_or_location ? `${c.name} ${c.tag_or_location}` : c.name))
    .slice(0, 20)
    .join(', ');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), filename);
  form.append('model', 'whisper-large-v3');
  form.append('response_format', 'verbose_json');
  if (language && language !== 'auto') form.append('language', language);

  if (language === 'bn') {
    form.append('prompt', `দোকানের হিসাব, বাকি, নগদ, জমা, টাকা, কেজি। ${productNames}, ${customerNames}`);
  } else if (language === 'hi') {
    form.append('prompt', `दुकान का खाता, उधार, जमा, नकद, रुपये, किलो। ${productNames}, ${customerNames}`);
  } else if (language === 'en') {
    form.append('prompt', `Products: ${productNames}. Customers: ${customerNames}. Currency: Rupees.`);
  }

  const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${groqApiKey}` },
    body: form,
  });

  if (!resp.ok) {
    throw new Error(`Groq Whisper error (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  return { text: (data.text ?? '').trim(), detectedLanguage: data.language };
}

function buildIntentSystemPrompt(products, customers) {
  const today = new Date().toISOString().slice(0, 10);
  const productList = products.map((p) => ({
    id: p.id,
    name: p.name,
    aliases: p.aliases,
    unit: p.unit,
    default_price: p.default_price,
    stock_quantity: p.stock_quantity,
  }));
  const customerList = customers.map((c) => ({
    id: c.id,
    code: c.customer_code,
    name: c.name,
    tag_or_location: c.tag_or_location,
    signed_balance: c.signed_balance,
  }));

  return `You are KhataBol's voice command parser for an Indian retail shopkeeper.
Today's date is ${today}.
Input transcripts may be in Indian English, Hindi (हिन्दी), Bengali (বাংলা), Hinglish, or Banglish with ASR phonetic quirks or Indic numerals (০-৯ / ०-९).

LIVE PRODUCTS:
${JSON.stringify(productList)}

LIVE CUSTOMERS:
${JSON.stringify(customerList)}

Return ONLY valid JSON matching this schema:
{
  "intent": "CREATE_ORDER" | "ADVANCE_DEPOSIT" | "CREDIT_SETTLEMENT" | "RESTOCK" | "QUERY_STOCK" | "QUERY_CUSTOMER" | "UNKNOWN",
  "customer_name": string | null,
  "customer_tag": string | null,
  "payment_mode": "PAID" | "CREDIT" | "PARTIAL" | null,
  "amount_paid_now": number | null,
  "deposit_amount": number | null,
  "due_date": "YYYY-MM-DD" | null,
  "query_product_name": string | null,
  "items": [
    {
      "product_id": string | null,
      "product_name": string,
      "quantity": number,
      "line_total": number | null,
      "unit_price": number | null
    }
  ]
}

Rules:
1. Fuzzy-match spoken product & customer names across English, Bengali, Banglish, Hindi, and Hinglish against LIVE PRODUCTS/aliases and LIVE CUSTOMERS. Set product_id when confident.
2. If the speaker says "Ram" / "রাম" / "राम" WITHOUT a tag/location, set customer_name="Ram" and customer_tag=null so disambiguation triggers. If they say "Ram Sharma" or "Station Road wale Ram", set customer_name="Ram" and customer_tag="Sharma" or "Station Road".
3. Bengali/Hindi credit words ("বাকি / ধার / উধার / udhaar / baki") -> payment_mode="CREDIT". Cash/paid ("নগদ / দিয়ে দিয়েছে / paid") -> payment_mode="PAID". Deposit ("অ্যাডভান্স জমা / advance jama") -> ADVANCE_DEPOSIT.
4. For "2 units of XYZ for ₹10,000", line_total is 10000. For "20 pieces of XYZ at ₹5,000 each", unit_price is 5000.
5. Parse spoken dates like "December 15" or "১৫ ডিসেম্বর" into YYYY-MM-DD.`;
}

function normalizeParsedPayload(parsed, transcript) {
  return {
    intent: parsed.intent ?? 'UNKNOWN',
    customer_name: parsed.customer_name ?? null,
    customer_tag: parsed.customer_tag ?? null,
    payment_mode: parsed.payment_mode ?? null,
    amount_paid_now: parsed.amount_paid_now ?? null,
    deposit_amount: parsed.deposit_amount ?? null,
    due_date: parsed.due_date ?? null,
    query_product_name: parsed.query_product_name ?? null,
    items: Array.isArray(parsed.items) ? parsed.items : [],
    raw_transcript: transcript,
  };
}

export async function parseIntentWithGroq(transcript, products, customers, groqKey) {
  const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildIntentSystemPrompt(products, customers) },
        { role: 'user', content: `Transcript: "${transcript}"` },
      ],
    }),
  });
  if (!resp.ok) {
    throw new Error(`Groq LLM error (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
  return normalizeParsedPayload(parsed, transcript);
}

export async function parseIntentWithGemini(transcript, products, customers, geminiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(geminiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(4500),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildIntentSystemPrompt(products, customers) }] },
      contents: [{ role: 'user', parts: [{ text: `Transcript: "${transcript}"` }] }],
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
    }),
  });
  if (!resp.ok) {
    throw new Error(`Gemini error (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}');
  return normalizeParsedPayload(parsed, transcript);
}
