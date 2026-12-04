'use strict';
/*
 * 미니멀 — 아이폰을 필요할 때만 미니멀폰으로 바꾸는 웹앱
 * 모든 데이터는 이 기기의 localStorage에만 저장돼요. 서버로 보내는 것은 없어요.
 * 미니멀 모드 켜기/끄기는 iOS 단축어(집중 모드 + 자동화)를 실행해서 이뤄져요.
 */
(() => {
  const VERSION = '1.11.1';
  const KEY = 'minimal.v1';
  const DAY = 86400000;
  const MIN = 60000;

  /* ---------- 기본값 ---------- */
  const DEFAULT_QUOTES = [
    '오늘 걷지 않으면 내일은 뛰어야 한다.',
    '천 리 길도 한 걸음부터.',
    '느려도 괜찮다. 멈추지만 않으면 된다.',
    '하기 싫은 날 한 공부가 진짜 실력이 된다.',
    '폰은 기다려 준다. 시험은 기다려 주지 않는다.',
    '지금의 한 시간이 일 년 뒤의 나를 만든다.',
    '집중은 다른 것을 거절하는 힘이다.',
    '완벽보다 꾸준함.',
  ];

  // 앱 추가 화면에 나오는 목록. URL 스킴이 확실하지 않은 앱은 '단축어로 열기'를 써요.
  const PRESETS = [
    { name: '전화', kind: 'shortcut', value: '전화' },
    { name: '문자', kind: 'url', value: 'sms:' },
    { name: '카카오톡', kind: 'url', value: 'kakaotalk://' },
    { name: '열품타', kind: 'shortcut', value: '열품타' },
    { name: '공부 타이머', kind: 'builtin', value: 'timer' },
    { name: '음악', kind: 'shortcut', value: '음악' },
    { name: '카메라', kind: 'shortcut', value: '카메라' },
    { name: '알람', kind: 'shortcut', value: '알람' },
    { name: '계산기', kind: 'shortcut', value: '계산기' },
    { name: '지도', kind: 'shortcut', value: '지도' },
    { name: '메모', kind: 'url', value: 'mobilenotes://' },
    { name: '캘린더', kind: 'url', value: 'calshow://' },
    { name: '사진', kind: 'url', value: 'photos-redirect://' },
  ];
  // 홈 '음악' 줄이 여는 앱. 기본은 애플 뮤직(단축어로 열기). 앱 주소(스킴)는 실제 아이폰에서 확인 전이에요.
  const MUSIC_APPS = [
    { id: 'apple', label: '애플 뮤직', josa: '이', kind: 'shortcut', value: '음악' },
    { id: 'ytm', label: '유튜브 뮤직', josa: '이', kind: 'url', value: 'youtubemusic://' },
    { id: 'spotify', label: '스포티파이', josa: '가', kind: 'url', value: 'spotify://' },
  ];
  const musicApp = () => state.settings.apps.find(a => a.name === '음악' || MUSIC_APPS.some(m => m.kind === a.kind && m.value === a.value && a.kind !== 'builtin'));
  const musicChoice = () => { const a = musicApp(); const m = a && MUSIC_APPS.find(x => x.kind === a.kind && x.value === a.value); return m ? m.id : (a ? 'other' : 'none'); };
  const DEFAULT_APP_NAMES = ['전화', '문자', '카카오톡', '열품타', '공부 타이머', '음악'];

  // 단축어 '미니멀' 하나로 바로 여는 앱. tools/make_shortcuts.py의 APPS와 같아야 해요.
  const MAIN_APPS = ['전화', '카메라', '알람', '계산기', '지도', '음악', '열품타'];
  const KINDS = {
    shortcut: {
      label: '단축어로 열기', short: '단축어', placeholder: '단축어 이름 (비우면 앱 이름과 같게)',
      help: `${MAIN_APPS.join('·')}은(는) 바로 돼요. 다른 앱은 아직 직접 단축어를 만들어야 해요: 단축어 앱에서 ‘앱 열기’ 동작 하나만 넣고, 이 칸의 이름과 똑같이 저장하세요.`,
    },
    url: {
      label: '앱 주소 (URL 스킴)', short: '앱 주소', placeholder: '예: kakaotalk://',
      help: '앱마다 정해진 주소예요. 모르면 ‘단축어로 열기’를 쓰세요.',
    },
    tel: {
      label: '바로 전화 걸기', short: '전화', placeholder: '전화번호 (예: 01012345678)',
      help: '누르면 이 번호로 바로 전화를 걸어요. 가족처럼 자주 거는 사람용이에요.',
    },
    sms: {
      label: '바로 문자 보내기', short: '문자', placeholder: '전화번호',
      help: '이 번호로 보내는 문자 창을 열어요.',
    },
    web: {
      label: '웹사이트', short: '웹', placeholder: 'https://',
      help: '이 앱 안에서 웹페이지로 열려요.',
    },
    builtin: { label: '내장 기능', short: '내장', placeholder: '', help: '' },
  };

  const REASONS = [
    { id: 'done', label: '오늘 공부 끝', nudge: '오늘도 수고했어요. 내일 또 켜요.' },
    { id: 'need', label: '꼭 필요한 연락·일', nudge: '필요한 것만 하고 바로 다시 켜기!' },
    { id: 'rest', label: '쉬는 시간', nudge: '폰 대신 물 한 잔, 스트레칭 5분은 어때요?' },
    { id: 'urge', label: '그냥 폰 하고 싶어서', nudge: '자연스러운 충동이에요. 10분만 더 버티면 대부분 지나가요.' },
  ];
  const GATE_OPTIONS = [30, 60, 120, 180];
  const POMO_OPTIONS = [[25, 5], [50, 10]];

  /* ---------- 작은 도구들 ---------- */
  const uid = () => Math.random().toString(36).slice(2, 10);
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const q = sel => document.querySelector(sel);
  const qa = sel => Array.from(document.querySelectorAll(sel));
  const secsLabel = n => (n < 60 ? `${n}초` : `${n / 60}분`);

  const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const overlap = (s, e, a, b) => Math.max(0, Math.min(e, b) - Math.max(s, a));

  function fmtStopwatch(ms) {
    const t = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }
  function fmtCountdown(ms) { const t = Math.max(0, Math.ceil(ms / 1000)); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; }
  function backupAgo() {
    const d = Math.floor((startOfDay() - startOfDay(state.lastBackup)) / DAY + 0.5);
    return d <= 0 ? '오늘' : d === 1 ? '어제' : `${d}일 전`;
  }
  function fmtHMS(ms) { const t = Math.floor(Math.max(0, ms) / 1000); return `${Math.floor(t / 3600)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`; }
  function fmtHM(ms) { const m = Math.floor(Math.max(0, ms) / MIN); return `${Math.floor(m / 60)}:${pad(m % 60)}`; }
  function fmtDur(ms) {
    const m = Math.floor(Math.max(0, ms) / MIN), h = Math.floor(m / 60);
    if (!h) return `${m}분`;
    return m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`;
  }

  const isAndroid = () => /Android/i.test(navigator.userAgent);
  const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- 저장 ---------- */
  function presetApp(name) {
    const p = PRESETS.find(x => x.name === name);
    return { id: uid(), name: p.name, kind: p.kind, value: p.value };
  }

  function defaults() {
    return {
      v: 1,
      onboarded: false,
      setupAck: false,
      settings: {
        theme: 'paper',
        clock24: true,
        showQuote: true,
        quotes: DEFAULT_QUOTES.slice(),
        dday: { label: '', date: '' },
        gateSeconds: 60,
        shortcutMain: '미니멀', // 켜기·끄기·앱 열기를 다 하는 단축어 하나 (tools/make_shortcuts.py)
        apps: DEFAULT_APP_NAMES.map(presetApp),
        pomoWork: 25,
        pomoBreak: 5,
        device: null, // 'iphone' | 'other' | null(아직 안 고름 → 기기를 보고 짐작)
        gateMode: 'wait', // 끄는 방법: 'wait'(기다리기) | 'pin'(보호자 비밀번호)
        pin: null, // 보호자 비밀번호 {salt, hash, iter}: 비밀번호 자체는 저장하지 않아요
      },
      mode: { on: false, since: null },
      modeLog: [],
      studyLog: [],
      counters: {},
      timer: { kind: 'stopwatch', running: false, runStart: null, elapsed: 0, phase: 'work', phaseEnd: null, remaining: null, count: 0 },
      guideDone: {},
      guideStarted: false, // 가이드를 한 번이라도 열었으면 홈에 '이어서 하기'를 보여 줘요
      guideResume: null, // 가이드를 보다가 나갔으면 {at, step}: 다시 열 때 그 자리로
      quoteShift: { day: '', n: 0 },
      linkTest2: {}, // 연결 테스트 결과 {항목 id: 'ok' | 'no'}
      lastOff: null,
      ypLog: {}, // 열품타 공부 시간(분): { 'YYYY-MM-DD': 분 }
      studyDays: {}, // 62일 지난 타이머 기록을 날짜별 합계(분)로 보관: { 'YYYY-MM-DD': 분 }
      pinFail: { n: 0, until: 0 }, // 비밀번호를 여러 번 틀리면 잠깐 잠가요
      lastBackup: 0, // 마지막으로 백업 파일을 저장한 때
      backupNudge: 0, // 마지막으로 '백업해 두세요' 알려 준 때
    };
  }

  function mergeDeep(base, saved) {
    if (!isObj(saved)) return base;
    for (const k of Object.keys(saved)) {
      if (isObj(base[k]) && isObj(saved[k])) base[k] = mergeDeep(base[k], saved[k]);
      else if (saved[k] !== undefined) base[k] = saved[k];
    }
    return base;
  }

  function sanitize(st) {
    const d = defaults();
    const s = st.settings;
    if (!Array.isArray(s.apps)) s.apps = d.settings.apps;
    s.apps = s.apps
      .filter(a => isObj(a) && typeof a.name === 'string' && KINDS[a.kind])
      .map(a => ({ id: String(a.id || uid()), name: a.name, kind: a.kind, value: String(a.value ?? '') }));
    if (!Array.isArray(s.quotes)) s.quotes = d.settings.quotes;
    s.quotes = s.quotes.map(x => String(x ?? ''));
    if (!['paper', 'black'].includes(s.theme)) s.theme = 'paper';
    s.gateSeconds = GATE_OPTIONS.includes(+s.gateSeconds) ? +s.gateSeconds : 60;
    if (!isObj(s.dday)) s.dday = { label: '', date: '' };
    if (!(+s.pomoWork > 0)) s.pomoWork = 25;
    if (!(+s.pomoBreak > 0)) s.pomoBreak = 5;
    if (!isObj(st.mode)) st.mode = d.mode;
    if (st.mode.on && !st.mode.since) st.mode.since = Date.now();
    for (const k of ['modeLog', 'studyLog']) {
      if (!Array.isArray(st[k])) st[k] = [];
      st[k] = st[k].filter(x => isObj(x) && +x.e > +x.s).map(x => ({ s: +x.s, e: +x.e }));
    }
    if (!isObj(st.counters)) st.counters = {};
    if (!isObj(st.guideDone)) st.guideDone = {};
    if (!isObj(st.timer)) st.timer = d.timer;
    if (st.timer.running && !st.timer.runStart) st.timer.running = false;
    if (!isObj(st.quoteShift)) st.quoteShift = d.quoteShift;
    if (!['iphone', 'galaxy', 'other'].includes(s.device)) s.device = null;
    if (!['wait', 'pin'].includes(s.gateMode)) s.gateMode = 'wait';
    if (!(isObj(s.pin) && typeof s.pin.salt === 'string' && typeof s.pin.hash === 'string')) s.pin = null;
    if (s.gateMode === 'pin' && !s.pin) s.gateMode = 'wait';
    if (!isObj(st.pinFail)) st.pinFail = d.pinFail;
    for (const k of ['lastBackup', 'backupNudge']) if (!(+st[k] > 0)) st[k] = 0;
    if (!isObj(st.ypLog)) st.ypLog = {};
    for (const k of Object.keys(st.ypLog)) {
      const v = Math.round(+st.ypLog[k]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !(v > 0)) delete st.ypLog[k];
      else st.ypLog[k] = Math.min(v, 24 * 60);
    }
    // 오래된 기록(62일 이전)은 정리. 공부 타이머 기록은 지우기 전에 날짜별 합계로 옮겨서 달력에 계속 보여요.
    const cutoff = Date.now() - 62 * DAY;
    if (!isObj(st.studyDays)) st.studyDays = {};
    for (const k of Object.keys(st.studyDays)) {
      const v = +st.studyDays[k];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !(v > 0)) delete st.studyDays[k];
      else st.studyDays[k] = Math.min(v, 24 * 60);
    }
    // 날짜별 합계는 한 번만 정해요(다시 열어도 두 번 더해지지 않게). 달력은 합계가 있으면 그걸, 없으면 기록을 더해 써요.
    for (const x of st.studyLog) {
      if (x.e > cutoff) continue;
      for (let a = startOfDay(x.s); a < x.e; a = startOfDay(a + DAY + DAY / 2)) {
        const k = dayKey(a);
        if (k in st.studyDays) continue;
        const b = startOfDay(a + DAY + DAY / 2);
        st.studyDays[k] = Math.min(24 * 60, Math.round(sumIn(st.studyLog, a, b) / MIN));
      }
    }
    st.modeLog = st.modeLog.filter(x => x.e > cutoff);
    st.studyLog = st.studyLog.filter(x => x.e > cutoff);
    for (const k of Object.keys(st.counters)) if (new Date(k + 'T00:00:00').getTime() < cutoff) delete st.counters[k];
    // 달력용 날짜별 기록(ypLog, studyDays)은 지우지 않아요. 하루 20바이트쯤이라 10년을 모아도 100KB도 안 돼요.
    return st;
  }

  let memoryStore = null; // localStorage를 못 쓰는 환경(미리보기 등) 대비
  function readStore() { try { return localStorage.getItem(KEY); } catch (e) { return memoryStore; } }
  function writeStore(str) { try { localStorage.setItem(KEY, str); } catch (e) { memoryStore = str; } }
  function load() {
    let saved = null;
    try { const raw = readStore(); saved = raw ? JSON.parse(raw) : null; } catch (e) { saved = null; }
    return sanitize(mergeDeep(defaults(), saved));
  }
  let saveTimer = null;
  function save() { clearTimeout(saveTimer); saveTimer = null; writeStore(JSON.stringify(state)); }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); }

  let state = load();

  /* ---------- 계산 ---------- */
  function activeStudy(now = Date.now()) {
    const t = state.timer;
    if (!t.running || !t.runStart) return null;
    if (t.kind === 'stopwatch') return { s: t.runStart, e: now };
    if (t.phase === 'work') return { s: t.runStart, e: Math.min(now, t.phaseEnd || now) };
    return null;
  }
  function sumIn(log, a, b, extra) {
    let ms = 0;
    for (const x of log) ms += overlap(x.s, x.e, a, b);
    if (extra) ms += overlap(extra.s, extra.e, a, b);
    return ms;
  }
  function studyToday() { const now = Date.now(); return sumIn(state.studyLog, startOfDay(now), now, activeStudy(now)); }
  const ypMs = (k = dayKey()) => (+state.ypLog[k] || 0) * MIN; // 열품타에서 옮겨 적은 시간
  const studyAll = () => studyToday() + ypMs(); // 앱 타이머 + 열품타

  // 아이폰인지: 사용자가 고른 값이 있으면 그걸, 없으면 기기를 보고 짐작해요.
  const isIphone = () => (state.settings.device ? state.settings.device === 'iphone' : isIOS());
  // 갤럭시(안드로이드): 웹앱이 흑백·집중 모드를 직접 켤 수 없어서, 켜고 끌 때 빠른 설정에서 하라고 안내해요.
  const isGalaxy = () => (state.settings.device ? state.settings.device === 'galaxy' : (!isIOS() && isAndroid()));
  const hasMode = () => isIphone() || isGalaxy();
  const pinOn = () => state.settings.gateMode === 'pin' && !!state.settings.pin;
  function bump(key) {
    const k = dayKey();
    const c = state.counters[k] || (state.counters[k] = { resisted: 0, unlocked: 0 });
    c[key] = (c[key] || 0) + 1;
    save();
    return c[key];
  }
  const todayCount = key => (state.counters[dayKey()] || {})[key] || 0;

  // 단축어 '미니멀' 하나가 켜기·끄기·앱 열기를 다 해요. 웹앱은 이름과 명령(글자)만 보내요.
  // 단축어 추가 iCloud 링크 (Mac 단축어 앱 → 오른쪽 클릭 → 공유 → iCloud 링크 복사). 비어 있으면 '준비 중'.
  const SHORTCUT_ICLOUD = 'https://www.icloud.com/shortcuts/dcb5c80c9ca74d26b0d7cd99a581ff7f';
  // iCloud 링크로 추가한 단축어 이름은 Mac에서 만들어서 자모가 분리된 NFD예요(글자 7개).
  // run-shortcut은 이름을 글자 그대로 비교하니까, 기본 이름은 NFD로 불러야 찾아요.
  const SHARED_NAME = '미니멀'.normalize('NFD');
  function mainShortcut() {
    const n = String(state.settings.shortcutMain || '').trim() || '미니멀';
    return n.normalize('NFC') === '미니멀' ? SHARED_NAME : n;
  }
  const shortcutUrl = (name, text) => 'shortcuts://run-shortcut?name=' + encodeURIComponent(name) +
    (text ? '&input=text&text=' + encodeURIComponent(text) : '');

  function appUrl(a) {
    const v = String(a.value || '').trim();
    switch (a.kind) {
      case 'shortcut': return MAIN_APPS.includes(v || a.name) ? shortcutUrl(mainShortcut(), v || a.name) : shortcutUrl(v || a.name);
      case 'tel': return v ? 'tel:' + v.replace(/[^0-9+*#]/g, '') : '';
      case 'sms': return 'sms:' + v.replace(/[^0-9+]/g, '');
      case 'web': return !v ? '' : /^https?:\/\//i.test(v) ? v : 'https://' + v;
      case 'url': return /^\s*(javascript|data|vbscript):/i.test(v) ? '' : v;
      default: return '';
    }
  }

  /* ---------- 시계·날짜·명언 ---------- */
  function clockHTML(d = new Date()) {
    const h = d.getHours(), m = pad(d.getMinutes());
    if (state.settings.clock24) return `${h}:${m}`;
    return `<span class="ampm">${h < 12 ? '오전' : '오후'}</span>${h % 12 || 12}:${m}`;
  }
  const dateFmt = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
  const dateText = (d = new Date()) => dateFmt.format(d);

  function ddayText() {
    const { label, date } = state.settings.dday;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    const [y, mo, d] = date.split('-').map(Number);
    const diff = Math.round((new Date(y, mo - 1, d).getTime() - startOfDay()) / DAY);
    const tag = diff > 0 ? `D-${diff}` : diff === 0 ? 'D-DAY' : `D+${-diff}`;
    return `${label.trim() ? label.trim() + ' ' : ''}${tag}`;
  }

  function quoteList() { return state.settings.quotes.map(x => x.trim()).filter(Boolean); }
  function todaysQuote() {
    const qs = quoteList();
    if (!qs.length) return '';
    const shift = state.quoteShift.day === dayKey() ? state.quoteShift.n : 0;
    const base = Math.floor(startOfDay() / DAY);
    return qs[(((base + shift) % qs.length) + qs.length) % qs.length];
  }

  function modeForText() {
    if (!state.mode.on || !state.mode.since) return '';
    const ms = Date.now() - state.mode.since;
    return ms < MIN ? '방금 켬' : `${fmtDur(ms)}째`;
  }
  function studyMetaText() { return (state.timer.running ? '● ' : '') + fmtHMS(studyAll()); }

  /* ---------- 화면: 홈 ---------- */
  function viewHome() {
    const s = state.settings;
    const dd = ddayText();
    const quote = s.showQuote ? todaysQuote() : '';
    return `
    <section class="view home">
      ${isIOS() && !isStandalone() ? `
      <div class="banner">지금 Safari에서 열려 있어요. <b>공유 → 홈 화면에 추가</b>를 한 뒤, 홈 화면 아이콘으로 열어 주세요.</div>` : ''}
      ${isGalaxy() && !isStandalone() ? `
      <div class="banner">지금 인터넷 앱에서 열려 있어요. <button class="text-btn" data-action="installApp">앱으로 설치</button>한 뒤, 홈 화면 아이콘으로 열어 주세요.</div>` : ''}
      ${!state.onboarded && !hasMode() ? `
      <div class="card">
        <p><b>아이폰이 아닌 것 같아요.</b><br>미니멀 모드 전환(단축어·집중 모드)은 아이폰에서만 돼요. 시계, 명언, 앱 목록, 공부 타이머는 그대로 쓸 수 있어요.</p>
        <div class="row-btns">
          <button class="btn primary sm" data-action="deviceOther">이대로 쓰기</button>
          <button class="btn ghost sm" data-action="deviceIphone">아이폰이에요</button>
        </div>
      </div>` : !state.onboarded ? `
      <div class="card">
        <p><b>처음 오셨네요.</b><br>${isGalaxy() ? '갤럭시 설정을 한 번(10분) 해 두면, 이 화면과 빠른 설정 버튼으로 갤럭시가 미니멀폰이 돼요.' : '아이폰 설정을 한 번(15~20분) 해 두면, 이 화면의 버튼 하나로 아이폰이 미니멀폰이 돼요.'}</p>
        <div class="row-btns">
          <button class="btn primary sm" data-action="openGuide">설정 가이드 시작</button>
          <button class="btn ghost sm" data-action="dismissOnboard">나중에</button>
        </div>
        <button class="text-btn small" data-action="deviceOther">${isGalaxy() ? '갤럭시가 아니에요' : '아이폰이 아니에요'}</button>
      </div>` : guideLeft() && hasMode() ? `
      <div class="card">
        <p><b>설정을 이어서 해요.</b> ${guideProgress()} 완료</p>
        <div class="row-btns"><button class="btn primary sm" data-action="openGuide">설정 가이드 이어서 하기</button></div>
      </div>` : ''}
      <header class="hero">
        <div class="clock" data-bind="clock">${clockHTML()}</div>
        <div class="date" data-bind="date">${esc(dateText())}</div>
        ${dd ? `<div class="dday" data-bind="dday">${esc(dd)}</div>` : ''}
      </header>
      ${quote ? `<button class="quote" data-action="nextQuote" aria-label="다음 명언 보기">${esc(quote)}</button>` : ''}
      <nav class="apps" aria-label="앱">
        ${s.apps.length ? `<div class="pager"><div class="page">${s.apps.map(appRow).join('')}</div></div><div class="dots" aria-hidden="true"></div>` : '<p class="empty">설정에서 앱을 추가해 주세요.</p>'}
      </nav>
      ${modeBar()}
    </section>`;
  }

  // 홈 화면은 위아래로 스크롤되지 않게 화면 높이에 딱 맞춰요.
  // 앱이 남는 자리보다 많으면 여러 페이지로 나눠서 좌우로 넘겨요(아이폰 홈 화면처럼).
  let appPage = 0;
  function layoutApps() {
    const nav = q('.apps'), pager = nav && nav.querySelector('.pager');
    if (!pager) return;
    const apps = state.settings.apps;
    const first = pager.querySelector('.app-row');
    const rowH = (first && first.offsetHeight) || 54;
    const dotsH = 22;
    let per = Math.max(1, Math.floor(nav.clientHeight / rowH));
    if (apps.length > per) per = Math.max(1, Math.floor((nav.clientHeight - dotsH) / rowH));
    const pages = [];
    for (let i = 0; i < apps.length; i += per) pages.push(apps.slice(i, i + per));
    pager.innerHTML = pages.map(p => `<div class="page">${p.map(appRow).join('')}</div>`).join('');
    const dots = nav.querySelector('.dots');
    nav.classList.toggle('multi', pages.length > 1);
    appPage = Math.min(appPage, pages.length - 1);
    pager.scrollLeft = appPage * pager.clientWidth;
    // 전자책처럼 '1 / 3' 쪽 번호로 보여 줘요.
    const mark = () => {
      appPage = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
      dots.textContent = pages.length > 1 ? `${appPage + 1} / ${pages.length}` : '';
    };
    mark();
    pager.addEventListener('scroll', mark, { passive: true });
  }

  function appRow(a) {
    const meta = a.kind === 'builtin' && a.value === 'timer'
      ? `<span class="meta" data-bind="studyMeta">${studyMetaText()}</span>` : '';
    return `<button class="app-row" data-action="open" data-id="${esc(a.id)}"><span>${esc(a.name)}</span>${meta}</button>`;
  }

  function modeBar() {
    const on = state.mode.on;
    if (!hasMode()) {
      return `
    <footer class="modebar">
      <div class="sub">
        <span>오늘 공부 <b data-bind="studyToday">${fmtHMS(studyAll())}</b></span>
        <button class="text-btn" data-action="settings">설정</button>
      </div>
    </footer>`;
    }
    return `
    <footer class="modebar">
      ${on ? `
      <div class="mode-status">
        <span class="dot" aria-hidden="true"></span>
        <span class="label">미니멀 모드 · <span data-bind="modeFor">${modeForText()}</span></span>
        <button class="text-btn" data-action="modeOff">끄기</button>
      </div>` : `
      <button class="btn primary" data-action="modeOn">미니멀 모드 켜기</button>`}
      <div class="sub">
        <span>오늘 공부 <b data-bind="studyToday">${fmtHMS(studyAll())}</b> · 참음 <b>${todayCount('resisted')}</b>회</span>
        <button class="text-btn" data-action="settings">설정</button>
      </div>
    </footer>`;
  }

  /* ---------- 화면: 끄기 관문 ---------- */
  let gate = null;
  function newGate() { const total = state.settings.gateSeconds * 1000; return { total, left: total, last: Date.now(), reason: null }; }
  const gateReady = () => !!gate && gate.left <= 0 && !!gate.reason;
  function gateBtnText() {
    if (!gate) return '';
    if (gate.left > 0) return `${Math.ceil(gate.left / 1000)}초 뒤에 끌 수 있어요`;
    if (!gate.reason) return '이유를 하나 골라 주세요';
    return '미니멀 모드 끄기';
  }
  function breathText() {
    if (!gate) return '';
    const sec = (gate.total - gate.left) / 1000;
    return sec % 10 < 4 ? '천천히 들이마시고' : '길게 내쉬고';
  }
  const gatePct = () => (gate ? Math.round((1 - gate.left / gate.total) * 100) : 0);
  function nudgeText() { const r = gate && REASONS.find(x => x.id === gate.reason); return r ? r.nudge : ''; }

  function viewGate() {
    if (!gate) gate = newGate();
    if (pinOn()) {
      return `
    <section class="view gate">
      <div class="topbar"><button class="back" data-action="gateCancel">‹ 돌아가기</button></div>
      <div class="gate-main">
        <p class="kicker">보호자 비밀번호가 있어야 꺼져요</p>
        <p class="q">지금 끄려는 이유는?</p>
        <div class="chips" role="group" aria-label="끄는 이유">
          ${REASONS.map(r => `<button class="chip" data-action="gateReason" data-id="${r.id}" aria-pressed="${gate.reason === r.id}">${esc(r.label)}</button>`).join('')}
        </div>
        <p class="nudge" data-bind="nudge">${esc(nudgeText())}</p>
        <input id="pin-gate" class="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="보호자 비밀번호" aria-label="보호자 비밀번호">
      </div>
      <div class="gate-actions">
        <button class="btn primary" data-action="gatePinConfirm">미니멀 모드 끄기</button>
        <button class="btn ghost" data-action="gateCancel">계속 집중할게요</button>
      </div>
    </section>`;
    }
    return `
    <section class="view gate">
      <div class="topbar"><button class="back" data-action="gateCancel">‹ 돌아가기</button></div>
      <div class="gate-main">
        <p class="kicker">끄기 전에 ${secsLabel(state.settings.gateSeconds)}만 기다려요</p>
        <div class="gate-count" data-bind="gateCount">${Math.ceil(gate.left / 1000)}</div>
        <div class="breath" data-bind="breath">${breathText()}</div>
        <div class="bar"><i data-bind="gateBar" style="width:${gatePct()}%"></i></div>
        <p class="q">지금 끄려는 이유는?</p>
        <div class="chips" role="group" aria-label="끄는 이유">
          ${REASONS.map(r => `<button class="chip" data-action="gateReason" data-id="${r.id}" aria-pressed="${gate.reason === r.id}">${esc(r.label)}</button>`).join('')}
        </div>
        <p class="nudge" data-bind="nudge">${esc(nudgeText())}</p>
      </div>
      <div class="gate-actions">
        <button class="btn primary" data-action="gateConfirm" data-bind="gateBtn" ${gateReady() ? '' : 'disabled'}>${gateBtnText()}</button>
        <button class="btn ghost" data-action="gateCancel">계속 집중할게요</button>
        <p class="note center">이 화면을 떠나 있는 동안은 시간이 멈춰요.</p>
      </div>
    </section>`;
  }

  function gateTick(now) {
    if (!gate) return;
    if (!document.hidden) gate.left = Math.max(0, gate.left - Math.max(0, now - gate.last));
    gate.last = now;
    setText('gateCount', String(Math.ceil(gate.left / 1000)));
    setText('breath', breathText());
    const bar = q('[data-bind="gateBar"]');
    if (bar) bar.style.width = gatePct() + '%';
    const btn = q('[data-bind="gateBtn"]');
    if (btn) { btn.disabled = !gateReady(); if (btn.textContent !== gateBtnText()) btn.textContent = gateBtnText(); }
  }

  /* ---------- 화면: 공부 타이머 ---------- */
  function timerFull() { const s = state.settings; return (state.timer.phase === 'work' ? s.pomoWork : s.pomoBreak) * MIN; }
  function timerLabel() {
    const t = state.timer, s = state.settings;
    if (t.kind === 'stopwatch') return t.running ? '순공 시간 재는 중' : t.elapsed ? '일시정지' : '시작을 누르면 순공 시간이 기록돼요';
    if (t.phase === 'break') return t.running ? '휴식 중' : `${s.pomoWork}분 집중 완료! ${s.pomoBreak}분 쉬어요`;
    if (t.running) return `집중 ${t.count + 1}회차`;
    return t.remaining != null ? '일시정지' : `${s.pomoWork}분 집중 · ${s.pomoBreak}분 휴식`;
  }
  function timerDisplayText() {
    const t = state.timer, now = Date.now();
    if (t.kind === 'stopwatch') return fmtStopwatch(t.elapsed + (t.running ? now - t.runStart : 0));
    return fmtCountdown(t.running ? t.phaseEnd - now : (t.remaining ?? timerFull()));
  }
  function timerButtons() {
    const t = state.timer;
    if (t.running) return '<button class="btn primary" data-action="timerPause">일시정지</button>';
    if (t.kind === 'stopwatch') {
      return `<button class="btn primary" data-action="timerStart">${t.elapsed ? '계속' : '시작'}</button>
        ${t.elapsed ? '<button class="btn ghost" data-action="timerReset">새로 시작 (오늘 기록은 남아요)</button>' : ''}`;
    }
    if (t.phase === 'break') {
      return `<button class="btn primary" data-action="timerStart">휴식 시작</button>
        <button class="btn ghost" data-action="pomoSkip">휴식 건너뛰기</button>`;
    }
    const paused = t.remaining != null;
    return `<button class="btn primary" data-action="timerStart">${paused ? '계속' : '집중 시작'}</button>
      ${paused || t.count ? '<button class="btn ghost" data-action="timerReset">처음부터</button>' : ''}`;
  }
  /* ---------- 공부 달력 ---------- */
  let calMonth = null; // 보고 있는 달의 1일 0시 (null이면 이번 달)
  function dayStudy(a, now = Date.now()) {
    const k = dayKey(a), b = startOfDay(a + DAY + DAY / 2);
    const t = (k in state.studyDays) ? state.studyDays[k] * MIN : sumIn(state.studyLog, a, Math.min(b, now), activeStudy(now));
    return { t, yp: ypMs(k) };
  }
  const monthStart = (t = Date.now()) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  function monthDays(m0) {
    const d = new Date(m0), y = d.getFullYear(), mo = d.getMonth(), n = new Date(y, mo + 1, 0).getDate();
    const out = [];
    for (let i = 1; i <= n; i++) out.push(new Date(y, mo, i).getTime());
    return out;
  }
  function calLevel(ms) { const m = ms / MIN; return !m ? 0 : m < 60 ? 1 : m < 180 ? 2 : m < 300 ? 3 : 4; }
  function calShort(ms) { const m = Math.floor(ms / MIN); return !m ? '' : m < 60 ? `${m}분` : `${Math.floor(m / 60)}:${pad(m % 60)}`; }
  function viewCalendar() {
    const now = Date.now(), cur = monthStart(now), m0 = calMonth ?? cur;
    const d = new Date(m0), today = startOfDay(now);
    const days = monthDays(m0).map(a => ({ a, ...dayStudy(a, now) }));
    let total = 0, studied = 0;
    for (const x of days) { const v = x.t + x.yp; total += v; if (v >= MIN) studied++; }
    const lead = new Date(m0).getDay();
    const keys = [...Object.keys(state.studyDays), ...Object.keys(state.ypLog)].sort();
    const first = Math.min(keys.length ? new Date(keys[0] + 'T00:00:00').getTime() : now, ...state.studyLog.map(x => x.s));
    const oldest = monthStart(first); // 기록이 있는 가장 오래된 달까지 넘겨 볼 수 있어요
    return `
      <div class="cal">
        <div class="cal-head">
          <button class="cal-nav" data-action="calMove" data-d="-1" aria-label="이전 달" ${m0 <= oldest ? 'disabled' : ''}>‹</button>
          <b>${d.getFullYear()}년 ${d.getMonth() + 1}월</b>
          <button class="cal-nav" data-action="calMove" data-d="1" aria-label="다음 달" ${m0 >= cur ? 'disabled' : ''}>›</button>
        </div>
        <div class="cal-grid">
          ${'일월화수목금토'.split('').map(w => `<span class="cal-w">${w}</span>`).join('')}
          ${'<span></span>'.repeat(lead)}
          ${days.map(x => {
            const v = x.t + x.yp, fut = x.a > today;
            return `<button class="cal-d lv${calLevel(v)}${x.a === today ? ' today' : ''}" data-action="calDay" data-a="${x.a}" ${fut ? 'disabled' : ''} aria-label="${new Date(x.a).getDate()}일 ${v ? fmtDur(v) : '기록 없음'}"><span class="n">${new Date(x.a).getDate()}</span><span class="v">${fut ? '' : calShort(v)}</span></button>`;
          }).join('')}
        </div>
        <p class="cal-sum">${d.getMonth() + 1}월 합계 <b>${total ? fmtDur(total) : '0분'}</b> · 공부한 날 <b>${studied}</b>일${studied ? ` · 하루 평균 <b>${fmtDur(total / studied)}</b>` : ''}</p>
        <p class="cal-legend"><span><i class="sw l1"></i>1시간 미만</span><span><i class="sw l2"></i>1~3시간</span><span><i class="sw l3"></i>3~5시간</span><span><i class="sw l4"></i>5시간 이상</span></p>
      </div>`;
  }

  function viewTimer() {
    const t = state.timer, s = state.settings;
    const ypToday = ypMs();
    const now = Date.now();
    const monthSum = monthDays(monthStart(now)).reduce((acc, a) => { const x = dayStudy(a, now); return acc + x.t + x.yp; }, 0);
    return `
    <section class="view timer">
      <div class="topbar">
        <button class="back" data-action="home">‹ 홈</button>
        <div class="seg small" role="group" aria-label="타이머 종류">
          <button data-action="timerKind" data-kind="stopwatch" aria-pressed="${t.kind === 'stopwatch'}" ${t.running ? 'disabled' : ''}>스톱워치</button>
          <button data-action="timerKind" data-kind="pomodoro" aria-pressed="${t.kind === 'pomodoro'}" ${t.running ? 'disabled' : ''}>뽀모도로</button>
        </div>
      </div>
      <div class="timer-main">
        <p class="kicker" data-bind="timerLabel">${esc(timerLabel())}</p>
        <div class="timer-display" data-bind="timerDisplay">${timerDisplayText()}</div>
        <div class="timer-actions">${timerButtons()}</div>
        ${t.kind === 'pomodoro' && !t.running && t.phase === 'work' ? `
        <div class="seg small" role="group" aria-label="뽀모도로 시간">
          ${POMO_OPTIONS.map(([w, b]) => `<button data-action="pomoSet" data-w="${w}" data-b="${b}" aria-pressed="${s.pomoWork === w && s.pomoBreak === b}">${w}분 / ${b}분</button>`).join('')}
        </div>` : ''}
      </div>
      <div class="stat-row">
        <div><span>오늘 공부</span><b data-bind="studyToday">${fmtHMS(studyAll())}</b></div>
        <div><span>이번 달</span><b>${fmtHM(monthSum)}</b></div>
      </div>
      <div class="yp-row">
        <span>열품타 기록 · 오늘 <b>${ypToday ? fmtDur(ypToday) : '없음'}</b></span>
        <button class="btn sm" data-action="ypEdit">${ypToday ? '고치기' : '입력'}</button>
      </div>
      ${viewCalendar()}
      <label class="switch-row"><span>공부하는 동안 화면 켜 두기</span><input type="checkbox" data-change="wake" ${wantWake ? 'checked' : ''}></label>
      <p class="note">다른 앱으로 가도 시간은 계속 기록돼요. 뽀모도로 알림음은 이 화면이 켜져 있을 때만 울려요.</p>
    </section>`;
  }

  function pauseTimer() {
    const t = state.timer, now = Date.now();
    if (!t.running) return;
    if (t.kind === 'stopwatch') {
      if (now - t.runStart > 1000) state.studyLog.push({ s: t.runStart, e: now });
      t.elapsed += now - t.runStart;
    } else {
      if (t.phase === 'work') {
        const e = Math.min(now, t.phaseEnd);
        if (e - t.runStart > 1000) state.studyLog.push({ s: t.runStart, e });
      }
      t.remaining = Math.max(0, t.phaseEnd - now);
      t.phaseEnd = null;
    }
    t.running = false;
    t.runStart = null;
    save();
  }

  function checkPomodoro(now) {
    const t = state.timer, s = state.settings;
    if (t.kind !== 'pomodoro' || !t.running || !t.phaseEnd || now < t.phaseEnd) return;
    if (t.phase === 'work') {
      state.studyLog.push({ s: t.runStart, e: t.phaseEnd });
      t.count += 1;
      t.phase = 'break';
      toast(`${s.pomoWork}분 집중 완료! ${s.pomoBreak}분 쉬어요`);
    } else {
      t.phase = 'work';
      toast('휴식 끝! 다시 집중해 볼까요');
    }
    Object.assign(t, { running: false, runStart: null, phaseEnd: null, remaining: null });
    save();
    beep();
    if (view === 'timer' || view === 'home') render();
  }

  /* ---------- 소리·화면 켜 두기 ---------- */
  let actx = null;
  function unlockAudio() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // 듣던 음악을 끊지 않게
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* 소리 없이도 동작 */ }
  }
  function beep() {
    if (!actx) return;
    try {
      const t0 = actx.currentTime;
      [0, 0.28, 0.56].forEach(d => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.3, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
        o.connect(g).connect(actx.destination);
        o.start(t0 + d);
        o.stop(t0 + d + 0.22);
      });
    } catch (e) { /* 무시 */ }
  }

  let wakeLock = null, wantWake = false;
  async function setWake(on) {
    wantWake = on;
    try {
      if (on) {
        if (!('wakeLock' in navigator)) throw new Error('unsupported');
        if (!wakeLock) {
          wakeLock = await navigator.wakeLock.request('screen');
          wakeLock.addEventListener('release', () => { wakeLock = null; });
        }
      } else if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {
      wantWake = false;
      const box = q('[data-change="wake"]');
      if (box) box.checked = false;
      if (on) toast('이 기기에서는 화면 켜 두기를 쓸 수 없어요');
    }
  }

  /* ---------- 화면: 설정 ---------- */
  function kindSummary(a) {
    if (a.kind === 'builtin') return '이 앱 안의 기능';
    const k = KINDS[a.kind];
    const v = a.kind === 'shortcut' ? (a.value.trim() || a.name) : a.value.trim();
    return v ? `${k.short} · ${v}` : k.short;
  }
  function guideLeft() { return state.guideStarted && guideSteps().some(st => !state.guideDone[st.id]); }
  function guideProgress() {
    const steps = guideSteps();
    return `${steps.filter(st => state.guideDone[st.id]).length} / ${steps.length}`;
  }

  function viewSettings() {
    const s = state.settings;
    return `
    <section class="view settings">
      <div class="topbar"><button class="back" data-action="home">‹ 홈</button></div>
      <h1 class="title">설정</h1>
      ${hasMode() ? `<section class="section">
        <h2>처음 설정 다시 하기</h2>
        <button class="btn primary sm" data-action="openGuide">설정 가이드 다시 보기 · ${guideProgress()} 완료</button>
        <p class="note">단축어나 자동화를 실수로 지웠거나 폰을 바꿨을 때 여기서 다시 하면 돼요.</p>
      </section>` : ''}

      <section class="section">
        <h2>홈 화면 앱 목록</h2>
        <div class="list">
          ${s.apps.map((a, i) => `
          <div class="list-item">
            <button class="li-main" data-action="editApp" data-id="${esc(a.id)}">
              <span class="li-title">${esc(a.name)}</span>
              <span class="li-sub">${esc(kindSummary(a))}</span>
            </button>
            <button class="icon-btn" data-action="moveApp" data-id="${esc(a.id)}" data-dir="-1" aria-label="${esc(a.name)} 위로" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="icon-btn" data-action="moveApp" data-id="${esc(a.id)}" data-dir="1" aria-label="${esc(a.name)} 아래로" ${i === s.apps.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="icon-btn" data-action="deleteApp" data-id="${esc(a.id)}" aria-label="${esc(a.name)} 빼기">✕</button>
          </div>`).join('')}
        </div>
        <button class="btn sm" data-action="addApp">+ 앱 추가</button>
        <p class="note">${isIphone()
          ? `${MAIN_APPS.join('·')}은(는) 미니멀 단축어로 바로 열려요. 그 밖의 앱을 ‘단축어로 열기’로 넣으면, 단축어 앱에 같은 이름의 단축어를 직접 만들어야 해요.`
          : '‘단축어로 열기’는 아이폰에서만 돼요. 다른 폰에서는 앱 주소·전화·문자·웹사이트 방식으로 바꿔 주세요.'}</p>
      </section>

      ${isIphone() ? `
      <section class="section">
        <h2>음악 앱</h2>
        <div class="seg small" role="group" aria-label="음악 앱">
          ${MUSIC_APPS.map(m => `<button data-action="musicSet" data-v="${m.id}" aria-pressed="${musicChoice() === m.id}">${m.label}</button>`).join('')}
        </div>
        <p class="note">홈의 <b>음악</b>을 누르면 여기서 고른 앱이 열려요. 기본은 애플 뮤직이에요.${musicChoice() === 'other' ? ' 지금은 직접 고친 앱이 열려요.' : ''}</p>
        <p class="note"><b>유튜브 뮤직을 쓴다면:</b> 자동화 ①(SNS 튕기기)에 <b>YouTube</b>만 넣고 <b>YouTube Music</b>은 넣지 마세요. 둘은 다른 앱이라, 유튜브를 막아도 유튜브 뮤직은 열려요.</p>
        <p class="note">목록에 없는 음악 앱(멜론, 지니 등)은 위 <b>홈 화면 앱 목록</b>에서 <b>음악</b>을 눌러 바꾸거나 <b>+ 앱 추가</b>로 넣어요.</p>
      </section>` : ''}

      <section class="section">
        <h2>오늘의 명언</h2>
        <label class="switch-row"><span>홈에 보이기</span><input type="checkbox" data-change="showQuote" ${s.showQuote ? 'checked' : ''}></label>
        <textarea rows="6" data-input="quotes" placeholder="한 줄에 하나씩 적어요">${esc(s.quotes.join('\n'))}</textarea>
        <p class="note">한 줄에 하나씩 적어요. 하루에 하나씩 돌아가며 나오고, 홈에서 누르면 다음 걸로 바뀌어요.</p>
      </section>

      <section class="section">
        <h2>D-day (선택)</h2>
        <div class="two">
          <input type="text" data-input="ddayLabel" placeholder="이름 (예: 수능)" value="${esc(s.dday.label)}" maxlength="12">
          <input type="date" data-input="ddayDate" data-change="ddayDate" value="${esc(s.dday.date)}" aria-label="D-day 날짜">
        </div>
        <p class="note">날짜를 비워 두면 홈에 안 보여요.</p>
      </section>

      ${hasMode() ? `
      <section class="section">
        <h2>끄기 관문</h2>
        <div class="seg" role="group" aria-label="끄는 방법">
          <button data-action="gateModeSet" data-v="wait" aria-pressed="${!pinOn()}">기다리기</button>
          <button data-action="gateModeSet" data-v="pin" aria-pressed="${pinOn()}">보호자 비밀번호</button>
        </div>
        ${pinOn() ? `
        <p class="note">미니멀 모드를 끌 때 보호자 비밀번호를 넣어야 해요. 비밀번호는 알아볼 수 없게 바꿔서 이 폰에만 저장해요.</p>
        <button class="btn sm" data-action="pinChange">비밀번호 바꾸기</button>
        <p class="note"><b>더 단단하게:</b> 웹앱을 지우거나 단축어 앱에서 자동화를 끄면 비밀번호 없이도 풀 수 있어요. 막으려면 보호자가 아이폰 <b>설정 → 스크린 타임</b>에서 암호를 걸고, 단축어 앱에 시간 제한을 걸거나 앱 삭제를 막아 두세요.</p>
        <p class="note"><b>비밀번호를 잊었다면:</b> 홈 화면에서 미니멀 아이콘을 지우고 다시 추가하면 처음 상태가 돼요. 이 앱의 설정과 기록도 함께 지워져요.</p>` : `
        <div class="seg small" role="group" aria-label="끄기 전에 기다리는 시간">
          ${GATE_OPTIONS.map(n => `<button data-action="gateSet" data-n="${n}" aria-pressed="${s.gateSeconds === n}">${secsLabel(n)}</button>`).join('')}
        </div>
        <p class="note">미니멀 모드를 끄려면 이 시간만큼 기다려야 해요. 충동은 보통 1~2분이면 가라앉아요. 부모님이 관리하게 하려면 ‘보호자 비밀번호’를 고르세요.</p>`}
      </section>` : ''}

      <section class="section">
        <h2>화면</h2>
        <div class="field"><span>테마</span>
          <div class="seg" role="group" aria-label="테마">
            <button data-action="themeSet" data-v="paper" aria-pressed="${s.theme === 'paper'}">페이퍼</button>
            <button data-action="themeSet" data-v="black" aria-pressed="${s.theme === 'black'}">블랙</button>
          </div>
        </div>
        <div class="field"><span>시계</span>
          <div class="seg" role="group" aria-label="시계 형식">
            <button data-action="clockSet" data-v="24" aria-pressed="${s.clock24}">24시간</button>
            <button data-action="clockSet" data-v="12" aria-pressed="${!s.clock24}">오전/오후</button>
          </div>
        </div>
      </section>

      ${isIphone() ? `<section class="section">
        <h2>단축어 이름</h2>
        <label class="field col"><span>켜기·끄기·앱 열기에 쓰는 단축어</span><input type="text" data-input="shortcutMain" value="${esc(mainShortcut())}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <p class="note">단축어 앱의 이름과 띄어쓰기까지 똑같아야 해요. 보통은 그대로 두면 돼요.</p>
        <button class="btn ghost sm" data-action="openTest">연결 테스트</button>
      </section>
` : ''}

      <section class="section">
        <h2>쓰는 폰</h2>
        <div class="seg" role="group" aria-label="쓰는 폰">
          <button data-action="deviceSet" data-v="iphone" aria-pressed="${isIphone()}">아이폰</button>
          <button data-action="deviceSet" data-v="galaxy" aria-pressed="${isGalaxy()}">갤럭시</button>
          <button data-action="deviceSet" data-v="other" aria-pressed="${!hasMode()}">다른 폰</button>
        </div>
        <p class="note">미니멀 모드 전환(단축어·집중 모드)은 아이폰에서만 돼요. 다른 폰은 시계·명언·앱 목록·공부 타이머만 쓰는 가벼운 모드예요.</p>
      </section>

      <section class="section">
        <h2>데이터</h2>
        <div class="row-btns">
          <button class="btn sm" data-action="backup">백업 파일 저장</button>
          <button class="btn sm" data-action="restore">불러오기</button>
        </div>
        <p class="note">마지막 백업: <b>${state.lastBackup ? backupAgo() : '아직 없어요'}</b></p>
        <p class="note">설정과 공부 기록은 이 폰 안에만 있어요. 홈 화면 아이콘을 지우거나 폰을 바꾸면 사라져요. <b>백업 파일 저장</b> → <b>파일에 저장</b> → <b>iCloud Drive</b>에 두면, 새 폰에서 <b>불러오기</b>로 그대로 옮길 수 있어요. 파일은 내 iCloud에만 저장되고 다른 곳으로 보내지 않아요.</p>
        <div class="row-btns"><button class="btn sm danger" data-action="resetAll">모두 지우기</button></div>
      </section>

      <p class="foot">미니멀 v${VERSION}</p>
    </section>`;
  }

  // 사진 가이드: 빨간 네모(hl)는 눌러야 할 곳. 위치는 사진 크기 대비 %.
  const shot = (n, alt, boxes) => `<figure class="shot"><img src="./guide/${n}.jpg" loading="lazy" alt="${alt}">${
    boxes.map(([l, t, w, h]) => `<span class="hl" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"></span>`).join('')}</figure>`;

  // 안드로이드 크롬·삼성 인터넷이 '설치할 수 있어요' 신호를 주면 받아 뒀다가 설치 버튼에서 써요.
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

  let editing = null;
  function openAppEditor(app, isNew) {
    const a = app || { id: uid(), name: '', kind: 'shortcut', value: '' };
    editing = { ...a, isNew: !!isNew };
    const kinds = Object.keys(KINDS).filter(k => k !== 'builtin');
    modal(`
      <h3>${isNew ? '앱 추가' : '앱 편집'}</h3>
      <label class="field col"><span>이름 (홈에 보이는 글자)</span>
        <input id="ed-name" type="text" value="${esc(a.name)}" maxlength="20" placeholder="예: 열품타"></label>
      ${a.kind === 'builtin' ? '<p class="note">이 앱 안에 들어 있는 기능이라 이름만 바꿀 수 있어요.</p>' : `
      <label class="field col"><span>여는 방법</span>
        <select id="ed-kind" data-change="edKind">${kinds.map(k => `<option value="${k}" ${k === a.kind ? 'selected' : ''}>${esc(KINDS[k].label)}</option>`).join('')}</select></label>
      <label class="field col"><span>값</span>
        <input id="ed-value" type="text" value="${esc(a.value)}" placeholder="${esc(KINDS[a.kind].placeholder)}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
      <p class="note" id="ed-help">${esc(KINDS[a.kind].help)}</p>
      ${isIphone() ? `<details class="howto" id="ed-howto"${a.kind === 'shortcut' ? '' : ' hidden'}>
        <summary>목록에 없는 앱: 단축어 만드는 법 (사진)</summary>
        <ol>
          <li>위에 앱 <b>이름</b>을 적고 아래 버튼을 눌러요. 저장되고, 이름이 복사되고, 단축어 앱의 새 단축어 화면이 열려요.
            <p class="tip"><button type="button" class="btn primary sm" data-action="saveAndMakeShortcut">저장하고 단축어 만들러 가기</button></p></li>
          <li>아래 목록에서 <b>앱 열기</b>
            ${shot('auto-2', '새로운 단축어 화면의 앱 열기', [[6.2, 70.4, 87.6, 6.6]])}</li>
          <li>파란 글씨 <b>앱</b>을 눌러 열 앱을 골라요</li>
          <li>맨 위 <b>새로운 단축어</b>를 눌러 <b>이름 변경</b> → 글자 칸을 길게 눌러 <b>붙여넣기</b> → 완료</li>
          <li><b>‹</b>로 나와서 이 웹앱으로 돌아와 눌러 보면 끝</li>
        </ol>
        <p class="note">이름은 띄어쓰기까지 똑같아야 해요. 처음 열 때 ‘허용하겠습니까?’가 나오면 <b>항상 허용</b>.</p>
      </details>` : ''}`}
      <div class="row-btns">
        <button class="btn primary sm" data-action="saveApp">저장</button>
        <button class="btn ghost sm" data-action="closeModal">취소</button>
      </div>`);
  }

  /* ---------- 화면: 설정 가이드 ---------- */

  /* ---------- 갤럭시 설정 가이드 ----------
     2026-12-03 웹 검색으로 만든 초안이에요(삼성 지원 페이지·커뮤니티). 실제 갤럭시에서 아직 확인 전.
     - 흑백: '모드 및 루틴'의 모드 동작에 흑백이 있어요(One UI 4 이후). 수면 모드에도 흑백 옵션이 있어요.
     - 앱 막기: 디지털 웰빙의 '집중 모드'가 고른 앱을 잠시 멈춰요. 빠른 설정에 집중 모드 버튼을 둘 수 있어요.
     - 웹(크롬)에서 안드로이드 설정 화면으로 바로 가는 링크는 막혀 있어서(BROWSABLE 앱만 열림) 바로 가기 버튼은 없어요. */
  function galaxySteps() {
    const secs = secsLabel(state.settings.gateSeconds);
    const cp = t => `<code>${t}</code><button type="button" class="copy" data-action="copyText" data-text="${t}" aria-label="${t} 복사">복사</button>`;
    return [
      {
        id: 'g-install', title: '이 웹앱을 앱으로 설치', time: '1분', body: `
        <p class="tip"><button type="button" class="btn primary sm" data-action="installApp">앱으로 설치</button></p>
        <ol>
          <li>버튼을 누르고 <b>설치</b>를 누르면 끝</li>
          <li>버튼이 안 되면: <b>크롬</b>은 오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b>(또는 <b>앱 설치</b>) → <b>설치</b><br>
            <b>삼성 인터넷</b>은 주소창의 <b>설치 아이콘</b>, 없으면 아래 <b>≡</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b></li>
          <li>이제부터는 꼭 <b>홈 화면 아이콘</b>으로 열어요</li>
        </ol>`,
      },
      {
        id: 'g-mode', title: '‘미니멀’ 모드 만들기 (흑백 + 방해 금지)', time: '3분', body: `
        <ol>
          <li><b>설정</b> → <b>모드 및 루틴</b> → 위쪽 <b>모드</b> 탭 → <b>모드 추가</b>(+)</li>
          <li>이름 ${cp('미니멀')} → 아이콘·색은 아무거나</li>
          <li><b>방해 금지</b> 켜기 → 예외로 꼭 연락받을 사람(가족)과 <b>전화</b>만 허용</li>
          <li><b>동작 추가</b>(또는 ‘다른 동작’) → <b>흑백</b>을 찾아 켜기<br>
            <span class="note">‘디스플레이’ 아래에 있거나, 위 검색창에 ‘흑백’을 넣으면 나와요</span></li>
          <li><b>완료</b>. 켜는 방법을 물으면 <b>직접 켜기</b>(수동)로 두기</li>
        </ol>
        <p class="note">모드를 끄면 흑백·방해 금지가 원래대로 돌아와요.</p>`,
      },
      {
        id: 'g-focus', title: '집중 모드로 SNS 막기', time: '2분', body: `
        <ol>
          <li><b>설정</b> → <b>디지털 웰빙 및 자녀 보호 기능</b> → <b>집중 모드</b></li>
          <li>새 집중 모드를 만들거나 있는 것(예: 공부)을 골라요</li>
          <li>앱 고르는 화면이 나와요
            <ul>
              <li><b>멈출 앱</b>을 고르라고 하면: 인스타그램, 유튜브, 틱톡, X, 스레드, 크롬, 웹툰 앱 등</li>
              <li><b>허용할 앱</b>을 고르라고 하면: 전화, 메시지, 카카오톡, 미니멀(이 앱)만</li>
            </ul></li>
        </ol>
        <p class="note">집중 모드가 켜져 있으면 막은 앱을 눌러도 ‘일시 중지됨’이 나오고 안 열려요. 알림도 조용해져요.</p>`,
      },
      {
        id: 'g-panel', title: '빠른 설정에 버튼 꺼내 두기', time: '1분', body: `
        <ol>
          <li>화면 맨 위에서 아래로 <b>두 번</b> 쓸어내려요</li>
          <li><b>연필</b>(편집) 또는 <b>⋮</b> → <b>버튼 편집</b></li>
          <li><b>모드</b>와 <b>집중 모드</b> 버튼을 길게 눌러 위쪽으로 끌어 놓고 <b>완료</b></li>
        </ol>
        <p class="note">미니멀 모드를 켜고 끌 때마다 이 두 버튼을 써요.</p>`,
      },
      {
        id: 'g-test', title: '테스트', time: '1분', body: `
        <ol>
          <li>홈에서 <b>미니멀 모드 켜기</b> → 안내대로 빠른 설정에서 <b>모드 → 미니멀</b>, <b>집중 모드</b> 켜기</li>
          <li>화면이 흑백이 되고, 막은 앱이 안 열리면 성공</li>
          <li>이 웹앱에서 <b>끄기</b> → ${secs} 관문 → 안내대로 둘 다 끄기</li>
        </ol>
        <p class="note">갤럭시는 웹앱이 흑백·집중 모드를 직접 켤 수 없어요. 그래서 켜고 끄는 건 빠른 설정에서 직접 해요. 웹앱은 미니멀 모드 시간 기록과 끄기 관문을 맡아요.</p>`,
      },
    ];
  }
  function guideSteps() {
    if (isGalaxy()) return galaxySteps();
    const s = state.settings;
    const main = esc(mainShortcut());
    const secs = secsLabel(s.gateSeconds);
    const here = esc(location.href.split('#')[0].split('?')[0]);
    // 복사 버튼이 붙은 글자
    const cp = t => `<code>${t}</code><button type="button" class="copy" data-action="copyText" data-text="${t}" aria-label="${t} 복사">복사</button>`;
    // iOS 18.7: shortcuts://create-automation은 자동화가 아니라 '새 단축어' 화면을 열어요. 자동화 탭으로 바로 가는 주소는 아직 못 찾았어요.
    const autoBtn = '<p class="tip"><button type="button" class="btn primary sm" data-action="openAutomations">자동화 화면 열기</button></p>';
    // 설정 화면은 웹앱에서 바로 못 열어서(iOS 18) 단축어 '미니멀'을 거쳐 열어요. 단축어 추가 단계 다음부터 쓸 수 있어요.
    // iOS 18.7 확인: '설정'(첫 화면), '설정:색상필터'(디스플레이 및 텍스트 크기), '설정:집중모드2'(prefs:root=DO_NOT_DISTURB → 집중 모드 화면)는 돼요.
    // '설정:집중모드'(prefs:root=FOCUS)는 첫 화면까지만 가요.
    const setBtn = (cmd, label) => `<p class="tip"><button type="button" class="btn sm" data-action="runMain" data-cmd="${cmd}">${label}</button></p>`;
    const runMain = `아래 검색창에 ${cp('단축어 실행')} → <b>단축어 실행</b> 누르기 → 파란 글씨 <b>단축어</b>를 눌러 <b>${main}</b> 고르기`;
    // iOS 27.0.1에서 확인한 순서(2026-12-03): 자동화는 '새 단축어 + 자동화(언제 실행할지)'로 만들어요.
    const autoEnd = '<b>자동화</b> 켬, <b>알리기</b> 끔 (처음부터 그렇게 되어 있으면 그대로)';
    const allowShot = shot('allow', '항상 허용 버튼', [[5, 82.5, 89.5, 8.8]]);
    const oldIos = '<p class="note">iOS 18 이하: 자동화 탭 → <b>+</b> → 같은 항목 고르기 → <b>즉시 실행</b>, 알리기 끄기 → <b>새로운 빈 자동화</b> → 단축어 실행 → 미니멀</p>';
    return [
      {
        id: 'install', title: '이 웹앱을 홈 화면에 추가', time: '1분', body: `
        <ol>
          <li><b>Safari</b>에서 이 주소를 열어요.<br><code class="wrap">${here}</code><button type="button" class="copy" data-action="copyText" data-text="${here}">복사</button></li>
          <li><b>공유 버튼</b>(네모에 위쪽 화살표)을 눌러요. 안 보이면 주소창 옆 <b>···</b> → <b>공유</b>
            ${shot('install-1', '··· 메뉴의 공유', [[27.5, 43.6, 52.5, 5]])}</li>
          <li>아래로 내려서 <b>홈 화면에 추가</b>
            ${shot('install-2', '공유 화면의 홈 화면에 추가', [[3.8, 78.6, 92.4, 6.2]])}</li>
          <li><b>웹 앱으로 열기</b>가 보이면 켜 두고, 이름 <code>미니멀</code> → <b>추가</b></li>
          <li>이제부터는 꼭 <b>홈 화면 아이콘</b>으로 열어요. Safari에서 연 것과는 기록이 따로 저장돼요.</li>
        </ol>`,
      },
      {
        id: 'shortcut', title: `단축어 ‘${main}’ 추가`, time: '30초', body: `
        ${SHORTCUT_ICLOUD
          ? `<p class="tip"><a class="btn primary sm" href="${esc(SHORTCUT_ICLOUD)}" target="_blank" rel="noopener">‘${main}’ 단축어 추가</a></p>
        <ol>
          <li>버튼을 누르면 단축어 앱이 열려요</li>
          <li>아래 <b>단축어 추가</b>를 누르면 끝
            ${shot('sc-add', '단축어 추가 버튼', [[5.6, 89.8, 88.8, 6.6]])}</li>
        </ol>
        <p class="note"><b>중요</b>: 처음 켜고 끌 때 ‘허용하겠습니까?’가 몇 번 나와요. 모두 <b>항상 허용</b>을 눌러 주세요. ‘한 번 허용’을 누르면 다음에 또 물어봐요.</p>
        ${allowShot}
        <p class="note">단축어 앱에 이름이 같은 ‘${main}’ 단축어가 이미 있으면 먼저 지워 주세요.</p>`
          : '<p class="note">추가 버튼을 준비하고 있어요. 조금만 기다려 주세요.</p>'}
        <p class="note">켜기·끄기·흑백·앱 열기를 이 단축어 하나가 다 해요.</p>`,
      },
      {
        id: 'focus', title: '집중 모드 ‘독서’ 준비', time: '2분', body: `
        ${setBtn('설정:집중모드2', '집중 모드 화면 열기')}
        <ol>
          <li>목록에서 <b>독서</b>를 눌러요. 독서가 없으면 오른쪽 위 <b>+</b> → <b>독서</b>
            ${shot('focus-1', '집중 모드 목록의 독서와 + 버튼', [[3.8, 21.4, 92.4, 6.6], [83.8, 6.6, 12.8, 5.8]])}</li>
          <li><b>사람</b>: 가족처럼 꼭 연락받아야 하는 사람 추가<br>
            <b>앱</b>: <b>메시지, 카카오톡</b>처럼 꼭 필요한 앱만 추가
            ${shot('focus-2', '독서 집중 모드의 사람과 앱', [[3.8, 39.8, 92.4, 13.4]])}</li>
        </ol>
        <p class="note">미니멀 모드는 아이폰에 원래 있는 ‘독서’ 집중 모드를 써요. 그래서 따로 만들 필요가 없어요.</p>`,
      },
      {
        id: 'aBlock', title: '자동화 ① SNS 열면 홈으로 튕기기', time: '2분', body: `
        ${autoBtn}
        <ol>
          <li>위 버튼을 누르면 <b>자동화</b> 화면이 열려요 → 아래 <b>+</b>
            ${shot('auto-1', '자동화 화면 아래 + 버튼', [[41.2, 87.2, 17.3, 8.6]])}</li>
          <li>아래쪽 파란 <b>자동화</b> 버튼
            ${shot('auto-2', '새로운 단축어 화면의 자동화 버튼', [[6.2, 56.3, 24, 5.4]])}</li>
          <li>목록을 내려서 <b>앱</b>
            ${shot('auto-3', '언제 실행할지 목록의 앱', [[4.4, 27.3, 91.2, 7.8]])}</li>
          <li>흐린 파란 글씨 <b>앱</b>을 누르고, 검색으로 막을 앱을 찾아 누르기. 더 넣으려면 <b>+</b><br>
            <span class="note">인스타그램, 유튜브, 틱톡, X, 스레드, 크롬, 네이버, 웹툰 앱 등. 유튜브 뮤직으로 음악을 듣는다면 <b>YouTube Music</b>은 넣지 마세요.</span><br>
            <b>열릴 때</b> 그대로 · ${autoEnd}
            ${shot('auto-4', '흐린 앱 글씨', [[16, 20.9, 9.2, 4.6]])}</li>
          <li>${runMain}</li>
          <li>맨 위 이름을 ${cp('미니멀 튕기기')}(으)로 바꾸고 <b>‹</b> 로 나오기. 이렇게 되면 끝이에요.
            ${shot('auto-5', '완성된 자동화', [[29.6, 7.4, 39.6, 4.2], [3.8, 27.5, 92.4, 7.2]])}</li>
        </ol>
        ${oldIos}
        <p class="note">미니멀 모드일 때만 홈으로 튕기고, 평소에는 아무 일도 없어요. Safari는 넣지 마세요(이 웹앱까지 튕길 수 있어요).</p>`,
      },
      {
        id: 'aOff', title: '자동화 ② 몰래 끄면 다시 켜기 (선택)', time: '1분', body: `
        ${autoBtn}
        <ol>
          <li>위 버튼을 누르면 <b>자동화</b> 화면이 열려요 → 아래 <b>+</b>
            ${shot('auto-1', '자동화 화면 아래 + 버튼', [[41.2, 87.2, 17.3, 8.6]])}</li>
          <li>아래쪽 파란 <b>자동화</b> 버튼
            ${shot('auto-2', '새로운 단축어 화면의 자동화 버튼', [[6.2, 56.3, 24, 5.4]])}</li>
          <li>목록을 끝까지 내려서 <b>집중 모드</b>의 <b>독서</b> → 다음 화면에서 <b>끌 때</b>
            ${shot('auto-focus', '집중 모드의 독서', [[4.6, 45.6, 90.8, 7.8]])}</li>
          <li>${autoEnd}</li>
          <li>${runMain}</li>
          <li>맨 위 이름을 ${cp('미니멀 지키기')}(으)로 바꾸고 <b>‹</b> 로 나오기</li>
        </ol>
        ${oldIos}
        <p class="note">제어 센터에서 몰래 꺼도 다시 켜져요. 끄는 길은 이 웹앱의 ${secs} 관문뿐이에요.</p>
        <p class="note">비상 탈출: 단축어 앱 → 자동화에서 이 자동화를 끄면 돼요.</p>
        <p class="note">자동화 화면 열기 버튼이 안 되면: 단축어 앱 → 왼쪽 위 <b>‹</b>를 눌러 <b>보관함</b>으로 → <b>자동화</b></p>
        ${shot('sc-home', '보관함의 자동화', [[3.8, 57.2, 92.4, 8.6]])}`,
      },
      {
        id: 'page', title: '미니멀 전용 홈 화면 (선택)', time: '3분', body: `
        <ol>
          <li>홈 화면 빈 곳을 길게 눌러 편집 모드로 들어가요</li>
          <li><b>미니멀</b> 아이콘을 마지막 페이지 오른쪽 끝으로 끌어서 <b>새 페이지</b>를 만들어요</li>
          <li>${setBtn('설정:집중모드2', '집중 모드 화면 열기')}<b>독서</b> → <b>화면 사용자화</b>에서 오른쪽(홈 화면) 아래 <b>편집</b> → 방금 만든 페이지만 선택
            ${shot('focus-2', '화면 사용자화의 홈 화면 편집', [[52, 85.8, 22.6, 6.4]])}</li>
        </ol>`,
      },
      {
        id: 'lock', title: '사용법 유도 준비 (이 웹앱 밖으로 못 나가게)', time: '2분', body: `
        <p>집중 모드는 SNS만 막아요. <b>사용법 유도</b>를 켜 두면 암호를 넣기 전까지 이 웹앱 밖으로 아예 못 나가요. 공부할 때, 폰을 손에서 놓기 힘들 때 써요.</p>
        ${gaSetupHtml()}
        <h4>쓸 때</h4>
        ${gaUseHtml()}
`,
      },
      {
        id: 'test', title: '테스트', time: '1분', body: `
        <ol>
          <li>홈에서 <b>미니멀 모드 켜기</b> → 단축어 앱이 잠깐 열렸다가 <b>흑백 + 홈 화면</b>이 되면 성공</li>
          <li>막은 앱을 열어 보기 → 바로 홈으로 튕기면 성공</li>
          <li>이 웹앱에서 <b>끄기</b> → ${secs} 관문 → 컬러로 돌아오면 성공</li>
        </ol>
        <p class="note"><b>음악</b>은 기본으로 애플 뮤직이 열려요. 유튜브 뮤직이나 스포티파이를 쓰면 이 앱의 <b>설정 → 음악 앱</b>에서 바꿔요.</p>
        <p class="note">흑백이 아니라 다른 색으로 바뀌면: 아래 버튼 → <b>색상 필터</b> → <b>흑백</b> 고르기</p>
        ${setBtn('설정:색상필터', '색상 필터 화면 열기')}
        <p class="note">‘허용하겠습니까?’가 나오면 모두 <b>항상 허용</b>을 눌러 주세요.</p>
        ${allowShot}
        <p class="note">버튼을 눌렀는데 엉뚱한 설정 화면이 나오면, 설정 앱을 완전히 닫고 다시 눌러 주세요.</p>`,
      },
    ];
  }

  /* ---------- 화면: 연결 테스트 (설정 바로 가기 주소가 이 아이폰에서 되는지 확인) ---------- */
  // iOS 18.7 결과: 웹앱에서 App-prefs:/prefs: 주소는 '유효하지 않음'으로 막혀요. shortcuts://create-automation은 '새 단축어' 화면이 열려요(자동화 아님).
  // 그래서 설정 화면은 단축어 '미니멀'을 거쳐 열어 봐요(run: 단축어에 보내는 명령).
  const TEST_ITEMS = [
    { id: 'add', group: '1. 단축어 추가', label: '‘미니멀’ 단축어 추가', expect: '단축어 앱의 단축어 추가 화면', url: () => SHORTCUT_ICLOUD },
    { id: 'on', group: '2. 단축어', label: '미니멀 켜기', expect: '독서 집중 모드 + 흑백 + 홈 화면', run: '켜기' },
    { id: 'off', group: '2. 단축어', label: '미니멀 끄기', expect: '집중 모드 꺼짐 + 컬러', run: '끄기' },
    { id: 'phone', group: '2. 단축어', label: '전화 열기', expect: '전화 앱', run: '전화' },
    { id: 'ypt', group: '2. 단축어', label: '열품타 열기', expect: '열품타 앱', run: '열품타' },
    { id: 'set', group: '3. 단축어로 설정 열기', label: '설정 첫 화면', expect: '설정 앱', run: '설정' },
    { id: 'cf1', group: '3. 단축어로 설정 열기', label: '색상 필터', expect: '디스플레이 및 텍스트 크기 화면', run: '설정:색상필터' },
    { id: 'cf2', group: '3. 단축어로 설정 열기', label: '색상 필터 (다른 방식)', expect: '디스플레이 및 텍스트 크기 화면', run: '설정:색상필터2' },
    { id: 'ax', group: '3. 단축어로 설정 열기', label: '손쉬운 사용', expect: '손쉬운 사용 화면', run: '설정:손쉬운사용' },
    { id: 'ga', group: '3. 단축어로 설정 열기', label: '사용법 유도 (단축어 새 버전부터)', expect: '사용법 유도 화면', run: '설정:사용법유도' },
    { id: 'fo1', group: '3. 단축어로 설정 열기', label: '집중 모드', expect: '집중 모드 화면', run: '설정:집중모드' },
    { id: 'fo2', group: '3. 단축어로 설정 열기', label: '집중 모드 (예전 이름)', expect: '집중 모드 화면', run: '설정:집중모드2' },
    { id: 'ytm', group: '5. 음악 앱', label: '유튜브 뮤직 열기', expect: '유튜브 뮤직 앱 (설치돼 있을 때)', url: () => 'youtubemusic://' },
    { id: 'spot', group: '5. 음악 앱', label: '스포티파이 열기', expect: '스포티파이 앱 (설치돼 있을 때)', url: () => 'spotify://' },
    { id: 'au1', group: '4. 단축어 앱 바로 가기', label: '자동화 탭 (후보 1)', expect: '단축어 앱의 자동화 탭', url: () => 'shortcuts://automations' },
    { id: 'au2', group: '4. 단축어 앱 바로 가기', label: '자동화 탭 (후보 2)', expect: '단축어 앱의 자동화 탭', url: () => 'shortcuts://automation' },
    { id: 'sc1', group: '4. 단축어 앱 바로 가기', label: '미니멀 단축어 보기', expect: '미니멀 단축어 편집 화면', url: () => 'shortcuts://open-shortcut?name=' + encodeURIComponent(mainShortcut()) },
  ];
  function iosVersion() { const m = navigator.userAgent.match(/OS (\d+)[_.](\d+)/); return m ? `${m[1]}.${m[2]}` : '알 수 없음'; }
  function testSummary() {
    const r = state.linkTest2 || {};
    return [`iOS ${iosVersion()} · ${isStandalone() ? '홈 화면 앱' : 'Safari'}`,
      ...TEST_ITEMS.map(t => `${t.label}: ${r[t.id] === 'ok' ? '됨' : r[t.id] === 'no' ? '안 됨' : '안 해 봄'}`)].join('\n');
  }
  function viewTest() {
    const r = state.linkTest2 || {};
    let group = '';
    return `
    <section class="view guide">
      <div class="topbar"><button class="back" data-action="settings">‹ 설정</button></div>
      <h1 class="title">연결 테스트</h1>
      <p class="lead">위에서부터 차례로 눌러 보고, 돌아와서 <b>됨</b> 또는 <b>안 됨</b>을 눌러 주세요. 다 했으면 맨 아래 <b>결과 복사</b>.</p>
      ${TEST_ITEMS.map(t => {
        const head = t.group !== group ? `<h2 class="test-group">${(group = t.group)}</h2>` : '';
        return `${head}
        <div class="test-row">
          <button class="btn sm" data-action="testOpen" data-id="${t.id}">${t.label}</button>
          <p class="note">기대: ${t.expect}</p>
          <div class="seg" role="group" aria-label="${t.label} 결과">
            <button data-action="testMark" data-id="${t.id}" data-v="ok" aria-pressed="${r[t.id] === 'ok'}">됨</button>
            <button data-action="testMark" data-id="${t.id}" data-v="no" aria-pressed="${r[t.id] === 'no'}">안 됨</button>
          </div>
        </div>`;
      }).join('')}
      <button class="btn primary sm" data-action="testCopy">결과 복사</button>
      <p class="note">미니멀 켜기를 눌러 봤다면 <b>미니멀 끄기</b>도 꼭 눌러서 원래대로 돌려 주세요.</p>
    </section>`;
  }

  function viewGuide() {
    const steps = guideSteps();
    const done = steps.filter(st => state.guideDone[st.id]).length;
    const resumeId = state.guideResume && state.guideResume.step;
    const firstOpen = steps.find(st => st.id === resumeId) || steps.find(st => !state.guideDone[st.id]);
    return `
    <section class="view guide">
      <div class="topbar">
        <button class="back" data-action="home">‹ 홈</button>
        <span class="progress-text" data-bind="guideProgress">${done} / ${steps.length}</span>
      </div>
      <h1 class="title">설정 가이드</h1>
      <p class="lead">한 번만 해 두면 돼요. 5분 정도 걸려요. 끝낸 단계는 왼쪽 동그라미를 눌러 체크하세요.</p>
      <p class="note">${isGalaxy()
        ? '갤럭시 가이드는 인터넷 자료로 만들었고, 아직 실제 갤럭시에서 확인하지 못했어요. One UI 버전마다 메뉴 이름이 다를 수 있으니, 안 보이면 설정 맨 위 <b>검색</b>에 이름을 넣어 찾아 주세요. 다른 점이 있으면 알려 주세요.'
        : 'iOS 17 이상 기준이에요. iOS 버전에 따라 메뉴 이름이 조금 다를 수 있으니, 비슷한 이름을 찾거나 검색창을 써 보세요.'}</p>
      <div class="steps">
        ${steps.map((st, i) => `
        <details class="step${state.guideDone[st.id] ? ' done' : ''}"${firstOpen && firstOpen.id === st.id ? ' open' : ''}>
          <summary>
            <button class="check" data-action="toggleStep" data-id="${st.id}" aria-label="${i + 1}단계 완료 표시">${state.guideDone[st.id] ? '✓' : i + 1}</button>
            <span class="step-title">${st.title}</span>
            <span class="step-time">${st.time}</span>
          </summary>
          <div class="step-body">${st.body}</div>
        </details>`).join('')}
      </div>
      <p class="note center">다 했으면 홈에서 <b>미니멀 모드 켜기</b>를 눌러 보세요.</p>
    </section>`;
  }

  /* ---------- 공통 UI ---------- */
  function setText(name, text) {
    const el = q(`[data-bind="${name}"]`);
    if (el && el.textContent !== text) el.textContent = text;
  }
  function setHTML(name, html) {
    const el = q(`[data-bind="${name}"]`);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }

  let toastTimer = null;
  function toast(msg) {
    let el = q('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function modal(html) {
    closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'backdrop';
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(); });
    document.body.appendChild(wrap);
    return wrap;
  }
  function closeModal() { const m = q('.backdrop'); if (m) m.remove(); }

  let pendingConfirm = null;
  function confirmModal(text, okLabel, onOk) {
    pendingConfirm = onOk;
    modal(`
      <p class="modal-text">${esc(text)}</p>
      <div class="row-btns">
        <button class="btn primary sm" data-action="confirmOk">${esc(okLabel)}</button>
        <button class="btn ghost sm" data-action="closeModal">취소</button>
      </div>`);
  }

  /* ---------- 보호자 비밀번호 ---------- */
  // 비밀번호는 PBKDF2(SHA-256)로 바꾼 값만 저장해요. 원래 비밀번호는 어디에도 남지 않아요.
  const PIN_ITER = 150000;
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  async function hashPin(pin, saltB64, iter) {
    const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
    return b64(bits);
  }
  async function makePin(pin) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, iter: PIN_ITER, hash: await hashPin(pin, salt, PIN_ITER) };
  }
  const pinLockedFor = () => Math.max(0, (state.pinFail.until || 0) - Date.now());
  // 맞으면 true. 5번 틀리면 1분 동안 잠가요.
  async function verifyPin(pin) {
    const p = state.settings.pin;
    if (!p) return true;
    const wait = pinLockedFor();
    if (wait) { toast(`여러 번 틀려서 잠겼어요. ${Math.ceil(wait / 1000)}초 뒤에 다시 해 주세요`); return false; }
    let ok = false;
    try { ok = (await hashPin(String(pin || ''), p.salt, p.iter || PIN_ITER)) === p.hash; } catch (e) { ok = false; }
    if (ok) { state.pinFail = { n: 0, until: 0 }; save(); return true; }
    const n = (state.pinFail.n || 0) + 1;
    state.pinFail = n >= 5 ? { n: 0, until: Date.now() + 60000 } : { n, until: 0 };
    save();
    toast(n >= 5 ? '5번 틀려서 1분 동안 잠겼어요' : `비밀번호가 달라요 (${n}/5)`);
    return false;
  }
  const pinOk = /^\d{4,12}$/;
  const canHash = () => !!(window.crypto && crypto.subtle);

  // 보호자 확인이 필요한 일: 비밀번호를 물어보고 맞으면 then()을 실행해요.
  let pinThen = null;
  function requirePin(text, then) {
    if (!pinOn()) { then(); return; }
    pinThen = then;
    modal(`
      <h3>보호자 확인</h3>
      <p class="modal-text">${esc(text)}</p>
      <input id="pin-check" class="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="보호자 비밀번호" aria-label="보호자 비밀번호">
      <div class="row-btns">
        <button class="btn primary sm" data-action="pinCheckOk">확인</button>
        <button class="btn ghost sm" data-action="closeModal">취소</button>
      </div>`);
  }
  function setPinModal() {
    if (!canHash()) { toast('이 브라우저에서는 비밀번호 기능을 쓸 수 없어요'); return; }
    modal(`
      <h3>보호자 비밀번호 정하기</h3>
      <p class="note">보호자가 직접 입력해 주세요. 숫자 4~12자리예요. 잊어버리면 되찾을 수 없어요.</p>
      <input id="pin-new" class="pin-input" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" placeholder="새 비밀번호" aria-label="새 비밀번호">
      <input id="pin-new2" class="pin-input" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" placeholder="한 번 더" aria-label="새 비밀번호 확인">
      <div class="row-btns">
        <button class="btn primary sm" data-action="pinSave">저장</button>
        <button class="btn ghost sm" data-action="closeModal">취소</button>
      </div>`);
  }

  /* ---------- 열품타 시간 입력 ---------- */
  let ypKey = null;
  // 사용법 유도(Guided Access): 한 앱 밖으로 못 나가게 하는 iOS 기능. 웹앱이 직접 켤 수는 없어서 방법만 안내해요.
  // 설정 가이드(guideSteps의 'lock')와 공부 타이머 화면(guidedAccessModal)에서 같이 써요.
  // 2026-12 기준 실제 아이폰에서 메뉴 이름 확인 전이에요. 확인하면 사진(shot)을 넣고 '확인 전' 문구를 지워요.
  const gaCp = t => `<code>${t}</code><button type="button" class="copy" data-action="copyText" data-text="${t}" aria-label="${t} 복사">복사</button>`;
  // 2026-12-04 iOS 27.0.1에서 확인: 손쉬운 사용 맨 아래 '일반'에 사용법 유도가 있고, 그 안에
  // 사용법 유도 · 암호 설정 · 시간 제한(알림 설정) · 손쉬운 사용 단축키 · 디스플레이 자동 잠금이 있어요.
  // '손쉬운 사용 화면 열기'(설정:손쉬운사용) 버튼은 돼요. 사용법 유도 화면으로 바로 가는 명령은 단축어에 아직 없어요(Mac에서 추가할 일).
  function gaSetupHtml() {
    return `
      <ol class="steps">
        <li>아래 버튼 → <b>손쉬운 사용</b> 화면이 열리면 맨 아래 <b>일반</b>까지 내려서 <b>사용법 유도</b>
          <p class="tip"><button type="button" class="btn sm" data-action="runMain" data-cmd="설정:손쉬운사용">손쉬운 사용 화면 열기</button></p>
          버튼이 안 되면 설정 위쪽 검색창에 ${gaCp('사용법 유도')}
          ${shot('ga-1', '손쉬운 사용의 사용법 유도', [[4, 54.2, 92, 6.2]])}</li>
        <li><b>사용법 유도</b> 켜기</li>
        <li><b>암호 설정</b> → <b>사용법 유도 암호 설정</b><br>부모님이 정하면 더 단단해요. 혼자 쓰면 기억하기 쉬운 숫자로. 그 화면에 <b>Face ID</b>가 있으면 꺼 두면 바로 안 풀려요.</li>
        <li><b>손쉬운 사용 단축키</b>가 켜져 있는지 확인
          ${shot('ga-2', '사용법 유도 설정 화면', [[4, 15.4, 92, 6.4], [4, 31, 92, 6.2], [4, 51.8, 92, 6.2]])}</li>
      </ol>`;
  }
  // 2026-12-04 iOS 27.0.1 확인(사용자가 다른 기기로 찍은 사진): 시작하면 '사용법 유도가 시작되었습니다' 안내가 떠요.
  // 켜진 동안 측면 버튼 3번 → 암호 → 왼쪽 위 '종료', 오른쪽 위 '재개', 아래 '세션 설정'. 이 화면은 캡처가 안 돼요.
  function gaUseHtml() {
    return `
      <ol class="steps">
        <li>이 웹앱 화면에서 <b>측면 버튼을 빠르게 3번</b> → 오른쪽 위 <b>시작</b><br>‘사용법 유도가 시작되었습니다’가 뜨면 잠긴 거예요.</li>
        <li>풀 때: 측면 버튼 3번 → 암호 → 왼쪽 위 <b>종료</b><br>잠깐 확인만 했으면 오른쪽 위 <b>재개</b>로 다시 잠가요.
          ${shot('ga-3', '사용법 유도 종료 화면', [[2.5, 2.2, 16, 5], [68.3, 90.7, 24.6, 6.1]])}</li>
        <li>50분처럼 시간을 정해 두고 싶으면 같은 화면 아래 <b>세션 설정</b>에서 시간 제한을 골라요.</li>
      </ol>
      <p class="note"><b>묶어 둔 동안에는 전화·카톡·문자 알림도 오지 않아요</b>(iOS 27 확인). 그래서 <b>세션 설정 → 시간 제한</b>으로 50분처럼 정해 두고, 끝나면 연락을 확인한 뒤 다시 시작하는 걸 추천해요. 공부 타이머의 ‘공부하는 동안 화면 켜 두기’를 같이 켜 두면 화면이 꺼지지 않아요. 이 화면은 아이폰이 캡처를 막아서 사진은 다른 기기로 찍었어요.</p>`;
  }
  function guidedAccessModal() {
    modal(`
      <h3>이 화면에 폰 묶어 두기</h3>
      <p class="note">아이폰의 <b>사용법 유도</b> 기능을 써요. 켜 두면 암호를 넣기 전까지 이 웹앱 밖으로 못 나가요. 홈 화면, 알림, 다른 앱이 다 막혀요.</p>
      <h4>쓰는 법</h4>
      ${gaUseHtml()}
      <h4>아직 준비 안 했다면 (처음 한 번)</h4>
      ${gaSetupHtml()}
      <div class="row-btns">
        <button class="btn primary sm" data-action="closeModal">알겠어요</button>
      </div>`);
  }

  function ypModal(k) {
    ypKey = k;
    const today = dayKey(), yday = dayKey(startOfDay() - DAY / 2);
    const cur = +state.ypLog[k] || 0;
    modal(`
      <h3>열품타 공부 시간</h3>
      <div class="seg small" role="group" aria-label="날짜">
        <button data-action="ypDay" data-k="${today}" aria-pressed="${k === today}">오늘</button>
        <button data-action="ypDay" data-k="${yday}" aria-pressed="${k === yday}">어제</button>
      </div>
      <div class="two">
        <label class="field col"><span>시간</span><input id="yp-h" type="number" inputmode="numeric" min="0" max="24" value="${cur ? Math.floor(cur / 60) : ''}" placeholder="0"></label>
        <label class="field col"><span>분</span><input id="yp-m" type="number" inputmode="numeric" min="0" max="59" value="${cur ? cur % 60 : ''}" placeholder="0"></label>
      </div>
      <p class="note">열품타 앱에 나온 그날 총 공부 시간을 적어요. 같은 공부를 이 앱 타이머로도 쟀다면 한 곳 시간만 넣어 주세요(두 번 더해져요).</p>
      <div class="row-btns">
        <button class="btn primary sm" data-action="ypSave">저장</button>
        ${cur ? '<button class="btn sm danger" data-action="ypClear">지우기</button>' : ''}
        <button class="btn ghost sm" data-action="closeModal">취소</button>
      </div>`);
  }

  /* ---------- 모드 켜기/끄기 ---------- */
  function runShortcut(name, text) {
    if (!name) return;
    // 화면이 먼저 바뀐 다음 단축어 앱으로 넘어가게 살짝 기다려요.
    setTimeout(() => { window.location.href = shortcutUrl(name, text); }, 150);
  }

  function startMode() {
    if (!state.mode.on) state.mode = { on: true, since: Date.now() };
    save();
    render();
    if (isGalaxy()) { galaxyPanelModal(true); return; }
    runShortcut(mainShortcut(), '켜기');
  }

  // 갤럭시: 웹앱이 직접 못 켜서 빠른 설정에서 켜고 끄도록 안내해요.
  function galaxyPanelModal(on) {
    const verb = on ? '켜' : '꺼';
    modal(`
      <h3>빠른 설정에서 ${verb} 주세요</h3>
      <ol class="modal-text">
        <li>화면 맨 위에서 아래로 <b>두 번</b> 쓸어내려요</li>
        <li><b>모드</b> → <b>미니멀</b> ${on ? '켜기' : '끄기'} (흑백·방해 금지)</li>
        <li><b>집중 모드</b> ${on ? '켜기' : '끄기'} (SNS 막기)</li>
      </ol>
      <button class="btn primary" data-action="closeModal">확인</button>`);
  }

  function endMode(reason) {
    const now = Date.now();
    if (state.mode.on && state.mode.since) state.modeLog.push({ s: state.mode.since, e: now });
    state.mode = { on: false, since: null };
    state.lastOff = { at: now, reason };
    bump('unlocked');
    save();
    go('home');
    if (isGalaxy()) { galaxyPanelModal(false); return; }
    runShortcut(mainShortcut(), '끄기');
  }

  function openApp(a) {
    if (a.kind === 'builtin') { if (a.value === 'timer') go('timer'); return; }
    if (a.kind === 'shortcut' && !isIphone()) { toast('‘단축어로 열기’는 아이폰에서만 돼요. 설정에서 여는 방법을 바꿔 주세요'); return; }
    const url = appUrl(a);
    if (!url) { toast('여는 주소가 비어 있어요. 설정에서 확인해 주세요'); return; }
    window.location.href = url;
  }
  const findApp = id => state.settings.apps.find(a => a.id === id);

  /* ---------- 버튼 동작 ---------- */
  const ACTIONS = {
    open(el) { const a = findApp(el.dataset.id); if (a) openApp(a); },
    nextQuote() {
      const k = dayKey();
      state.quoteShift = { day: k, n: (state.quoteShift.day === k ? state.quoteShift.n : 0) + 1 };
      save();
      const btn = q('.quote');
      if (btn) btn.textContent = todaysQuote();
    },
    modeOn() {
      if (state.setupAck || state.guideDone.sOn) { startMode(); return; }
      modal(`
        <h3>켜기 전에 확인</h3>
        <p class="modal-text">${isGalaxy() ? '갤럭시 설정 가이드(미니멀 모드·집중 모드 만들기)를 먼저 해야 켤 수 있어요.' : `이 버튼은 단축어 앱의 <b>‘${esc(mainShortcut())}’</b> 단축어를 실행해요. 설정 가이드를 아직 안 했다면 눌러도 아무 변화가 없어요.`}</p>
        <button class="btn primary" data-action="openGuide">설정 가이드 보기</button>
        <button class="btn" data-action="ackAndOn">이미 했어요, 켜기</button>`);
    },
    async installApp() {
      if (installPrompt) {
        installPrompt.prompt();
        try { await installPrompt.userChoice; } catch (e) { /* 무시 */ }
        installPrompt = null;
        return;
      }
      toast(isStandalone() ? '이미 앱으로 열려 있어요' : '브라우저 메뉴(⋮ 또는 ≡)에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 눌러 주세요');
    },
    ackAndOn() { state.setupAck = true; closeModal(); startMode(); },
    modeOff() { go('gate'); },
    gateReason(el) {
      if (!gate) return;
      gate.reason = el.dataset.id;
      qa('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.id === gate.reason)));
      setText('nudge', nudgeText());
      gateTick(Date.now());
    },
    gateCancel() {
      gate = null;
      const n = bump('resisted');
      go('home');
      toast(`잘 참았어요. 오늘 ${n}번째!`);
    },
    gateConfirm() {
      if (!gateReady()) return;
      const reason = gate.reason;
      gate = null;
      endMode(reason);
    },
    async gatePinConfirm() {
      if (!gate) return;
      if (!gate.reason) { toast('이유를 하나 골라 주세요'); return; }
      const input = q('#pin-gate');
      const ok = await verifyPin(input ? input.value : '');
      if (!ok) { if (input) { input.value = ''; input.focus(); } return; }
      const reason = gate.reason;
      gate = null;
      endMode(reason);
    },
    async pinCheckOk() {
      const input = q('#pin-check');
      if (!(await verifyPin(input ? input.value : ''))) { if (input) { input.value = ''; input.focus(); } return; }
      const fn = pinThen; pinThen = null;
      closeModal();
      if (fn) fn();
    },
    async pinSave() {
      const a = q('#pin-new').value, b = q('#pin-new2').value;
      if (!pinOk.test(a)) { toast('숫자 4~12자리로 정해 주세요'); return; }
      if (a !== b) { toast('두 번 입력한 비밀번호가 달라요'); return; }
      try { state.settings.pin = await makePin(a); } catch (e) { toast('비밀번호를 저장하지 못했어요'); return; }
      state.settings.gateMode = 'pin';
      state.pinFail = { n: 0, until: 0 };
      save();
      closeModal();
      render();
      toast('보호자 비밀번호를 걸었어요');
    },
    gateModeSet(el) {
      const v = el.dataset.v;
      if (v === 'pin') { if (!pinOn()) setPinModal(); return; }
      if (!pinOn()) return;
      requirePin('비밀번호를 끄고 ‘기다리기’로 바꾸려면 보호자 비밀번호가 필요해요.', () => {
        state.settings.pin = null;
        state.settings.gateMode = 'wait';
        save();
        render();
        toast('기다리기로 바꿨어요');
      });
    },
    pinChange() { requirePin('비밀번호를 바꾸려면 지금 비밀번호가 필요해요.', setPinModal); },
    deviceOther() {
      state.settings.device = 'other';
      state.onboarded = true;
      save();
      render();
      toast('가벼운 모드로 쓸게요. 설정에서 언제든 바꿀 수 있어요');
    },
    deviceIphone() { state.settings.device = 'iphone'; save(); render(); },
    deviceSet(el) {
      const v = ['iphone', 'galaxy', 'other'].includes(el.dataset.v) ? el.dataset.v : 'iphone';
      if (v !== state.settings.device && state.mode.on) { toast('미니멀 모드를 먼저 꺼 주세요'); return; }
      state.settings.device = v;
      save();
      render();
    },
    ypEdit() { ypModal(dayKey()); },
    guidedAccess() { guidedAccessModal(); },
    calMove(el) {
      const cur = monthStart(), m0 = calMonth ?? cur, d = new Date(m0);
      const next = new Date(d.getFullYear(), d.getMonth() + (+el.dataset.d), 1).getTime();
      calMonth = next >= cur ? null : next;
      render();
    },
    calDay(el) {
      const a = +el.dataset.a, x = dayStudy(a), d = new Date(a);
      const v = x.t + x.yp;
      toast(`${d.getMonth() + 1}월 ${d.getDate()}일 · ${v ? fmtDur(v) : '기록 없음'}${x.yp && x.t ? ` (타이머 ${fmtDur(x.t)} · 열품타 ${fmtDur(x.yp)})` : x.yp ? ' (열품타)' : ''}`);
    },
    ypDay(el) { ypModal(el.dataset.k); },
    ypSave() {
      const h = Math.floor(+q('#yp-h').value || 0), m = Math.floor(+q('#yp-m').value || 0);
      if (h < 0 || m < 0 || m > 59 || h > 24) { toast('시간을 다시 확인해 주세요'); return; }
      const total = h * 60 + m;
      if (total > 24 * 60) { toast('하루는 24시간까지만 넣을 수 있어요'); return; }
      if (total) state.ypLog[ypKey] = total; else delete state.ypLog[ypKey];
      save();
      closeModal();
      render();
      toast(total ? `열품타 ${fmtDur(total * MIN)} 저장했어요` : '지웠어요');
    },
    ypClear() { delete state.ypLog[ypKey]; save(); closeModal(); render(); toast('지웠어요'); },
    home() { go('home'); },
    settings() { go('settings'); },
    openGuide() { state.onboarded = true; state.guideStarted = true; save(); go('guide'); },
    dismissOnboard() { state.onboarded = true; save(); render(); },
    closeModal() { closeModal(); },
    confirmOk() { const fn = pendingConfirm; pendingConfirm = null; closeModal(); if (fn) fn(); },

    timerStart() {
      unlockAudio();
      const t = state.timer, now = Date.now();
      t.running = true;
      t.runStart = now;
      if (t.kind === 'pomodoro') t.phaseEnd = now + (t.remaining ?? timerFull());
      save();
      render();
    },
    timerPause() { pauseTimer(); render(); },
    timerReset() {
      pauseTimer();
      Object.assign(state.timer, { elapsed: 0, phase: 'work', remaining: null, count: 0, phaseEnd: null });
      save();
      render();
    },
    pomoSkip() {
      Object.assign(state.timer, { phase: 'work', remaining: null, running: false, runStart: null, phaseEnd: null });
      save();
      render();
    },
    pomoSet(el) {
      if (state.timer.running) return;
      state.settings.pomoWork = +el.dataset.w;
      state.settings.pomoBreak = +el.dataset.b;
      state.timer.remaining = null;
      save();
      render();
    },
    timerKind(el) {
      if (state.timer.running) return;
      state.timer.kind = el.dataset.kind;
      save();
      render();
    },

    musicSet(el) {
      const m = MUSIC_APPS.find(x => x.id === el.dataset.v);
      if (!m) return;
      const a = musicApp();
      if (a) { a.kind = m.kind; a.value = m.value; a.name = '음악'; }
      else state.settings.apps.push({ id: uid(), name: '음악', kind: m.kind, value: m.value });
      save(); render(); toast(`음악을 누르면 ${m.label}${m.josa} 열려요`);
    },
    editApp(el) { const a = findApp(el.dataset.id); if (a) openAppEditor(a, false); },
    addApp() {
      modal(`
        <h3>앱 추가</h3>
        <div class="preset-grid">
          ${PRESETS.map((p, i) => `<button class="preset" data-action="addPreset" data-i="${i}">${esc(p.name)}</button>`).join('')}
        </div>
        <button class="btn sm" data-action="addCustom">직접 추가 (다른 앱 · 연락처 · 웹사이트)</button>
        <button class="btn ghost sm" data-action="closeModal">닫기</button>`);
    },
    addPreset(el) {
      const p = PRESETS[+el.dataset.i];
      if (!p) return;
      state.settings.apps.push({ id: uid(), name: p.name, kind: p.kind, value: p.value });
      save();
      closeModal();
      render();
      toast(`‘${p.name}’ 추가했어요`);
    },
    addCustom() { closeModal(); openAppEditor(null, true); },
    // 앱 저장 → 단축어 이름 복사 → 새 단축어 화면.
    // iOS 27.0.1 확인: shortcuts://create-automation이 '새로운 단축어' 편집 화면을 열어요(이름과 달리 자동화가 아님).
    async saveAndMakeShortcut() {
      const name = q('#ed-name').value.trim();
      if (!name) { toast('먼저 이름을 적어 주세요'); return; }
      const sc = q('#ed-value').value.trim() || name;
      try { await navigator.clipboard.writeText(sc); } catch (e) { /* 복사가 안 돼도 계속 */ }
      ACTIONS.saveApp();
      if (editing) return; // 저장 실패
      window.location.href = 'shortcuts://create-automation';
    },
    saveApp() {
      if (!editing) return;
      const name = q('#ed-name').value.trim();
      if (!name) { toast('이름을 적어 주세요'); return; }
      const kind = editing.kind === 'builtin' ? 'builtin' : q('#ed-kind').value;
      let value = editing.kind === 'builtin' ? editing.value : q('#ed-value').value.trim();
      if (kind === 'shortcut' && !value) value = name;
      if (['url', 'tel', 'web'].includes(kind) && !value) { toast('값을 적어 주세요'); return; }
      if (kind === 'url' && !appUrl({ kind, value })) { toast('쓸 수 없는 주소예요'); return; }
      const item = { id: editing.id, name, kind, value };
      const apps = state.settings.apps;
      const i = apps.findIndex(x => x.id === item.id);
      if (i >= 0) apps[i] = item; else apps.push(item);
      editing = null;
      save();
      closeModal();
      render();
    },
    moveApp(el) {
      const apps = state.settings.apps;
      const i = apps.findIndex(a => a.id === el.dataset.id);
      const j = i + Number(el.dataset.dir);
      if (i < 0 || j < 0 || j >= apps.length) return;
      [apps[i], apps[j]] = [apps[j], apps[i]];
      save();
      render();
    },
    deleteApp(el) {
      const a = findApp(el.dataset.id);
      if (!a) return;
      confirmModal(`‘${a.name}’을(를) 목록에서 뺄까요?`, '빼기', () => {
        state.settings.apps = state.settings.apps.filter(x => x.id !== a.id);
        save();
        render();
      });
    },
    gateSet(el) { state.settings.gateSeconds = +el.dataset.n; save(); render(); },
    themeSet(el) { state.settings.theme = el.dataset.v; save(); render(); },
    clockSet(el) { state.settings.clock24 = el.dataset.v === '24'; save(); render(); },

    async backup() {
      const data = JSON.stringify(Object.assign({}, state, { lastBackup: Date.now() }));
      const name = `미니멀-백업-${dayKey()}.json`;
      let file = null;
      try { file = new File([data], name, { type: 'application/json' }); } catch (e) { /* 아주 오래된 브라우저 */ }
      // 아이폰: 공유 화면 → '파일에 저장' → iCloud Drive
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          state.lastBackup = Date.now(); save(); render(); toast('백업했어요');
        } catch (e) { if (e && e.name !== 'AbortError') ACTIONS.backupText(); }
        return;
      }
      // 컴퓨터 등: 파일로 내려받기
      try {
        const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        state.lastBackup = Date.now(); save(); render(); toast('백업 파일을 저장했어요');
      } catch (e) { ACTIONS.backupText(); }
    },
    // 파일 저장이 안 될 때만: 글자로 복사해서 메모 앱 등에 보관
    backupText() {
      modal(`
        <h3>글자로 백업</h3>
        <p class="note">파일 저장이 안 돼서 글자로 보여 드려요. 통째로 복사해서 메모 앱에 보관하세요. 불러오기에서 붙여 넣으면 돼요.</p>
        <textarea id="bk" rows="6" readonly>${esc(JSON.stringify(state))}</textarea>
        <div class="row-btns">
          <button class="btn primary sm" data-action="copyBackup">복사</button>
          <button class="btn ghost sm" data-action="closeModal">닫기</button>
        </div>`);
    },
    async copyText(el) {
      const t = el.dataset.text || '';
      try { await navigator.clipboard.writeText(t); toast(`‘${t}’ 복사했어요`); }
      catch (e) { toast('복사가 안 됐어요. 글자를 길게 눌러 복사해 주세요'); }
    },
    // iOS 27.0.1에서 확인(2026-12-03): shortcuts://automations → 단축어 앱의 자동화 화면. (shortcuts://automation은 안 됨)
    openAutomations() { window.location.href = 'shortcuts://automations'; },
    openTest() { go('test'); },
    runMain(el) { window.location.href = shortcutUrl(mainShortcut(), el.dataset.cmd || ''); },
    testOpen(el) {
      const t = TEST_ITEMS.find(x => x.id === el.dataset.id);
      if (!t) return;
      const url = t.run ? shortcutUrl(mainShortcut(), t.run) : t.url();
      if (!url) { toast('아직 준비 중이에요'); return; }
      window.location.href = url;
    },
    testMark(el) {
      state.linkTest2 = Object.assign({}, state.linkTest2, { [el.dataset.id]: el.dataset.v });
      save(); render();
    },
    async testCopy() {
      try { await navigator.clipboard.writeText(testSummary()); toast('결과를 복사했어요. 채팅에 붙여넣어 주세요'); }
      catch (e) { toast('복사가 안 됐어요'); }
    },
    async copyBackup() {
      const t = q('#bk');
      try { await navigator.clipboard.writeText(t.value); state.lastBackup = Date.now(); save(); toast('복사했어요'); } catch (e) { t.focus(); t.select(); toast('글자를 길게 눌러 복사해 주세요'); }
    },
    restore() { requirePin('복원하면 비밀번호 설정도 바뀔 수 있어서 보호자 확인이 필요해요.', () => ACTIONS.restoreOpen()); },
    restoreOpen() {
      modal(`
        <h3>불러오기</h3>
        <p class="note">저장해 둔 백업 파일(<b>미니멀-백업-날짜.json</b>)을 골라요. 지금 이 폰의 설정과 기록은 백업 내용으로 바뀌어요.</p>
        <label class="btn primary sm file-btn">백업 파일 고르기<input type="file" id="rs-file" accept=".json,application/json,text/plain" data-change="restoreFile"></label>
        <details class="howto"><summary>글자로 백업해 뒀다면</summary>
          <textarea id="rs" rows="5" placeholder="여기에 붙여 넣기"></textarea>
          <button class="btn sm" data-action="doRestore">이 글자로 불러오기</button>
        </details>
        <button class="btn ghost sm" data-action="closeModal">취소</button>`);
    },
    doRestore(text) {
      try {
        const data = JSON.parse(typeof text === 'string' ? text : q('#rs').value);
        if (!isObj(data) || !isObj(data.settings)) throw new Error('bad');
        state = sanitize(mergeDeep(defaults(), data));
        save();
        closeModal();
        go('home');
        toast('불러왔어요');
      } catch (e) { toast('미니멀 백업이 아니거나 망가진 파일이에요'); }
    },
    resetAll() { requirePin('초기화하려면 보호자 비밀번호가 필요해요.', () => ACTIONS.resetConfirm()); },
    resetConfirm() {
      confirmModal('모든 설정과 기록을 지울까요? 되돌릴 수 없어요.', '모두 지우기', () => {
        try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ }
        memoryStore = null;
        state = load();
        go('home');
        toast('처음 상태로 돌렸어요');
      });
    },

    toggleStep(el, e) {
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.id;
      const steps = guideSteps();
      const idx = steps.findIndex(st => st.id === id);
      state.guideDone[id] = !state.guideDone[id];
      if ((id === 'test' || id === 'g-test') && state.guideDone[id]) state.setupAck = true;
      save();
      const det = el.closest('details');
      det.classList.toggle('done', !!state.guideDone[id]);
      el.textContent = state.guideDone[id] ? '✓' : String(idx + 1);
      if (state.guideDone[id]) {
        det.open = false;
        const next = det.nextElementSibling;
        if (next && !next.classList.contains('done')) next.open = true;
      }
      setText('guideProgress', `${steps.filter(st => state.guideDone[st.id]).length} / ${steps.length}`);
    },
  };

  const CHANGES = {
    restoreFile(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { toast('파일이 너무 커요. 미니멀 백업 파일이 맞나요?'); return; }
      const r = new FileReader();
      r.onload = () => ACTIONS.doRestore(String(r.result || ''));
      r.onerror = () => toast('파일을 못 읽었어요');
      r.readAsText(f);
    },
    showQuote(el) { state.settings.showQuote = el.checked; save(); },
    wake(el) { setWake(el.checked); },
    ddayDate(el) { state.settings.dday.date = el.value; save(); },
    edKind(el) {
      const k = KINDS[el.value];
      const input = q('#ed-value'), help = q('#ed-help');
      if (input) input.placeholder = k.placeholder;
      if (help) help.textContent = k.help;
      const how = q('#ed-howto');
      if (how) how.hidden = el.value !== 'shortcut';
    },
  };
  const INPUTS = {
    quotes(el) { state.settings.quotes = el.value.split('\n'); saveSoon(); },
    ddayLabel(el) { state.settings.dday.label = el.value; saveSoon(); },
    ddayDate(el) { state.settings.dday.date = el.value; saveSoon(); },
    shortcutMain(el) { state.settings.shortcutMain = el.value; saveSoon(); },
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.action];
    if (fn) fn(el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    if (el && INPUTS[el.dataset.input]) INPUTS[el.dataset.input](el, e);
  });

  /* ---------- 화면 전환·그리기 ---------- */
  const VIEWS = { home: viewHome, gate: viewGate, timer: viewTimer, settings: viewSettings, guide: viewGuide, test: viewTest };
  const root = document.getElementById('app');
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (document.documentElement.classList.contains('noscroll')) layoutApps(); }, 150);
  });
  let view = 'home';
  let renderedDay = dayKey();

  function applyTheme() {
    const theme = state.settings.theme;
    document.documentElement.dataset.theme = theme;
    const tc = q('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', theme === 'black' ? '#000000' : '#f1eee6');
    const sb = q('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (sb) sb.setAttribute('content', theme === 'black' ? 'black' : 'default');
  }

  function render(keepScroll = true) {
    const y = keepScroll ? window.scrollY : 0;
    applyTheme();
    root.innerHTML = (VIEWS[view] || viewHome)();
    renderedDay = dayKey();
    // 처음 안내 카드나 Safari 배너가 떠 있을 때는 자리가 모자라서 예전처럼 스크롤되게 둬요.
    const home = (!VIEWS[view] || view === 'home') && !root.querySelector('.home > .card, .home > .banner');
    document.documentElement.classList.toggle('noscroll', home);
    if (home) layoutApps();
    window.scrollTo(0, home ? 0 : y);
  }

  function go(v) {
    if (view === 'timer' && v !== 'timer' && wantWake) setWake(false);
    if (v !== 'gate') gate = null;
    if (saveTimer) save();
    view = v;
    if (v === 'guide') state.guideResume = { at: Date.now(), step: (state.guideResume && state.guideResume.step) || null };
    else state.guideResume = null;
    save();
    closeModal();
    render(false);
    if (v === 'home' && reloadWhenHome) window.location.reload();
  }

  let lastSecond = -1;
  function tick() {
    if (document.hidden) return;
    const now = Date.now();
    checkPomodoro(now);
    if (view === 'gate') { gateTick(now); return; }
    if (view === 'timer') {
      setText('timerDisplay', timerDisplayText());
      setText('timerLabel', timerLabel());
      setText('studyToday', fmtHMS(studyAll()));
      return;
    }
    if (view !== 'home') return;
    const sec = Math.floor(now / 1000);
    if (sec === lastSecond) return;
    lastSecond = sec;
    if (dayKey(now) !== renderedDay) { render(); return; }
    setHTML('clock', clockHTML());
    setText('date', dateText());
    setText('modeFor', modeForText());
    setText('studyToday', fmtHMS(studyAll()));
    setText('studyMeta', studyMetaText());
  }
  setInterval(tick, 200);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (view === 'guide') state.guideResume = { at: Date.now(), step: (state.guideResume && state.guideResume.step) || null };
      save();
      return;
    }
    const now = Date.now();
    if (gate) gate.last = now; // 떠나 있던 시간은 관문 시간에 안 쳐요
    checkPomodoro(now);
    if (view === 'home' || view === 'timer') render();
    if (wantWake && !wakeLock) setWake(true);
  });

  /* ---------- 오프라인 캐시(서비스 워커) ---------- */
  let reloadWhenHome = false;
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => { /* 오프라인 기능 없이도 동작 */ });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return; // 처음 설치할 때는 새로고침 안 함
      reloaded = true;
      if (view === 'home' && !q('.backdrop')) window.location.reload();
      else reloadWhenHome = true; // 새 버전은 홈으로 돌아갈 때 적용
    });
  }

  // 단계를 펼치면 기억해 두기 (설정 앱에 다녀와도 그 단계로 돌아오게)
  document.addEventListener('toggle', e => {
    const det = e.target;
    if (view !== 'guide' || !det.matches || !det.matches('details.step') || !det.open) return;
    const c = det.querySelector('.check');
    if (!c) return;
    state.guideResume = { at: Date.now(), step: c.dataset.id };
    save();
  }, true);

  // 가이드를 보다가 30분 안에 다시 열면 가이드로 바로 돌아가요.
  const RESUME_MS = 30 * 60 * 1000;
  if (state.guideResume && Date.now() - (state.guideResume.at || 0) < RESUME_MS) view = 'guide';
  else state.guideResume = null;

  render();
  // 공부 기록이 쌓였는데 30일 넘게 백업을 안 했으면 한 달에 한 번만 살짝 알려 줘요.
  {
    const now = Date.now(), M = 30 * DAY;
    const hasRecords = state.studyLog.length > 3 || Object.keys(state.studyDays).length > 0;
    if (hasRecords && now - state.lastBackup > M && now - state.backupNudge > M) {
      state.backupNudge = now; save();
      setTimeout(() => toast('기록을 지키려면 설정 → 데이터에서 백업 파일을 저장해 두세요'), 1500);
    }
  }
  if (view === 'guide') {
    const open = q('details.step[open]');
    if (open) open.scrollIntoView({ block: 'start' });
  }
})();
