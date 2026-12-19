(function () {
  'use strict';

  const DATA = window.PATHWAYS_DATA;
  const GROUPS = DATA.groups;
  const BY_NUM = Object.fromEntries(GROUPS.map(g => [g.group, g]));
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const SMALL_DAYS = ['Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const SHORT_DAYS = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri' };

  const ACTIVITY_ORDER = [
    { id: 'tbl1', label: 'TBL 1' },
    { id: 'tbl2', label: 'TBL 2' },
    { id: 'fhe', label: 'Foundations of History & Exam' },
    { id: 'anat_path', label: 'Anatomy & Pathology Prac' },
    { id: 'micro', label: 'Microbiology Prac' },
    { id: 'physio', label: 'Physiology Prac' },
    { id: 'histology', label: 'Histology Prac' },
    { id: 'reip', label: 'REIP Workshop' },
    { id: 'clin_comm', label: 'Clinical Communication' },
    { id: 'mhfa', label: 'Mental Health First Aid' },
    { id: 'psw1', label: 'PSW 1: Infection Control' },
    { id: 'psw2', label: 'PSW 2: Vital Signs' },
    { id: 'psw3', label: 'PSW 3: Life Support (Airways)' },
    { id: 'psw4', label: 'PSW 4: Life Support (ABCDE)' },
  ];

  /* ---------- Precompute min/max bounds ---------- */
  const METRIC_KEYS = ['starts10am', 'pracs10am', 'late5pm', 'freeFri', 'freeTue', 'freeWed', 'freeThu', 'freeTotal', 'gapHours', 'longGapDays', 'heavyDays'];
  const BOUNDS = {};
  for (const k of METRIC_KEYS) {
    const vals = GROUPS.map(g => g.metrics[k]);
    BOUNDS[k] = { min: Math.min(...vals), max: Math.max(...vals) };
  }

  function normLowBest(val, key) {
    const { min, max } = BOUNDS[key];
    return max === min ? 1 : (max - val) / (max - min);
  }
  function normHighBest(val, key) {
    const { min, max } = BOUNDS[key];
    return max === min ? 1 : (val - min) / (max - min);
  }

  /* ---------- Streamlined Questionnaire ---------- */
  const QUESTIONS = [
    {
      id: 'avoid10am',
      title: 'Avoid 10am starts',
      range: '6–49 · incl. pracs',
      hasSeparatePracs: true,
      options: [
        { v: 0, label: 'Any' },
        { v: 1, label: 'Mild' },
        { v: 2, label: 'Strong' },
        { v: 3, label: 'Max' },
      ],
    },
    {
      id: 'freeFri',
      title: 'Free Fridays',
      range: '0–11 / 16',
      options: [
        { v: 0, label: 'Any' },
        { v: 1, label: 'Nice' },
        { v: 2, label: 'High' },
        { v: 3, label: 'Must' },
      ],
    },
    {
      id: 'avoidLate',
      title: 'Home before 5pm',
      range: '0–11 late',
      options: [
        { v: 0, label: 'Any' },
        { v: 1, label: 'Earlier' },
        { v: 2, label: 'No 5pm' },
      ],
    },
    {
      id: 'avoidGaps',
      title: 'Minimise dead gaps',
      range: '8–33.5h',
      options: [
        { v: 0, label: 'Any' },
        { v: 1, label: 'Mild' },
        { v: 2, label: 'Tight' },
      ],
    },
    {
      id: 'tblStream',
      title: 'TBL days',
      range: '1–26 vs 27–38',
      options: [
        { v: 'any', label: 'Either' },
        { v: 'tueThu', label: 'Tue / Thu' },
        { v: 'wedFri', label: 'Wed / Fri' },
      ],
    },
    {
      id: 'freeWeekday',
      title: 'Lightest weekday',
      range: 'Tue–Fri',
      wide: true,
      options: [
        { v: 'none', label: 'Any' },
        { v: 'Tue', label: 'Tue' },
        { v: 'Wed', label: 'Wed' },
        { v: 'Thu', label: 'Thu' },
        { v: 'Fri', label: 'Fri' },
      ],
    },
  ];

  const PRACS_OPTIONS = [
    { v: 0, label: 'Any' },
    { v: 1, label: 'Later' },
    { v: 2, label: 'Zero 10am' },
  ];

  const PRESETS = {
    balanced:    { avoid10am: 1, separatePracs: false, avoid10amPracs: 0, freeFri: 1, avoidLate: 1, avoidGaps: 1, tblStream: 'any', freeWeekday: 'none' },
    sleepin:     { avoid10am: 3, separatePracs: false, avoid10amPracs: 0, freeFri: 0, avoidLate: 0, avoidGaps: 1, tblStream: 'any', freeWeekday: 'none' },
    no10ampracs: { avoid10am: 1, separatePracs: true,  avoid10amPracs: 2, freeFri: 1, avoidLate: 1, avoidGaps: 0, tblStream: 'any', freeWeekday: 'none' },
    fridays:     { avoid10am: 1, separatePracs: false, avoid10amPracs: 0, freeFri: 3, avoidLate: 1, avoidGaps: 1, tblStream: 'tueThu', freeWeekday: 'Fri' },
    earlyhome:   { avoid10am: 0, separatePracs: false, avoid10amPracs: 0, freeFri: 1, avoidLate: 2, avoidGaps: 1, tblStream: 'any', freeWeekday: 'none' },
    nogaps:      { avoid10am: 1, separatePracs: false, avoid10amPracs: 0, freeFri: 0, avoidLate: 1, avoidGaps: 2, tblStream: 'any', freeWeekday: 'none' },
  };

  const SORT_METRICS = [
    { key: 'starts10am', label: '10am starts', lowerBetter: true, unit: ' days', shortUnit: '' },
    { key: 'pracs10am',  label: '10am pracs',  lowerBetter: true, unit: ' pracs', shortUnit: '' },
    { key: 'freeFri',    label: 'Free Fridays', lowerBetter: false, unit: ' / 16', shortUnit: '/16' },
    { key: 'freeTotal',  label: 'Free days (all)', lowerBetter: false, unit: ' / 64', shortUnit: '/64' },
    { key: 'freeTue',    label: 'Free Tue',    lowerBetter: false, unit: ' / 16', shortUnit: '/16' },
    { key: 'freeWed',    label: 'Free Wed',    lowerBetter: false, unit: ' / 16', shortUnit: '/16' },
    { key: 'freeThu',    label: 'Free Thu',    lowerBetter: false, unit: ' / 16', shortUnit: '/16' },
    { key: 'late5pm',    label: '5pm+ ends',   lowerBetter: true, unit: ' days', shortUnit: '' },
    { key: 'gapHours',   label: 'Dead gaps',   lowerBetter: true, unit: 'h', shortUnit: 'h' },
    { key: 'heavyDays',  label: 'Heavy 4h+ days', lowerBetter: true, unit: ' days', shortUnit: '' },
  ];

  /* ---------- App State ---------- */
  const state = {
    tab: 'finder',
    prefs: { ...PRESETS.balanced },
    activePreset: 'balanced',
    penalizeQuirks: true,
    showAllRanked: false,
    expandedInline: null,
    sortExpanded: null,
    previewMode: 'all', // 'all' | 'week'
    previewWeek: 1,     // 1..16 when previewMode === 'week'
    previewWholeCohort: false,
    compareA: 1,
    compareB: 33,
    week: 0, // 0 = All 16 weeks, 1..16 = individual week
    overlay: false,
    dimSame: true,
    showWholeCohort: false,
    onlyDiffRows: false,
    matrixStream: 'ALL',
    matrixSort: 'group',
    matrixDir: 1,
    sortMetric: 'starts10am',
    sortDir: 'asc', // 'asc' (Low -> High) | 'desc' (High -> Low)
    sortStream: 'ALL',
    shortlist: loadShortlist(),
  };

  function loadShortlist() {
    try {
      const raw = localStorage.getItem('medi7100-shortlist');
      const arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) ? arr.filter(n => BY_NUM[n]) : [];
    } catch { return []; }
  }
  function saveShortlist() {
    try { localStorage.setItem('medi7100-shortlist', JSON.stringify(state.shortlist)); } catch {}
  }

  /* ---------- Utilities ---------- */
  function toMins(t) {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  function escapeAttr(str) {
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- Scoring Engine ---------- */
  function scoreGroups() {
    const p = state.prefs;
    const w10 = [0, 1.0, 2.2, 3.8][p.avoid10am];
    const w10p = p.separatePracs ? [0, 1.1, 2.6][p.avoid10amPracs] : 0;
    const wFri = [0, 1.0, 2.2, 3.8][p.freeFri];
    const wLate = [0, 1.1, 2.6][p.avoidLate];
    const wGap = [0, 0.9, 2.2][p.avoidGaps];
    const wTbl = p.tblStream === 'any' ? 0 : 2.2;
    const wDay = p.freeWeekday === 'none' ? 0 : 2.4;
    const totalW = w10 + w10p + wFri + wLate + wGap + wTbl + wDay;

    const ranked = GROUPS.map(g => {
      const m = g.metrics;
      let score = 0;
      if (totalW === 0) {
        score = (
          normLowBest(m.starts10am, 'starts10am') +
          normLowBest(m.late5pm, 'late5pm') +
          normHighBest(m.freeFri, 'freeFri') +
          normLowBest(m.gapHours, 'gapHours') +
          normHighBest(m.freeTotal, 'freeTotal')
        ) / 5;
      } else {
        score += w10 * normLowBest(m.starts10am, 'starts10am');
        score += w10p * normLowBest(m.pracs10am, 'pracs10am');
        score += wFri * (0.75 * normHighBest(m.freeFri, 'freeFri') + 0.25 * (1 - m.friAftWeeks / 16));
        score += wLate * normLowBest(m.late5pm, 'late5pm');
        score += wGap * (0.65 * normLowBest(m.gapHours, 'gapHours') + 0.35 * normLowBest(m.longGapDays, 'longGapDays'));
        if (wTbl > 0) {
          const isTueThu = g.stream === 'A' || g.stream === 'B';
          const matches = (p.tblStream === 'tueThu' && isTueThu) || (p.tblStream === 'wedFri' && !isTueThu);
          score += wTbl * (matches ? 1 : 0);
        }
        if (wDay > 0) {
          const key = 'free' + p.freeWeekday;
          score += wDay * normHighBest(m[key], key);
        }
        score /= totalW;
      }
      if (state.penalizeQuirks && g.quirks.length > 0) {
        score = Math.max(0, score - 0.08);
      }
      return { group: g, score, pct: Math.round(score * 100) };
    });

    ranked.sort((a, b) => b.score - a.score || a.group.group - b.group.group);
    return ranked;
  }

  /* ---------- Visual 4-Day Rhythm Strip ---------- */
  function buildRhythmStripHTML(g) {
    const m = g.metrics;
    const days = [
      { lbl: 'T', free: m.freeTue },
      { lbl: 'W', free: m.freeWed },
      { lbl: 'T', free: m.freeThu },
      { lbl: 'F', free: m.freeFri },
    ];
    return `<span class="rhythm-strip" title="Busyness Tue–Fri (fewer bars = lighter day)">${days.map(d => {
      const busy = 16 - d.free;
      const pips = busy >= 14 ? 3 : busy >= 9 ? 2 : busy >= 4 ? 1 : 0;
      const isLight = d.free >= 7;
      return `<span class="rhythm-day ${isLight ? 'is-light' : ''}">${d.lbl}<span class="rhythm-pips"><i class="${pips >= 1 ? 'on' : ''}"></i><i class="${pips >= 2 ? 'on' : ''}"></i><i class="${pips >= 3 ? 'on' : ''}"></i></span></span>`;
    }).join('')}</span>`;
  }

  /* ---------- Render Questionnaire ---------- */
  function renderQuiz() {
    const container = document.getElementById('quizQuestions');
    container.innerHTML = QUESTIONS.map(q => {
      const cur = state.prefs[q.id];
      const btns = q.options.map(o => `
        <button type="button" class="choice-btn" data-qid="${q.id}" data-val="${o.v}" aria-pressed="${String(cur) === String(o.v)}">
          ${o.label}
        </button>
      `).join('');

      let extraHTML = '';
      if (q.hasSeparatePracs) {
        const sepOn = !!state.prefs.separatePracs;
        const pracBtns = PRACS_OPTIONS.map(o => `
          <button type="button" class="choice-btn" data-qid="avoid10amPracs" data-val="${o.v}" aria-pressed="${String(state.prefs.avoid10amPracs) === String(o.v)}">
            ${o.label}
          </button>
        `).join('');
        extraHTML = `
          <label class="q-sub-toggle">
            <input type="checkbox" id="chkSeparatePracs" ${sepOn ? 'checked' : ''}>
            <span>Separate pracs</span>
          </label>
          ${sepOn ? `
            <div class="q-sub-panel">
              <div class="q-header" style="margin-bottom:5px;">
                <span class="q-title" style="font-size:11.5px;">10am pracs only</span>
                <span class="q-range tnum">0–14</span>
              </div>
              <div class="choice-row">${pracBtns}</div>
            </div>
          ` : ''}
        `;
      }

      return `
        <div class="q-block">
          <div class="q-header">
            <span class="q-title">${q.title}</span>
            <span class="q-range tnum">${q.range}</span>
          </div>
          <div class="choice-row ${q.wide ? 'wrap-5' : ''}">${btns}</div>
          ${extraHTML}
        </div>
      `;
    }).join('');

    document.querySelectorAll('#presetsRow .preset-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === state.activePreset);
    });
    document.getElementById('penalizeQuirks').checked = state.penalizeQuirks;
  }

  /* ---------- Inline Timetable Preview (All Weeks + Week-by-Week Arrows) ---------- */
  function summarizeWeek(groupObj, weekNum) {
    const sg = groupObj.events.filter(e => e.id !== 'whole_cohort' && e.weeks.includes(weekNum));
    const totalMins = sg.reduce((acc, e) => acc + (toMins(e.end) - toMins(e.start)), 0);
    const hrs = +(totalMins / 60).toFixed(1);
    const freeDays = SMALL_DAYS.filter(d => !sg.some(e => e.day === d)).map(d => SHORT_DAYS[d]);
    const freeTxt = freeDays.length ? ` · <strong>Free ${freeDays.join(', ')}</strong>` : '';
    return `${sg.length} session${sg.length === 1 ? '' : 's'} · ${hrs}h${freeTxt}`;
  }

  function buildInlinePreviewHTML(g) {
    const isWeekMode = state.previewMode === 'week';
    const activeWeek = isWeekMode ? state.previewWeek : 0;

    const pipsHTML = isWeekMode
      ? `<div class="wk-pips">${Array.from({ length: 16 }, (_, i) => {
          const w = i + 1;
          return `<button type="button" class="wk-pip tnum" data-pv-week="${w}" aria-pressed="${w === state.previewWeek}">${w}</button>`;
        }).join('')}</div>`
      : '';

    const stepperHTML = isWeekMode
      ? `
        <div class="pv-stepper">
          <button type="button" class="step-arrow" data-pv-step="-1" ${state.previewWeek <= 1 ? 'disabled' : ''} aria-label="Previous week">←</button>
          <span class="pv-week-label tnum">Week ${String(state.previewWeek).padStart(2, '0')} / 16</span>
          <button type="button" class="step-arrow" data-pv-step="1" ${state.previewWeek >= 16 ? 'disabled' : ''} aria-label="Next week">→</button>
        </div>
      `
      : '';

    const subbarHTML = isWeekMode
      ? `
        <div class="pv-subbar">
          <span class="pv-summary-pill tnum">${summarizeWeek(g, state.previewWeek)}</span>
          <span class="kbd-hint">← → keys</span>
        </div>
      `
      : `
        <div class="pv-subbar">
          <span class="pv-summary-pill">All 16 weeks overlaid (Excel view)</span>
        </div>
      `;

    return `
      <div class="inline-tt-wrap">
        <div class="pv-toolbar">
          <div class="pv-left">
            <div class="pv-mode-seg" role="group" aria-label="Timetable view mode">
              <button type="button" data-pv-mode="all" aria-pressed="${!isWeekMode}">All weeks</button>
              <button type="button" data-pv-mode="week" aria-pressed="${isWeekMode}">Week by week</button>
            </div>
            ${stepperHTML}
          </div>
          <label class="toggle-pill pv-wc-toggle ${state.previewWholeCohort ? 'active' : ''}">
            <input type="checkbox" data-pv-wc ${state.previewWholeCohort ? 'checked' : ''}>
            <span>Whole Cohort</span>
          </label>
        </div>
        ${subbarHTML}
        ${pipsHTML}
        ${buildSingleTimetableHTML(g, {
          week: activeWeek,
          showWholeCohort: state.previewWholeCohort,
          hourPx: isWeekMode ? 44 : 42,
          showFreeBadges: isWeekMode,
        })}
      </div>
    `;
  }

  /* ---------- Render Ranked Results ---------- */
  function renderFinderResults() {
    const ranked = scoreGroups();
    const list = document.getElementById('rankList');
    const limit = state.showAllRanked ? ranked.length : 10;
    const shown = ranked.slice(0, limit);

    const top1 = ranked[0].group.group;
    const top2 = ranked[1].group.group;
    const cmpTopBtn = document.getElementById('compareTop2Btn');
    cmpTopBtn.textContent = `Compare G${top1} vs G${top2} →`;
    cmpTopBtn.onclick = () => openCompare(top1, top2);

    document.getElementById('resultsMeta').textContent =
      `#1 Group ${top1} (${ranked[0].pct}%) · ${ranked[0].pct - ranked[ranked.length - 1].pct}pt spread across 38`;

    list.innerHTML = shown.map((item, idx) => {
      const g = item.group;
      const m = g.metrics;
      const isPinned = state.shortlist.includes(g.group);
      const isExpanded = state.expandedInline === g.group;

      const s10Pct = Math.round((m.starts10am / BOUNDS.starts10am.max) * 100);
      const sp10Pct = Math.round((m.pracs10am / BOUNDS.pracs10am.max) * 100);
      const friPct = Math.round((m.freeFri / BOUNDS.freeFri.max) * 100);
      const latePct = Math.round((m.late5pm / BOUNDS.late5pm.max) * 100);
      const gapPct = Math.round((m.gapHours / BOUNDS.gapHours.max) * 100);

      return `
        <article class="rank-card ${idx < 3 ? 'top-pick' : ''}">
          <div class="rc-top">
            <div class="rc-rank tnum">${idx + 1}</div>
            <div class="rc-title-wrap">
              <div class="rc-title-line">
                <span class="rc-group">Group ${g.group}</span>
                <span class="stream-badge s-${g.stream}">Stream ${g.stream}</span>
                ${buildRhythmStripHTML(g)}
                <span class="rc-tbl">TBL ${g.summary.tblDays} ${g.summary.tblTime.split('–')[0]} · FHE ${g.summary.fhe}</span>
              </div>
            </div>
            <div class="rc-score-wrap">
              <div class="rc-score tnum">${item.pct}%</div>
            </div>
          </div>

          <div class="rc-metrics ${state.prefs.separatePracs ? 'cols-5' : ''} tnum">
            <div class="rc-stat ${m.starts10am <= 18 ? 'good' : m.starts10am >= 38 ? 'warn' : ''}">
              <span class="k">10am starts</span>
              <span class="v">${m.starts10am}${state.prefs.separatePracs ? '' : `<span class="v-sub">(${m.pracs10am}p)</span>`}</span>
              <div class="bar"><i style="width:${Math.max(6, s10Pct)}%"></i></div>
            </div>
            ${state.prefs.separatePracs ? `
            <div class="rc-stat ${m.pracs10am === 0 ? 'good' : m.pracs10am >= 11 ? 'warn' : ''}">
              <span class="k">10am pracs</span>
              <span class="v">${m.pracs10am}</span>
              <div class="bar"><i style="width:${Math.max(4, sp10Pct)}%"></i></div>
            </div>
            ` : ''}
            <div class="rc-stat ${m.freeFri >= 8 ? 'good' : m.freeFri <= 2 ? 'warn' : ''}">
              <span class="k">Free Fri</span>
              <span class="v">${m.freeFri} / 16</span>
              <div class="bar"><i style="width:${Math.max(4, friPct)}%"></i></div>
            </div>
            <div class="rc-stat ${m.late5pm <= 2 ? 'good' : m.late5pm >= 8 ? 'warn' : ''}">
              <span class="k">5pm+ ends</span>
              <span class="v">${m.late5pm}</span>
              <div class="bar"><i style="width:${Math.max(4, latePct)}%"></i></div>
            </div>
            <div class="rc-stat ${m.gapHours <= 12 ? 'good' : m.gapHours >= 24 ? 'warn' : ''}">
              <span class="k">Dead gaps</span>
              <span class="v">${m.gapHours}h</span>
              <div class="bar"><i style="width:${Math.max(8, gapPct)}%"></i></div>
            </div>
          </div>

          <div class="rc-actions">
            ${g.quirks.length ? `<span class="rc-quirk-pill" title="${escapeAttr(g.quirks.join(' • '))}">⚠ ${g.quirks.length} quirk${g.quirks.length > 1 ? 's' : ''}</span>` : ''}
            <div class="rc-btns">
              <button class="btn xs ${isExpanded ? 'active-btn' : 'ghost'}" data-action="preview" data-g="${g.group}">${isExpanded ? 'Hide timetable' : 'Preview timetable'}</button>
              <button class="btn xs" data-action="cmp-vs-top" data-g="${g.group}">Compare${g.group === top1 ? ` G${top2}` : ` vs G${top1}`}</button>
              <button class="btn xs ${isPinned ? 'pinned' : ''}" data-action="pin" data-g="${g.group}">${isPinned ? '★ Pinned' : '☆ Pin'}</button>
            </div>
          </div>

          ${isExpanded ? buildInlinePreviewHTML(g) : ''}
        </article>
      `;
    }).join('');

    const moreWrap = document.getElementById('showMoreWrap');
    moreWrap.innerHTML = ranked.length > 10
      ? `<button class="btn sm ghost" id="toggleShowAllBtn">${state.showAllRanked ? 'Show top 10' : `Show all ${ranked.length}`}</button>`
      : '';
    const tBtn = document.getElementById('toggleShowAllBtn');
    if (tBtn) {
      tBtn.onclick = () => { state.showAllRanked = !state.showAllRanked; renderFinderResults(); };
    }
  }

  /* ---------- Timetable Layout Engine ---------- */
  function layoutDayEvents(events) {
    const sorted = [...events].sort((a, b) => toMins(a.start) - toMins(b.start) || toMins(b.end) - toMins(a.end));
    const placed = [];
    const clusters = [];

    for (const ev of sorted) {
      const s = toMins(ev.start);
      const e = toMins(ev.end);
      let cluster = clusters.find(c => s < c.maxEnd);
      if (!cluster) {
        cluster = { items: [], maxEnd: e, colEnds: [] };
        clusters.push(cluster);
      }
      let col = cluster.colEnds.findIndex(endMin => endMin <= s);
      if (col === -1) {
        col = cluster.colEnds.length;
        cluster.colEnds.push(e);
      } else {
        cluster.colEnds[col] = e;
      }
      cluster.maxEnd = Math.max(cluster.maxEnd, e);
      cluster.items.push({ ev, col });
    }

    for (const c of clusters) {
      const totalCols = c.colEnds.length;
      for (const item of c.items) placed.push({ ...item, totalCols });
    }
    return placed;
  }

  function eventSignature(ev) { return `${ev.id}|${ev.day}|${ev.start}|${ev.end}|${ev.weeks.join(',')}`; }
  function eventSlotSig(ev) { return `${ev.id}|${ev.day}|${ev.start}|${ev.end}`; }

  function filterEventsForView(events, week, showWholeCohort) {
    return events.filter(ev => {
      if (!showWholeCohort && ev.id === 'whole_cohort') return false;
      if (week > 0 && !ev.weeks.includes(week)) return false;
      return true;
    });
  }

  function buildSingleTimetableHTML(groupObj, opts = {}) {
    const week = opts.week ?? 0;
    const showWholeCohort = opts.showWholeCohort ?? false;
    const hourPx = opts.hourPx ?? 46;
    const otherEventSigs = opts.otherEventSigs || null;
    const dimSame = opts.dimSame ?? false;
    const side = opts.side || '';
    const showFreeBadges = opts.showFreeBadges ?? false;

    const startHour = showWholeCohort ? 8 : 10;
    const endHour = 18;
    const totalHeight = (endHour - startHour) * hourPx;
    const daysToShow = showWholeCohort ? DAYS : DAYS.slice(1);

    const visible = filterEventsForView(groupObj.events, week, showWholeCohort);
    const headerCells = `<div></div>` + daysToShow.map(d => `<div class="tt-day-hdr">${SHORT_DAYS[d]}</div>`).join('');

    let timeLabels = '';
    for (let h = startHour; h < endHour; h++) {
      timeLabels += `<span class="tt-hour-lbl tnum" style="top:${(h - startHour) * hourPx}px">${String(h).padStart(2, '0')}:00</span>`;
    }

    const dayCols = daysToShow.map(day => {
      const dayEvs = visible.filter(e => e.day === day);
      const hasSmallGroup = dayEvs.some(e => e.id !== 'whole_cohort');
      const laid = layoutDayEvents(dayEvs);
      const blocks = laid.map(({ ev, col, totalCols }) => {
        const top = ((toMins(ev.start) - startHour * 60) / 60) * hourPx;
        const height = Math.max(22, ((toMins(ev.end) - toMins(ev.start)) / 60) * hourPx - 2);
        const widthPct = 100 / totalCols;
        const leftPct = col * widthPct;

        let diffClass = '';
        if (otherEventSigs && ev.id !== 'whole_cohort') {
          const isExactSame = otherEventSigs.has(eventSignature(ev));
          if (isExactSame && dimSame) diffClass = 'is-dimmed';
          else if (!isExactSame) diffClass = side === 'a' ? 'is-diff-a' : side === 'b' ? 'is-diff-b' : '';
        } else if (otherEventSigs && ev.id === 'whole_cohort' && dimSame) {
          diffClass = 'is-dimmed';
        }

        const titleAttr = `${ev.name}\n${ev.day} ${ev.start}–${ev.end}\n${ev.weeksLabel}`;
        return `
          <div class="tt-ev cat-${ev.cat} ${diffClass}"
               style="top:${top + 1}px; height:${height}px; left:calc(${leftPct}% + 2px); width:calc(${widthPct}% - 4px);"
               title="${escapeAttr(titleAttr)}">
            <span class="ev-title">${ev.short}</span>
            <span class="ev-meta tnum">${ev.start}–${ev.end}${week === 0 && ev.id !== 'whole_cohort' ? ' · ' + shortWeeks(ev.weeksLabel) : ''}</span>
          </div>
        `;
      }).join('');

      const freeTag = (showFreeBadges && week > 0 && !hasSmallGroup && day !== 'Monday')
        ? `<span class="tt-free-badge">Free</span>`
        : '';

      return `<div class="tt-day-col" style="height:${totalHeight}px; --hour-px:${hourPx}px;">${blocks}${freeTag}</div>`;
    }).join('');

    return `
      <div class="tt-scroll">
        <div class="tt-grid ${showWholeCohort ? '' : 'no-mon'}">
          ${headerCells}
          <div class="tt-time-col" style="height:${totalHeight}px;">${timeLabels}</div>
          ${dayCols}
        </div>
      </div>
    `;
  }

  function buildOverlayTimetableHTML(gA, gB, opts = {}) {
    const week = opts.week ?? 0;
    const showWholeCohort = opts.showWholeCohort ?? false;
    const hourPx = 50;
    const startHour = showWholeCohort ? 8 : 10;
    const endHour = 18;
    const totalHeight = (endHour - startHour) * hourPx;
    const daysToShow = showWholeCohort ? DAYS : DAYS.slice(1);

    const evsA = filterEventsForView(gA.events, week, showWholeCohort);
    const evsB = filterEventsForView(gB.events, week, showWholeCohort);
    const sigsB = new Set(evsB.map(eventSignature));
    const sigsA = new Set(evsA.map(eventSignature));

    const merged = [];
    for (const ev of evsA) merged.push({ ...ev, _ov: sigsB.has(eventSignature(ev)) ? 'same' : 'a' });
    for (const ev of evsB) if (!sigsA.has(eventSignature(ev))) merged.push({ ...ev, _ov: 'b' });

    const headerCells = `<div></div>` + daysToShow.map(d => `<div class="tt-day-hdr">${SHORT_DAYS[d]}</div>`).join('');
    let timeLabels = '';
    for (let h = startHour; h < endHour; h++) {
      timeLabels += `<span class="tt-hour-lbl tnum" style="top:${(h - startHour) * hourPx}px">${String(h).padStart(2, '0')}:00</span>`;
    }

    const dayCols = daysToShow.map(day => {
      const laid = layoutDayEvents(merged.filter(e => e.day === day));
      const blocks = laid.map(({ ev, col, totalCols }) => {
        const top = ((toMins(ev.start) - startHour * 60) / 60) * hourPx;
        const height = Math.max(24, ((toMins(ev.end) - toMins(ev.start)) / 60) * hourPx - 2);
        const widthPct = 100 / totalCols;
        const leftPct = col * widthPct;
        const tag = ev._ov === 'same' ? 'BOTH' : ev._ov === 'a' ? `G${gA.group}` : `G${gB.group}`;
        const dim = ev._ov === 'same' && state.dimSame ? 'is-dimmed' : '';
        const titleAttr = `[${tag}] ${ev.name}\n${ev.day} ${ev.start}–${ev.end}\n${ev.weeksLabel}`;
        return `
          <div class="tt-ev ov-${ev._ov} ${dim}"
               style="top:${top + 1}px; height:${height}px; left:calc(${leftPct}% + 2px); width:calc(${widthPct}% - 4px);"
               title="${escapeAttr(titleAttr)}">
            <span class="ev-title"><span class="ov-tag">${tag}</span>${ev.short}</span>
            <span class="ev-meta tnum">${ev.start}–${ev.end}${week === 0 && ev.id !== 'whole_cohort' ? ' · ' + shortWeeks(ev.weeksLabel) : ''}</span>
          </div>
        `;
      }).join('');
      return `<div class="tt-day-col" style="height:${totalHeight}px; --hour-px:${hourPx}px;">${blocks}</div>`;
    }).join('');

    return `
      <div class="tt-scroll">
        <div class="tt-grid ${showWholeCohort ? '' : 'no-mon'}">
          ${headerCells}
          <div class="tt-time-col" style="height:${totalHeight}px;">${timeLabels}</div>
          ${dayCols}
        </div>
      </div>
    `;
  }

  function shortWeeks(label) {
    return label.replace('Weeks ', 'W').replace('Week ', 'W');
  }

  /* ---------- Render Compare View ---------- */
  function populateCompareSelects() {
    const selA = document.getElementById('selectA');
    const selB = document.getElementById('selectB');
    const html = ['A', 'B', 'C', 'D'].map(s => {
      const info = DATA.meta.streams[s];
      const opts = GROUPS.filter(g => g.stream === s).map(g =>
        `<option value="${g.group}">Group ${g.group} · FHE ${g.summary.fhe} · ${g.metrics.starts10am}×10am · ${g.metrics.freeFri} Fri</option>`
      ).join('');
      return `<optgroup label="${info.label} (${info.groups} · ${info.tbl})">${opts}</optgroup>`;
    }).join('');
    selA.innerHTML = html;
    selB.innerHTML = html;
    selA.value = String(state.compareA);
    selB.value = String(state.compareB);
  }

  function renderWeekBar() {
    const bar = document.getElementById('weekBar');
    let html = `
      <button class="step-arrow" style="width:27px; height:27px; font-size:13px;" data-cmp-step="-1" ${state.week <= 0 ? 'disabled' : ''} aria-label="Previous week">←</button>
      <button class="wk-btn" data-week="0" aria-pressed="${state.week === 0}">All</button>
    `;
    for (let w = 1; w <= 16; w++) {
      html += `<button class="wk-btn tnum" data-week="${w}" aria-pressed="${state.week === w}">${w}</button>`;
    }
    html += `<button class="step-arrow" style="width:27px; height:27px; font-size:13px;" data-cmp-step="1" ${state.week >= 16 ? 'disabled' : ''} aria-label="Next week">→</button>`;
    bar.innerHTML = html;
  }

  function renderCompare() {
    const gA = BY_NUM[state.compareA];
    const gB = BY_NUM[state.compareB];
    document.getElementById('selectA').value = String(gA.group);
    document.getElementById('selectB').value = String(gB.group);

    document.getElementById('chkOverlay').checked = state.overlay;
    document.getElementById('chkDimSame').checked = state.dimSame;
    document.getElementById('chkWholeCohort').checked = state.showWholeCohort;
    document.getElementById('chkOnlyDiffRows').checked = state.onlyDiffRows;
    document.getElementById('lblOverlay').classList.toggle('active', state.overlay);
    document.getElementById('lblDiffOnly').classList.toggle('active', state.dimSame);
    document.getElementById('lblWholeCohort').classList.toggle('active', state.showWholeCohort);

    renderWeekBar();

    const diffRows = ACTIVITY_ORDER.map(act => {
      const evsA = gA.events.filter(e => e.id === act.id);
      const evsB = gB.events.filter(e => e.id === act.id);
      const fmtList = arr => arr.length
        ? arr.map(e => `<strong>${SHORT_DAYS[e.day]} ${e.start}–${e.end}</strong> <span style="color:var(--ink-3)">(${e.weeksLabel})</span>`).join('<br>')
        : '<span style="color:var(--danger)">Missing in Excel</span>';

      const sigA = evsA.map(eventSignature).sort().join(';');
      const sigB = evsB.map(eventSignature).sort().join(';');
      const slotA = evsA.map(eventSlotSig).sort().join(';');
      const slotB = evsB.map(eventSlotSig).sort().join(';');

      let status = 'moved', statusLabel = 'Moved';
      if (sigA === sigB) { status = 'same'; statusLabel = 'Same'; }
      else if (slotA === slotB) { status = 'weeks'; statusLabel = 'Diff weeks'; }
      return { act, htmlA: fmtList(evsA), htmlB: fmtList(evsB), status, statusLabel };
    });

    const sameCount = diffRows.filter(r => r.status === 'same').length;
    const movedCount = diffRows.filter(r => r.status === 'moved').length;
    const verdictLabel = gA.group === gB.group
      ? 'Identical group'
      : movedCount <= 3
        ? `Very similar · ${sameCount}/14 match`
        : `${movedCount}/14 moved · ${sameCount} identical`;

    const metricDefs = [
      { key: 'starts10am', label: '10am starts', lowerBetter: true, unit: '' },
      { key: 'pracs10am', label: '10am pracs', lowerBetter: true, unit: '' },
      { key: 'freeFri', label: 'Free Fri', lowerBetter: false, unit: '/16' },
      { key: 'late5pm', label: '5pm+ ends', lowerBetter: true, unit: '' },
      { key: 'freeTotal', label: 'Free days', lowerBetter: false, unit: '' },
      { key: 'gapHours', label: 'Dead gaps', lowerBetter: true, unit: 'h' },
    ];

    const deltaCards = metricDefs.map(md => {
      const va = gA.metrics[md.key];
      const vb = gB.metrics[md.key];
      const diff = Number((va - vb).toFixed(1));
      let winTxt = 'Tie', winCls = '';
      if (diff !== 0) {
        const aWins = md.lowerBetter ? va < vb : va > vb;
        const abs = Math.abs(diff);
        winCls = aWins ? 'win-a' : 'win-b';
        winTxt = aWins ? `G${gA.group} −${abs}${md.unit}` : `G${gB.group} −${abs}${md.unit}`;
        if (!md.lowerBetter) winTxt = aWins ? `G${gA.group} +${abs}${md.unit}` : `G${gB.group} +${abs}${md.unit}`;
      }
      return `
        <div class="delta-card tnum">
          <div class="dk">${md.label}</div>
          <div class="dvals">
            <span class="va">${va}${md.unit}</span>
            <span class="vs">vs</span>
            <span class="vb">${vb}${md.unit}</span>
          </div>
          <div class="dwin ${winCls}">${winTxt}</div>
        </div>
      `;
    }).join('');

    document.getElementById('diffVerdict').innerHTML = `
      <div class="dv-header">
        <h3>Group ${gA.group} <span style="color:var(--ink-3); font-size:15px;">vs</span> Group ${gB.group}</h3>
        <span class="dv-badge">${verdictLabel}</span>
      </div>
      <div class="delta-grid">${deltaCards}</div>
    `;

    const ttPair = document.getElementById('ttPair');
    ttPair.classList.toggle('overlay-mode', state.overlay);
    const weekLabel = state.week === 0 ? 'All weeks' : `Week ${state.week}`;

    if (state.overlay) {
      ttPair.innerHTML = `
        <div class="tt-card">
          <div class="tt-card-head">
            <h4>G${gA.group} + G${gB.group} <span style="font-size:12px; color:var(--ink-3); font-family:var(--mono);">· ${weekLabel}</span></h4>
            <div class="tt-legend">
              <span class="leg-item"><span class="leg-swatch" style="background:var(--a-soft); border-color:var(--a-color)"></span>Only G${gA.group}</span>
              <span class="leg-item"><span class="leg-swatch" style="background:var(--b-soft); border-color:var(--b-color)"></span>Only G${gB.group}</span>
              <span class="leg-item"><span class="leg-swatch" style="background:rgba(10,10,10,0.06); border-color:var(--line-2)"></span>Both</span>
            </div>
          </div>
          ${buildOverlayTimetableHTML(gA, gB, { week: state.week, showWholeCohort: state.showWholeCohort })}
        </div>
      `;
    } else {
      const sigsA = new Set(filterEventsForView(gA.events, state.week, state.showWholeCohort).map(eventSignature));
      const sigsB = new Set(filterEventsForView(gB.events, state.week, state.showWholeCohort).map(eventSignature));
      ttPair.innerHTML = `
        <div class="tt-card">
          <div class="tt-card-head">
            <h4><span class="dot-a"></span> Group ${gA.group} <span class="stream-badge s-${gA.stream}">S${gA.stream}</span></h4>
            <span style="font-size:11.5px; color:var(--ink-3); font-family:var(--mono);">${weekLabel}${gA.quirks.length ? ` · ⚠ ${gA.quirks.length}` : ''}</span>
          </div>
          ${buildSingleTimetableHTML(gA, { week: state.week, showWholeCohort: state.showWholeCohort, otherEventSigs: sigsB, dimSame: state.dimSame, side: 'a', showFreeBadges: state.week > 0 })}
        </div>
        <div class="tt-card">
          <div class="tt-card-head">
            <h4><span class="dot-b"></span> Group ${gB.group} <span class="stream-badge s-${gB.stream}">S${gB.stream}</span></h4>
            <span style="font-size:11.5px; color:var(--ink-3); font-family:var(--mono);">${weekLabel}${gB.quirks.length ? ` · ⚠ ${gB.quirks.length}` : ''}</span>
          </div>
          ${buildSingleTimetableHTML(gB, { week: state.week, showWholeCohort: state.showWholeCohort, otherEventSigs: sigsA, dimSame: state.dimSame, side: 'b', showFreeBadges: state.week > 0 })}
        </div>
      `;
    }

    document.getElementById('thGroupA').innerHTML = `<span class="dot-a" style="margin-right:5px;"></span>G${gA.group}`;
    document.getElementById('thGroupB').innerHTML = `<span class="dot-b" style="margin-right:5px;"></span>G${gB.group}`;

    const visibleRows = state.onlyDiffRows ? diffRows.filter(r => r.status !== 'same') : diffRows;
    const tbody = document.getElementById('diffTableBody');
    tbody.innerHTML = visibleRows.length === 0
      ? `<tr><td colspan="4" style="text-align:center; color:var(--ink-3); padding:16px;">No differences!</td></tr>`
      : visibleRows.map(r => `
        <tr class="${r.status === 'same' ? 'row-same' : 'row-diff'}">
          <td><strong>${r.act.label}</strong></td>
          <td class="tnum">${r.htmlA}</td>
          <td class="tnum">${r.htmlB}</td>
          <td><span class="status-pill ${r.status}">${r.statusLabel}</span></td>
        </tr>
      `).join('');
  }

  /* ---------- Render All 38 Matrix ---------- */
  function renderMatrix() {
    document.getElementById('streamsOverview').innerHTML = ['A', 'B', 'C', 'D'].map(s => {
      const info = DATA.meta.streams[s];
      return `
        <button type="button" class="stream-card ${state.matrixStream === s ? 'active' : ''}" data-stream="${s}">
          <div class="sc-top">
            <span class="stream-badge s-${s}">${info.label}</span>
            <span style="font-family:var(--mono); font-size:11px; font-weight:700; color:var(--ink-2);">G${info.groups}</span>
          </div>
          <div class="sc-tbl">${info.tbl}</div>
        </button>
      `;
    }).join('');

    document.getElementById('matrixFilters').innerHTML = ['ALL', 'A', 'B', 'C', 'D'].map(s => `
      <button type="button" class="preset-chip ${state.matrixStream === s ? 'active' : ''}" data-stream="${s}">
        ${s === 'ALL' ? 'All 38' : `Stream ${s}`}
      </button>
    `).join('');

    document.querySelectorAll('#matrixTable th.sortable').forEach(th => {
      const k = th.dataset.sort;
      const isSorted = state.matrixSort === k;
      th.classList.toggle('sorted', isSorted);
      const base = th.dataset.baseLabel || th.textContent.replace(/[▲▼]/g, '').trim();
      th.dataset.baseLabel = base;
      th.textContent = isSorted ? `${base} ${state.matrixDir === 1 ? '▲' : '▼'}` : base;
    });

    const filtered = state.matrixStream === 'ALL' ? [...GROUPS] : GROUPS.filter(g => g.stream === state.matrixStream);
    filtered.sort((a, b) => {
      const va = state.matrixSort === 'group' ? a.group : a.metrics[state.matrixSort];
      const vb = state.matrixSort === 'group' ? b.group : b.metrics[state.matrixSort];
      return (va - vb) * state.matrixDir || a.group - b.group;
    });

    function heatCell(val, key, lowerBetter, suffix = '') {
      const ratio = lowerBetter ? normLowBest(val, key) : normHighBest(val, key);
      const width = Math.max(8, Math.round((val / (BOUNDS[key].max || 1)) * 100));
      const color = ratio >= 0.65 ? 'var(--a-color)' : ratio <= 0.3 ? 'var(--b-color)' : 'var(--ink)';
      return `<div class="heat-cell tnum"><span style="min-width:32px; font-weight:600;">${val}${suffix}</span><span class="heat-bar"><i style="width:${width}%; background:${color};"></i></span></div>`;
    }

    document.getElementById('matrixBody').innerHTML = filtered.map(g => {
      const m = g.metrics;
      const isPinned = state.shortlist.includes(g.group);
      return `
        <tr>
          <td class="tnum"><strong>G${g.group}</strong>${g.quirks.length ? `<span title="${escapeAttr(g.quirks.join(' • '))}" style="color:var(--b-color); margin-left:3px; cursor:help;">⚠</span>` : ''}</td>
          <td><span class="stream-badge s-${g.stream}">S${g.stream}</span> <span style="font-family:var(--mono); font-size:11px; color:var(--ink-2);">${g.summary.tblDays} ${g.summary.tblTime.split('–')[0]}</span></td>
          <td class="tnum" style="white-space:nowrap;">${g.summary.fhe}</td>
          <td class="tnum" style="white-space:nowrap;">${g.summary.anatPath}</td>
          <td>${heatCell(m.starts10am, 'starts10am', true)}</td>
          <td>${heatCell(m.pracs10am, 'pracs10am', true)}</td>
          <td>${heatCell(m.late5pm, 'late5pm', true)}</td>
          <td>${heatCell(m.freeFri, 'freeFri', false)}</td>
          <td>${heatCell(m.freeTotal, 'freeTotal', false)}</td>
          <td>${heatCell(m.gapHours, 'gapHours', true, 'h')}</td>
          <td style="white-space:nowrap;">
            <button class="btn xs ghost" data-set-a="${g.group}">A</button>
            <button class="btn xs ghost" data-set-b="${g.group}">B</button>
            <button class="btn xs ${isPinned ? 'pinned' : 'ghost'}" data-pin-m="${g.group}">${isPinned ? '★' : '☆'}</button>
          </td>
        </tr>
      `;
    }).join('');

    document.getElementById('quirksList').innerHTML = GROUPS.filter(g => g.quirks.length > 0).map(g =>
      `<li><strong>G${g.group}:</strong> ${g.quirks.join('; ')}</li>`
    ).join('');
  }

  /* ---------- Render Sort Leaderboard (Tab 4) ---------- */
  function renderSortView() {
    const def = SORT_METRICS.find(m => m.key === state.sortMetric) || SORT_METRICS[0];
    const b = BOUNDS[def.key];

    // Direction buttons
    document.querySelectorAll('#sortDirSeg button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.sortDir === state.sortDir));
    });

    // Stream filter chips
    document.getElementById('sortStreamFilters').innerHTML = ['ALL', 'A', 'B', 'C', 'D'].map(s => `
      <button type="button" class="preset-chip ${state.sortStream === s ? 'active' : ''}" data-sort-stream="${s}">
        ${s === 'ALL' ? 'All' : `S${s}`}
      </button>
    `).join('');

    // Metric pills
    document.getElementById('sortMetricPills').innerHTML = SORT_METRICS.map(m => {
      const mb = BOUNDS[m.key];
      return `
        <button type="button" class="sort-metric-btn" data-sort-metric="${m.key}" aria-pressed="${m.key === def.key}">
          <span>${m.label}</span>
          <span class="sm-rng tnum">${mb.min}–${mb.max}${m.shortUnit === 'h' ? 'h' : ''}</span>
        </button>
      `;
    }).join('');

    const dirSign = state.sortDir === 'asc' ? 1 : -1;
    const filtered = state.sortStream === 'ALL'
      ? [...GROUPS]
      : GROUPS.filter(g => g.stream === state.sortStream);

    filtered.sort((a, bObj) => (a.metrics[def.key] - bObj.metrics[def.key]) * dirSign || a.group - bObj.group);

    document.getElementById('sortMeta').textContent =
      `${def.label} · ${state.sortDir === 'asc' ? 'Lowest to highest' : 'Highest to lowest'} · Range ${b.min}–${b.max}${def.shortUnit}`;

    document.getElementById('sortBoard').innerHTML = filtered.map((g, idx) => {
      const val = g.metrics[def.key];
      const pct = b.max === 0 ? 10 : Math.max(4, Math.round((val / b.max) * 100));
      const quality = def.lowerBetter ? normLowBest(val, def.key) : normHighBest(val, def.key);
      const barBg = quality >= 0.65
        ? 'linear-gradient(90deg, #00c4ff, #0057ff)'
        : quality <= 0.3
          ? 'linear-gradient(90deg, #ff7b00, #e6004c)'
          : 'var(--ink)';
      const valCls = quality >= 0.65 ? 'good' : quality <= 0.3 ? 'warn' : '';
      const isPinned = state.shortlist.includes(g.group);
      const isExpanded = state.sortExpanded === g.group;

      return `
        <div class="sort-row-card ${idx < 3 ? 'is-leader' : ''}">
          <div class="sort-row-main">
            <span class="sort-rank tnum">#${idx + 1}</span>
            <div class="sort-grp">
              <strong class="tnum">G${g.group}</strong>
              <span class="stream-badge s-${g.stream}">S${g.stream}</span>
            </div>
            <div class="sort-row-meta tnum">TBL ${g.summary.tblDays} ${g.summary.tblTime.split('–')[0]} · FHE ${g.summary.fhe} · ${g.metrics.freeFri} Fri</div>
            <div class="sort-row-bar-wrap" title="${def.label}: ${val}${def.unit}">
              <span class="sort-row-bar" style="width:${pct}%; background:${barBg};"></span>
            </div>
            <div class="sort-val tnum ${valCls}">${val}${def.shortUnit}</div>
            <div class="sort-row-actions">
              <button class="btn xs ${isExpanded ? 'active-btn' : 'ghost'}" data-sort-preview="${g.group}">${isExpanded ? 'Hide' : 'View'}</button>
              <button class="btn xs ghost" data-sort-a="${g.group}" title="Compare as Group A">A</button>
              <button class="btn xs ghost" data-sort-b="${g.group}" title="Compare as Group B">B</button>
              <button class="btn xs ${isPinned ? 'pinned' : 'ghost'}" data-sort-pin="${g.group}">${isPinned ? '★' : '☆'}</button>
            </div>
          </div>
          ${isExpanded ? buildInlinePreviewHTML(g) : ''}
        </div>
      `;
    }).join('');
  }

  /* ---------- Shortlist Dock ---------- */
  function renderShortlist() {
    const dock = document.getElementById('shortlistDock');
    if (state.shortlist.length === 0) { dock.hidden = true; return; }
    dock.hidden = false;
    document.getElementById('shortlistChips').innerHTML = state.shortlist.map((gnum, i) => `
      <button type="button" class="sl-chip tnum" data-unpin="${gnum}">#${i + 1} G${gnum} ×</button>
    `).join('');
    document.getElementById('slCompareBtn').hidden = state.shortlist.length < 2;
  }

  function togglePin(gnum) {
    const idx = state.shortlist.indexOf(gnum);
    if (idx >= 0) { state.shortlist.splice(idx, 1); showToast(`Removed G${gnum}`); }
    else { state.shortlist.push(gnum); showToast(`Pinned G${gnum} (#${state.shortlist.length})`); }
    saveShortlist();
    renderShortlist();
    if (state.tab === 'finder') renderFinderResults();
    if (state.tab === 'matrix') renderMatrix();
    if (state.tab === 'sort') renderSortView();
  }

  /* ---------- Navigation & Hash ---------- */
  function switchTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll('.tab-seg button').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.tab === tabName));
    });
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== `view-${tabName}`; });
    if (tabName === 'finder') renderFinderResults();
    if (tabName === 'compare') renderCompare();
    if (tabName === 'matrix') renderMatrix();
    if (tabName === 'sort') renderSortView();
  }

  function openCompare(a, b) {
    state.compareA = a;
    state.compareB = b;
    switchTab('compare');
    updateHash();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateHash() {
    if (state.tab === 'compare') {
      const wPart = state.week > 0 ? `&w=${state.week}` : '';
      history.replaceState(null, '', `#compare=${state.compareA},${state.compareB}${wPart}`);
    } else if (state.tab === 'matrix') {
      history.replaceState(null, '', '#all');
    } else if (state.tab === 'sort') {
      history.replaceState(null, '', `#sort=${state.sortMetric}&dir=${state.sortDir}`);
    } else {
      history.replaceState(null, '', '#find');
    }
  }

  function readInitialHash() {
    const h = location.hash.replace(/^#/, '');
    if (h.startsWith('compare=')) {
      const [pair, rest] = h.slice(8).split('&');
      const [a, b] = pair.split(',').map(Number);
      if (BY_NUM[a]) state.compareA = a;
      if (BY_NUM[b]) state.compareB = b;
      if (rest && rest.startsWith('w=')) {
        const w = Number(rest.slice(2));
        if (w >= 0 && w <= 16) state.week = w;
      }
      state.tab = 'compare';
    } else if (h === 'all') {
      state.tab = 'matrix';
    } else if (h.startsWith('sort=')) {
      const [mPart, dirPart] = h.slice(5).split('&');
      if (SORT_METRICS.some(m => m.key === mPart)) state.sortMetric = mPart;
      if (dirPart && (dirPart === 'dir=asc' || dirPart === 'dir=desc')) state.sortDir = dirPart.slice(4);
      state.tab = 'sort';
    }
  }

  /* ---------- Parallax Depth Engine ---------- */
  function initParallax() {
    const motionBtn = document.getElementById('motionBtn');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let savedPref = null;
    try { savedPref = localStorage.getItem('medi7100-parallax'); } catch {}
    let enabled = savedPref !== null ? savedPref === '1' : !prefersReduced;

    const layers = Array.from(document.querySelectorAll('.parallax-layer'));
    const heroLens = document.getElementById('heroLens');

    let mouseX = 0, mouseY = 0, curX = 0, curY = 0, rafId = null;

    function applyState() {
      document.body.classList.toggle('no-parallax', !enabled);
      if (motionBtn) motionBtn.setAttribute('aria-pressed', String(enabled));
      if (!enabled) {
        layers.forEach(el => { el.style.transform = ''; });
        if (heroLens) {
          heroLens.style.transform = '';
          const refract = heroLens.querySelector('.art-num-refract');
          if (refract) refract.style.transform = '';
        }
      } else {
        scheduleTick();
      }
    }

    function renderFrame() {
      rafId = null;
      if (!enabled) return;

      curX += (mouseX - curX) * 0.08;
      curY += (mouseY - curY) * 0.08;
      const scrollY = window.scrollY || 0;

      for (const el of layers) {
        const sFactor = parseFloat(el.dataset.parallaxScroll || '0');
        const mFactor = parseFloat(el.dataset.parallaxMouse || '0');
        const ty = -Math.min(scrollY, 1800) * sFactor + curY * mFactor;
        const tx = curX * mFactor;
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      }

      if (heroLens) {
        const lx = curX * 14;
        heroLens.style.transform = `translate3d(${lx.toFixed(1)}px, 0, 0)`;
        const refract = heroLens.querySelector('.art-num-refract');
        if (refract) {
          refract.style.transform = `translate(${(6 - lx * 0.6).toFixed(1)}px, ${(-5 + curY * 5).toFixed(1)}px) rotate(-7deg) scaleX(1.04)`;
        }
      }

      if (Math.abs(mouseX - curX) > 0.002 || Math.abs(mouseY - curY) > 0.002) scheduleTick();
    }

    function scheduleTick() {
      if (!enabled || rafId !== null) return;
      rafId = requestAnimationFrame(renderFrame);
    }

    window.addEventListener('scroll', scheduleTick, { passive: true });
    window.addEventListener('pointermove', e => {
      if (!enabled) return;
      mouseX = (e.clientX / window.innerWidth) - 0.5;
      mouseY = (e.clientY / window.innerHeight) - 0.5;
      scheduleTick();
    }, { passive: true });

    if (motionBtn) {
      motionBtn.addEventListener('click', () => {
        enabled = !enabled;
        try { localStorage.setItem('medi7100-parallax', enabled ? '1' : '0'); } catch {}
        applyState();
        showToast(enabled ? 'Prism parallax on' : 'Prism parallax off');
      });
    }
    applyState();
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    document.querySelectorAll('.tab-seg button').forEach(btn => {
      btn.addEventListener('click', () => { switchTab(btn.dataset.tab); updateHash(); });
    });

    document.querySelectorAll('[data-jump-sort]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.jumpSort;
        const def = SORT_METRICS.find(m => m.key === key) || SORT_METRICS[0];
        state.sortMetric = def.key;
        state.sortDir = def.lowerBetter ? 'asc' : 'desc';
        state.sortStream = 'ALL';
        switchTab('sort');
        updateHash();
      });
    });

    document.getElementById('presetsRow').addEventListener('click', e => {
      const btn = e.target.closest('.preset-chip');
      if (!btn) return;
      state.prefs = { ...PRESETS[btn.dataset.preset] };
      state.activePreset = btn.dataset.preset;
      renderQuiz();
      renderFinderResults();
    });

    document.getElementById('quizQuestions').addEventListener('click', e => {
      const btn = e.target.closest('.choice-btn');
      if (!btn) return;
      const raw = btn.dataset.val;
      state.prefs[btn.dataset.qid] = /^\d+$/.test(raw) ? Number(raw) : raw;
      state.activePreset = null;
      renderQuiz();
      renderFinderResults();
    });

    document.getElementById('quizQuestions').addEventListener('change', e => {
      if (e.target.id === 'chkSeparatePracs') {
        state.prefs.separatePracs = e.target.checked;
        if (state.prefs.separatePracs && state.prefs.avoid10amPracs === 0) {
          state.prefs.avoid10amPracs = 1;
        }
        state.activePreset = null;
        renderQuiz();
        renderFinderResults();
      }
    });

    document.getElementById('quizResetBtn').addEventListener('click', () => {
      state.prefs = { avoid10am: 0, separatePracs: false, avoid10amPracs: 0, freeFri: 0, avoidLate: 0, avoidGaps: 0, tblStream: 'any', freeWeekday: 'none' };
      state.activePreset = null;
      renderQuiz();
      renderFinderResults();
    });

    document.getElementById('penalizeQuirks').addEventListener('change', e => {
      state.penalizeQuirks = e.target.checked;
      renderFinderResults();
    });

    // Rank cards + inline timetable preview controls
    document.getElementById('rankList').addEventListener('click', e => {
      const modeBtn = e.target.closest('[data-pv-mode]');
      if (modeBtn) {
        state.previewMode = modeBtn.dataset.pvMode;
        renderFinderResults();
        return;
      }
      const stepBtn = e.target.closest('[data-pv-step]');
      if (stepBtn) {
        const delta = Number(stepBtn.dataset.pvStep);
        state.previewMode = 'week';
        state.previewWeek = Math.min(16, Math.max(1, state.previewWeek + delta));
        renderFinderResults();
        return;
      }
      const wkPip = e.target.closest('[data-pv-week]');
      if (wkPip) {
        state.previewMode = 'week';
        state.previewWeek = Number(wkPip.dataset.pvWeek);
        renderFinderResults();
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const g = Number(btn.dataset.g);
      const act = btn.dataset.action;
      if (act === 'pin') togglePin(g);
      else if (act === 'preview') {
        state.expandedInline = state.expandedInline === g ? null : g;
        renderFinderResults();
      } else if (act === 'cmp-vs-top') {
        const ranked = scoreGroups();
        const top1 = ranked[0].group.group;
        const top2 = ranked[1].group.group;
        openCompare(g === top1 ? top1 : top1, g === top1 ? top2 : g);
      }
    });

    document.getElementById('rankList').addEventListener('change', e => {
      if (e.target.matches('[data-pv-wc]')) {
        state.previewWholeCohort = e.target.checked;
        renderFinderResults();
      }
    });

    // Keyboard ← / → arrow navigation for week-by-week stepping!
    document.addEventListener('keydown', e => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const delta = e.key === 'ArrowRight' ? 1 : -1;

      if ((state.tab === 'finder' && state.expandedInline !== null) || (state.tab === 'sort' && state.sortExpanded !== null)) {
        e.preventDefault();
        if (state.previewMode === 'all') {
          state.previewMode = 'week';
          state.previewWeek = delta > 0 ? 1 : 16;
        } else {
          state.previewWeek = Math.min(16, Math.max(1, state.previewWeek + delta));
        }
        if (state.tab === 'finder') renderFinderResults();
        else renderSortView();
      } else if (state.tab === 'compare') {
        e.preventDefault();
        state.week = Math.min(16, Math.max(0, state.week + delta));
        renderCompare();
        updateHash();
      }
    });

    // Compare controls
    document.getElementById('selectA').addEventListener('change', e => {
      state.compareA = Number(e.target.value);
      renderCompare();
      updateHash();
    });
    document.getElementById('selectB').addEventListener('change', e => {
      state.compareB = Number(e.target.value);
      renderCompare();
      updateHash();
    });
    document.getElementById('swapBtn').addEventListener('click', () => {
      [state.compareA, state.compareB] = [state.compareB, state.compareA];
      renderCompare();
      updateHash();
    });
    document.getElementById('weekBar').addEventListener('click', e => {
      const step = e.target.closest('[data-cmp-step]');
      if (step) {
        state.week = Math.min(16, Math.max(0, state.week + Number(step.dataset.cmpStep)));
        renderCompare();
        updateHash();
        return;
      }
      const btn = e.target.closest('.wk-btn');
      if (!btn) return;
      state.week = Number(btn.dataset.week);
      renderCompare();
      updateHash();
    });
    document.getElementById('chkOverlay').addEventListener('change', e => { state.overlay = e.target.checked; renderCompare(); });
    document.getElementById('chkDimSame').addEventListener('change', e => { state.dimSame = e.target.checked; renderCompare(); });
    document.getElementById('chkWholeCohort').addEventListener('change', e => { state.showWholeCohort = e.target.checked; renderCompare(); });
    document.getElementById('chkOnlyDiffRows').addEventListener('change', e => { state.onlyDiffRows = e.target.checked; renderCompare(); });
    document.getElementById('shareCompareBtn').addEventListener('click', () => {
      updateHash();
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(() => showToast('Link copied!'));
    });

    // Matrix
    const onStreamFilter = e => {
      const btn = e.target.closest('[data-stream]');
      if (!btn) return;
      const s = btn.dataset.stream;
      state.matrixStream = (state.matrixStream === s && s !== 'ALL') ? 'ALL' : s;
      renderMatrix();
    };
    document.getElementById('streamsOverview').addEventListener('click', onStreamFilter);
    document.getElementById('matrixFilters').addEventListener('click', onStreamFilter);

    document.querySelector('#matrixTable thead').addEventListener('click', e => {
      const th = e.target.closest('th.sortable');
      if (!th) return;
      const key = th.dataset.sort;
      if (state.matrixSort === key) state.matrixDir *= -1;
      else {
        state.matrixSort = key;
        state.matrixDir = (key === 'freeFri' || key === 'freeTotal') ? -1 : 1;
      }
      renderMatrix();
    });

    document.getElementById('matrixBody').addEventListener('click', e => {
      const btnA = e.target.closest('[data-set-a]');
      if (btnA) { state.compareA = Number(btnA.dataset.setA); switchTab('compare'); updateHash(); return; }
      const btnB = e.target.closest('[data-set-b]');
      if (btnB) { state.compareB = Number(btnB.dataset.setB); switchTab('compare'); updateHash(); return; }
      const btnP = e.target.closest('[data-pin-m]');
      if (btnP) togglePin(Number(btnP.dataset.pinM));
    });

    // Sort tab controls
    document.getElementById('sortMetricPills').addEventListener('click', e => {
      const btn = e.target.closest('[data-sort-metric]');
      if (!btn) return;
      const key = btn.dataset.sortMetric;
      const def = SORT_METRICS.find(m => m.key === key);
      if (state.sortMetric === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortMetric = key;
        state.sortDir = def && !def.lowerBetter ? 'desc' : 'asc';
      }
      renderSortView();
      updateHash();
    });

    document.getElementById('sortDirSeg').addEventListener('click', e => {
      const btn = e.target.closest('[data-sort-dir]');
      if (!btn) return;
      state.sortDir = btn.dataset.sortDir;
      renderSortView();
      updateHash();
    });

    document.getElementById('sortStreamFilters').addEventListener('click', e => {
      const btn = e.target.closest('[data-sort-stream]');
      if (!btn) return;
      state.sortStream = btn.dataset.sortStream;
      renderSortView();
    });

    document.getElementById('sortBoard').addEventListener('click', e => {
      const modeBtn = e.target.closest('[data-pv-mode]');
      if (modeBtn) { state.previewMode = modeBtn.dataset.pvMode; renderSortView(); return; }
      const stepBtn = e.target.closest('[data-pv-step]');
      if (stepBtn) {
        state.previewMode = 'week';
        state.previewWeek = Math.min(16, Math.max(1, state.previewWeek + Number(stepBtn.dataset.pvStep)));
        renderSortView();
        return;
      }
      const wkPip = e.target.closest('[data-pv-week]');
      if (wkPip) { state.previewMode = 'week'; state.previewWeek = Number(wkPip.dataset.pvWeek); renderSortView(); return; }

      const pv = e.target.closest('[data-sort-preview]');
      if (pv) {
        const g = Number(pv.dataset.sortPreview);
        state.sortExpanded = state.sortExpanded === g ? null : g;
        renderSortView();
        return;
      }
      const btnA = e.target.closest('[data-sort-a]');
      if (btnA) { state.compareA = Number(btnA.dataset.sortA); switchTab('compare'); updateHash(); return; }
      const btnB = e.target.closest('[data-sort-b]');
      if (btnB) { state.compareB = Number(btnB.dataset.sortB); switchTab('compare'); updateHash(); return; }
      const btnP = e.target.closest('[data-sort-pin]');
      if (btnP) togglePin(Number(btnP.dataset.sortPin));
    });

    document.getElementById('sortBoard').addEventListener('change', e => {
      if (e.target.matches('[data-pv-wc]')) {
        state.previewWholeCohort = e.target.checked;
        renderSortView();
      }
    });

    // Shortlist dock
    document.getElementById('shortlistChips').addEventListener('click', e => {
      const btn = e.target.closest('[data-unpin]');
      if (btn) togglePin(Number(btn.dataset.unpin));
    });
    document.getElementById('slCompareBtn').addEventListener('click', () => {
      if (state.shortlist.length >= 2) openCompare(state.shortlist[0], state.shortlist[1]);
    });
    document.getElementById('slCopyBtn').addEventListener('click', () => {
      const text = state.shortlist.map((g, i) => `${i + 1}. Group ${g} (Stream ${BY_NUM[g].stream} · TBL ${BY_NUM[g].summary.tblDays} ${BY_NUM[g].summary.tblTime})`).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Shortlist copied!'));
    });
  }

  /* ---------- Init ---------- */
  initParallax();
  readInitialHash();
  populateCompareSelects();
  renderQuiz();
  renderShortlist();
  bindEvents();
  switchTab(state.tab);
})();
