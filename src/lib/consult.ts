import { CONDITION_MAP } from '../data/conditions';
import { CONCERN_MAP } from '../data/concerns';
import { NUTRIENT_MAP } from '../data/nutrients';
import type { ConcernId, ConditionId, ConsultLink, Entry, NutrientKey, Product, Sex } from '../types';
import { slotLabel } from '../types';
import { analyze, buildReport, gradeOf, type Report } from './analyze';
import { formatNum } from './format';
import { buildFocusGroups } from './profileFocus';

export interface ConsultContext {
  entries: Entry[];
  products: Product[];
  sex: Sex | null;
  conditions: ConditionId[];
  concerns: ConcernId[];
  report: Report;
  dateLabel: string;
  remainingNames: string[];
  taken: number;
  total: number;
  who: string;
}

function nutrientPhrase(product: Product, servings = 1) {
  const parts = (Object.entries(product.nutrients) as [NutrientKey, number][])
    .filter(([, value]) => value > 0)
    .map(([key, value]) => {
      const meta = NUTRIENT_MAP[key];
      return `${meta.name} ${formatNum(value * servings)}${meta.unit}`;
    });
  if (parts.length === 0) return '추적 중인 비타민·미네랄 수치는 없고, 기능 성분으로 기록된 제품이에요';
  return parts.join(', ');
}

function findMentioned(question: string, products: Product[]) {
  const q = question.toLowerCase().replace(/\s+/g, '');
  return products.filter((product) => {
    const name = product.name.toLowerCase().replace(/\s+/g, '');
    if (name.length >= 2 && q.includes(name)) return true;
    return product.aliases.some((alias) => {
      const text = alias.toLowerCase().replace(/\s+/g, '');
      return text.length >= 2 && q.includes(text);
    });
  });
}

export function withSqueak(text: string) {
  const sentences = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed) return [] as string[];
      return trimmed
        .split(/(?<=찍🐭)\s*|(?<=[.!?…。])(?!찍🐭)\s+/)
        .map((part) => {
          let sentence = part.trim();
          if (!sentence) return '';
          sentence = sentence.replace(/\s*찍(?:🐭)?\s*$/, '');
          sentence = sentence.replace(/\s*찍(?:🐭)?\s*([.!?…。]+)$/, '$1');
          if (!/[.!?…。]$/.test(sentence)) sentence = `${sentence}.`;
          return sentence;
        })
        .filter(Boolean);
    });

  // 문장마다 붙이면 읽기 힘들어서, 단락(2~3문장) 끝에만 찍🐭를 둡니다.
  const lines: string[] = [];
  for (let index = 0; index < sentences.length; index += 1) {
    const sentence = sentences[index];
    const endOfChunk = index === sentences.length - 1 || (index + 1) % 2 === 0;
    lines.push(endOfChunk ? sentence.replace(/([.!?…。])$/, '$1찍🐭') : sentence);
  }
  return lines.join('\n');
}

/** 답 끝에 습관적으로 붙는 의사·약사 안내 문장을 걷어냅니다. */
export function stripMedicalBoilerplate(text: string) {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      const plain = line.replace(/찍🐭/g, '').replace(/\s+/g, ' ').trim();
      if (/(의사|약사)/.test(plain) && /(확인|물어|여쭤|상담|상의)/.test(plain) && plain.length <= 90) {
        return false;
      }
      return true;
    })
    .map((line) =>
      line
        .replace(
          /\s*(?:혹시\s*)?(?:건강(?:에\s*대해)?\s*)?(?:더\s*)?(?:걱정|궁금)[^.!?\n]{0,40}(?:의사|약사)[^.!?\n]{0,40}(?:확인|물어|여쭤|상담|상의)[^.!?\n]*[.!?]?찍🐭?/g,
          '',
        )
        .replace(/\s*(?:의사|약사)(?:님)?(?:께|에게|한테)[^.!?\n]{0,40}(?:확인|물어|여쭤|상담|상의)[^.!?\n]*[.!?]?찍🐭?/g, '')
        .trim(),
    )
    .filter(Boolean)
    .join('\n');
}

export function squeakLines(text: string) {
  return withSqueak(stripMedicalBoilerplate(text))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** 상담 답에서 핵심 표현을 몇 개 고릅니다. */
export function pickConsultHighlights(text: string, max = 4): string[] {
  const cleaned = text.replace(/찍🐭/g, ' ');
  const found: { phrase: string; score: number; index: number }[] = [];

  const push = (phrase: string, score: number, index: number) => {
    const value = phrase.trim();
    if (value.length < 2 || value.length > 48) return;
    found.push({ phrase: value, score, index });
  };

  for (const match of cleaned.matchAll(/"([^"]{2,40})"/g)) {
    push(match[1], 45, match.index ?? 0);
  }

  for (const match of cleaned.matchAll(
    /([가-힣A-Za-z0-9]+)\s+\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?\s*(?:μg|ug|mg|억\s*CFU)?/gi,
  )) {
    push(match[0], 90, match.index ?? 0);
  }

  for (const match of cleaned.matchAll(
    /(비타민\s*[A-Z0-9가-힣]*|오메가\s*-?\s*3|마그네슘|칼슘|철분|아연|엽산|루테인|프로바이오틱스|비오틴)\s+\d+(?:\.\d+)?\s*(?:μg|ug|mg|억\s*CFU)/gi,
  )) {
    push(match[0], 75, match.index ?? 0);
  }

  for (const tip of [
    '2시간 이상',
    '같은 시간대',
    '시간을 나눠',
    '상한',
    '과다',
    '부족',
    '참고치보다 적',
    '참고치보다 많',
    '적정',
    '아침',
    '저녁',
    '식후',
    '식전',
  ]) {
    const index = cleaned.indexOf(tip);
    if (index >= 0) {
      const high = tip === '상한' || tip === '과다' || tip === '부족' || tip.includes('참고치');
      push(tip, high ? 65 : 55, index);
    }
  }

  found.sort((a, b) => b.score - a.score || a.index - b.index);
  const picked: string[] = [];
  for (const item of found) {
    if (picked.length >= max) break;
    if (picked.some((phrase) => phrase.includes(item.phrase) || item.phrase.includes(phrase))) continue;
    picked.push(item.phrase);
  }
  return picked;
}

function list(names: string[], empty: string) {
  if (names.length === 0) return empty;
  if (names.length <= 4) return names.join(', ');
  return `${names.slice(0, 4).join(', ')} 외 ${names.length - 4}개`;
}

function productAnswer(product: Product, ctx: ConsultContext) {
  const entry = ctx.entries.find((item) => item.productId === product.id);
  const phrase = nutrientPhrase(product, entry?.servings ?? 1);
  const lines = [`${product.name}을 보면, 한 번에 ${phrase} 정도예요.`];
  if (product.caution) lines.push(product.caution);

  if (!entry) {
    const fake: Entry = {
      id: 'sim',
      productId: product.id,
      slot: 'morning',
      servings: 1,
      startDate: '1970-01-01',
    };
    const next = analyze([...ctx.entries, fake], ctx.products, ctx.sex);
    const filled = ctx.report.low
      .filter((item) => !next.low.some((candidate) => candidate.key === item.key))
      .map((item) => item.name);
    const newHigh = next.high
      .filter((item) => !ctx.report.high.some((current) => current.key === item.key))
      .map((item) => item.name);
    const newCombo = next.combos.filter((item) => !ctx.report.combos.some((current) => current.id === item.id));
    lines.push('지금은 먹고 있는 목록에 없어요. 하나 더한다고 상상해 보면 이래요.');
    if (ctx.report.score != null && next.score != null) {
      lines.push(`점수는 ${ctx.report.score}점에서 ${next.score}점 쪽으로 움직여요.`);
    }
    lines.push(filled.length ? `${filled.join(', ')}는 하루 기준에 더 가까워져요.` : '하루 기준을 새로 채워 주는 정도는 크지 않아요.');
    if (newHigh.length) lines.push(`대신 ${newHigh.join(', ')}는 많아져요. 겹치는지 한번 봐 주세요.`);
    if (newCombo.length) lines.push(`같이 보면 좋은 점: ${newCombo.map((item) => item.title).join(', ')}. ${newCombo[0].detail}`);
    if (!newHigh.length && !newCombo.length) lines.push('이것 하나만 더해도 갑자기 너무 많아지거나, 시간을 꼭 나눠야 하는 짝은 안 생겨요.');
    return lines.join('\n');
  }

  lines.push(`지금 ${slotLabel(entry.slot)}에 ${formatServings(entry.servings)}번씩 먹도록 적혀 있어요.`);
  const related = ctx.report.combos.filter((combo) => combo.productIds.includes(product.id));
  if (related.length) lines.push(`이것 때문에 같이 볼 점이 있어요. ${related.map((combo) => combo.title).join(', ')}. ${related[0].detail}`);
  else lines.push('이 제품 때문에 시간을 꼭 나눠야 하는 짝은 지금 없어요.');
  const helping = ctx.report.ok.filter((item) => item.sources.some((source) => source.productId === product.id)).map((item) => item.name);
  if (helping.length) lines.push(`${helping.join(', ')} 하루 기준을 채우는 데 도움이 되고 있어요.`);
  return lines.join('\n');
}

function formatServings(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function withoutCatalogNames(question: string, products: Product[]) {
  let text = question;
  const names = products.flatMap((product) => [product.name, ...product.aliases]).sort((a, b) => b.length - a.length);
  for (const name of names) {
    if (name.trim().length < 2) continue;
    text = text.replaceAll(name, ' ');
    text = text.replaceAll(name.toLowerCase(), ' ');
  }
  return text;
}

export function blockedReply(question: string, products: Product[]) {
  const raw = question.trim();
  if (!raw) return withSqueak('궁금한 영양제, 부족한 것, 많은 것, 같이 먹으면 신경 쓸 짝을 편하게 물어봐 주세요.');
  const safetyText = withoutCatalogNames(raw, products);
  if (/어린이|유아|영아|소아|청소년|우리\s*아이|아이들|아이용|아이에게|아이가|아이는|아이도/.test(safetyText)) {
    return withSqueak('여기 기준은 어른용이에요. 아이 영양제는 양이 다르니까 소아과나 약사님께 물어봐 주세요.');
  }
  if (/암|임신|수유|태아|처방|약을끊|약을 끊|진단|질환|병원|항암|신장|투석/.test(safetyText.replace(/\s+/g, ''))) {
    return withSqueak('아픈 상태, 임신, 수유, 처방약은 제가 대신 판단할 수 없어요. 의사나 약사님께 확인해 주세요. 등록한 영양제 비교는 계속 도와드릴게요.');
  }
  return null;
}

export function stackBrief(ctx: ConsultContext) {
  const lines = ctx.entries.slice(0, 12).map((entry) => {
    const product = ctx.products.find((item) => item.id === entry.productId);
    const name = product?.name ?? '영양제';
    return `- ${name} · ${slotLabel(entry.slot)} · ${formatServings(entry.servings)}회 · ${product ? nutrientPhrase(product, entry.servings) : '함량 없음'}`;
  });
  const low = ctx.report.low.map((item) => `${item.name} ${formatNum(item.amount)}/${formatNum(item.target)}${item.unit}`);
  const high = ctx.report.high.map((item) => `${item.name} ${formatNum(item.amount)}${item.unit}`);
  const combos = ctx.report.combos.map((item) => `${item.title}: ${item.detail}`);
  const conditions = ctx.conditions.map((id) => `${CONDITION_MAP[id].label}: ${CONDITION_MAP[id].note}`);
  const concerns = ctx.concerns.map((id) => `${CONCERN_MAP[id].label}: ${CONCERN_MAP[id].note}`);
  const focus = buildFocusGroups(ctx.concerns, ctx.conditions, ctx.report.nutrients)
    .map((group) => {
      const nutrients = group.nutrients
        .map((item) => `${item.name}(${item.kind === 'watch' ? '주의' : '도움'}·${item.levelLabel}·${item.amountLabel})`)
        .join(', ');
      return `- ${group.label}: ${nutrients || '관련 성분 기록 없음'}`;
    })
    .join('\n');
  return [
    `${ctx.who}. 기준 날짜 ${ctx.dateLabel}. 챙김 ${ctx.taken}/${ctx.total}.`,
    ctx.remainingNames.length ? `아직 체크 안 한 제품: ${ctx.remainingNames.join(', ')}` : '이 날짜의 체크는 모두 끝났어요.',
    `조합 점수 ${ctx.report.score ?? '없음'}점.`,
    `건강 상태(참고):\n${conditions.join('\n') || '없음'}`,
    `요즘 고민(참고):\n${concerns.join('\n') || '없음'}`,
    `고민·상태별 성분 현황:\n${focus || '없음'}`,
    `참고치보다 적은 항목: ${low.join(', ') || '없음'}.`,
    `과다로 본 항목: ${high.join(', ') || '없음'}.`,
    `주의 조합: ${combos.join(' / ') || '없음'}.`,
    '등록 제품:',
    lines.join('\n') || '- 없음',
    '답할 때 마이에서 고른 고민·건강 상태를 꼭 연결해서, 등록 영양제의 부족/적정/과다 숫자와 함께 구체적으로 말하세요. 진단·처방처럼 단정하지 마세요. 매 답마다 의사·약사 안내는 붙이지 마세요.',
  ]
    .join('\n')
    .slice(0, 5000);
}

export function reply(question: string, ctx: ConsultContext) {
  return withSqueak(plainReply(question, ctx));
}

/** 상담 답 아래에 붙일 제품 검색 링크. 부족·추천·고민 맥락일 때만. */
export function consultSearchLinks(question: string, ctx: ConsultContext): ConsultLink[] {
  const raw = question.trim();
  const q = raw.toLowerCase().replace(/\s+/g, '');
  if (!raw) return [];
  if (/과다|많아요|너무많|상한|초과|겹치/.test(q) && !/부족|추천|사야|추가|고민|맞춰/.test(q)) return [];
  if (/오늘|챙겼|체크|남았|남은|언제|시간대|아침|점심|저녁|취침|자기전/.test(q) && !/부족|추천|고민|맞춰|영양분/.test(q)) {
    return [];
  }
  if (/조합|같이|함께|궁합|간격|피해야|주의/.test(q) && !/부족|추천|사야|추가|고민/.test(q)) return [];

  const links: ConsultLink[] = [];
  const push = (query: string, label?: string) => {
    const next = query.trim();
    if (!next || links.some((item) => item.query === next) || links.length >= 5) return;
    links.push({ query: next, label: label ?? `${next} 제품 검색` });
  };

  for (const suggestion of ctx.report.suggestions) {
    if (suggestion.query) push(suggestion.query);
  }
  for (const synergy of ctx.report.synergies) {
    if (synergy.kind === 'suggest' && synergy.query) push(synergy.query);
  }

  const wantProducts =
    /부족|모자|결핍|추천|사야|추가|고민|맞춰|영양분|뭐가필요|필요한|점수|평가|어때|알려줘/.test(raw) ||
    /체중|콜레스테롤|혈당|피로|면역|수면|피부|모발|눈|장|소화|고혈압|당뇨|신장|간|빈혈|활력|환절기/.test(raw) ||
    hitsNoProduct(raw, ctx);

  if (wantProducts) {
    for (const item of ctx.report.low) push(item.name);
    for (const group of buildFocusGroups(ctx.concerns, ctx.conditions, ctx.report.nutrients)) {
      for (const item of group.nutrients) {
        if (item.kind === 'help' && item.status?.level === 'low') push(item.name);
      }
    }
  }

  return links;
}

function hitsNoProduct(question: string, ctx: ConsultContext) {
  return findMentioned(question, ctx.products).length === 0 && ctx.report.low.length > 0;
}

function plainReply(question: string, ctx: ConsultContext) {
  const raw = question.trim();
  const q = raw.toLowerCase().replace(/\s+/g, '');
  const blocked = blockedReply(raw, ctx.products);
  if (blocked) return blocked;

  const hits = findMentioned(raw, ctx.products);
  if (hits.length > 1) {
    const inStack = hits.filter((product) => ctx.entries.some((entry) => entry.productId === product.id));
    if (inStack.length === 1) {
      const others = hits.filter((product) => product.id !== inStack[0].id).map((product) => product.name);
      return `${productAnswer(inStack[0], ctx)}\n\n비슷한 제품도 있어요: ${others.join(', ')}. 그 제품을 보려면 이름을 그대로 말해 주세요.`;
    }
    if (inStack.length === 0) {
      return `여러 제품이 떠요: ${hits.map((product) => product.name).join(', ')}. 제품 이름을 조금 더 정확히 말해 주세요.`;
    }
  }
  if (hits.length === 1 && !/부족|과다|점수|평가|오늘/.test(q)) {
    return productAnswer(hits[0], ctx);
  }
  if (hits.length === 1 && /추가|넣|먹어도|같이|역할|어때|괜찮/.test(raw)) {
    return productAnswer(hits[0], ctx);
  }

  if (ctx.entries.length === 0) {
    return '아직 등록된 영양제가 없어요. 검색에서 지금 먹는 걸 넣으면, 부족한 것과 많은 것을 같이 봐 드릴게요.';
  }

  const lowNames = ctx.report.low.map((item) => `${item.name} ${formatNum(item.amount)}/${formatNum(item.target)}${item.unit}`);
  const highNames = ctx.report.high.map((item) => `${item.name} ${formatNum(item.amount)}${item.unit}`);
  const comboNames = ctx.report.combos.map((item) => item.title);

  if (/과다|많아요|너무많|상한|초과|겹치/.test(q)) {
    if (ctx.report.nutrients.length === 0 && ctx.report.unlinked > 0) {
      return '등록된 제품에서 성분이 얼마인지 못 찾았어요. 검색에서 다시 넣으면 많은지 같이 봐 드릴게요.';
    }
    if (ctx.report.high.length === 0) {
      return `${ctx.who}에서는 하루 기준보다 유난히 많은 성분은 없어요. 적은 쪽은 ${list(ctx.report.low.map((item) => item.name), '눈에 띄는 빈칸이 없어요')}.`;
    }
    const over = ctx.report.high.filter((item) => item.ul != null && item.amount > item.ul).map((item) => item.name);
    const rich = ctx.report.high.filter((item) => over.indexOf(item.name) < 0).map((item) => item.name);
    const parts = [
      over.length ? `상한을 넘긴 항목: ${over.join(', ')}` : '',
      rich.length ? `상한은 넘지 않았지만 참고치보다 많은 항목: ${rich.join(', ')}` : '',
    ].filter(Boolean);
    return `${parts.join('. ')}. 합쳐서 ${highNames.join(', ')}예요. 겹치는 제품부터 한번 봐 주세요.`;
  }

  if (/부족|모자|덜|빈칸|결핍/.test(q)) {
    if (ctx.report.low.length === 0) return '등록한 영양제만 보면, 하루 기준보다 적은 성분은 없어요. 밥으로 먹는 양은 여기 안 들어가요.';
    return `영양제만 보면 이런 성분이 하루 기준보다 적어요. ${lowNames.join(', ')}. 밥으로 이미 충분히 드시면 더 안 사도 돼요. 아래에서 관련 제품을 바로 찾아볼 수 있어요.`;
  }

  if (/조합|같이|함께|궁합|간격|피해야|주의/.test(q)) {
    if (ctx.report.combos.length === 0) {
      const synergy = ctx.report.synergies[0];
      return synergy
        ? `시간을 꼭 나눠야 하는 짝은 없어요. 잘 어울리는 쪽은 ${synergy.title}이에요. ${synergy.detail}`
        : '지금은 시간을 꼭 나누거나 특별히 조심할 짝이 없어요.';
    }
    return ctx.report.combos.map((combo) => `${combo.title}: ${combo.detail}`).join('\n');
  }

  if (/점수|평가|등급|어때/.test(q)) {
    const focusLine = concernAnswer(ctx);
    return [
      `${ctx.who} 점수는 ${ctx.report.score}점이고, ${gradeOf(ctx.report.score)}.`,
      `적은 성분은 ${list(ctx.report.low.map((item) => item.name), '없고')}, 많은 성분은 ${list(ctx.report.high.map((item) => item.name), '없고')}, 같이 볼 짝은 ${list(comboNames, '없어요')}.`,
      focusLine,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (/고민|체중|콜레스테롤|혈당|피로|면역|수면|피부|모발|눈|장|소화|고혈압|당뇨|신장|간|임신|수유|항응고|빈혈|활력|환절기/.test(raw)) {
    return concernAnswer(ctx) || '마이에서 요즘 고민이나 건강 상태를 고르면, 그에 맞춰 성분을 더 자세히 봐 드릴게요.';
  }

  if (/오늘|챙겼|체크|남았|남은/.test(q)) {
    if (ctx.total === 0) return `${ctx.dateLabel}에는 먹을 영양제가 적혀 있지 않아요.`;
    if (ctx.remainingNames.length === 0) return `${ctx.dateLabel}에는 적힌 영양제를 다 체크했어요. ${ctx.taken}개 중 ${ctx.total}개예요.`;
    return `${ctx.dateLabel}에 아직 안 챙긴 건 ${ctx.remainingNames.join(', ')}예요. ${ctx.total}개 중 ${ctx.taken}개만 체크했어요.`;
  }

  if (/언제|시간|아침|점심|저녁|취침|자기전|자기 전/.test(raw)) {
    const lines = ctx.entries.map((entry) => {
      const product = ctx.products.find((item) => item.id === entry.productId);
      return `${product?.name ?? '영양제'} · ${slotLabel(entry.slot)} · ${product?.howTo ?? ''}`;
    });
    const combo = ctx.report.combos.find((item) => item.severity === 'separate');
    return [`이렇게 시간을 나눠 두셨어요.`, ...lines, combo ? combo.detail : '시간만 나누면 되는 짝은 지금 없어요.'].join('\n');
  }

  if (hits.length === 1) return productAnswer(hits[0], ctx);

  const report = buildReport(ctx.entries, ctx.products, ctx.sex);
  const focusLine = concernAnswer(ctx);
  return [
    `${ctx.who}은 영양제 ${ctx.entries.length}종이고, 점수는 ${report.score}점이에요.`,
    `적은 성분은 ${list(report.low.map((item) => item.name), '없어요')}.`,
    `많은 성분은 ${list(report.high.map((item) => item.name), '없어요')}.`,
    `같이 볼 짝은 ${list(report.combos.map((item) => item.title), '없어요')}.`,
    focusLine,
    report.suggestions[0]?.text ?? '적은 것, 많은 것, 같이 먹을 때 신경 쓸 짝 중에 궁금한 걸 물어봐 주세요.',
  ]
    .filter(Boolean)
    .join('\n');
}

function concernAnswer(ctx: ConsultContext) {
  const groups = buildFocusGroups(ctx.concerns, ctx.conditions, ctx.report.nutrients);
  if (groups.length === 0) return '';
  const parts = groups.map((group) => {
    const helps = group.nutrients.filter((item) => item.kind === 'help');
    const watches = group.nutrients.filter((item) => item.kind === 'watch');
    const helpText = helps.length
      ? helps
          .map((item) => {
            if (!item.status) return `${item.name}은 아직 등록 함량이 없어요`;
            if (item.status.level === 'low') return `${item.name}이 참고치보다 적어요(${item.amountLabel})`;
            if (item.status.level === 'high') return `${item.name}이 참고치보다 많아요(${item.amountLabel})`;
            return `${item.name}은 지금 적정 쪽이에요(${item.amountLabel})`;
          })
          .join(', ')
      : '';
    const watchText = watches.length
      ? watches
          .map((item) => {
            if (!item.status) return `${item.name}은 함량 기록이 아직 없어요`;
            return `${item.name} ${item.amountLabel} · ${item.levelLabel}`;
          })
          .join(', ')
      : '';
    return [
      `【${group.label}】 ${group.note}`,
      helpText ? `같이 보면 좋은 성분: ${helpText}.` : '',
      watchText ? `특히 조심해서 볼 성분: ${watchText}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  });
  return [`마이에서 고른 고민·상태를 기준으로 보면 이래요.`, ...parts].join('\n');
}
