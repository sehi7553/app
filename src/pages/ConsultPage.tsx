import { Fragment, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DISCLAIMER } from '../data/nutrients';
import { EmphasizedText } from '../components/EmphasizedText';
import {
  blockedReply,
  consultSearchLinks,
  pickConsultHighlights,
  reply,
  squeakLines,
  stackBrief,
  stripMedicalBoilerplate,
  withSqueak,
} from '../lib/consult';
import { useApp } from '../state/AppState';

const GEMINI_KEY = 'nutri.consult.geminikey';

const sentDrafts = new Set<string>();

const CHIPS = [
  '내 고민에 맞춰 봐줘',
  '부족한 영양분이 뭐야?',
  '과다한 성분이 있어?',
  '같이 먹으면 안 되는 조합은?',
  '오늘 뭐가 남았어?',
  '내 조합 점수 알려줘',
];

export function ConsultPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as { draft?: string; nonce?: number } | null) ?? null;
  const draft = routeState?.draft;
  const token = draft && routeState?.nonce ? `${routeState.nonce}:${draft}` : '';
  const app = useApp();
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState('');
  const [keyDraft, setKeyDraft] = useState(() => localStorage.getItem(GEMINI_KEY) ?? '');
  const endRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<(value: string) => void>(() => {});
  const busy = useRef(false);

  const contextFor = () => {
    const who = app.profile.name.trim() ? `${app.profile.name.trim()}님 조합` : '지금 조합';
    const remainingNames = app.activeEntries
      .filter((entry) => !app.isTaken(entry.id))
      .map((entry) => app.getProduct(entry.productId)?.name ?? '영양제');
    return {
      entries: app.activeEntries,
      products: app.products,
      sex: app.profile.sex,
      conditions: app.profile.conditions,
      concerns: app.profile.concerns,
      report: app.report,
      dateLabel: app.isToday ? '오늘' : slotDate(app.selectedDate),
      remainingNames,
      taken: app.takenIds.length,
      total: app.activeEntries.length,
      who,
    };
  };

  const ask = (value: string) => {
    const question = value.trim();
    if (!question || busy.current) return;
    const blocked = blockedReply(question, app.products);
    if (blocked) {
      app.addExchange(question, blocked);
      return;
    }
    const ctx = contextFor();
    const links = consultSearchLinks(question, ctx);
    busy.current = true;
    setTyping(true);
    void (async () => {
      try {
        const stored = localStorage.getItem(GEMINI_KEY) ?? '';
        const response = await fetch('/api/consult', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(stored ? { 'X-Gemini-Key': stored } : {}),
          },
          body: JSON.stringify({
            question,
            context: stackBrief(ctx),
            history: app.messages.slice(-6).map((message) => ({ role: message.role, text: message.text })),
          }),
        });
        const body = (await response.json()) as { ok?: boolean; answer?: string; reason?: string; message?: string };
        if (body.reason === 'key') {
          setNeedsKey(true);
          setKeyMessage(body.message || '');
        } else if (body.ok) setNeedsKey(false);
        const rawAnswer = body.ok && body.answer ? body.answer : reply(question, ctx);
        const answer = withSqueak(stripMedicalBoilerplate(rawAnswer));
        app.addExchange(question, answer, links);
      } catch {
        app.addExchange(question, withSqueak(stripMedicalBoilerplate(reply(question, ctx))), links);
      } finally {
        busy.current = false;
        setTyping(false);
      }
    })();
  };
  askRef.current = ask;

  useEffect(() => {
    if (!draft || !token) return;
    const timer = window.setTimeout(() => {
      if (sentDrafts.has(token)) return;
      sentDrafts.add(token);
      askRef.current(draft);
      navigate('/consult', { replace: true, state: null });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [draft, token, navigate]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [app.messages, typing]);

  return (
    <div className="page chat-page">
      <header className="topbar">
        <span className="spacer" />
        <div className="titles">
          <h1>AI 상담</h1>
          <p className="muted">뭐든 물어보세요.</p>
        </div>
        <button
          type="button"
          className="text-btn"
          disabled={typing || app.messages.length <= 1}
          onClick={() => app.clearMessages()}
        >
          기록 지우기
        </button>
      </header>
      {needsKey && (
        <div className="key-box">
          <p>
            {keyMessage || 'AI 답을 쓰려면 Google AI Studio에서 받은 무료 키가 필요해요. 키를 넣기 전에는 등록한 조합만 보고 짧게 답해요.'}
          </p>
          <label className="field">
            <span>Gemini 키</span>
            <input
              type="password"
              value={keyDraft}
              autoComplete="off"
              placeholder="AIza로 시작하는 키"
              onChange={(event) => setKeyDraft(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              const next = keyDraft.trim();
              if (next) localStorage.setItem(GEMINI_KEY, next);
              else localStorage.removeItem(GEMINI_KEY);
              setNeedsKey(false);
            }}
          >
            키 저장
          </button>
        </div>
      )}
      <div className="quick">
        {CHIPS.map((chip) => (
          <button key={chip} type="button" className="chip" onClick={() => ask(chip)}>
            {chip}
          </button>
        ))}
      </div>
      <div className="messages">
        {app.messages.map((message) =>
          message.role === 'user' ? (
            <div key={message.id} className="bubble user">
              {message.text}
            </div>
          ) : (
            <div key={message.id} className="msg-row">
              <img className="avatar" src="/consultant.jpg" alt="" />
              <div className="bot-stack">
                <div className="bubble bot">
                  {(() => {
                    const highlights = pickConsultHighlights(message.text, 4);
                    return squeakLines(message.text).map((line, index) => (
                      <Fragment key={`${message.id}-${index}`}>
                        {index > 0 ? <br /> : null}
                        <EmphasizedText text={line} phrases={highlights} />
                      </Fragment>
                    ));
                  })()}
                </div>
                {message.links && message.links.length > 0 && (
                  <div className="consult-links">
                    {message.links.map((link) => (
                      <button
                        key={`${message.id}-${link.query}`}
                        type="button"
                        className="text-btn"
                        onClick={() => navigate(`/search?q=${encodeURIComponent(link.query)}`)}
                      >
                        {link.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ),
        )}
        {typing && (
          <div className="msg-row">
            <img className="avatar" src="/consultant.jpg" alt="" />
            <div className="bubble bot">기록을 보고 있어요.찍🐭</div>
          </div>
        )}
        <p className="disclaimer">{DISCLAIMER}</p>
        <div ref={endRef} />
      </div>
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          const next = text;
          setText('');
          ask(next);
        }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="부족한 영양, 궁합, 오늘 체크"
          aria-label="상담 메시지"
        />
        <button type="submit" disabled={typing || text.trim().length === 0}>
          보내기
        </button>
        </form>
    </div>
  );
}

function slotDate(date: Date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}
