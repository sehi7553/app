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

export function normalizeFoodsafetyKey(value: string | undefined | null) {
  const key = (value ?? '').trim();
  return /^[A-Za-z0-9-]{8,80}$/.test(key) ? key : '';
}

export async function searchOfficialProducts(input: {
  q: string;
  page: number;
  key: string;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const q = input.q.trim().slice(0, 30);
  const page = Math.min(500, Math.max(1, input.page || 1));
  if (!/^[\w\u3131-\u318E\uAC00-\uD7A3 .+\-&()]{2,30}$/u.test(q)) {
    return { status: 400, body: { ok: false, reason: 'upstream', message: '제품명을 두 글자 이상 입력해 주세요.' } };
  }
  if (!input.key) {
    return {
      status: 200,
      body: { ok: false, reason: 'key', message: '공공데이터포털 인증키가 필요해요.' },
    };
  }

  const endpoint = new URL('https://apis.data.go.kr/1471000/HtfsInfoService03/getHtfsItem01');
  endpoint.searchParams.set('serviceKey', input.key);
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
      return { status: 200, body: { ok: false, reason: 'key', message: '인증키를 확인해 주세요.' } };
    }
    if (!response.ok || (code !== '00' && code !== '03')) {
      return { status: 200, body: { ok: false, reason: 'upstream', message: '신고 정보를 가져오지 못했어요.' } };
    }
    const rows = flattenItems(data.body?.items).map(toOfficialRow);
    return { status: 200, body: { ok: true, total: Number(data.body?.totalCount ?? rows.length), rows } };
  } catch {
    return {
      status: 200,
      body: { ok: false, reason: 'upstream', message: '공공데이터포털 응답이 없어요. 잠시 뒤 다시 검색해 주세요.' },
    };
  }
}
