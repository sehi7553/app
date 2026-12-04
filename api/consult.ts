import type { VercelRequest, VercelResponse } from '@vercel/node';
import { askConsult, normalizeGeminiKey } from '../server/consult';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, reason: 'upstream', message: '상담 요청 형식이 아니에요.' });
    return;
  }

  const header = req.headers['x-gemini-key'];
  const fromHeader = Array.isArray(header) ? header[0] : header;
  const key = normalizeGeminiKey(fromHeader || process.env.GEMINI_API_KEY);

  const payload = (req.body ?? {}) as { question?: unknown; context?: unknown; history?: unknown };
  const question = typeof payload.question === 'string' ? payload.question : '';
  const context = typeof payload.context === 'string' ? payload.context : '';
  const history = Array.isArray(payload.history) ? payload.history : [];

  const result = await askConsult({ question, context, history, key });
  res.status(result.status).json(result.body);
}
