/* HR Research Radar - 서버 없이 동작하는 대시보드.
   데이터: data/data.js (9단계, DB 내용) + data/assets.js (10단계, 요약·인포그래픽·PDF 연결) */
(function () {
  'use strict';

  const D = window.HR_RADAR_DATA;
  const AS = (window.HR_RADAR_ASSETS || { items: {} }).items;
  const CTX = window.HR_RADAR_CTX || {};      // 논문별 질문용: HR 매핑 근거 인용, 원문 공개 여부
  const FIGS = window.HR_RADAR_FIGS || {};    // 요약에 붙이는 원문 Figure (CC 라이선스 논문만)
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 0) => n == null || isNaN(n) ? '–' : Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
  const pct = (a, b, d = 1) => b ? fmt(a / b * 100, d) + '%' : '–';

  if (!D) {
    $('#app').innerHTML = '<div class="empty">data/data.js 를 찾지 못했습니다.<br>프로젝트 폴더에서 <code>python scripts\\09_build_data.py</code> 를 실행하세요.</div>';
    return;
  }

  /* ---------- 기본 데이터 ---------- */
  const FN = Object.fromEntries(D.hr_functions.map(f => [f.code, f]));
  // 화면에는 F1~F8 코드 대신 짧은 주제 이름을 쓴다
  const FN_SHORT = { F1: '전략', F2: '채용', F3: '육성', F4: '노사', F5: '보상', F6: '이동', F7: 'HR분석', F8: '소통' };
  const fnShort = c => FN_SHORT[c] || c;
  const PAPER = Object.fromEntries(D.papers.map(p => [p.id, p]));
  const TOP = Object.fromEntries(D.top10.map(t => [t.id, t]));
  const JOURNAL = Object.fromEntries(D.journals.map(j => [j.id, j]));
  const month = d => (d ? d.slice(0, 7) : null);
  const MONTHS = Array.from(new Set(D.papers.map(p => month(p.date)).filter(Boolean))).sort();
  const PARTIAL_MONTH = month(D.meta.period_to);   // 수집일이 속한 달은 아직 다 모이지 않은 달
  const REL = { high: '상', medium: '중', low: '하' };
  // 시안: 영어 키워드 옆에 붙이는 한국어 풀이 (실무자용). 없는 키워드는 영어만 보인다
  const KO = {
    'employee performance': '직원 성과', 'leader-member exchange': '리더-구성원 관계(LMX)', 'nonmarket strategy': '비시장 전략',
    'organizational citizenship behavior': '조직시민행동', 'institutional theory': '제도 이론', 'strategic leadership': '전략적 리더십',
    'human resource management': '인적자원관리', 'performance pressure': '성과 압박', 'work engagement': '직무 몰입',
    'diversity & inclusion': '다양성·포용', 'employee voice': '직원 발언', 'work-life balance': '일·생활 균형',
    'organizational culture': '조직문화', 'mergers and acquisitions': '인수합병', 'autonomy': '자율성', 'gender diversity': '성별 다양성',
    'employee well-being': '직원 웰빙', 'organizational change': '조직 변화', 'COVID-19': '코로나19', 'conservation of resources theory': '자원보존 이론',
    'power': '권력', 'corporate social responsibility': '기업의 사회적 책임', 'generative AI': '생성형 AI', 'social exchange theory': '사회교환 이론',
    'strategic human resource management': '전략적 인적자원관리', 'job satisfaction': '직무 만족', 'burnout': '번아웃', 'signaling theory': '신호 이론',
    'artificial intelligence': '인공지능', 'turnover intention': '이직 의도', 'career development': '경력 개발', 'employee retention': '인재 유지',
    'gender differences': '성별 차이', 'job demands-resources model': '직무요구-자원 모델', 'team performance': '팀 성과', 'intersectionality': '교차성',
    'leadership': '리더십', 'multinational corporations': '다국적 기업', 'corporate governance': '기업 지배구조', 'creativity': '창의성',
    'sensemaking': '의미 형성', 'employee turnover': '이직', 'employee motivation': '직원 동기', 'gig·platform work': '긱·플랫폼 노동', 'trust': '신뢰',
    'legitimacy': '정당성', 'organizational learning': '조직 학습', 'organizational performance': '조직 성과', 'workplace relationships': '직장 내 관계',
    'personnel selection': '인재 선발', 'human capital': '인적 자본', 'gender stereotypes': '성 고정관념', 'reputation': '평판', 'social identity theory': '사회정체성 이론',
    'task performance': '과업 성과', 'value creation': '가치 창출', 'innovation': '혁신', 'occupational stress': '직무 스트레스',
    'perceived organizational support': '지각된 조직 지원', 'self-determination theory': '자기결정 이론', 'algorithmic management': '알고리즘 관리',
    'attribution theory': '귀인 이론', 'performance evaluation (human resources)': '인사평가', 'social capital': '사회적 자본', 'remote·hybrid work': '원격·하이브리드 근무',
    'psychological safety': '심리적 안전감', 'transformational leadership': '변혁적 리더십', 'job crafting': '잡 크래프팅', 'onboarding': '온보딩',
    'compensation': '보상', 'performance management': '성과관리', 'training': '교육훈련', 'recruitment': '채용', 'abusive supervision': '비인격적 감독'
  };

  const state = {
    tab: 'overview', journal: 'all', from: MONTHS[0], to: MONTHS[MONTHS.length - 1],
    q: '', oa: false, sort: 'fwci', page: 1, fn: null, xfn: 'all',
    kw: null, nwN: null, nwTheory: true, nwSel: null,   // nwN: 사용자가 고르기 전에는 화면 폭에 맞춤 (좁으면 30, 넓으면 60)
  };

  const isDark = () => false;   // 라이트 모드 전용
  const fnColor = c => (FN[c] ? (isDark() ? FN[c].color_dark : FN[c].color) : 'var(--muted)');
  const ym = m => { const [y, mm] = m.split('-'); return `${y}년 ${Number(mm)}월`; };

  /* ---------- 필터 ---------- */
  const inPeriod = p => { const m = month(p.date); return m && m >= state.from && m <= state.to; };
  const filtered = (useJournal = true) =>
    D.papers.filter(p => inPeriod(p) && (!useJournal || state.journal === 'all' || p.journal_id === state.journal));

  function median(a) {
    a = a.filter(x => x != null).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function countBy(arr, keyFn) {
    const m = new Map();
    arr.forEach(x => { const k = keyFn(x); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return m;
  }

  function initFilters() {
    const js = D.journals.slice().sort((a, b) => a.name.localeCompare(b.name));
    $('#f-journal').innerHTML = '<option value="all">전체 학술지 (18)</option>' +
      js.map(j => `<option value="${esc(j.id)}">${esc(j.name)} · ${fmt(j.paper_count)}편</option>`).join('');
    const opts = MONTHS.map(m => `<option value="${m}">${ym(m)}</option>`).join('');
    $('#f-from').innerHTML = opts; $('#f-to').innerHTML = opts;
    syncFilters();
    $('#f-journal').addEventListener('change', e => { state.journal = e.target.value; state.page = 1; render(); });
    $('#f-from').addEventListener('change', e => {
      state.from = e.target.value; if (state.from > state.to) state.to = state.from; state.page = 1; syncFilters(); render();
    });
    $('#f-to').addEventListener('change', e => {
      state.to = e.target.value; if (state.to < state.from) state.from = state.to; state.page = 1; syncFilters(); render();
    });
    $('#f-reset').addEventListener('click', () => {
      Object.assign(state, { journal: 'all', from: MONTHS[0], to: MONTHS[MONTHS.length - 1], page: 1 });
      syncFilters(); render();
    });
  }
  function syncFilters() {
    $('#f-journal').value = state.journal; $('#f-from').value = state.from; $('#f-to').value = state.to;
  }

  /* ---------- 차트 부품 ---------- */
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  // 위쪽 모서리만 둥근 막대 (기준선에 붙음)
  function barPath(x, y, w, h) {
    const r = Math.min(4, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }

  // 월별 세로 막대 (단일 계열: 범례 없이 제목이 계열 이름)
  function vBars(el, rows) {
    const W = Math.max(320, el.clientWidth || 640), H = 250;
    const m = { l: 40, r: 8, t: 10, b: 30 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = niceMax(Math.max(1, ...rows.map(r => r.value)));
    const band = iw / Math.max(1, rows.length);
    const bw = Math.max(3, Math.min(28, band - 2));          // 막대 사이 최소 2px 간격
    const step = Math.max(1, Math.ceil(rows.length / Math.floor(iw / 58)));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 논문 수 막대그래프">`;
    for (let i = 0; i <= 4; i++) {
      const v = max * i / 4, y = m.t + ih - ih * i / 4;
      s += `<line class="${i ? 'grid-line' : 'base'}" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/>`;
      s += `<text x="${m.l - 8}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`;
    }
    rows.forEach((r, i) => {
      const x = m.l + band * i + (band - bw) / 2, h = ih * r.value / max, y = m.t + ih - h;
      s += `<g><rect class="hit" x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" data-tip="${esc(r.tip)}"/>`;
      if (r.value > 0) s += `<path class="bar${r.partial ? ' partial' : ''}" d="${barPath(x, y, bw, h)}" pointer-events="none"/>`;
      s += '</g>';
      if (i % step === 0) {
        const [yy, mm] = r.label.split('-');
        s += `<text x="${m.l + band * i + band / 2}" y="${H - 10}" text-anchor="middle">${mm === '01' || i === 0 ? yy.slice(2) + '.' : ''}${Number(mm)}월</text>`;
      }
    });
    el.innerHTML = s + '</svg>';
  }

  // 가로 막대 (HTML) - 라벨·값은 잉크색, 막대만 색
  function hBars(el, rows, opt = {}) {
    const max = Math.max(...rows.map(r => r.value), 0) || 1;
    el.innerHTML = '<div class="hbars">' + rows.map(r =>
      `<div class="hrow${r.dim ? ' dim' : ''}${r.key ? ' clk' : ''}" data-tip="${esc(r.tip || '')}"${r.key ? ` data-key="${esc(r.key)}" role="button" tabindex="0"` : ''}>
        <div class="lab" title="${esc(r.label)}">${esc(r.label)}</div>
        <div class="trk"><div class="b" style="width:${Math.max(0.5, r.value / max * (opt.maxPct || 78))}%${r.color ? `;background:${r.color}` : ''}"></div>
        <div class="val">${esc(r.display ?? fmt(r.value))}${r.small ? `<small>${esc(r.small)}</small>` : ''}</div></div>
      </div>`).join('') + '</div>';
  }

  function tableView(head, rows) {
    return `<details class="tv"><summary>표로 보기</summary><div class="tv-wrap"><table class="tbl"><thead><tr>${
      head.map(h => `<th class="${h.num ? 'num' : ''}">${esc(h.t)}</th>`).join('')}</tr></thead><tbody>${
      rows.map(r => `<tr>${r.map((c, i) => `<td class="${head[i].num ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')
    }</tbody></table></div></details>`;
  }

  /* ---------- 탭 1: 트렌드 개요 ---------- */
  /* 뜨는·식는 키워드: 최근 6개월 vs 그 이전, 키워드가 붙은 논문 비율(%) 차이. 비슷한 키워드는 정리표(kw_alias)로 합친다 */
  function keywordShift(ps) {
    const toIdx = MONTHS.indexOf(state.to);
    const fromIdx = MONTHS.indexOf(state.from);
    if (toIdx - fromIdx < 8) return { note: '기간을 9개월 이상으로 잡으면 최근 6개월과 그 이전을 비교합니다.' };
    const cut = MONTHS[toIdx - 5];
    const recent = ps.filter(p => month(p.date) >= cut), prev = ps.filter(p => month(p.date) < cut);
    if (recent.length < 30 || prev.length < 30) return { note: '비교할 논문 수가 적습니다 (각 30편 이상 필요).' };
    const cnt = arr => {
      const m = new Map();
      arr.forEach(p => PKW.get(p.id).forEach(k => m.set(k, (m.get(k) || 0) + 1)));
      return m;
    };
    const rc = cnt(recent), pc = cnt(prev);
    const all = new Set([...rc.keys(), ...pc.keys()]);
    const list = [...all].map(k => {
      const n = rc.get(k) || 0, pn = pc.get(k) || 0, sr = n / recent.length, sp = pn / prev.length;
      return { key: k, k: kwLabel(k), n, p: pn, sr, sp, diff: (sr - sp) * 100 };
    });
    const minR = Math.max(5, Math.round(recent.length * 0.01)), minP = Math.max(10, Math.round(prev.length * 0.008));
    return { cut, recentN: recent.length, prevN: prev.length,
      up: list.filter(x => x.n >= minR && x.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, 8),
      down: list.filter(x => x.p >= minP && x.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, 8) };
  }

  /* 지금의 연구 흐름: 전체 기간 데이터를 보고 쓴 해석 (갱신 때마다 다시 작성) */
  const INSIGHTS = {
    basis: '2025년 1월~2026년 11월 15일 2,124편 기준 · 최근 6개월(2026년 6월~) 500편과 그 이전 1,624편 비교',
    items: [
      { t: 'AI 논문은 8%뿐이지만 주목도는 최상위',
        b: 'FWCI 상위 50편 중 23편이 AI 논문이다. 전체 비중은 반기마다 8% 안팎으로 그대로다.',
        ev: ['FWCI 상위 50편 중 23편', 'FWCI 중앙값 7.2 vs 2.4'],
        more: {
          paras: ['AI를 다룬 논문은 전체 2,124편 중 174편으로 열 편에 한 편이 안 된다. 그런데 피인용이 높은 쪽으로 갈수록 비중이 급격히 커진다. FWCI 상위 10편 중 5편, 상위 50편 중 23편, 상위 100편 중 36편이 AI 논문이다. AI 논문의 FWCI 중앙값은 7.2로, 나머지 논문(2.4)의 세 배다.',
            '새 주제라 비교할 선행 연구가 적고, 경영·심리·정보시스템 등 여러 분야에서 함께 인용되기 때문으로 보인다. 즉 양으로는 소수지만 학계의 관심과 논쟁은 AI 연구에 몰려 있다.',
            'HR 직무로 보면 AI 논문은 HR 정보·분석 62편, HR 전략·인력계획 28편, 채용·선발 25편에 몰려 있다. 보상·리텐션 6편, 이동·퇴직 3편으로, 보상과 이직 관리에서 AI를 다룬 연구는 아직 드물다.'],
          ev: [['AI 논문 수', '174편 / 2,124편'], ['반기별 AI 논문 비중', '8.2% · 7.8% · 8.4% · 8.4%'], ['FWCI 상위 10 / 50 / 100편 중 AI', '5편 · 23편 · 36편'], ['FWCI 중앙값 (AI vs 나머지)', '7.2 vs 2.4']],
          note: 'FWCI는 출판 후 짧은 기간의 인용으로 계산해 최근 논문일수록 값이 크게 흔들린다. AI 논문 여부는 제목·키워드·주제에 AI 관련 단어가 있는지로 단순 판정했다.',
          papers: ['W7135096569', 'W7128474010', 'W7155816294'],
          kws: [['artificial intelligence', 'artificial intelligence'], ['generative ai', 'generative AI']] } },
      { t: '\'AI 일반\'에서 \'생성형 AI\'로',
        b: '넓은 의미의 AI 키워드는 줄고, 생성형 AI가 과업·협업에 미치는 효과를 묻는 연구가 늘었다.',
        ev: ['generative AI 1.6% → 2.6%', 'AI 1.7% → 1.0%'],
        more: {
          paras: ['\'artificial intelligence\'를 키워드로 단 논문은 이전 17개월 27편(1.7%)에서 최근 6개월 5편(1.0%)으로 줄었다. 반면 \'generative AI\'(대규모 언어 모델 포함)는 26편(1.6%)에서 13편(2.6%)으로 늘었다.',
            '\'human-AI collaboration\'(13편 → 1편)이나 \'algorithmic management\'(15편 → 2편)처럼 AI 전반을 다루는 큰 틀의 키워드도 최근에는 드물다. 대신 생성형 AI가 팀워크, 창의성, 채용, 신뢰에 주는 효과를 현장 실험이나 설문으로 직접 재는 연구가 늘었다.',
            '생성형 AI와 함께 자주 나온 키워드는 human-AI collaboration, employee well-being, recruitment and selection이다. 생성형 AI 연구가 협업 방식과 직원 웰빙, 채용 현장으로 퍼지고 있다는 뜻이다.'],
          ev: [['generative AI', '26편 (1.6%) → 13편 (2.6%)'], ['artificial intelligence', '27편 (1.7%) → 5편 (1.0%)'], ['human-AI collaboration', '13편 → 1편'], ['algorithmic management', '15편 → 2편']],
          note: '키워드가 붙은 논문 수가 적어 몇 편 차이로 비율이 크게 움직인다. 최근 6개월은 2026년 11월 15일까지 수집한 500편 기준이다.',
          papers: ['W7164527973', 'W4411346982', 'W4409696353'],
          kws: [['generative ai', 'generative AI'], ['artificial intelligence', 'artificial intelligence']] } },
      { t: '몰입·포용에서 성과·리더 관계로',
        b: '직무 몰입과 다양성·포용 연구는 줄고, 직원 성과와 리더–구성원 교환관계(LMX) 연구가 늘었다.',
        ev: ['work engagement 3.8% → 1.2%', 'LMX 1.7% → 3.0%'],
        more: {
          paras: ['이전 기간에 가장 많이 다뤄진 키워드였던 직무 몰입(work engagement, employee engagement 포함)은 61편(3.8%)에서 6편(1.2%)으로, 다양성·포용은 51편(3.1%)에서 9편(1.8%)으로, 직원 발언(employee voice)은 28편(1.7%)에서 2편(0.4%)으로 줄었다.',
            '반대로 직원 성과(employee performance)는 34편(2.1%)에서 18편(3.6%)으로, 리더–구성원 교환관계(LMX)는 27편(1.7%)에서 15편(3.0%)으로, 조직시민행동(OCB)은 18편(1.1%)에서 11편(2.2%)으로 늘었다.',
            '직원이 어떤 상태인지(몰입, 포용감)보다 무엇을 해내는지(성과, 조직시민행동)와 리더와의 관계로 관심이 옮겨가는 흐름이다. HR 실무로 보면 몰입 설문 결과를 성과관리와 리더십 개발로 연결하는 근거가 늘고 있다.'],
          ev: [['work engagement', '61편 (3.8%) → 6편 (1.2%)'], ['diversity & inclusion', '51편 (3.1%) → 9편 (1.8%)'], ['employee voice', '28편 (1.7%) → 2편 (0.4%)'], ['employee performance', '34편 (2.1%) → 18편 (3.6%)'], ['leader-member exchange', '27편 (1.7%) → 15편 (3.0%)'], ['organizational citizenship behavior', '18편 (1.1%) → 11편 (2.2%)']],
          note: '한 학술지의 특집호가 어느 기간에 몰리면 특정 키워드 비율이 크게 흔들릴 수 있다. 장기 추세로 굳어졌는지는 다음 수집에서 다시 확인해야 한다.',
          papers: ['W7130506536', 'W7125373288', 'W7125710576'],
          kws: [['work engagement', 'work engagement'], ['employee performance', 'employee performance'], ['leader-member exchange', 'leader-member exchange']] } },
      { t: '보상·리텐션 1위, 육성·성과관리 상승',
        b: 'HR 관련 논문 네 편 중 한 편이 보상·리텐션을 다룬다. 육성·성과관리는 늘고 커뮤니케이션·몰입은 줄었다.',
        ev: ['육성 18.2% → 21.8%', '소통 6.3% → 2.9%'],
        more: {
          paras: ['AI가 초록을 읽고 HR 직무를 붙인 논문 1,318편 기준으로, 보상·복리후생·리텐션은 반기마다 22~26%를 차지하며 늘 1위였다.',
            '육성·성과관리는 18.2%, 20.1%, 19.4%, 21.8%로 오르내리며 커졌다. 3번 흐름에서 본 성과·리더십 연구 증가와 같은 방향이다.',
            '커뮤니케이션·몰입은 6.3%, 8.6%, 5.3%, 2.9%로 최근 반기에 크게 줄었다. 몰입·발언 키워드가 줄어든 흐름과 맞물린다.'],
          ev: [['보상·복리후생·리텐션', '24.2% · 24.1% · 22.3% · 25.5%'], ['육성·성과관리', '18.2% · 20.1% · 19.4% · 21.8%'], ['직원 커뮤니케이션·몰입', '6.3% · 8.6% · 5.3% · 2.9%'], ['반기별 HR 관련 논문 수', '351편 · 348편 · 376편 · 243편']],
          note: '직무 배정은 초록을 바탕으로 한 AI 자동 분류이며 전문가 검증이 진행 중이다. 최근 반기(2026년 7월~)는 11월 15일까지 243편이다.',
          papers: ['W4410844382', 'W7142089823', 'W7119058710'],
          fns: ['F5', 'F3', 'F8'] } },
    ],
  };
  /* 첫 화면 기사 3편 */
  const FEATURE_IDS = ['W7135096569', 'W7164527973', 'W7130506536'];
  /* 기사 박스 그림: 논문 원문 PDF에서 잘라낸 실제 Figure (세 논문 모두 CC BY 4.0 오픈 액세스라 출처 표기로 재사용) */
  const FEATURE_FIG = {
    W7135096569: { src: 'fig/W7135096569_fig1.png', cap: 'Figure 1. The Jagged AI Frontier', by: 'Dell’Acqua et al. (2026)' },
    W7164527973: { src: 'fig/W7164527973_fig2.png', cap: 'Figure 2. Average Solution Quality', by: 'Dell’Acqua et al. (2026)' },
    W7130506536: { src: 'fig/W7130506536_fig1.png', cap: 'Figure 1. The nomological net of quiet quitting', by: 'Magrizos et al. (2026)' },
  };
  const figCredit = id => `${FEATURE_FIG[id].by} · CC BY 4.0`;

  /* 주요 연구 주제 추이: Top 5 주제가 기간별 논문에서 차지하는 비율(%) 꺾은선 */
  const SLOTS = D.hr_functions.map(f => [f.color, f.color_dark]);   // 프로젝트 공통 범주 색 순서
  const TOPIC_RANK = [...countBy(D.papers, p => p.topic)].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  // 색은 주제(개체)를 따른다: 전체 데이터 기준 순위로 고정, 필터가 바뀌어도 같은 주제는 같은 색
  function topicColors(topics) {
    const slot = {}, used = new Set();
    topics.forEach(t => { const i = TOPIC_RANK.indexOf(t); if (i >= 0 && i < SLOTS.length) { slot[t] = i; used.add(i); } });
    topics.forEach(t => { if (slot[t] == null) { const i = SLOTS.findIndex((_, j) => !used.has(j)); slot[t] = i; used.add(i); } });
    const dk = isDark() ? 1 : 0;
    return Object.fromEntries(topics.map(t => [t, SLOTS[slot[t]][dk]]));
  }
  const quarter = m => { const [y, mm] = m.split('-'); return `${y}-Q${Math.ceil(Number(mm) / 3)}`; };

  function renderTopicTrend(ps, topics) {
    const col = topicColors(topics);
    lineTrend({ ids: ['tr-desc', 'tr-legend', 'ch-trend', 'tv-trend'], ps, baseName: '전체 논문',
      descHead: 'Top 12 중 상위 5개 주제', label: '주요 연구 주제 비율 추이 꺾은선 그래프',
      series: topics.map(t => ({ key: t, name: t, color: col[t], test: p => p.topic === t })) });
  }

  /* 기간별 비율(%) 꺾은선: series 각각이 기준 논문(base) 중 차지하는 비율 */
  function lineTrend(cfg) {
    const [descId, legId, elId, tvId] = cfg.ids;
    const ps = cfg.base ? cfg.ps.filter(cfg.base) : cfg.ps;
    const topics = cfg.series.map(s => s.key);
    const SER = Object.fromEntries(cfg.series.map(s => [s.key, s]));
    const months = MONTHS.filter(m => m >= state.from && m <= state.to);
    const byQ = months.length >= 9;                       // 9개월 이상이면 분기, 짧으면 월 단위
    const key = m => (byQ ? quarter(m) : m);
    const buckets = [...new Set(months.map(key))];
    const partialB = MONTHS.includes(PARTIAL_MONTH) && state.to >= PARTIAL_MONTH ? key(PARTIAL_MONTH) : null;
    const lab = b => (byQ ? `${b.slice(2, 4)}년 ${b.slice(-1)}분기` : ym(b));
    const tot = countBy(ps, p => key(month(p.date)));
    const cnt = Object.fromEntries(topics.map(t => [t, countBy(ps.filter(SER[t].test), p => key(month(p.date)))]));
    const share = (t, b) => (tot.get(b) ? (cnt[t].get(b) || 0) / tot.get(b) * 100 : null);
    const col = Object.fromEntries(cfg.series.map(s => [s.key, s.color]));
    const nm = t => SER[t].name;

    $('#' + descId).textContent = `${cfg.descHead} · ${byQ ? '분기' : '월'}별 ${cfg.baseName} 대비 비율(%)` +
      (partialB ? ` · 점선 구간(${lab(partialB)})은 ${D.meta.period_to.slice(5, 7) * 1}월 ${D.meta.period_to.slice(8) * 1}일까지 수집` : '');
    $('#' + legId).innerHTML = topics.map(t =>
      `<span class="lg"><span class="sw" style="background:${col[t]}"></span><span title="${esc(nm(t))}">${esc(nm(t))}</span></span>`).join('');

    const el = $('#' + elId);
    if (!topics.length || buckets.length < 2) { el.innerHTML = '<div class="empty">기간을 2개월 이상으로 잡으면 추이가 보입니다.</div>'; $('#' + tvId).innerHTML = ''; return; }
    const W = Math.max(300, el.clientWidth || 400), H = 250;
    const m = { l: 40, r: 20, t: 12, b: 30 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = niceMax(Math.max(1, ...topics.flatMap(t => buckets.map(b => share(t, b) || 0))));
    const step = iw / (buckets.length - 1);
    const X = i => m.l + step * i, Y = v => m.t + ih - ih * v / max;
    const lblEvery = Math.max(1, Math.ceil(36 / step));     // 라벨 사이 최소 36px
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.label)}">`;
    for (let i = 0; i <= 4; i++) {
      const v = max * i / 4, y = m.t + ih - ih * i / 4;
      s += `<line class="${i ? 'grid-line' : 'base'}" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/>`;
      s += `<text x="${m.l - 8}" y="${y + 4}" text-anchor="end">${fmt(v, max < 4 ? 1 : 0)}%</text>`;
    }
    // 기간별 마우스 영역 (선 아래에 깔아 십자선처럼 강조)
    buckets.forEach((b, i) => {
      const x0 = i === 0 ? m.l : X(i) - step / 2, x1 = i === buckets.length - 1 ? W - m.r : X(i) + step / 2;
      const tip = `${lab(b)}${b === partialB ? ' (일부 수집)' : ''} · ${cfg.baseName} ${fmt(tot.get(b) || 0)}편\n` + topics
        .map(t => ({ t, v: share(t, b), n: cnt[t].get(b) || 0 })).sort((a, c) => (c.v || 0) - (a.v || 0))
        .map(r => `${nm(r.t)}: ${fmt(r.v, 1)}% (${fmt(r.n)}편)`).join('\n');
      s += `<rect class="col" x="${x0}" y="${m.t}" width="${x1 - x0}" height="${ih}" data-tip="${esc(tip)}"/>`;
      if (i % lblEvery === 0) s +=`<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(byQ ? `${b.slice(2, 4)}.Q${b.slice(-1)}` : `${b.slice(2, 4)}.${Number(b.slice(5))}월`)}</text>`;
    });
    topics.forEach(t => {
      const pts = buckets.map((b, i) => [X(i), Y(share(t, b) || 0)]);
      const solid = partialB === buckets[buckets.length - 1] ? pts.slice(0, -1) : pts;
      s += `<path class="ln" stroke="${col[t]}" d="M${solid.map(p => p.join(',')).join('L')}"/>`;
      if (solid.length < pts.length) s += `<path class="ln part" stroke="${col[t]}" d="M${pts.slice(-2).map(p => p.join(',')).join('L')}"/>`;
      pts.forEach(p => { s += `<circle class="pt" cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${col[t]}"/>`; });
    });
    el.innerHTML = s + '</svg>';
    $('#' + tvId).innerHTML = tableView([{ t: '구분' }, ...buckets.map(b => ({ t: lab(b), num: true }))],
      topics.map(t => [nm(t), ...buckets.map(b => fmt(share(t, b), 1) + '%')]));
  }

  /* HR 세부직무 (전체 논문 AI 자동 분류) */
  const CL = D.meta.classification || {};
  const HAS_FN = !!CL.classified;
  const FN_NOTE = `AI 자동 분류${CL.validated ? '' : ' · 전문가 검증 진행 중'}`;
  function renderFunctions(ps) {
    const cls = ps.filter(p => p.fn);
    const hr = cls.filter(p => p.fn !== 'NONE');
    const by = countBy(hr, p => p.fn);
    const rows = D.hr_functions.map(f => {
      const n = by.get(f.code) || 0;
      return { key: f.code, label: f.name_ko, value: n, color: fnColor(f.code), small: pct(n, hr.length),
        tip: `${f.name_ko}\n${fmt(n)}편 · HR 관련 논문의 ${pct(n, hr.length)}\n${f.scope_ko}\n(누르면 해당 논문 목록)` };
    }).sort((a, b) => b.value - a.value);
    $('#fn-desc').textContent = `주 직무 기준 · HR 관련 ${fmt(hr.length)}편 / 분류된 ${fmt(cls.length)}편 (${pct(hr.length, cls.length, 0)}) · HR 무관 ${fmt(cls.length - hr.length)}편 제외 · ${FN_NOTE}`;
    hBars($('#ch-fn'), rows);
    $('#tv-fn').innerHTML = tableView([{ t: '세부직무' }, { t: '논문 수', num: true }, { t: 'HR 관련 논문 중 비율', num: true }],
      rows.map(r => [r.label, fmt(r.value), r.small]));
    lineTrend({ ids: ['fn-tr-desc', 'fn-tr-legend', 'ch-fn-trend', 'tv-fn-trend'], ps: cls, base: p => p.fn !== 'NONE',
      baseName: 'HR 관련 논문', descHead: '주 직무 8개', label: 'HR 세부직무 비중 추이 꺾은선 그래프',
      series: D.hr_functions.map(f => ({ key: f.code, name: f.name_ko, color: fnColor(f.code), test: p => p.fn === f.code })) });
  }

  /* 키워드 자동 넘김: 3줄만 보이고 일정 시간마다 한 줄씩 위로. 맨 위가 가장 진하고 아래로 갈수록 옅다 */
  const TICKERS = [];
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stopTickers() { while (TICKERS.length) clearInterval(TICKERS.pop()); }
  function startTicker(wrap, n) {
    const ol = wrap.firstElementChild, lis = [...ol.children];
    let idx = 0, paused = false;
    const paint = () => lis.forEach((li, j) => { const d = j - idx; li.dataset.pos = d >= 0 && d < 3 ? d : 'x'; });
    const go = (animate) => {
      ol.style.transition = animate && !reduceMotion() ? 'transform .6s ease' : 'none';
      ol.style.transform = `translateY(${-idx * lis[0].offsetHeight}px)`;
      paint();
    };
    go(false);
    if (n <= 3) return;
    wrap.addEventListener('mouseenter', () => { paused = true; });
    wrap.addEventListener('mouseleave', () => { paused = false; });
    ol.addEventListener('transitionend', e => {
      if (e.target === ol && idx >= n) { idx = 0; go(false); }
    });
    TICKERS.push(setInterval(() => {
      if (paused || document.hidden || !wrap.isConnected) return;
      idx += 1; go(true);
      if (reduceMotion() && idx >= n) { idx = 0; go(false); }
    }, 2800));
  }

  function renderOverview() {
    const ps = filtered();
    const psPeriod = filtered(false);
    const jName = state.journal === 'all' ? '전체 학술지' : JOURNAL[state.journal].name;
    const nJ = new Set(ps.map(p => p.journal_id)).size;
    const medF = median(ps.map(p => p.fwci));
    const oaN = ps.filter(p => p.oa).length;

    const el = $('#tab-overview');
    const feats = FEATURE_IDS.filter(id => PAPER[id] && AS[id] && AS[id].summary);
    el.innerHTML = `
      <section class="sec top">
        <div class="top-kw">
          <div><h2 class="sec-h">뜨는 키워드</h2><div class="panel kwp"><div id="ch-kw"></div></div></div>
          <div><h2 class="sec-h">식는 키워드</h2><div class="panel kwp"><div id="ch-kw-down"></div></div></div>
        </div>
        <div class="top-ins">
        <h2 class="sec-h">지금의 연구 흐름</h2>
        <div class="ins">${INSIGHTS.items.map((x, i) => `
          <article class="ins-i" data-i="${i}" role="button" tabindex="0" aria-label="${esc(x.t)} 자세한 해석 보기"><div class="ins-n">${i + 1}</div><h3>${esc(x.t)}</h3><p>${esc(x.b)}</p>
            <div class="ins-ev">${x.ev.map(e => `<span>${esc(e)}</span>`).join('')}</div><span class="ins-fold" aria-hidden="true"></span></article>`).join('')}
        </div>
        </div>
      </section>
      <div class="top-foot"><p class="note">${esc(INSIGHTS.basis)} · 데이터를 보고 AI(Claude)가 쓴 해석 초안</p><div id="tv-kw"></div></div>

      ${feats.length ? `<section class="sec">
        <div class="sec-hr"><h2 class="sec-h">주목할 논문</h2>
          <button type="button" class="pod-btn" id="pod-toggle" aria-expanded="false" aria-controls="pod" title="세 논문의 논지를 팟캐스트로 듣기">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="5" height="7" fill="currentColor"/><rect x="16" y="14" width="5" height="7" fill="currentColor"/></svg>
            팟캐스트</button></div>
        ${podcastHtml()}
        <div class="arts">${feats.map(id => {
          const p = PAPER[id], a = AS[id], sm = a.summary;
          const lead = (sm.paragraphs && sm.paragraphs[0]) || '';
          return `<button type="button" class="art" data-id="${id}">
            ${FEATURE_FIG[id] ? `<figure class="art-fig"><div class="art-img"><img src="${esc(FEATURE_FIG[id].src)}" alt="${esc(FEATURE_FIG[id].cap)}" loading="lazy"></div>
              <figcaption>${esc(FEATURE_FIG[id].cap)}<span>${esc(figCredit(id))}</span></figcaption></figure>` : ''}
            <div class="art-b">
              <div class="art-k">${esc(sm.section || '')}<span>${esc(p.journal)}</span></div>
              <h3>${sm.headline.map(esc).join('<br>')}</h3>
              <p>${esc(lead)}</p>
              <div class="art-f">${esc(p.date.slice(0, 7).replace('-', '.'))} · FWCI ${fmt(p.fwci, 1)}</div>
            </div></button>`;
        }).join('')}</div>
      </section>` : ''}

      <section class="sec">
        <h2 class="sec-h">연구 주제</h2>
        <div class="grid g2">
        <div class="panel"><div class="ph"><div><h2>주요 연구 주제 Top 12</h2><p class="desc">OpenAlex 대표 주제(primary topic) 기준</p></div></div><div id="ch-topic"></div><div id="tv-topic"></div></div>
        <div class="panel"><div class="ph"><div><h2>주요 연구 주제 추이</h2><p class="desc" id="tr-desc"></p></div></div>
          <div class="legend" id="tr-legend"></div><div class="vchart lchart" id="ch-trend"></div><div id="tv-trend"></div></div>
        </div>
      </section>

      <section class="sec">
        <h2 class="sec-h">수집 현황</h2>
        <div class="grid g4">
          <div class="panel kpi"><div class="v">${fmt(ps.length)}</div><div class="l">논문 수</div><div class="n">${esc(jName)} · ${ym(state.from)}~${ym(state.to)}</div></div>
          <div class="panel kpi"><div class="v">${fmt(nJ)}</div><div class="l">게재 학술지</div><div class="n">수집 대상 18개 중</div></div>
          <div class="panel kpi"><div class="v">${fmt(medF, 2)}</div><div class="l">FWCI 중앙값</div><div class="n">1.0 = 같은 분야·연도 평균 피인용 (극단값 영향이 큰 평균 대신 중앙값)</div></div>
          <div class="panel kpi"><div class="v">${pct(oaN, ps.length)}</div><div class="l">오픈 액세스 비율</div><div class="n">${fmt(oaN)}편이 무료 공개</div></div>
        </div>
        <div class="grid g2 mt">
          <div class="panel"><div class="ph"><div><h2>학술지별 논문 수</h2><p class="desc">선택한 기간 전체 · ${state.journal === 'all' ? '막대에 마우스를 올리면 FWCI 중앙값' : '선택한 학술지 강조'}</p></div></div><div id="ch-journal"></div><div id="tv-journal"></div></div>
          <div class="panel">
            <div class="ph"><div><h2>월별 게재 논문 수</h2><p class="desc">${esc(jName)} · 게재일 기준${MONTHS.includes(PARTIAL_MONTH) && state.to >= PARTIAL_MONTH ? ` · 연한 막대(${ym(PARTIAL_MONTH)})는 ${D.meta.period_to.slice(8)}일까지만 수집된 달` : ''}</p></div></div>
            <div class="vchart" id="ch-month"></div>
            <div id="tv-month"></div>
          </div>
        </div>
      </section>`;
    $$('.art', el).forEach(b => b.addEventListener('click', () => openDetail(b.dataset.id)));
    bindPodcast(el);
    $$('.ins-i', el).forEach(c => {
      c.addEventListener('click', () => openInsight(Number(c.dataset.i)));
      c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openInsight(Number(c.dataset.i)); } });
    });

    // 월별
    const byM = countBy(ps, p => month(p.date));
    const mRows = MONTHS.filter(m => m >= state.from && m <= state.to).map(m => ({
      label: m, value: byM.get(m) || 0, partial: m === PARTIAL_MONTH,
      tip: `${ym(m)}\n${fmt(byM.get(m) || 0)}편${m === PARTIAL_MONTH ? ` (${D.meta.period_to.slice(8)}일까지 수집)` : ''}`,
    }));
    vBars($('#ch-month'), mRows);
    $('#tv-month').innerHTML = tableView([{ t: '월' }, { t: '논문 수', num: true }], mRows.map(r => [ym(r.label), fmt(r.value)]));

    // 학술지
    const byJ = new Map();
    psPeriod.forEach(p => { if (!byJ.has(p.journal_id)) byJ.set(p.journal_id, []); byJ.get(p.journal_id).push(p); });
    const jRows = D.journals.map(j => {
      const arr = byJ.get(j.id) || [];
      const mf = median(arr.map(p => p.fwci));
      return { label: j.name, value: arr.length, dim: state.journal !== 'all' && state.journal !== j.id, mf,
        tip: `${j.name}\n${fmt(arr.length)}편 · FWCI 중앙값 ${fmt(mf, 2)} · OA ${pct(arr.filter(p => p.oa).length, arr.length, 0)}` };
    }).sort((a, b) => b.value - a.value);
    hBars($('#ch-journal'), jRows);
    $('#tv-journal').innerHTML = tableView([{ t: '학술지' }, { t: '논문 수', num: true }, { t: 'FWCI 중앙값', num: true }],
      jRows.map(r => [r.label, fmt(r.value), fmt(r.mf, 2)]));

    // 주제
    const byT = [...countBy(ps, p => p.topic)].sort((a, b) => b[1] - a[1]).slice(0, 12);
    hBars($('#ch-topic'), byT.map(([k, v]) => ({ label: k, value: v, small: pct(v, ps.length), tip: `${k}\n${fmt(v)}편 (${pct(v, ps.length)})` })));
    $('#tv-topic').innerHTML = tableView([{ t: '주제' }, { t: '논문 수', num: true }, { t: '비율', num: true }],
      byT.map(([k, v]) => [k, fmt(v), pct(v, ps.length)]));

    // 주제 추이
    renderTopicTrend(ps, byT.slice(0, 5).map(([k]) => k));

    // 뜨는·식는 키워드
    const kw = keywordShift(ps);
    stopTickers();
    if (kw.note) {
      $('#ch-kw').innerHTML = `<div class="empty">${esc(kw.note)}</div>`; $('#ch-kw-down').innerHTML = ''; $('#tv-kw').innerHTML = '';
    } else {
      const item = (x, i, up) => `<li class="kwgo" data-kw="${esc(x.key)}" role="button" tabindex="0" aria-label="${esc(x.k)} 논문 보기" data-tip="${esc(`${x.k} · 누르면 이 키워드 논문 목록\n최근 ${fmt(x.n)}편 (${fmt(x.sr * 100, 1)}%) · 이전 ${fmt(x.p)}편 (${fmt(x.sp * 100, 1)}%)\n${ym(kw.cut)} 이후 ${fmt(kw.recentN)}편 vs 그 이전 ${fmt(kw.prevN)}편`)}"><div class="kc">
          <span class="kwl-r">${i + 1}</span><span class="kwl-m"><span class="kwl-k">${esc(x.k)}</span><span class="kwl-s">${KO[x.k] ? `<em class="kwl-ko">${esc(KO[x.k])}</em> · ` : ''}${fmt(x.sp * 100, 1)}% → ${fmt(x.sr * 100, 1)}%</span></span>
          <span class="kwl-v">${up ? '▲' : '▼'} ${fmt(Math.abs(x.diff), 1)}%p</span></div></li>`;
      const ticker = (box, arr, up) => {
        if (!arr.length) { box.innerHTML = `<div class="empty">${up ? '상승' : '하락'}한 키워드가 없습니다.</div>`; return; }
        // 끝에 앞쪽 3개를 덧붙여 이어지게 돈다
        const loop = arr.length > 3 ? [...arr, ...arr.slice(0, 3)] : arr;
        box.innerHTML = `<div class="kwt"><ol class="kwl ${up ? 'up' : 'down'}">${loop.map((x, i) => item(x, i % arr.length, up)).join('')}</ol></div>`;
        startTicker(box.querySelector('.kwt'), arr.length);
      };
      ticker($('#ch-kw'), kw.up, true);
      ticker($('#ch-kw-down'), kw.down, false);
      // 키워드를 누르면 논문 탐색에서 그 키워드 논문만 보기
      $$('.top-kw .kwgo').forEach(li => {
        const go = () => { state.kw = li.dataset.kw; state.kw2 = null; state.q = ''; state.xfn = 'all'; state.page = 1; setTab('explore'); };
        li.addEventListener('click', go);
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      $('#tv-kw').innerHTML = tableView([{ t: '키워드' }, { t: '구분' }, { t: '이전 비율', num: true }, { t: '최근 비율', num: true }, { t: '차이(%p)', num: true }],
        [...kw.up.map(x => [x.k, '상승', x]), ...kw.down.map(x => [x.k, '하락', x])]
          .map(([k, g, x]) => [k, g, fmt(x.sp * 100, 1) + '%', fmt(x.sr * 100, 1) + '%', (x.diff > 0 ? '+' : '−') + fmt(Math.abs(x.diff), 1)]));
    }
  }

  /* ---------- 탭 2: 주요 논문 Top 10 ---------- */
  function fnChip(m) {
    const f = FN[m.function];
    return `<span class="chip${m.role === 'primary' ? ' primary' : ''}"><span class="dot" style="background:${fnColor(m.function)}"></span>${esc(f ? f.name_ko : fnShort(m.function))}${m.role === 'primary' ? ' · 주' : ''}</span>`;
  }
  function uniqFnMaps(maps) {
    const seen = new Set();
    return maps.filter(m => { if (seen.has(m.function)) return false; seen.add(m.function); return true; });
  }

  // 세부직무별 Top 10 (직무마다 10편). 없으면 전체 Top 10만 보여 준다
  const FTOP = D.function_top10 || {};
  const HAS_FTOP = Object.keys(FTOP).length > 0;
  const FTOP_OF = {};   // 논문 → [{fn, rank}]
  Object.entries(FTOP).forEach(([fn, arr]) => arr.forEach(t => (FTOP_OF[t.id] = FTOP_OF[t.id] || []).push({ fn, rank: t.rank })));
  const ready = id => !!(AS[id] && AS[id].summary);

  function topCard(t, fnCode) {
    const p = PAPER[t.id], a = AS[t.id] || {}, s = a.summary;
    const head = s ? s.headline.map(esc).join('<br>') : esc(p.title);
    const chips = t.mappings && t.mappings.length
      ? uniqFnMaps(t.mappings).map(fnChip).join('')
      : (p.fn && FN[p.fn] ? `<span class="chip"><span class="dot" style="background:${fnColor(p.fn)}"></span>${esc(FN[p.fn].name_ko)} · AI 분류(초록)</span>` : '');
    const other = TOP[t.id] && fnCode ? `<span class="tag">전체 Top ${TOP[t.id].rank}</span>` : '';
    return `<button type="button" class="c10${s ? '' : ' wait'}" data-id="${t.id}">
      <div class="rank">${t.rank}</div>
      <div>
        <div class="meta">${s && s.section ? `<span class="tag">${esc(s.section)}</span>` : ''}${other}<span>${esc(p.journal)} · ${p.year}</span>
          <span>FWCI ${fmt(t.fwci_at_selection, 1)}</span>${t.hr_relevance ? `<span class="rel">HR 관련도 ${REL[t.hr_relevance] || '–'}</span>` : ''}
          ${s ? '' : '<span class="prep">요약·인포그래픽 준비 중</span>'}</div>
        <h3>${head}</h3>
        ${s ? `<div class="en">${esc(p.title)}</div>` : `<div class="en">${esc(p.authors.slice(0, 3).join(', '))}${p.authors.length > 3 ? ' 외' : ''}</div>`}
        <div class="chips">${chips}</div>
      </div></button>`;
  }

  function renderTop10() {
    const allBy = countBy(D.papers, p => p.fn);
    if (HAS_FTOP && state.fn === null && !state.fnAll) state.fn = 'F1';   // 처음엔 첫 직무
    const sel = state.fn && HAS_FTOP ? null : 'all';
    const list = sel ? D.top10 : (FTOP[state.fn] || []);
    const f = state.fn ? FN[state.fn] : null;
    const nReady = arr => arr.filter(t => ready(t.id)).length;
    // 시안: 직무 타일에 최근 비중 변화 표시 (뜨는 키워드와 같은 기준: 최근 6개월 vs 그 이전, HR 관련 논문 중 비율)
    const kcut = keywordShift(D.papers).cut;
    const hrP = D.papers.filter(p => p.fn && p.fn !== 'NONE');
    const recP = hrP.filter(p => month(p.date) >= kcut), prevP = hrP.filter(p => month(p.date) < kcut);
    const shareIn = (arr, c) => arr.length ? arr.filter(p => p.fn === c).length / arr.length * 100 : 0;
    const trendBadge = c => {
      if (!kcut || !recP.length || !prevP.length) return '';
      const d = shareIn(recP, c) - shareIn(prevP, c);
      const tip = `최근 6개월(${ym(kcut)}~) HR 관련 논문 중 ${fmt(shareIn(recP, c), 1)}% · 그 이전 ${fmt(shareIn(prevP, c), 1)}%`;
      return Math.abs(d) < 0.5 ? `<span class="fn-tr flat" title="${esc(tip)}">최근 비슷</span>`
        : `<span class="fn-tr ${d > 0 ? 'up' : 'down'}" title="${esc(tip)}">최근 ${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d), 1)}%p</span>`;
    };

    $('#tab-top10').innerHTML = `
      <div class="panel">
        <div class="ph"><div><h2>직무별 추천 논문</h2>
          <p class="desc">내 업무 분야를 고르면, 최근 연구 가운데 가장 주목받은 논문 10편을 한국어 요약·인포그래픽과 함께 보여 줍니다.</p>
          <p class="desc muted" data-tip="${esc(`APQC PCF 7.1~7.8 기준 8개 세부직무마다 FWCI(분야 평균 대비 피인용) 상위 10편\n직무 배정은 ${FN_NOTE}(주 직무 기준) · 정기 갱신 때마다 다시 선정`)}">선정 기준 ⓘ 인용 영향력(FWCI) 상위 · 매월 갱신</p></div></div>
        <div class="fn-strip">${HAS_FTOP ? D.hr_functions.map(fx => {
          const arr = FTOP[fx.code] || [];
          return `<button type="button" class="fn-tile" data-fn="${fx.code}" aria-pressed="${state.fn === fx.code}" data-tip="${esc(fx.name_ko + '\nPCF ' + fx.pcf_hierarchy_id + ' ' + fx.name_en + '\n' + fx.scope_ko)}">
            <span class="dot" style="background:${fnColor(fx.code)}"></span>
            <span><span class="nm">${esc(fx.name_ko)}</span>${HAS_FN ? trendBadge(fx.code) : ''}<br><span class="ct">Top 10 · 요약 ${nReady(arr)}/${arr.length}편</span>${HAS_FN ? `<br><span class="ct">전체 ${fmt(allBy.get(fx.code) || 0)}편</span>` : ''}</span></button>`;
        }).join('') : ''}
          <button type="button" class="fn-tile" data-fn="all" aria-pressed="${!!sel}" data-tip="직무와 관계없이 수집 기간 전체 논문 중 FWCI 상위 10편">
            <span class="dot" style="background:var(--ink2)"></span>
            <span><span class="nm">전체 Top 10</span><br><span class="ct">직무 구분 없이 · 요약 ${nReady(D.top10)}/${D.top10.length}편</span></span></button>
        </div>
      </div>
      <div class="ph mt"><div><h2>${sel ? '분야 전체 추천 논문 10편' : `${esc(f.name_ko)} 추천 논문 10편`}</h2>
        <p class="desc">선정일 ${esc(sel ? D.meta.counts.top10_selected_on : D.meta.counts.function_top10_selected_on)} · ${sel
          ? '수집 기간 전체 논문 중 FWCI 상위 10편'
          : `AI 자동 분류의 주 직무가 ${esc(f.name_ko)}인 논문 ${fmt(allBy.get(f.code) || 0)}편 중 FWCI 상위 10편`} (위 필터와 무관) · 카드를 누르면 요약·인포그래픽·원문을 봅니다</p></div></div>
      <div class="cards">${list.map(t => topCard(t, sel ? null : state.fn)).join('') || '<div class="empty">선정된 논문이 없습니다.</div>'}</div>
      ${HAS_FN ? `<section class="sec fn-flow">
        <h2 class="sec-h">직무별 연구 흐름</h2>
        <p class="sec-lead">어느 직무 분야 연구가 많고, 최근 늘거나 줄고 있는지 보여 줍니다. 막대를 누르면 그 분야 논문 전체를 볼 수 있습니다.</p>
        <div class="grid g2">
        <div class="panel"><div class="ph"><div><h2>직무 분야별 논문 수</h2><p class="desc" id="fn-desc"></p></div>
          <button class="ghost" type="button" id="fn-go" style="white-space:nowrap;flex:none" title="논문 탐색에서 HR 관련 논문 보기">논문 보기 →</button></div><div id="ch-fn"></div><div id="tv-fn"></div></div>
        <div class="panel"><div class="ph"><div><h2>직무 분야 비중 추이</h2><p class="desc" id="fn-tr-desc"></p></div></div>
          <div class="legend" id="fn-tr-legend"></div><div class="vchart lchart" id="ch-fn-trend"></div><div id="tv-fn-trend"></div></div>
        </div>
      </section>` : ''}`;

    $$('.fn-tile').forEach(b => b.addEventListener('click', () => {
      state.fn = b.dataset.fn === 'all' ? null : b.dataset.fn; state.fnAll = b.dataset.fn === 'all'; renderTop10();
    }));
    $$('.c10').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.id)));
    // 시안: 연구 동향에 있던 'HR 직무별 흐름'을 이 화면 아래로 옮김 (필터 없이 수집 기간 전체 기준)
    if (HAS_FN) {
      renderFunctions(D.papers);
      const go = v => { state.xfn = v; state.page = 1; setTab('explore'); };
      $('#fn-go').addEventListener('click', () => go('HR'));
      $$('#ch-fn .hrow[data-key]').forEach(r => {
        r.addEventListener('click', () => go(r.dataset.key));
        r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(r.dataset.key); } });
      });
    }
  }

  /* ---------- 상세 (요약·인포그래픽·원문) ---------- */
  /* 연구 흐름 카드를 누르면 자세한 해석 (근거 수치·주의할 점·관련 논문) */
  function openInsight(i) {
    const x = INSIGHTS.items[i], m = x.more || {};
    const dlg = $('#detail');
    const papers = (m.papers || []).filter(id => PAPER[id]);
    dlg.innerHTML = `
      <div class="d-head ins-h">
        <div style="min-width:0">
          <div class="d-meta"><span class="tag">지금의 연구 흐름 ${i + 1}</span><span>${esc(INSIGHTS.basis)}</span></div>
          <h2 id="d-title">${esc(x.t)}</h2>
        </div>
        <div class="d-act"><button class="btn" type="button" id="d-close" aria-label="닫기">닫기 ✕</button></div>
      </div>
      <div class="d-body ins-d">
        <section class="d-sec ins-main"><p class="ins-lead">${esc(x.b)}</p>${(m.paras || []).map(t => `<p>${esc(t)}</p>`).join('')}</section>
        ${m.ev ? `<section class="d-sec"><h3>근거 수치</h3><table class="tbl"><tbody>${m.ev.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${esc(v)}</td></tr>`).join('')}</tbody></table></section>` : ''}
        ${m.note ? `<section class="d-sec"><h3>읽을 때 주의할 점</h3><p class="ins-note">${esc(m.note)}</p></section>` : ''}
        ${papers.length ? `<section class="d-sec"><h3>관련 논문</h3><div class="ins-papers">${papers.map(id => {
          const p = PAPER[id], sm = AS[id] && AS[id].summary;
          return `<button type="button" class="ins-p" data-id="${id}"><span class="ins-p-k">${esc(p.journal)} · ${esc(p.year)}</span>
            <strong>${sm ? sm.headline.map(esc).join(' ') : esc(p.title)}</strong><span class="ins-p-en">${esc(p.title)}</span></button>`;
        }).join('')}</div></section>` : ''}
        ${(m.kws || m.fns) ? `<section class="d-sec"><h3>논문 더 보기</h3><div class="ins-go">${
          (m.kws || []).map(([k, l]) => `<button type="button" class="btn" data-kw="${esc(k)}">키워드: ${esc(l)} →</button>`).join('')}${
          (m.fns || []).filter(f => FN[f]).map(f => `<button type="button" class="btn" data-fn="${f}">${esc(FN[f].name_ko)} 논문 →</button>`).join('')}</div></section>` : ''}
        <p class="ins-note">데이터를 보고 AI(Claude)가 쓴 해석 초안입니다. 인용·공유 전에 원문과 수치를 확인하세요.</p>
      </div>
      ${chatSideHtml({ fab: '이 흐름에 질문', title: '이 연구 흐름에 묻기', sub: x.t,
        ex: ['이 흐름이 우리 회사 HR에 주는 의미는?', '이 변화를 보여주는 대표 논문을 알려 주세요', '이 수치를 해석할 때 주의할 점은?', '경영진 보고용 한 문단으로 정리해 주세요'],
        note: '대시보드 집계와 수집 논문을 근거로 AI(Claude)가 답합니다. 인용 전에 원문과 수치를 확인하세요.' })}`;
    $('#d-close').addEventListener('click', () => dlg.close());
    setupInsightChat(i, dlg);
    $$('.ins-p', dlg).forEach(b => b.addEventListener('click', () => { dlg.close(); openDetail(b.dataset.id); }));
    $$('[data-kw]', dlg).forEach(b => b.addEventListener('click', () => {
      dlg.close(); state.kw = b.dataset.kw; state.kw2 = null; state.q = ''; state.xfn = 'all'; state.page = 1; setTab('explore'); }));
    $$('[data-fn]', dlg).forEach(b => b.addEventListener('click', () => {
      dlg.close(); state.kw = null; state.kw2 = null; state.q = ''; state.xfn = b.dataset.fn; state.page = 1; setTab('explore'); }));
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  /* 논문 상세: 인포그래픽(HR 시사점이 맨 위) → 원문 Figure(필요한 논문만) → 전체 요약 → 이 논문에 묻기.
     요약이 없는 논문도 열 수 있다 (서지 정보 + 질문). */
  function openDetail(id) {
    const p = PAPER[id]; if (!p) return;
    const t = TOP[id], a = AS[id] || {}, s = a.summary, cx = CTX[id] || {};
    const figs = FIGS[id] || [];
    const dlg = $('#detail');
    const head = s ? s.headline.map(esc).join('<br>') : esc(p.title);
    const doiUrl = p.doi || p.url;
    const au = p.authors.slice(0, 6).join(', ') + (p.authors.length > 6 ? ` 외 ${p.authors.length - 6}명` : '');
    dlg.innerHTML = `
      <div class="d-head">
        <div style="min-width:0">
          <div class="d-meta">
            ${t ? `<span class="tag">Top ${t.rank}</span>` : ''}${(FTOP_OF[id] || []).map(x => `<span class="tag">${fnShort(x.fn)} Top ${x.rank}</span>`).join('')}${s && s.section ? `<span class="tag">${esc(s.section)}</span>` : ''}
            <span>${esc(p.journal)} · ${esc(p.date)}</span><span>FWCI ${fmt(p.fwci, 1)} · 피인용 ${fmt(p.cited)}</span></div>
          <h2 id="d-title">${head}</h2>
          <p class="src">${esc(s ? s.based_on : au)}</p>
        </div>
        <div class="d-act">
          ${s ? `<button class="btn" type="button" id="d-jw" title="논문 브리핑을 텍스트 파일로 내려받기">논문 브리핑 ⤓</button>` : ''}
          ${a.pdf
            ? `<a class="btn pri" href="${esc(a.pdf)}" target="_blank" rel="noopener">원문 PDF${a.pdf_kb ? ` (${fmt(a.pdf_kb / 1024, 1)}MB)` : ''}</a>
               <a class="btn" ${doiUrl ? `href="${esc(doiUrl)}" target="_blank" rel="noopener"` : 'aria-disabled="true"'}>DOI</a>`
            : `<a class="btn pri" ${doiUrl ? `href="${esc(doiUrl)}" target="_blank" rel="noopener"` : 'aria-disabled="true"'}>원문 보기 (출판사)</a>`}
          <button class="btn" type="button" id="d-close" aria-label="닫기">닫기 ✕</button>
        </div>
      </div>
      <div class="d-body d-col">
        ${s ? `
        <figure class="d-ig">${a.infographic ? `<img src="${esc(a.infographic)}" alt="인포그래픽: ${esc(s.headline.join(' '))}">` : ''}</figure>
        ${(s.key_text || s.paragraphs[0]) ? `<section class="d-sec d-prac"><h3>핵심 한 단락</h3><p class="d-para">${esc(s.key_text || s.paragraphs[0])}</p>
          <p class="ins-note">우리 조직에 맞춰 묻고 싶다면 오른쪽 아래 <b>논문에 질문</b>을 누르세요. 연구 방법·표본·원문 그림은 아래 연구자용 정보에 있습니다.</p></section>` : ''}
        <details class="d-sec d-full d-research"><summary>연구자용 정보 · 요약 전문${figs.length ? ' · 원문 그림' : ''} · 인용 정보</summary>
        ${citeHtml(p)}
        ${figs.length ? `<section class="d-sec d-figs"><h3>원문 그림</h3>${figs.map(f => `
          <figure class="pfig"><div class="pfig-img"><img src="${esc(f.src)}" alt="${esc(f.cap_en)}" loading="lazy"></div>
            <div class="pfig-cap"><strong>${esc(f.cap_ko)}</strong><p>${esc(f.look)}</p>
            <span class="pfig-src">${esc(f.cap_en)}${f.page ? ` · 원문 PDF ${f.page}쪽` : ''} · ${esc(figBy(p))} · ${esc(f.license)}</span></div></figure>`).join('')}</section>` : ''}
        <section class="d-sec"><h3>요약 전문</h3>
          ${s.paragraphs.map(x => `<p class="d-para">${esc(x)}</p>`).join('')}
          <p class="ins-note">${esc(s.author || 'AI 초안')} · ${esc(s.written_at || '')} · 원문과 대조해 확인 후 활용하세요</p></section>
        </details>`
        : `
        <section class="d-sec d-meta-only">
          <h3>논문 정보</h3>
          ${p.fn && FN[p.fn] ? `<p><span class="fnc"><span class="dot" style="background:${fnColor(p.fn)}"></span>${esc(FN[p.fn].name_ko)}</span> <span class="muted">${esc(p.fn_why || '')} (AI 자동 분류)</span></p>` : ''}
          <div class="d-kws">${p.keywords.slice(0, 12).map(k => `<span class="chip">${esc(k)}</span>`).join('')}</div>
          <p class="ins-note">이 논문은 아직 한국어 요약이 없습니다. 아래 질문 답변은 제목·키워드 같은 서지 정보만 보고 쓰므로 내용은 원문에서 확인하세요.</p>
        </section>
        ${citeHtml(p)}`}
        ${chatSideHtml({ fab: '논문에 질문', title: '이 논문에 묻기', sub: s ? s.headline.join(' ') : p.title,
          ex: s ? ['우리 회사에 적용하려면 무엇부터 해야 하나요?', '연구 방법과 표본을 쉽게 설명해 주세요', '이 연구의 한계는 무엇인가요?', '핵심 수치를 보고서에 쓸 문장으로 정리해 주세요']
            : ['이 논문은 무엇을 다루나요?', 'HR 실무와 어떤 관련이 있나요?'],
          note: (cx.full ? `원문 본문(${cx.lic} 공개 논문)과 요약을 근거로 AI(Claude)가 답합니다.` : s ? '요약·HR 매핑 근거 인용을 바탕으로 AI(Claude)가 답합니다. 원문 본문은 저작권 때문에 넣지 않았습니다.' : '서지 정보만 보고 AI(Claude)가 답합니다.') + ' 인용 전에 원문을 확인하세요.' })}
      </div>`;
    $('#d-close').addEventListener('click', () => dlg.close());
    const jw = $('#d-jw'); if (jw) jw.addEventListener('click', () => downloadSummary(p, s, doiUrl, a));
    bindCite(dlg, p);
    setupPaperChat(id, dlg);
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  /* 시안: 연구자용 인용 정보 (본문 인용문 · BibTeX) */
  function citeText(p) {
    const au = p.authors || [];
    const who = au.length > 20 ? au.slice(0, 19).join(', ') + ', … ' + au[au.length - 1] : au.join(', ');
    const doi = p.doi ? p.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, 'https://doi.org/') : (p.url || '');
    return `${who} (${p.year}). ${p.title}. ${p.journal}.${doi ? ' ' + doi : ''}`;
  }
  function citeBib(p) {
    const last = ((p.authors || [])[0] || 'anon').trim().split(/\s+/).pop().normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
    const word = (p.title || '').split(/\s+/).find(w => w.length > 3) || 'paper';
    const key = `${last}${p.year}${word.replace(/[^A-Za-z]/g, '').toLowerCase()}`;
    const doi = p.doi ? p.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '';
    return `@article{${key},\n  title = {${p.title}},\n  author = {${(p.authors || []).join(' and ')}},\n  journal = {${p.journal}},\n  year = {${p.year}}${doi ? `,\n  doi = {${doi}}` : ''}\n}`;
  }
  const citeHtml = p => `<section class="d-sec d-cite"><h3>인용 정보</h3><p class="cite-t">${esc(citeText(p))}</p>
    <div class="cite-b"><button type="button" class="btn" data-cite="text">인용문 복사</button><button type="button" class="btn" data-cite="bib">BibTeX 복사</button><span class="cite-ok muted" aria-live="polite"></span></div></section>`;
  function bindCite(root, p) {
    $$('[data-cite]', root).forEach(b => b.addEventListener('click', async () => {
      const t = b.dataset.cite === 'bib' ? citeBib(p) : citeText(p);
      const ok = b.parentElement.querySelector('.cite-ok');
      try { await navigator.clipboard.writeText(t); ok.textContent = '복사했습니다'; }
      catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); ok.textContent = '복사했습니다'; } catch (e2) { ok.textContent = '복사하지 못했습니다'; } ta.remove(); }
      setTimeout(() => { ok.textContent = ''; }, 2000);
    }));
  }
  const figBy = p => {
    const last = n => (n || '').trim().split(/\s+/).pop();
    const au = p.authors || [];
    return au.length > 2 ? `${last(au[0])} et al. (${p.year})` : au.length === 2 ? `${last(au[0])} & ${last(au[1])} (${p.year})` : `${last(au[0])} (${p.year})`;
  };
  /* 논문 브리핑을 텍스트 파일(UTF-8, 메모장에서 한글 깨짐 방지용 BOM 포함)로 내려받기. HR 시사점을 맨 위에 둔다 */
  function downloadSummary(p, s, doiUrl, a) {
    const lines = [
      'HR Research Radar · 논문 브리핑',
      '',
      ...s.headline,
      '',
      s.based_on || p.title,
      `${p.journal} · ${p.date}${doiUrl ? ' · ' + doiUrl : ''}`,
      '',
      ...(a && a.takeaways ? ['[HR 시사점]', ...a.takeaways.map(x => '- ' + x), ''] : []),
      '[요약]',
      ...s.paragraphs.flatMap(x => [x, '']),
      `${s.author || 'AI 초안'} · ${s.written_at || ''} · 원문과 대조해 확인 후 활용하세요`
    ];
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `논문브리핑_${p.id}.txt`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('#detail').addEventListener('click', e => { if (e.target.id === 'detail') e.target.close(); });
  $('#detail').addEventListener('close', e => e.target.classList.remove('chat-open'));
  // Esc: 질문 창이 열려 있으면 질문 창만 닫는다
  $('#detail').addEventListener('cancel', e => { const x = $('#pc-x'); if (e.target.classList.contains('chat-open') && x) { e.preventDefault(); x.click(); } });  // 바깥 클릭 닫기

  /* ---------- 탭: 연구주제 관계도 (키워드 동시출현 네트워크) ---------- */
  // 키워드 정리표(config/keyword_aliases.csv): 비슷한 키워드는 대표 키워드로 합치고, 연구방법·일반 용어는 뺀다
  const KW_ALIAS = D.kw_alias || {};
  const KW_LABEL = new Map();
  const normKw = k => {
    const l = k.trim().toLowerCase();
    if (l in KW_ALIAS) {
      const c = KW_ALIAS[l];
      if (!c) return null;
      const cl = c.toLowerCase();
      if (!KW_LABEL.has(cl)) KW_LABEL.set(cl, c);
      return cl;
    }
    if (!KW_LABEL.has(l)) KW_LABEL.set(l, k.trim());
    return l;
  };
  const PKW = new Map(D.papers.map(p => [p.id, [...new Set(p.keywords.map(normKw).filter(Boolean))]]));
  const kwLabel = k => KW_LABEL.get(k) || k;
  const isTheory = k => /theor(y|ies)\b|-based view|model$/.test(k);
  const nwMemo = {};

  function buildNet(ps, N, theory) {
    const cnt = new Map(), fnc = new Map();
    ps.forEach(p => PKW.get(p.id).forEach(k => {
      if (!theory && isTheory(k)) return;
      cnt.set(k, (cnt.get(k) || 0) + 1);
      if (p.fn) { const m = fnc.get(k) || {}; m[p.fn] = (m[p.fn] || 0) + 1; fnc.set(k, m); }
    }));
    const minN = ps.length >= 300 ? 3 : 2;
    const nodes = [...cnt].filter(([, n]) => n >= minN).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, N)
      .map(([k, n]) => {
        const fs = Object.entries(fnc.get(k) || {}).sort((a, b) => b[1] - a[1]);
        const top = fs[0];
        // 주 직무 색: 이 키워드 논문 중 한 직무가 35% 이상이면 그 직무, 아니면 '여러 직무'
        const dom = top && top[0] !== 'NONE' && top[1] / n >= 0.35 ? top[0] : null;
        return { k, n, fs, dom, theory: isTheory(k) };
      });
    const idx = new Map(nodes.map((d, i) => [d.k, i]));
    const co = new Map();
    ps.forEach(p => {
      const ks = PKW.get(p.id).filter(k => idx.has(k)).map(k => idx.get(k)).sort((a, b) => a - b);
      for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
        const key = ks[a] * 1000 + ks[b]; co.set(key, (co.get(key) || 0) + 1);
      }
    });
    const minC = ps.length >= 300 ? 3 : 2;
    let all = [];
    co.forEach((c, key) => {
      const a = Math.floor(key / 1000), b = key % 1000;
      if (c < minC) return;
      const lift = c * ps.length / (nodes[a].n * nodes[b].n);
      if (lift <= 1) return;                                   // 우연보다 자주 함께 나온 쌍만
      all.push({ a, b, c, s: c / Math.sqrt(nodes[a].n * nodes[b].n) });   // 연관 강도(코사인)
    });
    // 각 키워드마다 가장 강한 연결 4개만 남겨 선이 엉키지 않게
    const keep = new Set();
    nodes.forEach((_, i) => all.filter(e => e.a === i || e.b === i).sort((x, y) => y.s - x.s).slice(0, 4).forEach(e => keep.add(e)));
    // 기준을 넘는 연결이 없는 키워드도 가장 자주 함께 나온 키워드 하나와는 잇는다 (2편 이상)
    nodes.forEach((_, i) => {
      if ([...keep].some(e => e.a === i || e.b === i)) return;
      let best = null;
      co.forEach((c, key) => {
        const a = Math.floor(key / 1000), b = key % 1000;
        if ((a === i || b === i) && c >= 2 && (!best || c > best.c)) best = { a, b, c, s: c / Math.sqrt(nodes[a].n * nodes[b].n) };
      });
      if (best) { keep.add(best); all.push(best); }
    });
    const edges = [...keep];
    nodes.forEach(d => { d.nb = []; });
    all.forEach(e => { nodes[e.a].nb.push({ i: e.b, c: e.c, s: e.s }); nodes[e.b].nb.push({ i: e.a, c: e.c, s: e.s }); });
    nodes.forEach(d => d.nb.sort((x, y) => y.c - x.c || y.s - x.s));
    return { nodes, edges };
  }

  // 힘 기반 배치 (Fruchterman-Reingold). 시작 위치를 고정해 같은 조건이면 늘 같은 그림
  function layoutNet(nodes, edges, W, H) {
    const n = nodes.length;
    if (!n) return;
    const cx = W / 2, cy = H / 2;
    nodes.forEach((d, i) => {
      const a = i * 2.399963, r = Math.sqrt((i + 0.5) / n) * 0.45;
      d.x = cx + r * W * Math.cos(a); d.y = cy + r * H * Math.sin(a);
    });
    const k = Math.sqrt(W * H / n) * 0.75;
    const maxS = Math.max(...edges.map(e => e.s), 0.01);
    const IT = 320;
    for (let it = 0; it < IT; it++) {
      const temp = (W / 12) * (1 - it / IT) + 0.5;
      const dx = new Float64Array(n), dy = new Float64Array(n);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        let x = nodes[i].x - nodes[j].x, y = nodes[i].y - nodes[j].y;
        const d = Math.max(Math.hypot(x, y), 0.5), f = k * k / d;
        x /= d; y /= d;
        dx[i] += x * f; dy[i] += y * f; dx[j] -= x * f; dy[j] -= y * f;
      }
      edges.forEach(e => {
        const A = nodes[e.a], B = nodes[e.b];
        let x = A.x - B.x, y = A.y - B.y;
        const d = Math.max(Math.hypot(x, y), 0.5), f = d * d / k * (0.4 + e.s / maxS);
        x /= d; y /= d;
        dx[e.a] -= x * f; dy[e.a] -= y * f; dx[e.b] += x * f; dy[e.b] += y * f;
      });
      for (let i = 0; i < n; i++) {
        const d = nodes[i];
        dx[i] -= (d.x - cx) * 1.6; dy[i] -= (d.y - cy) * 1.6 * (W / H);   // 중심으로 당김 (외톨이 키워드가 멀리 튀지 않게, 가로로 넓게)
        const len = Math.hypot(dx[i], dy[i]) || 1, m = Math.min(len, temp);
        d.x += dx[i] / len * m; d.y += dy[i] / len * m;
      }
    }
    // 화면에 맞추기 (가장자리는 라벨 자리)
    const pad = { l: 24, r: 24, t: 22, b: 22 };
    const xs = nodes.map(d => d.x), ys = nodes.map(d => d.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const sx = (W - pad.l - pad.r) / Math.max(1, x1 - x0), sy = (H - pad.t - pad.b) / Math.max(1, y1 - y0);
    nodes.forEach(d => { d.x = pad.l + (d.x - x0) * sx; d.y = pad.t + (d.y - y0) * sy; });
    // 겹침 풀기
    for (let it = 0; it < 40; it++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = nodes[i], B = nodes[j];
      const x = B.x - A.x, y = B.y - A.y, d = Math.hypot(x, y) || 0.1, min = A.r + B.r + 3;
      if (d < min) { const m = (min - d) / 2, ux = x / d, uy = y / d; A.x -= ux * m; A.y -= uy * m; B.x += ux * m; B.y += uy * m; }
    }
    nodes.forEach(d => { d.x = Math.min(W - d.r - 2, Math.max(d.r + 2, d.x)); d.y = Math.min(H - d.r - 2, Math.max(d.r + 2, d.y)); });
  }

  function renderNetwork() {
    const ps = filtered();
    const jName = state.journal === 'all' ? '전체 학술지' : JOURNAL[state.journal].name;
    const el = $('#tab-network');
    el.innerHTML = `<div class="panel">
      <div class="ph"><div><h2>연구주제 관계도</h2><p class="desc" id="nw-desc"></p></div></div>
      <div class="toolbar">
        <label>키워드 수 <select id="nw-n">${[30, 45, 60, 80].map(v => `<option value="${v}">${v}개</option>`).join('')}</select></label>
        <label><input type="checkbox" id="nw-th"> 이론 키워드 포함</label>
        <span class="cnt">원 크기 = 논문 수 · 선 = 한 논문에 함께 나온 키워드 · 색 = 가장 많은 HR 직무</span>
      </div>
      <div class="legend" id="nw-legend"></div>
      <div class="nw-wrap"><div class="nw-chart" id="nw-chart"></div><aside class="nw-side" id="nw-side" aria-live="polite"></aside></div>
      <div id="tv-nw"></div></div>`;
    const nwN = state.nwN || ($('#nw-chart').clientWidth < 600 ? 30 : 45);
    $('#nw-n').value = nwN; $('#nw-th').checked = state.nwTheory;
    $('#nw-n').addEventListener('change', e => { state.nwN = Number(e.target.value); renderNetwork(); });
    $('#nw-th').addEventListener('change', e => { state.nwTheory = e.target.checked; renderNetwork(); });

    const chart = $('#nw-chart');
    const W = Math.max(300, chart.clientWidth || 800), H = W < 600 ? 460 : 580;
    const memoKey = [state.journal, state.from, state.to, nwN, state.nwTheory, W].join('|');
    let net = nwMemo[memoKey];
    if (!net) {
      net = buildNet(ps, nwN, state.nwTheory);
      const maxN = Math.max(1, ...net.nodes.map(d => d.n));
      net.nodes.forEach(d => { d.r = 5 + (W < 600 ? 11 : 19) * Math.sqrt(d.n / maxN); });
      layoutNet(net.nodes, net.edges, W, H);
      Object.keys(nwMemo).forEach(k => delete nwMemo[k]);    // 최근 1개만 보관
      nwMemo[memoKey] = net;
    }
    const { nodes, edges } = net;
    if (state.nwSel && !nodes.some(d => d.k === state.nwSel)) state.nwSel = null;

    $('#nw-desc').textContent = `${jName} · ${ym(state.from)}~${ym(state.to)} · 논문 ${fmt(ps.length)}편에서 많이 나온 키워드 ${fmt(nodes.length)}개 · ` +
      `선은 우연보다 자주 함께 나온 쌍 중 키워드마다 가장 강한 4개 · OpenAlex 키워드 기준${HAS_FN ? ' · 직무는 ' + FN_NOTE : ''}`;
    const used = new Set(nodes.map(d => d.dom));
    $('#nw-legend').innerHTML = D.hr_functions.filter(f => used.has(f.code)).map(f =>
      `<span class="lg"><span class="nw-sw" style="background:${fnColor(f.code)}"></span><span>${esc(f.name_ko)}</span></span>`).join('') +
      (used.has(null) ? '<span class="lg"><span class="nw-sw" style="background:var(--muted)"></span><span>여러 직무 · HR 무관</span></span>' : '');

    if (nodes.length < 3) {
      chart.innerHTML = '<div class="empty">키워드가 충분하지 않습니다. 학술지나 기간을 넓혀 보세요.</div>';
      $('#nw-side').innerHTML = ''; $('#tv-nw').innerHTML = ''; return;
    }
    const maxC = Math.max(...edges.map(e => e.c), 1);
    // 큰 키워드부터 이름을 붙이되, 이미 붙인 이름·원과 겹치면 생략 (강조할 때는 모두 표시)
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    // 이름 자리 후보: 오른쪽 → 왼쪽 → 아래 → 위. [글자 x, 글자 y(기준선), 정렬, 상자]
    const cands = d => {
      const w = kwLabel(d.k).length * (d.big ? 7.4 : 6.8);
      return [
        [d.x + d.r + 4, d.y + 4, 'start', [d.x + d.r + 4, d.y - 8, d.x + d.r + 4 + w, d.y + 7]],
        [d.x - d.r - 4, d.y + 4, 'end', [d.x - d.r - 4 - w, d.y - 8, d.x - d.r - 4, d.y + 7]],
        [d.x, d.y + d.r + 13, 'middle', [d.x - w / 2, d.y + d.r + 2, d.x + w / 2, d.y + d.r + 16]],
        [d.x, d.y - d.r - 5, 'middle', [d.x - w / 2, d.y - d.r - 16, d.x + w / 2, d.y - d.r - 2]],
      ].filter(c => c[3][0] >= 0 && c[3][2] <= W && c[3][1] >= 0 && c[3][3] <= H);
    };
    const circ = o => [o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r];
    // idx(큰 순서) 키워드에 이름 자리를 정한다. force 안의 키워드는 자리가 없어도 원과 겹치는 자리라도 쓴다
    const place = (idx, force) => {
      const bx = [], pos = new Map(), others = idx.map(j => circ(nodes[j]));
      idx.forEach((i, n) => {
        const cs = cands(nodes[i]);
        const ok = cs.find(c => !bx.some(x => hit(x, c[3])) && !others.some((o, m) => m !== n && hit(c[3], o)));
        const pick = ok || (force.has(i) ? cs.find(c => !bx.some(x => hit(x, c[3]))) : null);
        if (pick) { bx.push(pick[3]); pos.set(i, pick); }
      });
      return pos;
    };
    nodes.forEach((d, i) => { d.big = i < 8; });
    const lblPos = place(nodes.map((_, i) => i), new Set(nodes.slice(0, 8).map((_, i) => i)));   // 가장 큰 8개는 꼭 이름 표시
    const showLbl = new Set(lblPos.keys());
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="연구주제 키워드 관계도">`;
    s += '<g class="nw-edges">' + edges.map(e => {
      const A = nodes[e.a], B = nodes[e.b];
      return `<line data-a="${e.a}" data-b="${e.b}" x1="${A.x.toFixed(1)}" y1="${A.y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}" stroke-width="${(0.8 + 3.2 * e.c / maxC).toFixed(2)}"/>`;
    }).join('') + '</g><g class="nw-nodes">';
    nodes.forEach((d, i) => {
      const fsTxt = d.fs.slice(0, 3).map(([f, c]) => `${f === 'NONE' ? 'HR 무관' : FN[f].name_ko} ${fmt(c)}편`).join(' · ');
      const tip = `${kwLabel(d.k)}${d.theory ? ' (이론)' : ''}\n논문 ${fmt(d.n)}편${fsTxt ? '\n' + fsTxt : ''}\n함께 많이 나온 키워드: ${d.nb.slice(0, 4).map(x => kwLabel(nodes[x.i].k) + ' ' + x.c).join(', ') || '없음'}\n(누르면 자세히)`;
      const right = d.x <= W - 120;
      const [lx, ly, anchor] = lblPos.get(i) || [right ? d.x + d.r + 4 : d.x - d.r - 4, d.y + 4, right ? 'start' : 'end'];
      s += `<g class="nw-n${showLbl.has(i) ? ' lbl' : ''}${d.theory ? ' th' : ''}${d.big ? ' big' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(kwLabel(d.k))}, 논문 ${d.n}편">
        <circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${d.r.toFixed(1)}" fill="${d.dom ? fnColor(d.dom) : 'var(--muted)'}" data-tip="${esc(tip)}"/>
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${esc(kwLabel(d.k))}</text></g>`;
    });
    chart.innerHTML = s + '</g></svg>';

    const svg = $('svg', chart);
    // 강조: 그려진 선으로 이어진 키워드 + 함께 많이 나온 상위 8개 (그려지지 않은 연결은 임시 선으로)
    const eg = $('.nw-edges', svg);
    const highlight = (i, raise) => {
      $$('line.tmp', eg).forEach(l => l.remove());
      if (i == null) {
        svg.classList.remove('hl');
        $$('.nw-n', svg).forEach(g => {
          const p = lblPos.get(Number(g.dataset.i)), t = $('text', g);
          if (p) { t.setAttribute('x', p[0].toFixed(1)); t.setAttribute('y', p[1].toFixed(1)); t.setAttribute('text-anchor', p[2]); }
        });
        return;
      }
      const drawn = new Set(edges.filter(e => e.a === i || e.b === i).map(e => (e.a === i ? e.b : e.a)));
      const top = nodes[i].nb.slice(0, 8);
      const on = new Set([i, ...drawn, ...top.map(x => x.i)]);
      top.filter(x => !drawn.has(x.i)).forEach(x => {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        const A = nodes[i], B = nodes[x.i];
        Object.entries({ x1: A.x, y1: A.y, x2: B.x, y2: B.y, 'stroke-width': 0.8 + 3.2 * x.c / maxC, 'stroke-dasharray': '3 3', class: 'on tmp' })
          .forEach(([k, v]) => l.setAttribute(k, v));
        eg.appendChild(l);
      });
      svg.classList.add('hl');
      // 강조된 키워드끼리만 이름 자리를 다시 잡는다 (선택한 키워드 먼저)
      const order = [i, ...[...on].filter(j => j !== i).sort((a, b) => a - b)];
      const pos = place(order, new Set(order));
      $$('.nw-n', svg).forEach(g => {
        const j = Number(g.dataset.i), t = $('text', g);
        g.classList.toggle('on', on.has(j) && pos.has(j)); g.classList.toggle('sel', j === i);
        g.classList.toggle('dimc', !on.has(j));
        const p = pos.get(j) || lblPos.get(j);
        if (p) { t.setAttribute('x', p[0].toFixed(1)); t.setAttribute('y', p[1].toFixed(1)); t.setAttribute('text-anchor', p[2]); }
      });
      // 강조된 키워드를 맨 위로 (이름이 다른 원에 가리지 않게), 선택한 키워드가 가장 위
      // (마우스를 올렸을 때는 요소를 옮기지 않는다: 옮기면 mouseleave 가 다시 일어남)
      if (raise) {
        const ng = $('.nw-nodes', svg);
        [...order].reverse().forEach(j => ng.appendChild($(`.nw-n[data-i="${j}"]`, ng)));
      }
      $$('line:not(.tmp)', eg).forEach(l => l.classList.toggle('on', Number(l.dataset.a) === i || Number(l.dataset.b) === i));
    };
    const selIdx = () => (state.nwSel ? nodes.findIndex(d => d.k === state.nwSel) : null);
    const select = i => { state.nwSel = i == null ? null : nodes[i].k; highlight(i, true); side(); };
    $$('.nw-n', svg).forEach(g => {
      const i = Number(g.dataset.i);
      g.addEventListener('mouseenter', () => highlight(i));
      g.addEventListener('mouseleave', () => highlight(selIdx()));
      g.addEventListener('click', e => { e.stopPropagation(); select(state.nwSel === nodes[i].k ? null : i); });
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); } });
    });
    svg.addEventListener('click', () => select(null));

    // 관계도 옆 목록: 선택한 키워드 + (직무 또는 함께 나온 키워드) 논문
    function nwPapers(d, opt, trigger, quiet) {
      const box = $('#nw-plist');
      state.nwPl = { k: d.k, fn: opt.fn || null, kw2: opt.kw2 || null };
      $$('#nw-side .sel').forEach(x => x.classList.remove('sel')); if (trigger) trigger.classList.add('sel');
      let arr = ps.filter(p => PKW.get(p.id).includes(d.k));
      let title;
      if (opt.fn) { arr = arr.filter(p => (opt.fn === 'NONE' ? p.fn === 'NONE' : p.fn === opt.fn)); title = `${kwLabel(d.k)} · ${opt.fn === 'NONE' ? 'HR 무관' : FN[opt.fn].name_ko}`; }
      else { arr = arr.filter(p => PKW.get(p.id).includes(opt.kw2)); title = `${kwLabel(d.k)} + ${kwLabel(opt.kw2)}`; }
      arr = arr.slice().sort((a, b) => (b.fwci ?? -1) - (a.fwci ?? -1));
      box.innerHTML = `<h4>${esc(title)} <span class="muted">${fmt(arr.length)}편</span></h4>
        <div class="nw-pl">${arr.slice(0, 8).map(p => {
          const sm = AS[p.id] && AS[p.id].summary;
          return `<button type="button" class="nw-p" data-id="${p.id}"><strong>${sm ? sm.headline.map(esc).join(' ') : esc(p.title)}</strong>
            <span>${esc(p.journal)} · ${p.year} · FWCI ${fmt(p.fwci, 1)}</span></button>`; }).join('')}</div>
        ${arr.length ? `<button type="button" class="btn" id="nw-pall">${arr.length > 8 ? `${fmt(arr.length)}편 모두 ` : ''}논문 탐색에서 보기 →</button>` : ''}`;
      $$('.nw-p', box).forEach(b => b.addEventListener('click', () => openDetail(b.dataset.id)));
      const all = $('#nw-pall', box);
      if (all) all.addEventListener('click', () => {
        state.kw = d.k; state.kw2 = opt.kw2 || null; state.xfn = opt.fn || 'all'; state.x2 = false; state.q = ''; state.page = 1; setTab('explore'); });
      if (!quiet) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function side() {
      const i = selIdx(), box = $('#nw-side');
      if (i == null) {
        box.innerHTML = `<h3>사용법</h3><p class="muted">원에 마우스를 올리면 연결된 키워드가 강조됩니다. 원을 누르면 이곳에 함께 연구되는 키워드와 직무 분포가 나오고, 해당 논문 목록으로 넘어갈 수 있습니다.</p>
          <h3>가장 많이 나온 키워드</h3><ol class="nw-list">${nodes.slice(0, 8).map((d, j) =>
            `<li><button type="button" class="linkish" data-i="${j}">${esc(kwLabel(d.k))}</button> <span class="muted">${fmt(d.n)}편</span></li>`).join('')}</ol>`;
      } else {
        const d = nodes[i];
        box.innerHTML = `<h3>${esc(kwLabel(d.k))}${d.theory ? ' <span class="tag">이론</span>' : ''}</h3>
          <p class="muted">논문 ${fmt(d.n)}편 · ${esc(jName)}</p>
          <button type="button" class="btn pri" id="nw-go">논문 ${fmt(d.n)}편 보기 →</button>
          ${d.fs.length ? `<h4>HR 직무 분포 <small>누르면 논문</small></h4><div id="nw-fs"></div>` : ''}
          <h4>함께 많이 나온 키워드 <small>누르면 논문</small></h4>${d.nb.length ? `<ol class="nw-list">${d.nb.slice(0, 8).map(x =>
            `<li><button type="button" class="linkish nw-pair" data-i="${x.i}">${esc(kwLabel(nodes[x.i].k))}</button> <span class="muted">${fmt(x.c)}편</span>
              <button type="button" class="nw-mv" data-i="${x.i}" title="관계도에서 이 키워드로 이동" aria-label="${esc(kwLabel(nodes[x.i].k))} 키워드로 이동">◎</button></li>`).join('')}</ol>`
            : '<p class="muted">기준(함께 나온 논문 수)을 넘는 연결이 없습니다.</p>'}
          <div id="nw-plist" class="nw-plist" aria-live="polite"></div>`;
        if (d.fs.length) {
          hBars($('#nw-fs'), d.fs.slice(0, 5).map(([f, c]) => ({
            label: f === 'NONE' ? 'HR 무관' : FN[f].name_ko, value: c, color: f === 'NONE' ? 'var(--muted)' : fnColor(f), small: pct(c, d.n, 0), key: f,
            tip: `${f === 'NONE' ? 'HR 무관' : FN[f].name_ko}: ${fmt(c)}편 (${pct(c, d.n)}) · 누르면 논문 목록` })), { maxPct: 60 });
          $$('#nw-fs .hrow[data-key]').forEach(r => {
            const go = () => nwPapers(d, { fn: r.dataset.key }, r);
            r.addEventListener('click', go);
            r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
          });
        }
        $$('#nw-side .nw-pair').forEach(b => b.addEventListener('click', () => nwPapers(d, { kw2: nodes[Number(b.dataset.i)].k }, b)));
        $$('#nw-side .nw-mv').forEach(b => b.addEventListener('click', () => select(Number(b.dataset.i))));
        $('#nw-go').addEventListener('click', () => { state.kw = d.k; state.kw2 = null; state.q = ''; state.xfn = 'all'; state.page = 1; setTab('explore'); });
        // 다시 그려져도(창 크기 변경 등) 보던 목록 유지
        const pl = state.nwPl;
        if (pl && pl.k === d.k) {
          const trg = pl.fn ? $(`#nw-fs .hrow[data-key="${pl.fn}"]`) : $$('#nw-side .nw-pair').find(b => nodes[Number(b.dataset.i)].k === pl.kw2);
          nwPapers(d, pl, trg, true);
        } else state.nwPl = null;
        return;
      }
      $$('#nw-side .linkish').forEach(b => b.addEventListener('click', () => select(Number(b.dataset.i))));
    }
    side();
    highlight(selIdx(), true);

    $('#tv-nw').innerHTML = tableView([{ t: '키워드' }, { t: '논문 수', num: true }, { t: '가장 많은 직무' }, { t: '함께 많이 나온 키워드' }],
      nodes.map(d => [kwLabel(d.k), fmt(d.n), d.dom ? `${d.dom} ${FN[d.dom].name_ko}` : '여러 직무 · HR 무관',
        d.nb.slice(0, 5).map(x => `${kwLabel(nodes[x.i].k)}(${x.c})`).join(', ')]));
  }

  /* ---------- 탭 3: 논문 탐색 ---------- */
  const PAGE = 25;
  function fnCell(p) {
    if (!p.fn) return '<span class="muted">–</span>';
    if (p.fn === 'NONE') return `<span class="muted" data-tip="${esc('HR 무관 (AI 자동 분류)\n' + (p.fn_why || ''))}">무관</span>`;
    const f = FN[p.fn];
    const tip = `${f.name_ko}${(p.fn2 || []).length ? ' · 보조 ' + p.fn2.map(fnShort).join(', ') : ''}\nHR 관련도 ${REL[p.hrel] || '–'}\n${p.fn_why || ''}` +
      (p.fn_basis === 'title_only' ? '\n(초록 없이 제목만으로 분류)' : '') + '\nAI 자동 분류';
    return `<span class="fnc" data-tip="${esc(tip)}"><span class="dot" style="background:${fnColor(p.fn)}"></span>${esc(fnShort(p.fn))}${(p.fn2 || []).length ? `<small>+${p.fn2.length}</small>` : ''}</span>`;
  }
  function renderExplore(keepFocus) {
    const q = state.q.trim().toLowerCase();
    let ps = filtered();
    if (state.oa) ps = ps.filter(p => p.oa);
    if (state.xfn === 'HR') ps = ps.filter(p => p.fn && p.fn !== 'NONE');
    else if (state.xfn !== 'all') ps = ps.filter(p => p.fn === state.xfn || (state.xfn !== 'NONE' && (p.fn2 || []).includes(state.xfn) && state.x2));
    if (state.kw) ps = ps.filter(p => PKW.get(p.id).includes(state.kw));
    if (state.kw && state.kw2) ps = ps.filter(p => PKW.get(p.id).includes(state.kw2));
    if (q) ps = ps.filter(p => [p.title, p.topic, p.journal, ...p.authors, ...p.keywords].join(' ').toLowerCase().includes(q));
    const by = { fwci: (a, b) => (b.fwci ?? -1) - (a.fwci ?? -1), cited: (a, b) => b.cited - a.cited, date: (a, b) => (b.date || '').localeCompare(a.date || '') }[state.sort];
    ps = ps.slice().sort(by);
    const pages = Math.max(1, Math.ceil(ps.length / PAGE));
    state.page = Math.min(state.page, pages);
    const rows = ps.slice((state.page - 1) * PAGE, state.page * PAGE);

    const el = $('#tab-explore');
    if (!el.firstElementChild) {
      el.innerHTML = `<div class="panel">
        <div class="toolbar">
          <input type="search" id="x-q" placeholder="제목·저자·키워드·주제 검색 (예: artificial intelligence, burnout)" aria-label="논문 검색">
          <span id="x-kw"></span>
          ${HAS_FN ? `<label>HR 직무 <select id="x-fn"><option value="all">전체</option><option value="HR">HR 관련 전체</option>${
            D.hr_functions.map(f => `<option value="${f.code}">${esc(f.name_ko)}</option>`).join('')}<option value="NONE">HR 무관</option></select></label>
          <label><input type="checkbox" id="x-2"> 보조 직무 포함</label>` : ''}
          <label><input type="checkbox" id="x-oa"> 오픈 액세스만</label>
          <label>정렬 <select id="x-sort"><option value="fwci">FWCI 높은 순</option><option value="cited">피인용 많은 순</option><option value="date">최신 게재 순</option></select></label>
          <span class="cnt" id="x-cnt"></span>
        </div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr>
          <th>게재일</th><th>제목 · 저자</th><th class="hide-sm">학술지</th>${HAS_FN ? '<th class="hide-sm" title="AI 자동 분류">HR 직무</th>' : ''}<th class="hide-sm">주제</th><th class="num">FWCI</th><th class="num">피인용</th><th class="hide-sm">OA</th>
        </tr></thead><tbody id="x-body"></tbody></table></div>
        <div class="pager" id="x-pager"></div></div>`;
      let tmr;
      $('#x-q').addEventListener('input', e => { clearTimeout(tmr); tmr = setTimeout(() => { state.q = e.target.value; state.page = 1; renderExplore(true); }, 150); });
      $('#x-oa').addEventListener('change', e => { state.oa = e.target.checked; state.page = 1; renderExplore(); });
      $('#x-sort').addEventListener('change', e => { state.sort = e.target.value; state.page = 1; renderExplore(); });
      if (HAS_FN) {
        $('#x-fn').addEventListener('change', e => { state.xfn = e.target.value; state.page = 1; renderExplore(); });
        $('#x-2').addEventListener('change', e => { state.x2 = e.target.checked; state.page = 1; renderExplore(); });
      }
    }
    $('#x-q').value = state.q; $('#x-oa').checked = state.oa; $('#x-sort').value = state.sort;
    if (HAS_FN) { $('#x-fn').value = state.xfn; $('#x-2').checked = !!state.x2; $('#x-2').disabled = ['all', 'HR', 'NONE'].includes(state.xfn); }
    $('#x-cnt').textContent = `${fmt(ps.length)}편`;
    $('#x-kw').innerHTML = state.kw ? `<button type="button" class="chip kwchip" id="x-kw-clear" title="키워드 조건 지우기">키워드: ${esc(kwLabel(state.kw))}${state.kw2 ? ' + ' + esc(kwLabel(state.kw2)) : ''} ✕</button>` : '';
    if (state.kw) $('#x-kw-clear').addEventListener('click', () => { state.kw = null; state.kw2 = null; state.page = 1; renderExplore(); });
    $('#x-body').innerHTML = rows.length ? rows.map(p => {
      const t = TOP[p.id];
      const au = p.authors.slice(0, 3).join(', ') + (p.authors.length > 3 ? ` 외 ${p.authors.length - 3}명` : '');
      const link = p.doi || p.url;
      return `<tr>
        <td style="white-space:nowrap">${esc(p.date)}</td>
        <td class="ttl">${t ? `<button type="button" class="badge10" data-id="${p.id}" title="요약·인포그래픽 보기">Top ${t.rank}</button>` : ''}${(FTOP_OF[p.id] || []).map(x => `<button type="button" class="badge10" data-id="${p.id}" title="세부직무별 Top 10 · 요약·인포그래픽 보기">${fnShort(x.fn)} Top ${x.rank}</button>`).join('')}<button type="button" class="x-open" data-id="${p.id}" title="논문 열기 (요약·질문)">${esc(p.title)}</button>${link ? ` <a class="x-ext" href="${esc(link)}" target="_blank" rel="noopener" title="출판사 원문" aria-label="출판사 원문">↗</a>` : ''}<div class="au">${esc(au)}</div></td>
        <td class="hide-sm">${esc(p.journal)}</td>
        ${HAS_FN ? `<td class="hide-sm">${fnCell(p)}</td>` : ''}
        <td class="hide-sm" style="color:var(--ink2)">${esc(p.topic || '')}</td>
        <td class="num">${fmt(p.fwci, 2)}</td>
        <td class="num">${fmt(p.cited)}</td>
        <td class="hide-sm">${p.oa ? '<span class="oa">OA</span>' : ''}</td></tr>`;
    }).join('') : `<tr><td colspan="${HAS_FN ? 8 : 7}" class="empty">조건에 맞는 논문이 없습니다.</td></tr>`;
    $('#x-pager').innerHTML = `<button type="button" data-p="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''}>이전</button>
      <span>${state.page} / ${pages}</span><button type="button" data-p="${state.page + 1}" ${state.page >= pages ? 'disabled' : ''}>다음</button>`;
    $$('#x-pager button').forEach(b => b.addEventListener('click', () => { state.page = Number(b.dataset.p); renderExplore(); el.scrollIntoView({ block: 'start' }); }));
    $$('#x-body .badge10, #x-body .x-open').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.id)));
    if (keepFocus) $('#x-q').focus();
  }

  /* ---------- AI 기능 (claude.ai 아티팩트에서만): 질문 답변(sample), 팟캐스트 읽기(tts) ---------- */
  let SAMPLE = null, TTS = null;
  const aiHooks = [];
  (async () => {
    for (let i = 0; i < 30 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
    if (!(window.claude && window.claude.use)) return;
    try { SAMPLE = await window.claude.use('sample'); } catch (e) { SAMPLE = null; }
    try { TTS = await window.claude.use('tts'); } catch (e) { TTS = null; }
    aiHooks.forEach(f => f());
  })();
  const onAi = f => { aiHooks.push(f); f(); };

  /* 검색 색인: 제목·키워드·주제(영어) + 한국어 요약·분류 이유. BM25 */
  const STOP = new Set('the of and in to a an for on with by from at as is are be or its their this that how what why when do does effect effects role study evidence'.split(' '));
  const stem = w => w.length > 4 ? w.replace(/ies$/, 'y').replace(/(?<!s)s$/, '') : w;
  function toks(str) {
    const s = String(str || '').toLowerCase(), out = [];
    (s.match(/[a-z0-9]+/g) || []).forEach(w => { if (w.length > 1 && !STOP.has(w)) out.push(stem(w)); });
    (s.match(/[가-힣]+/g) || []).forEach(w => { if (w.length === 1) return; for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2)); });
    return out;
  }
  let IDX = null;
  function buildIdx() {
    const docs = D.papers.map(p => {
      const a = AS[p.id], s = a && a.summary, cx = CTX[p.id] || {};
      const txt = [p.title, p.title, p.title, p.keywords.join(' '), p.keywords.join(' '), p.topic, p.fn_why,
        s ? [s.headline.join(' '), a.overview, (a.takeaways || []).join(' '), cx.hr || '', s.paragraphs.join(' ')].join(' ') : ''].join(' ');
      const tf = new Map(); const tk = toks(txt); tk.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
      return { id: p.id, tf, len: tk.length, sum: !!s };
    });
    const df = new Map(); docs.forEach(d => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
    const avg = docs.reduce((x, d) => x + d.len, 0) / docs.length;
    IDX = { docs, df, avg, N: docs.length };
  }
  function search(q, opt = {}) {
    if (!IDX) buildIdx();
    const qt = [...new Set(toks(q))]; if (!qt.length) return [];
    const { docs, df, avg, N } = IDX, k1 = 1.2, b = 0.75;
    const res = [];
    docs.forEach(d => {
      const p = PAPER[d.id];
      if (opt.fn && p.fn !== opt.fn) return;
      if (opt.summaryOnly && !d.sum) return;
      let sc = 0;
      qt.forEach(t => { const f = d.tf.get(t); if (!f) return; const idf = Math.log(1 + (N - df.get(t) + .5) / (df.get(t) + .5));
        sc += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / avg)); });
      if (sc > 0) res.push({ id: d.id, sc: sc * (d.sum ? 1.15 : 1) });
    });
    return res.sort((x, y) => y.sc - x.sc).slice(0, opt.limit || 10);
  }
  function brief(id) {
    const p = PAPER[id], a = AS[id], s = a && a.summary, cx = CTX[id] || {};
    return { id, title: p.title, journal: p.journal, year: p.year, hr_function: p.fn && FN[p.fn] ? FN[p.fn].name_ko : null,
      keywords: p.keywords.slice(0, 6), korean_headline: s ? s.headline.join(' / ') : null,
      study: a ? a.overview : null, hr_takeaways: a ? a.takeaways : null,
      gist: cx.hr || p.fn_why || null, has_korean_summary: !!s };
  }
  function paperFull(id) {
    const p = PAPER[id], a = AS[id], s = a && a.summary;
    if (!p) return { error: '없는 논문 ID' };
    return { ...brief(id), key_stats: a ? a.key_stats : null, summary_paragraphs: s ? s.paragraphs : null,
      authors: p.authors.slice(0, 6), doi: p.doi || null };
  }

  /* 답변 렌더: 이스케이프 후 **굵게**, '- ' 목록, '### ' 소제목, [W…] 근거 표시만 살린다 */
  function mdLite(text, cites) {
    const num = id => { if (!cites.includes(id)) cites.push(id); return cites.indexOf(id) + 1; };
    const inline = s => esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[((?:W\d{6,})(?:\s*[,;]\s*W\d{6,})*)\]/g, (m, g) => g.split(/\s*[,;]\s*/).filter(id => PAPER[id])
        .map(id => `<button type="button" class="cite" data-id="${id}" title="${esc(PAPER[id].title)}">${num(id)}</button>`).join(''));
    const out = []; let list = null;
    String(text || '').split('\n').forEach(line => {
      const l = line.trim();
      if (/^[-*]\s+/.test(l)) { if (!list) { list = []; } list.push(`<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`); return; }
      if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
      if (!l) return;
      if (/^#{1,4}\s+/.test(l)) out.push(`<h4>${inline(l.replace(/^#{1,4}\s+/, ''))}</h4>`);
      else out.push(`<p>${inline(l)}</p>`);
    });
    if (list) out.push(`<ul>${list.join('')}</ul>`);
    return out.join('');
  }
  const paperCard = (id, n) => {
    const p = PAPER[id], s = AS[id] && AS[id].summary;
    return `<button type="button" class="src-card" data-id="${id}">${n ? `<span class="src-n">${n}</span>` : ''}<span class="src-b">
      <span class="src-k">${esc(p.journal)} · ${p.year}${s ? ' · 한국어 요약' : ''}</span>
      <strong>${s ? s.headline.map(esc).join(' ') : esc(p.title)}</strong>${s ? `<span class="src-en">${esc(p.title)}</span>` : ''}</span></button>`;
  };
  const bindOpen = root => $$('[data-id].cite, [data-id].src-card', root).forEach(b => {
    if (b.dataset.bound) return; b.dataset.bound = '1';
    b.addEventListener('click', e => { e.preventDefault(); openDetail(b.dataset.id); });
  });

  /* 대화 한 번: 메시지 배열을 보내고 답을 스트리밍으로 그린다 */
  async function runChat({ msgs, box, tools, onDone, status }) {
    const cites = [];
    box.innerHTML = '<p class="muted thinking">생각하는 중…</p>';
    let raf = 0, last = '';
    const paint = () => { raf = 0; box.innerHTML = mdLite(last, cites.splice(0)) || '<p class="muted thinking">생각하는 중…</p>'; bindOpen(box); };
    try {
      const r = await SAMPLE(msgs, { cache: false, modelTier: 'default', tools,
        onText: ({ text }) => { last = text; if (status) status(''); if (!raf) raf = requestAnimationFrame(paint); } });
      last = r.text; if (raf) cancelAnimationFrame(raf);
      const used = []; box.innerHTML = mdLite(last, used); bindOpen(box);
      if (onDone) onDone(last, used);
      return last;
    } catch (e) {
      box.innerHTML = `<p class="muted">${e && e.code === 'rate_limited' ? '요청이 많아 잠시 뒤에 다시 시도해 주세요.' : e && e.code === 'not_granted' ? 'AI 답변 사용이 허용되지 않았습니다.' : '답변을 받지 못했습니다. 다시 시도해 주세요.'}</p>`;
      if (e && e.text) { box.insertAdjacentHTML('afterbegin', mdLite(e.text, [])); }
      return null;
    }
  }

  /* 논문별 질문 */
  const ctxCache = {};
  async function paperContext(id) {
    const p = PAPER[id], a = AS[id] || {}, s = a.summary, cx = CTX[id] || {};
    let full = '';
    if (cx.full) {
      if (!(id in ctxCache)) { try { const r = await fetch(`ctx/${id}.txt`); ctxCache[id] = r.ok ? await r.text() : ''; } catch (e) { ctxCache[id] = ''; } }
      full = ctxCache[id];
    }
    const figs = (FIGS[id] || []).map(f => `${f.cap_en} — ${f.cap_ko}. ${f.look}`).join('\n');
    return [
      `[논문 정보]\n제목: ${p.title}\n저자: ${p.authors.join(', ')}\n학술지: ${p.journal} (${p.date})\nDOI: ${p.doi || '-'}\n키워드: ${p.keywords.join(', ')}\nOpenAlex 주제: ${p.topic || '-'}`,
      p.fn && FN[p.fn] ? `[HR 직무 자동 분류] ${FN[p.fn].name_ko} — ${p.fn_why || ''}` : '',
      s ? `[한국어 요약 (AI 초안)]\n제목: ${s.headline.join(' / ')}\n연구: ${a.overview || ''}\n${s.paragraphs.join('\n')}` : '',
      a.takeaways ? `[HR 시사점]\n- ${a.takeaways.join('\n- ')}` : '',
      a.key_stats ? `[핵심 수치]\n${a.key_stats.map(k => `${k.value} ${k.label} (${k.note || ''})`).join('\n')}` : '',
      cx.ev ? `[HR 매핑 근거 인용 (원문 그대로)]\n${cx.ev.map(([pcf, q, why]) => `PCF ${pcf}: "${q}" — ${why}`).join('\n')}` : '',
      figs ? `[원문 그림 설명]\n${figs}` : '',
      full ? `[원문 본문 (${cx.lic} 공개, 참고문헌 제외, [[page N]]은 PDF 쪽 표시)]\n${full}` : '[원문 본문] 저작권 때문에 포함하지 않음',
    ].filter(Boolean).join('\n\n');
  }
  /* 상세 창 오른쪽 아래 질문 버튼 + 오른쪽 사이드바 대화창 (논문·연구 흐름 공용) */
  function chatSideHtml({ fab, title, sub, ex, note }) {
    return `<button type="button" class="pc-fab" id="pc-fab" aria-controls="pchat" aria-expanded="false" title="${esc(title)}">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="currentColor" stroke-width="2"/></svg>
          <span>${esc(fab)}</span></button>
        <aside class="pc-side" id="pchat" hidden aria-label="${esc(title)}">
          <div class="pc-head"><div><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
            <button type="button" class="btn" id="pc-x" aria-label="질문 창 닫기">✕</button></div>
          <div class="pc-body">
            <div class="chat-ex" id="pc-ex">${ex.map(q => `<button type="button" class="btn">${esc(q)}</button>`).join('')}</div>
            <div class="chat-log" id="pc-log"></div>
          </div>
          <div class="pc-foot">
            <p class="ai-off" hidden>AI 답변은 claude.ai에서 이 화면을 열었을 때만 쓸 수 있습니다.</p>
            <form class="chat-in" id="pc-form"><textarea id="pc-q" rows="2" placeholder="궁금한 점을 적어 주세요 (Enter로 보내기)" aria-label="질문"></textarea>
              <button class="btn pri" type="submit">묻기</button></form>
            <p class="ins-note">${esc(note)}</p>
          </div>
        </aside>`;
  }
  // first(text): 첫 질문에 붙일 지시문+자료를 만든다. tools(st): 대화 중 쓸 도구 (선택)
  function setupSideChat(dlg, { first, tools }) {
    const log = $('#pc-log', dlg), form = $('#pc-form', dlg), q = $('#pc-q', dlg);
    const msgs = []; let busy = false;
    const side = $('#pchat', dlg), fab = $('#pc-fab', dlg);
    const setOpen = on => {
      side.hidden = !on; fab.hidden = on; fab.setAttribute('aria-expanded', String(on));
      dlg.classList.toggle('chat-open', on);
      if (on) setTimeout(() => q.focus(), 0); else fab.focus();
    };
    dlg.classList.remove('chat-open');
    fab.addEventListener('click', () => setOpen(true));
    $('#pc-x', dlg).addEventListener('click', () => setOpen(false));
    onAi(() => {
      if (!$('#pchat', dlg)) return;
      const on = !!SAMPLE;
      $('.ai-off', dlg).hidden = on;
      $$('#pchat textarea, #pchat .pc-foot button, #pc-ex button', dlg).forEach(b => { b.disabled = !on; });
    });
    const ask = async text => {
      if (busy || !SAMPLE || !text.trim()) return;
      busy = true; q.value = '';
      $('#pc-ex', dlg).hidden = true;
      log.insertAdjacentHTML('beforeend', `<div class="msg me">${esc(text)}</div><div class="pc-st muted"></div><div class="msg ai"></div>`);
      const box = log.lastElementChild, st = box.previousElementSibling;
      box.scrollIntoView({ block: 'nearest' });
      msgs.push({ role: 'user', content: msgs.length ? text : await first(text) });
      const ans = await runChat({ msgs, box, tools: tools ? tools(t => { st.textContent = t; }) : undefined, status: t => { if (!t) st.textContent = ''; } });
      st.remove();
      if (ans) msgs.push({ role: 'assistant', content: ans }); else msgs.pop();
      busy = false;
    };
    form.addEventListener('submit', e => { e.preventDefault(); ask(q.value); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(q.value); } });
    $$('#pc-ex .btn', dlg).forEach(b => b.addEventListener('click', () => ask(b.textContent)));
  }
  function setupPaperChat(id, dlg) {
    setupSideChat(dlg, { first: async text => `너는 아래 논문 하나에 대해 한국 기업 HR 실무자의 질문에 답하는 조교다.
규칙: 아래 자료만 근거로 한국어로 답한다. 자료에 없는 내용은 "이 자료로는 확인되지 않는다"고 말하고 원문 확인을 권한다. 숫자는 자료에 있는 그대로 쓴다. 원문 본문이 있으면 근거가 되는 짧은 영어 원문 인용과 쪽수(p. N)를 붙인다. 실무 적용 제안은 "연구 결과를 적용한 해석"임을 밝힌다. 250~600자, 마크다운은 **굵게**와 '- ' 목록만 쓴다.

${await paperContext(id)}

[질문]
${text}` });
  }
  // 수집 논문 검색 도구 (HR 고민 상담·연구 흐름 질문 공용)
  function paperTools(say, seen) {
    return [
      { name: 'search_papers', description: '수집한 HR·조직 논문(2025~2026년, 최상위 학술지 18곳)에서 관련 논문을 찾는다. 영어 학술 용어로 검색하면 잘 찾는다. HR 직무 코드(F1 전략·인력계획, F2 채용, F3 육성·성과, F4 노사·직원관계, F5 보상, F6 인사이동·퇴직, F7 HR 데이터·분석, F8 소통)로 거를 수 있다.',
        inputSchema: { type: 'object', properties: { query: { type: 'string' }, hr_function: { type: 'string', enum: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'] }, limit: { type: 'integer', minimum: 1, maximum: 12 } }, required: ['query'] },
        execute: ({ query, hr_function, limit }) => {
          say(`논문 검색: ${query}`);
          const r = search(query, { fn: hr_function, limit: limit || 8 }).map(x => { if (seen) seen.add(x.id); return brief(x.id); });
          return r.length ? r : { result: '검색 결과 없음. 다른 영어 용어로 검색해 보라.' };
        } },
      { name: 'get_paper', description: '논문 ID로 자세한 내용(한국어 요약 전문·핵심 수치·HR 시사점)을 가져온다.',
        inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        execute: ({ id }) => { say('논문 읽는 중…'); return paperFull(id); } },
    ];
  }
  /* 연구 흐름 해석에 묻기 */
  function setupInsightChat(i, dlg) {
    const x = INSIGHTS.items[i], m = x.more || {};
    setupSideChat(dlg, { tools: say => paperTools(say), first: async text => `너는 HR 연구 동향 대시보드의 해설가다. 아래 '연구 흐름' 해석에 대해 한국 기업 HR 실무자가 묻는 질문에 답한다.
규칙:
- 아래 자료(대시보드 집계 수치와 해석, 관련 논문)를 우선 근거로 한국어로 답한다. 집계 수치는 자료에 있는 그대로 쓰고 새로 계산하거나 지어내지 않는다.
- 필요하면 search_papers·get_paper 도구로 수집 논문을 더 찾아본다. 근거로 쓴 논문은 문장 끝에 [W숫자] 형식 ID를 붙이고, 도구 결과나 자료에 나온 ID만 쓴다.
- 키워드 빈도 변화는 연구 관심의 변화일 뿐 실무 효과의 증거가 아니라는 점, 표본이 작으면 비율이 크게 흔들린다는 점을 필요할 때 짚는다. 실무 제안은 "해석"임을 밝힌다.
- 300~700자, 마크다운은 **굵게**, '- ' 목록만 쓴다.

[집계 기준] ${INSIGHTS.basis}
[연구 흐름 ${i + 1}] ${x.t}
요약: ${x.b}
${(m.paras || []).join('\n')}
${m.ev ? `[근거 수치]\n${m.ev.map(([k, v]) => `- ${k}: ${v}`).join('\n')}` : ''}
${m.note ? `[읽을 때 주의할 점] ${m.note}` : ''}
[관련 논문]
${JSON.stringify((m.papers || []).filter(id => PAPER[id]).map(paperFull))}

[질문]
${text}` });
  }

  /* 탭: HR 고민 상담 — 고민을 적으면 수집 논문에서 근거를 찾아 해결 방향을 답한다 */
  const ASK_EX = [
    '신입 사원이 1년 안에 많이 그만둡니다. 온보딩을 어떻게 바꿔야 할까요?',
    '채용에 AI 면접을 도입하려는데 지원자 반발이 걱정됩니다.',
    '팀원 몇 명이 시키는 일만 하는 조용한 퇴사 상태 같아요.',
    '재택·하이브리드 근무를 줄이면 성과나 이직에 어떤 영향이 있을까요?',
    '생성형 AI 사용 교육을 전사에 하려면 무엇을 가르쳐야 하나요?',
  ];
  const askState = { msgs: [], busy: false, turns: [] };
  function renderAsk() {
    const el = $('#tab-ask');
    if (el.firstElementChild) return;
    el.innerHTML = `<div class="ask">
      <div class="ask-h"><h2>HR 고민 상담</h2><p>고민을 적으면 수집한 HR·조직 분야 최상위 학술지 논문 ${fmt(D.papers.length)}편에서 근거를 찾아, 연구로 본 해결 방향을 알려 드립니다.</p></div>
      <form class="ask-in" id="ask-form"><textarea id="ask-q" rows="3" placeholder="예) 신입 사원이 1년 안에 많이 그만둡니다. 온보딩을 어떻게 바꿔야 할까요?" aria-label="HR 고민"></textarea>
        <div class="ask-bar"><div class="chat-ex">${ASK_EX.map(q => `<button type="button" class="btn">${esc(q)}</button>`).join('')}</div>
        <button class="btn pri" type="submit" id="ask-go">연구에 묻기</button></div></form>
      <p class="ai-off" hidden>AI 답변은 claude.ai에서 이 화면을 열었을 때만 쓸 수 있습니다. 지금은 고민과 관련된 논문만 찾아 보여 드립니다.</p>
      <div id="ask-log"></div>
      <p class="ins-note">답변은 AI(Claude)가 논문 요약·서지 정보를 근거로 쓴 초안입니다. 번호를 누르면 근거 논문이 열립니다. 중요한 결정 전에는 원문을 확인하세요.</p>
    </div>`;
    const q = $('#ask-q');
    onAi(() => { $('.ai-off', el).hidden = !!SAMPLE; $('#ask-go').textContent = SAMPLE ? '연구에 묻기' : '관련 논문 찾기'; });
    $('#ask-form').addEventListener('submit', e => { e.preventDefault(); askRun(q.value); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); askRun(q.value); } });
    $$('.ask-bar .chat-ex .btn', el).forEach(b => b.addEventListener('click', () => { q.value = b.textContent; askRun(b.textContent); }));
  }
  async function askRun(text) {
    text = text.trim(); if (!text || askState.busy) return;
    askState.busy = true; $('#ask-q').value = '';
    const log = $('#ask-log');
    const turn = document.createElement('section'); turn.className = 'ask-turn';
    turn.innerHTML = `<div class="ask-me">${esc(text)}</div><div class="ask-st muted"></div><div class="ask-a"></div><div class="ask-src"></div>`;
    log.prepend(turn);
    const st = $('.ask-st', turn), box = $('.ask-a', turn), src = $('.ask-src', turn);
    const first = search(text, { limit: 8 });
    const firstSum = search(text, { limit: 6, summaryOnly: true });
    const seed = [...new Set([...firstSum, ...first].map(x => x.id))].slice(0, 10);
    const showSrc = (ids, title) => { src.innerHTML = ids.length ? `<h4>${title}</h4><div class="src-list">${ids.map((id, i) => paperCard(id, i + 1)).join('')}</div>` : ''; bindOpen(src); };
    if (!SAMPLE) {
      box.innerHTML = seed.length ? '' : '<p class="muted">관련 논문을 찾지 못했습니다. 다른 표현(영어 키워드 포함)으로 적어 보세요.</p>';
      showSrc(seed, '관련 논문');
      askState.busy = false; return;
    }
    const seen = new Set(seed);
    const tools = paperTools(t => { st.textContent = t; }, seen);
    if (!askState.msgs.length) {
      askState.msgs.push({ role: 'user', content: `너는 한국 기업 HR 담당자를 돕는 연구 근거 상담가다. 아래 HR 고민에 대해, 이 대시보드가 수집한 HR·조직 분야 최상위 학술지 논문만 근거로 해결 방향을 답한다.
규칙:
- 먼저 search_papers 도구로 영어 학술 용어 검색을 2~4번 해서 근거를 찾는다. 한국어 요약이 있는 논문은 get_paper로 자세히 읽는다.
- 근거로 쓴 논문은 문장 끝에 [W숫자] 형식으로 ID를 붙인다. 도구 결과나 아래 목록에 나온 ID만 쓰고 지어내지 않는다.
- 연구가 직접 보여준 것과 연구를 적용한 해석을 구분한다. 연구 대상 국가·표본·방법의 한계를 밝히고, 한국 기업에 적용할 때 고려할 점을 짚는다.
- 구성: 첫 줄에 한 문장 결론 → "### 연구가 말하는 것" 2~4개 요점(각각 근거 표시) → "### 해볼 수 있는 일" 3개 안팎 → "### 주의할 점".
- 한국어, 700~1,000자. 마크다운은 **굵게**, '- ' 목록, '### ' 소제목만 쓴다.
- 관련 연구가 부족하면 솔직히 그렇다고 말한다.

[처음 찾은 관련 논문]
${JSON.stringify(seed.map(brief))}

[HR 고민]
${text}` });
    } else askState.msgs.push({ role: 'user', content: `[이어지는 질문] ${text}\n(필요하면 다시 검색하고, 같은 규칙과 형식으로 답한다.)` });
    st.textContent = '근거 논문 찾는 중…';
    const ans = await runChat({ msgs: askState.msgs, box, tools, status: s => { if (!s) st.textContent = ''; },
      onDone: (t, used) => showSrc(used, '근거 논문') });
    st.textContent = '';
    if (ans) askState.msgs.push({ role: 'assistant', content: ans }); else askState.msgs.pop();
    askState.busy = false;
  }

  /* 주목할 논문 팟캐스트: 대본을 두 목소리로 읽는다 (tts, 없으면 브라우저 음성) */
  const PODCAST = {
    title: '이번 주 주목할 논문 3편', mins: 4,
    // 대본: Gemini 초안(2차, 사용자 제공) → Claude가 요약·원문 대조 검토 (10_podcast/podcast_reviewed_v3.json). [화자, 화면 문장, 논문 ID, 읽기용 문장]
    // 짧은 줄(약 40자 미만)은 Claude 음성이 영어로 잘못 알아들어 외국인 억양이 되므로 진행자 질문을 조금 길게 썼다
    lines: [
      ["A", "출근길 귀에 쏙 들어오는 HR 주간 브리핑입니다. 오늘의 공통 질문은 하나입니다. 팀원 옆에 AI가 앉고 조용히 마음 떠나는 직원이 생길 때, 인사팀은 판을 어떻게 다시 짜야 할까요?", null, "출근길 귀에 쏙 들어오는 에이치알 주간 브리핑입니다. 오늘의 공통 질문은 하나입니다. 팀원 옆에 에이아이가 앉고 조용히 마음 떠나는 직원이 생길 때, 인사팀은 판을 어떻게 다시 짜야 할까요?"],
      ["B", "첫 번째는 학술지 Organization Science에 실린 'AI가 잘하는 일과 못하는 일, 경계 모르면 오히려 성과 떨어져'입니다. AI를 쓰면 무조건 일잘러가 되는지, 아니면 오히려 발목을 잡는지 따져봤습니다.", "W7135096569", "첫 번째는 학술지 오거니제이션 사이언스에 실린 에이아이가 잘하는 일과 못하는 일, 경계 모르면 오히려 성과 떨어져입니다. 에이아이를 쓰면 무조건 일잘러가 되는지, 아니면 오히려 발목을 잡는지 따져봤습니다."],
      ["A", "BCG 컨설턴트들로 직접 실험했다고요? 어떤 방식으로 실험을 설계했는지부터 궁금하네요.", "W7135096569", "보스턴컨설팅그룹 컨설턴트들로 직접 실험했다고요? 어떤 방식으로 실험을 설계했는지부터 궁금하네요."],
      ["B", "맞습니다. BCG 컨설턴트 758명을 AI 미사용, GPT-4 사용, GPT-4와 프롬프트 안내 병행 세 집단으로 무작위로 나눠, 신발 기획부터 출시까지 실제 업무를 본뜬 과제를 풀게 한 사전 등록 현장 실험입니다.", "W7135096569", "맞습니다. 보스턴컨설팅그룹 컨설턴트 758명을 에이아이 미사용, 지피티 포 사용, 지피티 포와 프롬프트 안내 병행 세 집단으로 무작위로 나눠, 신발 기획부터 출시까지 실제 업무를 본뜬 과제를 풀게 한 사전 등록 현장 실험입니다."],
      ["A", "성적표가 극과 극이었다면서요? 어떤 과제에서 잘했고 어떤 과제에서 무너졌는지 들려주세요.", "W7135096569", "성적표가 극과 극이었다면서요? 어떤 과제에서 잘했고 어떤 과제에서 무너졌는지 들려주세요."],
      ["B", "AI 능력 안쪽 과제에선 처리 속도가 25.1% 빨라지고 완료 과제도 12.2% 늘었습니다. 그런데 능력 바깥의 경영 판단 과제에선 정답률이 19%포인트 뚝 떨어졌는데, 틀린 답인데도 제안서는 더 논리적이고 그럴듯해 보였죠.", "W7135096569", "에이아이 능력 안쪽 과제에선 처리 속도가 25.1퍼센트 빨라지고 완료 과제도 12.2퍼센트 늘었습니다. 그런데 능력 바깥의 경영 판단 과제에선 정답률이 19퍼센트포인트 뚝 떨어졌는데, 틀린 답인데도 제안서는 더 논리적이고 그럴듯해 보였죠."],
      ["A", "말발 좋은 오답 제조기네요. 연구 결과를 HR에 적용한 해석까지 포함해, 인사팀은 무엇부터 손봐야 할까요?", "W7135096569", "말발 좋은 오답 제조기네요. 연구 결과를 에이치알에 적용한 해석까지 포함해, 인사팀은 무엇부터 손봐야 할까요?"],
      ["B", "직무를 과업 단위로 쪼개 사람과 AI의 역할을 새로 짜야 합니다. 교육은 사용법보다 언제 의심할지 가르치고, 평가에선 매끈한 완성도 말고 판단이 맞았는지 따로 확인해야 합니다.", "W7135096569", "직무를 과업 단위로 쪼개 사람과 에이아이의 역할을 새로 짜야 합니다. 교육은 사용법보다 언제 의심할지 가르치고, 평가에선 매끈한 완성도 말고 판단이 맞았는지 따로 확인해야 합니다."],
      ["A", "두 번째는 팀빌딩 얘깁니다. 같은 Organization Science의 'AI와 함께 일한 개인, 2인 팀만큼 성과 냈다'인데요, AI가 옆자리 동료 노릇을 할 수 있냐는 질문이죠?", "W7164527973", "두 번째는 팀빌딩 얘깁니다. 같은 오거니제이션 사이언스의 에이아이와 함께 일한 개인, 2인 팀만큼 성과 냈다인데요, 에이아이가 옆자리 동료 노릇을 할 수 있냐는 질문이죠?"],
      ["B", "네, P&G의 R&D 및 사업 전문가 791명을 AI 사용 여부와 혼자 또는 2인 팀 근무로 나눈 네 집단으로 묶어 실제 신제품 개발 과제를 시켜본 현장 실험입니다.", "W7164527973", "네, 피앤지의 알앤디 및 사업 전문가 791명을 에이아이 사용 여부와 혼자 또는 2인 팀 근무로 나눈 네 집단으로 묶어 실제 신제품 개발 과제를 시켜본 현장 실험입니다."],
      ["A", "혼자 일한 사람이 2인 팀을 이겼다고요? 숫자로 보면 얼마나 차이가 났는지 궁금합니다.", "W7164527973", "혼자 일한 사람이 2인 팀을 이겼다고요? 숫자로 보면 얼마나 차이가 났는지 궁금합니다."],
      ["B", "이겼다기보다는 대등하거나 그 이상이었습니다. 혼자, AI 없이 일한 사람과 비교하면 AI 없는 2인 팀은 성과가 6.3%, AI를 쓴 개인은 9.6% 높았거든요. 다만 상위 10% 대박 해법 확률은 AI를 쓴 팀이 비교 집단 5.8%보다 9.2%포인트 높은 약 세 배였고, AI를 쓴 개인은 통계적으로 의미 있는 차이가 없었습니다.", "W7164527973", "이겼다기보다는 대등하거나 그 이상이었습니다. 혼자, 에이아이 없이 일한 사람과 비교하면 에이아이 없는 2인 팀은 성과가 6.3퍼센트, 에이아이를 쓴 개인은 9.6퍼센트 높았거든요. 다만 상위 10퍼센트 대박 해법 확률은 에이아이를 쓴 팀이 비교 집단 5.8퍼센트보다 9.2퍼센트포인트 높은 약 세 배였고, 에이아이를 쓴 개인은 통계적으로 의미 있는 차이가 없었습니다."],
      ["A", "평균은 혼자서도 끌어올리지만, 한 방은 결국 팀과 AI가 만나야 터진다는 거네요. HR 할 일은 뭘까요?", "W7164527973", "평균은 혼자서도 끌어올리지만, 한 방은 결국 팀과 에이아이가 만나야 터진다는 거네요. 에이치알 할 일은 뭘까요?"],
      ["B", "팀 인원을 짤 때 AI를 한 명의 팀원처럼 고려하고, 실제 현업 과제를 AI와 푸는 업스킬링을 돌려 볼 만합니다. 그리고 AI를 쓴 참가자들은 성과가 올랐는데도 자기 해법이 상위 10%에 들 거라고 기대한 비율이 9.2%포인트 낮았습니다. 성과관리에 적용해 보면, 피드백을 더 자주, 구체적으로 줘서 자기 기여를 제대로 알게 해야 한다는 해석이 나옵니다.", "W7164527973", "팀 인원을 짤 때 에이아이를 한 명의 팀원처럼 고려하고, 실제 현업 과제를 에이아이와 푸는 업스킬링을 돌려 볼 만합니다. 그리고 에이아이를 쓴 참가자들은 성과가 올랐는데도 자기 해법이 상위 10퍼센트에 들 거라고 기대한 비율이 9.2퍼센트포인트 낮았습니다. 성과관리에 적용해 보면, 피드백을 더 자주, 구체적으로 줘서 자기 기여를 제대로 알게 해야 한다는 해석이 나옵니다."],
      ["A", "세 번째는 조직 분위기 이야기입니다. 학술지 Human Resource Management의 '조용한 퇴사는 게으름 아닌 신호, 네 가지 유형 구분해 대응해야'입니다. 무슨 질문인가요?", "W7130506536", "세 번째는 조직 분위기 이야기입니다. 학술지 휴먼 리소스 매니지먼트의 조용한 퇴사는 게으름 아닌 신호, 네 가지 유형 구분해 대응해야입니다. 무슨 질문인가요?"],
      ["B", "2022년 틱톡에서 터져 구글 검색 3억 5천만 건을 넘긴 조용한 퇴사가 진짜 무엇이고 왜 생기는지 물었습니다. 특집호 논문 11편을 종합 리뷰해 직원 유형을 네 갈래로 정리했죠.", "W7130506536", "2022년 틱톡에서 터져 구글 검색 3억 5천만 건을 넘긴 조용한 퇴사가 진짜 무엇이고 왜 생기는지 물었습니다. 특집호 논문 11편을 종합 리뷰해 직원 유형을 네 갈래로 정리했죠."],
      ["A", "월급루팡이라고 퉁치면 안 된다는 얘기군요. 그렇다면 HR은 당장 무엇부터 해야 합니까?", "W7130506536", "월급루팡이라고 퉁치면 안 된다는 얘기군요. 그렇다면 에이치알은 당장 무엇부터 해야 합니까?"],
      ["B", "몰입 점수 총점만 보지 말고 저항형, 경계 설정형, 소진형, 무관심형 중 어떤 이탈인지 읽어야 합니다. 구조화된 대화와 피드백으로 공정성 인식을 챙기고, 서서히 일에서 멀어지는 현상을 줄인 것으로 나타난 유연근무나 하이브리드 근무도 검토해 볼 만합니다.", "W7130506536", "몰입 점수 총점만 보지 말고 저항형, 경계 설정형, 소진형, 무관심형 중 어떤 이탈인지 읽어야 합니다. 구조화된 대화와 피드백으로 공정성 인식을 챙기고, 서서히 일에서 멀어지는 현상을 줄인 것으로 나타난 유연근무나 하이브리드 근무도 검토해 볼 만합니다."],
      ["A", "오늘 세 논문의 공통 메시지는 뭉뚱그리지 말고 과업과 팀, 그리고 직원의 속내까지 쪼개서 맞춰 설계하라는 것입니다. 이 대본은 논문 요약을 바탕으로 AI가 썼으니 인용 전 원문을 확인해 주세요.", null, "오늘 세 논문의 공통 메시지는 뭉뚱그리지 말고 과업과 팀, 그리고 직원의 속내까지 쪼개서 맞춰 설계하라는 것입니다. 이 대본은 논문 요약을 바탕으로 에이아이가 썼으니 인용 전 원문을 확인해 주세요."],
    ],
  };
  // 진행: buttery는 한국어 문장 중간에 목소리가 바뀌어 airy로 교체 (해설 rounded는 안정적)
  const VOICE = { A: 'airy', B: 'rounded' }, WHO = { A: '진행', B: '해설' };
  const pod = { state: 'idle', line: -1, engine: null, rate: 1.2 };
  const RATES = [1, 1.2, 1.4];
  /* 읽기용 문장: 영어 약어·기호를 한글 발음으로 바꿔 외국어 억양으로 읽히지 않게 한다 (화면 글자는 그대로).
     대본 줄에 say(읽기용)가 따로 있으면 그것을 쓴다 */
  const PRON = [[/GPT-?4o?/g, '지피티 포'], [/ChatGPT/g, '챗지피티'], [/P&G/g, '피앤지'], [/R&D/g, '알앤디'], [/BCG/g, '비씨지'],
    [/MIT/g, '엠아이티'], [/LMX/g, '엘엠엑스'], [/FWCI/g, '에프더블유씨아이'], [/\bHRM\b/g, '에이치알엠'], [/\bHR/g, '에이치알'], [/\bAI/g, '에이아이'],
    [/(\d)\s*%\s*p\b/g, '$1퍼센트포인트'], [/(\d)\s*%/g, '$1퍼센트'], [/[“”"]/g, '']];
  const sayKo = t => PRON.reduce((x, [re, to]) => x.replace(re, to), t);
  // Claude 음성은 줄 안에서도 문장마다 언어를 다시 추측해, 짧은 문장(약 40자 미만)은 영어로 보고 외국인 억양·다른 목소리로 읽는다.
  // 그래서 읽기용 문장에서는 짧은 문장을 앞뒤 문장과 쉼표로 이어 한 문장으로 만든다 (화면 글자는 그대로)
  const MIN_SENT = 40;
  function joinShort(t) {
    const ss = t.split(/(?<=[.?!])\s+/).filter(Boolean);
    const out = [];
    ss.forEach(x => {
      const prev = out[out.length - 1];
      if (prev != null && (prev.length < MIN_SENT || x.length < MIN_SENT)) out[out.length - 1] = prev.replace(/[.?!]+$/, ',') + ' ' + x;
      else out.push(x);
    });
    return out.join(' ');
  }
  const lineSay = l => joinShort(sayKo(l[3] || l[1]));
  function podcastHtml() {
    return `<div class="pod" id="pod" hidden>
      <div class="pod-bar"><button type="button" class="btn pri" id="pod-play">재생</button><button type="button" class="btn" id="pod-stop">처음으로</button><button type="button" class="btn" id="pod-rate" title="읽기 속도">${pod.rate}배속</button>
        <span class="pod-t">${esc(PODCAST.title)} · 약 ${PODCAST.mins}분 · AI 음성</span><button type="button" class="btn pod-x" id="pod-x" aria-label="팟캐스트 닫기">닫기 ✕</button></div>
      <ol class="pod-lines">${PODCAST.lines.map(([w, t], i) => `<li data-i="${i}"><span class="pod-w ${w}">${WHO[w]}</span><span>${esc(t)}</span></li>`).join('')}</ol>
      <p class="ins-note">대본은 세 논문의 한국어 요약을 바탕으로 AI(Gemini)가 쓰고 Claude가 원문 요약과 대조해 고쳤습니다. 줄을 누르면 그 줄부터 듣습니다.</p></div>`;
  }
  function podMark(i) {
    pod.line = i;
    $$('#pod .pod-lines li').forEach(li => li.classList.toggle('on', Number(li.dataset.i) === i));
    const li = $(`#pod .pod-lines li[data-i="${i}"]`); if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function podUi() {
    const b = $('#pod-play'); if (!b) return;
    b.textContent = pod.state === 'speaking' ? '일시정지' : pod.state === 'paused' ? '이어 듣기' : '재생';
    const t = $('#pod-toggle'); if (t) t.classList.toggle('on', pod.state !== 'idle');
  }
  function podStop(soft) {
    pod.gen = (pod.gen || 0) + 1;   // 이전 재생에서 늦게 오는 상태 알림은 무시
    // soft: 곧바로 새로 읽을 때. Claude 음성은 새 speak()가 이전 읽기를 대신하므로 stop을 부르지 않는다(끊김·늦은 idle 알림 방지)
    if (pod.engine === 'tts' && TTS && !soft) { try { TTS.stop(); } catch (e) { } }
    if (pod.engine === 'web') speechSynthesis.cancel();
    clearInterval(pod.keep);
    pod.state = 'idle'; pod.engine = null; podUi();
  }
  /* 지금 줄에서 몇 번째 글자까지 읽었는지 (재생 중 배속을 바꿀 때 그 자리부터 이어 읽기 위해)
     - 브라우저 음성: onboundary 의 charIndex (정확)
     - Claude 음성: 들은 시간(ms) × 초당 글자 수(앞 줄들에서 실측해 보정) × 배속 */
  pod.cps = 7.2;   // 1배속 초당 글자 수 초깃값 (한국어)
  function podCharPos() {
    const l = PODCAST.lines[pod.line]; if (!l) return 0;
    const full = lineSay(l);
    let n = pod.engine === 'web' ? pod.charIdx || 0 : Math.round((pod.posMs || 0) / 1000 * pod.cps * pod.playRate);
    n = Math.min(full.length, (pod.lineOff || 0) + n);
    // 단어 중간에서 끊기지 않게 직전 띄어쓰기·문장부호로 물린다
    const cut = Math.max(full.lastIndexOf(' ', n), full.lastIndexOf(',', n), full.lastIndexOf('.', n));
    return cut > 0 && n - cut < 14 ? cut + 1 : Math.max(0, n);
  }
  /* 한국어 원어민 음성: Claude 음성(tts)은 영어권 목소리라 한국어를 외국인 억양으로 읽는다.
     그래서 기기에 한국어 음성(Windows의 Microsoft SunHi·InJoon·Heami, Chrome의 Google 한국의, macOS의 Yuna 등)이 있으면 그것을 먼저 쓴다 */
  let voicesReady = null;   // 목록은 처음 한 번만 기다린다 (배속 변경 때 지연 없게)
  async function koVoices() {
    if (!('speechSynthesis' in window)) return [];
    if (!speechSynthesis.getVoices().length) {
      voicesReady = voicesReady || new Promise(r => { const t = setTimeout(r, 1200); speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); r(); }, { once: true }); });
      await voicesReady;
    }
    const vs = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang));
    const score = v => (/natural|online/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0) + (/google/i.test(v.name) ? 0.5 : 0);
    return vs.sort((a, b) => score(b) - score(a));
  }
  function pickPair(vs) {
    if (!vs.length) return [null, null];
    const male = vs.find(v => /injoon|hyunsu|male|남/i.test(v.name));
    const a = vs.find(v => v !== male) || vs[0];
    const b = male && male !== a ? male : vs.find(v => v !== a) || a;
    return [a, b];
  }
  function podLines(from, off) {
    return PODCAST.lines.slice(from).map((l, j) => ({ l, i: from + j, say: j === 0 && off ? lineSay(l).slice(off).trim() : lineSay(l) }))
      .filter(x => x.say);
  }
  async function podPlay(from = 0, off = 0) {
    podStop(true);
    pod.startedAt = Date.now();
    const gen = pod.gen, items = podLines(from, off);
    pod.lineOff = off; pod.posMs = 0; pod.charIdx = 0; pod.playRate = pod.rate;
    if (TTS) {
      pod.engine = 'tts'; pod.state = 'speaking'; podUi();
      if (!pod.hooked) {
        pod.hooked = true;
        TTS.onLine(({ id }) => {
          if (id == null) return;
          const i = Number(id);
          // 앞 줄이 끝까지 읽힌 시간으로 초당 글자 수 보정
          if (i === pod.line + 1 && pod.posMs > 1500 && PODCAST.lines[pod.line]) {
            const done = lineSay(PODCAST.lines[pod.line]).length - (pod.lineOff || 0);
            const c = done / (pod.posMs / 1000) / pod.playRate;
            if (c > 3 && c < 15) pod.cps = pod.cps * .6 + c * .4;
          }
          if (i !== pod.line) { pod.lineOff = 0; pod.posMs = 0; }
          podMark(i);
        });
        if (TTS.onPosition) TTS.onPosition(({ ms }) => { if (pod.engine === 'tts') pod.posMs = ms; });
        TTS.onState(({ state }) => {
          if (pod.engine !== 'tts' || pod.tGen !== pod.gen) return;
          if (state === 'idle' && Date.now() - pod.startedAt < 1500) return;   // 이어 읽기로 바꿔 탈 때 오는 이전 읽기의 종료 알림
          if (state === 'idle' && pod.seqActive) return;                       // 한 줄씩 읽는 중: 줄 사이 idle 은 무시
          pod.state = state === 'paused' ? 'paused' : state === 'idle' ? 'idle' : 'speaking';
          if (state === 'idle') { pod.engine = null; podMark(-1); }
          podUi();
        });
      }
      pod.tGen = gen; pod.line = from;
      if (TTS.setRate) { try { TTS.setRate(pod.rate); } catch (e) { } }
      // 여러 줄을 한 번에 넘기면 두 번째 줄부터 진행자 목소리가 영어 억양으로 바뀌어,
      // 한 줄씩 따로 읽힌다 (줄마다 새로 읽으면 첫 줄처럼 한국어로 읽음)
      pod.seqActive = true;
      for (const x of items) {
        if (gen !== pod.gen) return;
        if (x.i !== from) { pod.lineOff = 0; }
        pod.posMs = 0; podMark(x.i);
        try { await TTS.speak([{ text: x.say, voice: VOICE[x.l[0]], language: 'ko-KR', rate: pod.rate, id: String(x.i) }], { language: 'ko-KR' }); }
        catch (e) {
          if (gen !== pod.gen) return;              // 배속 변경·다른 줄 선택으로 새로 읽는 중
          if (e && e.code === 'not_granted') TTS = null;
          pod.seqActive = false; pod.state = 'idle'; pod.engine = null; podUi(); return;
        }
        if (gen !== pod.gen) return;
        // 이 줄을 읽은 시간으로 초당 글자 수 보정 (배속 변경 때 이어 읽을 위치 추정용)
        if (pod.posMs > 1500) { const c = (x.say.length) / (pod.posMs / 1000) / pod.playRate; if (c > 3 && c < 15) pod.cps = pod.cps * .6 + c * .4; }
      }
      if (gen === pod.gen) { pod.seqActive = false; pod.state = 'idle'; pod.engine = null; podMark(-1); podUi(); }
      return;
    }
    if (!('speechSynthesis' in window)) { $('#pod .pod-t').textContent = '이 브라우저는 음성 읽기를 지원하지 않습니다. 대본을 읽어 주세요.'; return; }
    const [va, vb] = pickPair(await koVoices());
    if (gen !== pod.gen) return;
    pod.engine = 'web'; pod.state = 'speaking'; podUi();
    // Chrome 온라인 음성은 15초쯤 지나면 멈추는 문제가 있어 주기적으로 깨운다
    clearInterval(pod.keep);
    if (va && !va.localService) pod.keep = setInterval(() => { if (pod.engine === 'web' && pod.state === 'speaking' && speechSynthesis.speaking) { speechSynthesis.pause(); speechSynthesis.resume(); } }, 10000);
    items.forEach((x, j) => {
      const w = x.l[0];
      const u = new SpeechSynthesisUtterance(x.say); u.lang = 'ko-KR';
      const v = w === 'A' ? va : vb; if (v) { try { u.voice = v; } catch (e) { } }
      if (va === vb) u.pitch = w === 'A' ? 1.08 : 0.88;   // 한국어 음성이 하나뿐이면 높낮이로 두 사람을 구분
      u.rate = pod.rate;
      u.onstart = () => { if (gen !== pod.gen) return; if (j > 0) pod.lineOff = 0; pod.charIdx = 0; podMark(x.i); };
      u.onboundary = e => { if (gen === pod.gen) pod.charIdx = e.charIndex; };
      if (j === items.length - 1) u.onend = () => { if (gen !== pod.gen) return; pod.state = 'idle'; pod.engine = null; podMark(-1); podUi(); };
      speechSynthesis.speak(u);
    });
  }
  /* 재생 중 배속 변경: 지금 읽던 줄의 그 자리부터 새 속도로 이어 읽는다 */
  function podSetRate(r) {
    const prev = pod.state;
    if (prev === 'idle') { pod.rate = r; return; }
    if (prev === 'paused') { pod.rate = r; pod.rateDirty = true; return; }
    const at = podCharPos(), line = Math.max(0, pod.line);
    pod.rate = r;
    podPlay(line, at);
  }
  function bindPodcast(root) {
    const tg = $('#pod-toggle', root); if (!tg) return;
    // 개요 화면이 다시 그려져도(필터·창 크기 변경) 열려 있던 플레이어를 그대로 보여준다
    if (pod.open) { $('#pod').hidden = false; tg.setAttribute('aria-expanded', 'true'); setTimeout(() => podMark(pod.line), 0); }
    tg.addEventListener('click', () => { const p = $('#pod'); p.hidden = !p.hidden; pod.open = !p.hidden; tg.setAttribute('aria-expanded', String(pod.open)); if (pod.open && pod.state === 'idle') podPlay(0); });
    $('#pod-x').addEventListener('click', () => { podStop(); $('#pod').hidden = true; pod.open = false; tg.setAttribute('aria-expanded', 'false'); });
    $('#pod-play').addEventListener('click', () => {
      if (pod.state === 'speaking') { if (pod.engine === 'tts') TTS.pause(); else speechSynthesis.pause(); pod.state = 'paused'; podUi(); }
      else if (pod.state === 'paused') {
        if (pod.rateDirty) { pod.rateDirty = false; const at = podCharPos(); podPlay(Math.max(0, pod.line), at); return; }
        if (pod.engine === 'tts') TTS.resume(); else speechSynthesis.resume(); pod.state = 'speaking'; podUi(); }
      else podPlay(Math.max(0, pod.line));
    });
    $('#pod-stop').addEventListener('click', () => { podStop(); podMark(-1); });
    $('#pod-rate').addEventListener('click', e => {
      const r = RATES[(RATES.indexOf(pod.rate) + 1) % RATES.length];
      e.currentTarget.textContent = `${r}배속`;
      podSetRate(r);
    });
    $$('#pod .pod-lines li').forEach(li => li.addEventListener('click', () => podPlay(Number(li.dataset.i))));
    podUi();
  }

  /* ---------- 시안: 홈 (사용자별 두 입구) ---------- */
  const RESEARCH_TABS = ['overview', 'network', 'explore'];
  function renderHome() {
    const el = $('#tab-home');
    const kw = keywordShift(filtered());
    const ups = (kw.up || []).slice(0, 5);
    const sumN = Object.values(AS).filter(a => a && a.summary).length;
    el.innerHTML = `<div class="home">
      <div class="home-h"><h2>무엇을 하러 오셨나요?</h2>
        <p>HR·조직 분야 최상위 학술지 18종의 최신 논문 ${fmt(D.papers.length)}편을 정리했습니다. 목적에 맞는 입구를 고르세요.</p></div>
      <div class="doors">
        <section class="door door-p" aria-labelledby="door-p-t">
          <span class="door-who">HR 실무자</span>
          <h3 id="door-p-t">실무 고민에 근거 찾기</h3>
          <p>지금 겪는 HR 문제를 적으면, 관련 연구와 한국어 요약을 찾아 드립니다.</p>
          <form class="door-ask" id="home-ask"><textarea id="home-q" rows="3" placeholder="예) 신입 사원이 1년 안에 많이 그만둡니다. 온보딩을 어떻게 바꿔야 할까요?" aria-label="HR 고민"></textarea>
            <button class="btn pri" type="submit">근거 찾기</button></form>
          <div class="door-ex">${ASK_EX.slice(0, 3).map(q => `<button type="button" class="chip-q">${esc(q)}</button>`).join('')}</div>
          <h4>내 업무 분야의 추천 논문</h4>
          <div class="door-fn">${D.hr_functions.map(f => `<button type="button" class="fnb" data-fn="${f.code}"><span class="dot" style="background:${fnColor(f.code)}"></span>${esc(f.name_ko)}</button>`).join('')}</div>
          <p class="door-foot">분야마다 주목받는 논문 10편 · 한국어 요약 ${fmt(sumN)}편 · 인포그래픽과 실무 시사점</p>
        </section>
        <section class="door door-r" aria-labelledby="door-r-t">
          <span class="door-who">HR 연구자</span>
          <h3 id="door-r-t">연구 동향 살펴보기</h3>
          <p>무엇이 뜨고 식는지, 주제들이 어떻게 연결되는지 보고, 논문을 직접 걸러 찾습니다.</p>
          <div class="door-stats"><div><b>${fmt(D.papers.length)}</b><span>논문</span></div><div><b>18</b><span>학술지</span></div><div><b>${esc(D.meta.period_from.slice(0, 7))} ~ ${esc(D.meta.period_to.slice(0, 7))}</b><span>게재 기간</span></div></div>
          ${ups.length ? `<h4>최근 뜨는 키워드</h4><ol class="door-kw">${ups.map(x => `<li data-kw="${esc(x.key)}" role="button" tabindex="0"><span>${esc(x.k)}${KO[x.k] ? ` <em>${esc(KO[x.k])}</em>` : ''}</span><b>▲ ${fmt(Math.abs(x.diff), 1)}%p</b></li>`).join('')}</ol>` : ''}
          <div class="door-go">
            <button type="button" class="btn" data-go="overview">연구 동향 →</button>
            <button type="button" class="btn" data-go="network">주제 관계도 →</button>
            <button type="button" class="btn" data-go="explore">논문 탐색 →</button>
          </div>
          <p class="door-foot">학술지·기간 필터, 키워드 네트워크, 인용 정보 복사</p>
        </section>
      </div></div>`;
    const ask = text => { text = (text || '').trim(); if (!text) return; setTab('ask'); askRun(text); };
    $('#home-ask').addEventListener('submit', e => { e.preventDefault(); ask($('#home-q').value); });
    $('#home-q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask($('#home-q').value); } });
    $$('.chip-q', el).forEach(b => b.addEventListener('click', () => ask(b.textContent)));
    $$('.fnb', el).forEach(b => b.addEventListener('click', () => { state.fn = b.dataset.fn; state.fnAll = false; setTab('top10'); }));
    $$('[data-go]', el).forEach(b => b.addEventListener('click', () => setTab(b.dataset.go)));
    $$('.door-kw li', el).forEach(li => {
      const go = () => { state.kw = li.dataset.kw; state.kw2 = null; state.q = ''; state.xfn = 'all'; state.page = 1; setTab('explore'); };
      li.addEventListener('click', go);
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  /* ---------- 공통 ---------- */
  function setTab(tab) {
    state.tab = ['home', 'overview', 'ask', 'top10', 'network', 'explore'].includes(tab) ? tab : 'home';
    if ($('#detail').open) $('#detail').close();   // 화면을 바꾸면 열린 논문 창은 닫는다
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === state.tab)));
    $$('.tab').forEach(s => { s.hidden = s.id !== 'tab-' + state.tab; });
    // 시안: 학술지·기간 필터는 연구 묶음(동향·관계도·탐색)에서만 보인다. 실무 화면은 필터 없이 바로 시작
    $('#filters').hidden = !RESEARCH_TABS.includes(state.tab);
    $('#f-note').textContent = '';
    if (location.hash !== '#' + state.tab) history.replaceState(null, '', '#' + state.tab);
    render();
  }
  function render() {
    stopTickers();
    if (state.tab === 'home') renderHome();
    else if (state.tab === 'overview') renderOverview();
    else if (state.tab === 'top10') renderTop10();
    else if (state.tab === 'network') renderNetwork();
    else if (state.tab === 'ask') renderAsk();
    else renderExplore();
  }

  // 툴팁: data-tip 이 있는 요소 위에서 표시
  const tip = $('#tip');
  document.addEventListener('mousemove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t || !t.dataset.tip) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  });
  document.addEventListener('scroll', () => { tip.hidden = true; }, true);

  let rz;
  let lastW = innerWidth;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
    if (innerWidth === lastW) return;   // 휴대폰 주소창이 접히는 등 높이만 바뀐 경우는 다시 그리지 않는다
    lastW = innerWidth; if (state.tab === 'overview') renderOverview(); else if (state.tab === 'network') renderNetwork(); }, 150); });
  $$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  addEventListener('hashchange', () => setTab(location.hash.slice(1)));

  // 헤더·푸터 정보
  const lc = D.meta.last_collection;
  $('#hdr-sub').textContent = `학술지 18개 · 논문 ${fmt(D.meta.counts.papers)}편 · 게재 ${D.meta.period_from} ~ ${D.meta.period_to}`;
  $('#ftr').innerHTML = `데이터: OpenAlex (논문 정보·FWCI), APQC PCF 7.0 (HR 프로세스) · 마지막 수집 ${esc(lc ? lc.finished_at.replace('T', ' ') : '–')} · 화면 데이터 생성 ${esc(D.meta.generated_at.replace('T', ' '))}<br>
    논문 브리핑·인포그래픽·HR 직무 매핑은 Claude Code가 논문 원문을 읽고 작성한 초안입니다. 인용·공유 전에 원문과 대조해 확인하세요.${
      HAS_FN ? `<br>전체 논문의 HR 직무는 초록을 바탕으로 한 AI 자동 분류(${fmt(CL.classified)}편)이며 ${CL.validated ? esc(CL.note) : '전문가 표본 검증이 진행 중입니다'}.` : ''}`;

  initFilters();
  setTab(location.hash.slice(1) || 'home');
})();
