import type { VercelRequest, VercelResponse } from '@vercel/node';
import { normalizeFoodsafetyKey, searchOfficialProducts } from '../server/hf';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, reason: 'upstream', message: '검색 요청 형식이 아니에요.' });
    return;
  }

  const header = req.headers['x-foodsafety-key'];
  const fromHeader = Array.isArray(header) ? header[0] : header;
  const key = normalizeFoodsafetyKey(fromHeader || process.env.FOODSAFETY_API_KEY);
  const q = typeof req.query.q === 'string' ? req.query.q : Array.isArray(req.query.q) ? String(req.query.q[0] ?? '') : '';
  const pageRaw = typeof req.query.page === 'string' ? req.query.page : Array.isArray(req.query.page) ? String(req.query.page[0] ?? '1') : '1';

  const result = await searchOfficialProducts({ q, page: Number(pageRaw) || 1, key });
  res.status(result.status).json(result.body);
}
