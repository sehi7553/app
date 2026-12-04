import type { VercelRequest, VercelResponse } from '@vercel/node';

const CONSULT_SYSTEM = [
  '너는 안경을 쓴 생쥐 영양 상담사다. 다정하고 쉬운 말로 답한다.',
  '기본은 짧게, 요즘 고민·건강 상태가 있으면 6~8문장까지 성의 있게 이어서 말한다.',
  '컨텍스트의 "요즘 고민"과 "건강 상태", "고민·상태별 성분 현황"을 꼭 읽고, 등록 영양제의 부족/적정/과다 숫자와 연결해서 구체적으로 조언한다.',
  '전문 용어 대신 쉬운 말을 쓴다. 상한은 "너무 많은 선", 참고치는 "하루 기준"처럼 풀어 말한다.',
  '진단·처방·약 중단·어린이 용량은 말하지 않는다.',
  '매 답마다 "의사나 약사에게 물어보세요" 같은 안전 문구를 붙이지 않는다.',
  '사용자가 질병·임신·수유·처방약을 직접 물을 때만 한 문장으로 짧게 안내한다.',
  '등록된 조합에 있는 숫자만 사실로 쓰고, 없는 숫자는 만들지 않는다. 밥으로 먹은 양은 모른다.',
  '부족한 성분이 있으면 어떤 성분을 더 보면 좋은지 짧게 추천한다. 특정 브랜드·약 이름은 만들지 말고 성분 이름만 말한다.',
  '추천이 있으면 답 마지막에 "앱에서 그 성분으로 제품을 검색해 볼 수 있어요"처럼 한 문장만 덧붙인다.',
  '모든 문장은 마침표 바로 뒤에 "찍🐭"를 붙여 끝내고, 문장마다 줄바꿈한다.',
  '예: "비타민D가 조금 적어요.찍🐭\\n오메가3는 괜찮아요.찍🐭"',
].join(' ');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, reason: 'upstream', message: '상담 요청 형식이 아니에요.' });
      return;
    }

    const header = req.headers['x-gemini-key'];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    const key = String(fromHeader || process.env.GEMINI_API_KEY || '').trim();
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(key)) {
      res.status(200).json({ ok: false, reason: 'key', message: 'Gemini 키가 필요해요.' });
      return;
    }

    const payload = (req.body ?? {}) as { question?: unknown; context?: unknown; history?: unknown };
    const question = typeof payload.question === 'string' ? payload.question.trim().slice(0, 500) : '';
    const context = typeof payload.context === 'string' ? payload.context.trim().slice(0, 4000) : '';
    const history = Array.isArray(payload.history) ? payload.history.slice(-6) : [];
    if (!question) {
      res.status(400).json({ ok: false, reason: 'upstream', message: '질문을 입력해 주세요.' });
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

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: CONSULT_SYSTEM }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${prior ? `이전 대화:\n${prior}\n\n` : ''}등록된 조합:\n${context || '없음'}\n\n질문: ${question}`,
                },
              ],
            },
          ],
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
      res.status(200).json({
        ok: false,
        reason: 'key',
        message: '이 키는 Google에서 거절했어요. AI Studio에서 새 키를 만들어 주세요.',
      });
      return;
    }
    if (!response.ok || !answer) {
      res.status(200).json({ ok: false, reason: 'upstream', message: '상담 답을 받지 못했어요.' });
      return;
    }
    res.status(200).json({ ok: true, answer: answer.slice(0, 2000) });
  } catch (error) {
    console.error('consult api failed', error);
    res.status(200).json({ ok: false, reason: 'upstream', message: '상담 서버에 연결하지 못했어요.' });
  }
}
