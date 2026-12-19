import { GoogleGenAI } from '@google/genai';
import { MODELS } from './config.js';

let client = null;
const getClient = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

/** Test seam. */
export function __setClient(stub) { client = stub; }

const TIMEOUT_MS = 120_000;

async function call(request) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await getClient().models.generateContent({
        ...request,
        config: { httpOptions: { timeout: TIMEOUT_MS }, ...request.config },
      });
    } catch (error) {
      lastError = error;
      const status = error?.status ?? error?.code;
      const retryable = typeof status === 'number' ? status >= 500 || status === 429 : /timeout|ECONNRESET|fetch failed/i.test(String(error?.message));
      if (!retryable) break;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  throw new Error(`Gemini call failed: ${String(lastError?.message ?? lastError).slice(0, 200)}`);
}

const textOf = (response) => response?.text ?? response?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';

/** Structured JSON out. Retries once on unparseable output. */
export async function json({ model, system, prompt, schema, temperature = 0.4, maxOutputTokens = 24576 }) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const response = await call({
      model,
      contents: prompt,
      config: { systemInstruction: system, responseMimeType: 'application/json', responseJsonSchema: schema, temperature, maxOutputTokens },
    });
    const raw = textOf(response).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { return JSON.parse(raw); } catch { if (attempt === 2) throw new Error('Gemini returned invalid JSON twice'); }
  }
}

/** Google Search grounded answer: the text and the pages it used. */
export async function research({ model = MODELS.RESEARCH, prompt }) {
  const response = await call({
    model,
    contents: prompt,
    config: { tools: [{ googleSearch: {} }], temperature: 0.2, maxOutputTokens: 4096 },
  });
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  return {
    text: textOf(response),
    uris: chunks.map((c) => c?.web?.uri).filter(Boolean),
  };
}

export async function embed(texts) {
  const response = await getClient().models.embedContent({
    model: MODELS.EMBEDDING,
    contents: texts,
    config: { taskType: 'SEMANTIC_SIMILARITY', outputDimensionality: 768 },
  });
  return response.embeddings.map((e) => e.values);
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i += 1) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}
