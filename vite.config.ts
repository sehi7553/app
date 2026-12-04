import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { askConsult, normalizeGeminiKey } from './server/consult';
import { normalizeFoodsafetyKey, searchOfficialProducts } from './server/hf';

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function headerValue(req: IncomingMessage, name: string) {
  const header = req.headers[name];
  return Array.isArray(header) ? header[0] : header;
}

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 20000) {
        reject(new Error('too-large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function consultApi(envKey: string): Plugin {
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const url = new URL(req.url ?? '', 'http://127.0.0.1');
    if (url.pathname !== '/api/consult') {
      next();
      return;
    }
    if (req.method !== 'POST') {
      send(res, 405, { ok: false, reason: 'upstream', message: '상담 요청 형식이 아니에요.' });
      return;
    }

    let payload: { question?: unknown; context?: unknown; history?: unknown };
    try {
      payload = JSON.parse(await readBody(req)) as typeof payload;
    } catch {
      send(res, 400, { ok: false, reason: 'upstream', message: '상담 내용을 읽지 못했어요.' });
      return;
    }

    const key = normalizeGeminiKey(headerValue(req, 'x-gemini-key') || envKey);
    const result = await askConsult({
      question: typeof payload.question === 'string' ? payload.question : '',
      context: typeof payload.context === 'string' ? payload.context : '',
      history: Array.isArray(payload.history) ? payload.history : [],
      key,
    });
    send(res, result.status, result.body);
  };
  return {
    name: 'consult-ai',
    configureServer(server) {
      server.middlewares.use(handle);
    },
  };
}

function officialApi(envKey: string): Plugin {
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const url = new URL(req.url ?? '', 'http://127.0.0.1');
    if (url.pathname !== '/api/hf') {
      next();
      return;
    }
    const key = normalizeFoodsafetyKey(headerValue(req, 'x-foodsafety-key') || envKey);
    const result = await searchOfficialProducts({
      q: url.searchParams.get('q') ?? '',
      page: Number(url.searchParams.get('page') || '1') || 1,
      key,
    });
    send(res, result.status, result.body);
  };
  return {
    name: 'official-hf',
    configureServer(server) {
      server.middlewares.use(handle);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), consultApi(env.GEMINI_API_KEY ?? ''), officialApi(env.FOODSAFETY_API_KEY ?? '')],
    server: { host: '127.0.0.1', port: 5173 },
  };
});
