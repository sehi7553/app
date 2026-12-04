import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function readKey(req: IncomingMessage, envKey: string) {
  const header = req.headers['x-foodsafety-key'];
  const fromHeader = Array.isArray(header) ? header[0] : header;
  const key = (fromHeader || envKey || '').trim();
  return /^[A-Za-z0-9-]{8,80}$/.test(key) ? key : '';
}

function flattenItems(items: unknown) {
  if (!items) return [];
  const list = Array.isArray(items) ? items : [items];
  return list.flatMap((entry) => {
    const item = (entry as { item?: unknown }).item ?? entry;
    return Array.isArray(item) ? item : [item];
  }) as Record<string, string | undefined>[];
}

function toOfficialRow(item: Record<string, string | undefined>) {
  return {
    PRDLST_REPORT_NO: item.STTEMNT_NO,
    PRDLST_NM: item.PRDUCT?.trim(),
    BSSH_NM: item.ENTRPS,
    PRIMARY_FNCLTY: item.MAIN_FNCTN,
    NTK_MTHD: item.SRV_USE,
    IFTKN_ATNT_MATR_CN: item.INTAKE_HINT1,
    STDR_STND: item.BASE_STANDARD,
    RAWMTRL_NM: item.MAIN_FNCTN,
    REGIST_DT: item.REGIST_DT,
    SUNGSANG: item.SUNGSANG,
    PRSRV_PD: item.PRSRV_PD,
    DISTB_PD: item.DISTB_PD,
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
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
    const header = req.headers['x-gemini-key'];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    const key = (fromHeader || envKey || '').trim();
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(key)) {
      send(res, 200, { ok: false, reason: 'key', message: 'Gemini 키가 필요해요.' });
      return;
    }
    let payload: { question?: unknown; context?: unknown; history?: unknown };
    try {
      payload = JSON.parse(await readBody(req)) as typeof payload;
    } catch {
      send(res, 400, { ok: false, reason: 'upstream', message: '상담 내용을 읽지 못했어요.' });
      return;
    }
    const question = typeof payload.question === 'string' ? payload.question.trim().slice(0, 500) : '';
    const context = typeof payload.context === 'string' ? payload.context.trim().slice(0, 4000) : '';
    const history = Array.isArray(payload.history) ? payload.history.slice(-6) : [];
    if (!question) {
      send(res, 400, { ok: false, reason: 'upstream', message: '질문을 입력해 주세요.' });
      return;
    }
    const prior = history
      .flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as { role?: unknown; text?: unknown };
        const text = typeof row.text === 'string' ? row.text.trim().slice(0, 800) : '';
        if (!text || (row.role !== 'user' && row.role !== 'assistant')) return [];
        return [`${row.role === 'assistant' ? '상담사' : '사용자'}: ${text}`];
      })
      .join('\n');
    const contents = [
      {
        role: 'user',
        parts: [
          {
            text: `${prior ? `이전 대화:\n${prior}\n\n` : ''}등록된 조합:\n${context || '없음'}\n\n질문: ${question}`,
          },
        ],
      },
    ];
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: '너는 안경을 쓴 생쥐 영양 상담사다. 다정하고 쉬운 말로 답한다. 기본은 짧게, 요즘 고민·건강 상태가 있으면 6~8문장까지 성의 있게 이어서 말한다. 컨텍스트의 "요즘 고민"과 "건강 상태", "고민·상태별 성분 현황"을 꼭 읽고, 등록 영양제의 부족/적정/과다 숫자와 연결해서 구체적으로 조언한다. 전문 용어 대신 쉬운 말을 쓴다. 상한은 "너무 많은 선", 참고치는 "하루 기준"처럼 풀어 말한다. 진단·처방·약 중단·어린이 용량은 말하지 않는다. 매 답마다 "의사나 약사에게 물어보세요" 같은 안전 문구를 붙이지 않는다. 사용자가 질병·임신·수유·처방약을 직접 물을 때만 한 문장으로 짧게 안내한다. 등록된 조합에 있는 숫자만 사실로 쓰고, 없는 숫자는 만들지 않는다. 밥으로 먹은 양은 모른다. 모든 문장은 마침표 바로 뒤에 "찍🐭"를 붙여 끝내고, 문장마다 줄바꿈한다. 예: "비타민D가 조금 적어요.찍🐭\\n오메가3는 괜찮아요.찍🐭"',
                },
              ],
            },
            contents,
            generationConfig: { temperature: 0.45, maxOutputTokens: 1100 },
          }),
        },
      );
      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        error?: { message?: string };
      };
      const answer = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
      const upstreamMessage = data.error?.message ?? '';
      if (/api key not valid|api key invalid|permission denied/i.test(upstreamMessage)) {
        send(res, 200, { ok: false, reason: 'key', message: '이 키는 Google에서 거절했어요. AI Studio에서 새 키를 만들어 주세요.' });
        return;
      }
      if (!response.ok || !answer) {
        send(res, 200, { ok: false, reason: 'upstream', message: '상담 답을 받지 못했어요.' });
        return;
      }
      send(res, 200, { ok: true, answer: answer.slice(0, 2000) });
    } catch {
      send(res, 200, { ok: false, reason: 'upstream', message: '상담 서버에 연결하지 못했어요.' });
    }
  };
  return {
    name: 'consult-ai',
    configureServer(server) {
      server.middlewares.use(handle);
    },
  };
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

function officialApi(envKey: string): Plugin {
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const url = new URL(req.url ?? '', 'http://127.0.0.1');
    if (url.pathname !== '/api/hf') {
      next();
      return;
    }
    const q = url.searchParams.get('q')?.trim().slice(0, 30) ?? '';
    const page = Math.min(500, Math.max(1, Number(url.searchParams.get('page') || '1') || 1));
    if (!/^[\w\u3131-\u318E\uAC00-\uD7A3 .+\-&()]{2,30}$/u.test(q)) {
      send(res, 400, { ok: false, reason: 'upstream', message: '제품명을 두 글자 이상 입력해 주세요.' });
      return;
    }
    const key = readKey(req, envKey);
    if (!key) {
      send(res, 200, {
        ok: false,
        reason: 'key',
        message: '공공데이터포털 인증키가 필요해요.',
      });
      return;
    }
    const endpoint = new URL('https://apis.data.go.kr/1471000/HtfsInfoService03/getHtfsItem01');
    endpoint.searchParams.set('serviceKey', key);
    endpoint.searchParams.set('pageNo', String(page));
    endpoint.searchParams.set('numOfRows', '8');
    endpoint.searchParams.set('type', 'json');
    endpoint.searchParams.set('Prduct', q);
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
      const data = (await response.json()) as {
        header?: { resultCode?: string; resultMsg?: string };
        body?: { totalCount?: number; items?: unknown };
      };
      const code = data.header?.resultCode ?? '';
      if (code === '30' || code === '31' || code === '32') {
        send(res, 200, { ok: false, reason: 'key', message: '인증키를 확인해 주세요.' });
        return;
      }
      if (!response.ok || (code !== '00' && code !== '03')) {
        send(res, 200, { ok: false, reason: 'upstream', message: '신고 정보를 가져오지 못했어요.' });
        return;
      }
      const rows = flattenItems(data.body?.items).map(toOfficialRow);
      send(res, 200, { ok: true, total: Number(data.body?.totalCount ?? rows.length), rows });
    } catch {
      send(res, 200, { ok: false, reason: 'upstream', message: '공공데이터포털 응답이 없어요. 잠시 뒤 다시 검색해 주세요.' });
    }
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
