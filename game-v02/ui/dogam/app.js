/* 바다너머 Glass UI — 장면 · 인터랙션 */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ── 글래스 아이콘 3단계(기본 · hover · pressed) ──
   피그마 "바다너머 · Glass Icons" 의 상태별 SVG 세 장을 겹쳐 두고, 버튼에 마우스를 올리거나 누르면 바꿔 보여줘요.
   (폴더 꾸미기의 체크 · 되돌리기와 같은 방식) */
function giStack(img, name) {
  if (!img || img.closest('.gi-stack')) return;
  const s = document.createElement('span');
  s.className = (img.className ? img.className + ' ' : '') + 'gi-stack';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ['', '-hover', '-pressed'].map((v, i) => `<img class="gi-st ${['gi-default', 'gi-hover', 'gi-pressed'][i]}" src="a/gi-${name}${v}.svg" alt="" draggable="false">`).join('');
  img.replaceWith(s);
}
[['.nb[data-go="hud"] > img', 'home'], ['.nb[data-go="dogam"] > img', 'book'], ['.tb-set > img', 'settings'], ['.tb-user > img', 'profile'],
 ['#tbLoc .tb-down', 'down'], ['#tbFold > img', 'up'], ['#tbUp > img', 'close'], ['#cvClose > img', 'close']]
  .forEach(([sel, name]) => document.querySelectorAll(sel).forEach(img => giStack(img, name)));
const stage = $('#stage'), screen = $('#screen'), device = $('#device');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ───────── 기기 · 무대 크기 ───────── */
const DEV = { phone: { w: 932, h: 430 }, pad: { w: 1180, h: 820 } };
const q = new URLSearchParams(location.search);
const bare = q.get('bare') === '1' || (q.get('bare') !== '0' && matchMedia('(pointer:coarse)').matches && Math.max(innerWidth, innerHeight) <= 1400);
let dev = q.get('dev') || store.get('bn.glass.dev', 'pad');
if (bare) document.body.classList.add('bare');

// 기기 노치/다이나믹 아일랜드가 가로 모드에선 화면 좌우 어느 한쪽에 걸려요(기종·회전 방향마다
// 다름) — 실기기(= bare)에서는 safe-area-inset을 재서 그만큼 안쪽으로 들여 배치해요. 숨은
// probe 엘리먼트로 재는 게 iOS Safari에서 가장 안전해요(env()를 바로 계산식에 못 써서).
let safeProbe;
function readInsets() {
  if (!safeProbe) {
    safeProbe = document.createElement('div');
    safeProbe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(safeProbe);
  }
  const cs = getComputedStyle(safeProbe);
  return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}

function layout() {
  let W, H, ins = { t: 0, r: 0, b: 0, l: 0 };
  if (bare) { ins = readInsets(); W = innerWidth - ins.l - ins.r; H = innerHeight - ins.t - ins.b; }
  else { const d = DEV[dev === 'ds' ? 'pad' : dev]; W = d.w; H = d.h; }
  const phone = W / H > 1.75;
  const s = phone ? H / 1720 : W / 3160;   // iPhone 가로: 피그마 그림 요소를 iPad 대비 약 67% 크기로 (1433 → 1720)
  document.documentElement.style.setProperty('--pt', (1 / s) + 'px');  // 1pt = 무대 단위 몇 u인지
  stage.style.width = W / s + 'px'; stage.style.height = H / s + 'px';
  stage.style.transform = `scale(${s})`;
  document.documentElement.classList.toggle('phone', phone);
  screen.style.width = W + 'px'; screen.style.height = H + 'px';
  device.classList.toggle('phone-d', phone);
  if (!bare) {
    const pad = phone ? 26 : 28;
    const fit = Math.min(1, (innerWidth - 48) / (W + pad), (innerHeight - 64 - 70) / (H + pad));
    device.style.transform = `scale(${fit})`;
    device.style.margin = `${-(H + pad) * (1 - fit) / 2}px ${-(W + pad) * (1 - fit) / 2}px`;
  } else {
    device.style.transform = 'none';
    device.style.margin = `${ins.t}px ${ins.r}px ${ins.b}px ${ins.l}px`;
  }
  layoutMinimap();
  if (scene === 'open' && OP.water) { waterStop(); waterStart(); }
}
function setDev(d) {
  dev = d; store.set('bn.glass.dev', d);
  $$('#bar .seg button').forEach(b => b.classList.toggle('on', b.dataset.dev === d));
  $('#view').hidden = d === 'ds'; $('#ds').hidden = d !== 'ds';
  if (d === 'ds') buildDS();
  layout();
}
$$('#bar .seg button').forEach(b => b.onclick = () => setDev(b.dataset.dev));
addEventListener('resize', layout);

/* 화면 좌표 → 무대(u) 좌표 */
function toStage(cx, cy) {
  const r = stage.getBoundingClientRect(), k = r.width / stage.offsetWidth;
  return { x: (cx - r.left) / k, y: (cy - r.top) / k, k };
}
function stageRect(el) {
  const r = el.getBoundingClientRect(), a = toStage(r.left, r.top);
  return { x: a.x, y: a.y, w: r.width / a.k, h: r.height / a.k };
}

/* ───────── 배경 · 물속 입자 ───────── */
function setBg(k) {
  stage.dataset.bg = k;
  $$('#bgs img').forEach(i => i.classList.toggle('on', i.dataset.bg === k));
}
(function motes() {
  const box = $('#motes');
  for (let i = 0; i < 28; i++) {
    const m = document.createElement('i'); m.className = 'mote';
    const sz = 6 + Math.random() * 16;
    m.style.cssText = `left:${Math.random() * 100}%;width:${sz}px;height:${sz}px;--dx:${(Math.random() - .5) * 240}px;--h:${1400 + Math.random() * 1200}px;animation-duration:${9 + Math.random() * 12}s;animation-delay:${-Math.random() * 20}s;opacity:${.25 + Math.random() * .5}`;
    box.appendChild(m);
  }
})();

/* 유리 위 빛 반사가 손가락을 따라옴 */
stage.addEventListener('pointermove', e => {
  const g = e.target.closest && e.target.closest('.glass');
  if (!g) return;
  const r = g.getBoundingClientRect();
  g.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
  g.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
});

/* ───────── 장면 전환 ───────── */
let scene = '';
const nav = $('#sidenav');
function go(name, o = {}) {
  if (o.flash) {
    const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth;
    if (o.at) { f.style.setProperty('--fx', o.at.x + 'px'); f.style.setProperty('--fy', o.at.y + 'px'); }
    f.classList.add('go');
  }
  scene = name;
  $$('.scene').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
  if (name === 'dogam') $('#s-dogam').classList.remove('leaving');   // 돌아오면 원래 자리로 (전환 없이 바로)
  if (name === 'hud' && typeof pinIsland === 'function') requestAnimationFrame(pinIsland);
  // 새로 보이는 장면의 글자는 무조건 흰색으로 먼저 떠요. 숨어 있던 장면은 밝기를 안 재서
  // 예전에 남은 '밝은 배경(짙은 글자)' 표시가 그대로 보였다가 나중에 흰색으로 덮이던 문제를 막아요.
  // 그 다음 프레임에 바로 밝기를 다시 재서(1.5초 주기를 기다리지 않고) 필요할 때만 짙게 바꿔요.
  // 색 전환 애니메이션(짙은색→흰색으로 서서히)도 이때는 끄고 바로 흰색으로 바꿔요.
  stage.classList.add('ink-snap');
  $$(`#s-${name} .ink, #sidenav.ink`).forEach(el => el.classList.remove('on-light'));
  void stage.offsetWidth;
  requestAnimationFrame(() => { stage.classList.remove('ink-snap'); requestAnimationFrame(adaptBars); });
  const bg = { open: 'open', hud: hud.mode === 'swim' ? 'dark' : 'sea', dogam: 'dark', cards: 'dark', decor: 'dark' }[name];
  setBg(bg);
  nav.classList.toggle('off', !((name === 'hud' && hud.mode === 'base') || name === 'dogam'));
  $$('.nb[data-go]', nav).forEach(b => b.classList.toggle('on', b.dataset.go === (name === 'dogam' ? 'dogam' : 'hud')));
  if (name !== 'hud') closePanels();
  if (name === 'open') opIntro(); else opStop();
}
$$('.nb[data-go]').forEach(b => b.onclick = () => {
  buzz();
  if (b.dataset.go === 'hud') { if (hud.mode === 'swim') endSwim(); go('hud'); say(lineFor()); }
  else { go('dogam'); renderGrid(); }
});

/* ───────── ① 오프닝 ───────── */
/* 오프닝: 로고가 떠오르고, 배경 이미지 자체가 진짜 물처럼 출렁여요(jQuery Ripples).
   따로 그린 고리 대신 배경을 직접 굴절시켜서, 누르는 자리마다 이미지가 같이 출렁여요.
   (마우스를 움직이기만 해도, 가만히 둬도 저절로 생기던 물결은 뺐어요 — 클릭했을 때만) */
const opEl = $('#s-open'), titleEl = $('.op-title');
const $water = window.jQuery ? jQuery('#opWater') : null;
const OP = { done: false, timers: [], water: false };
const OP_DROP_RADIUS = 26, OP_DROP_STRENGTH = .045;   // 클릭 파동 반경(실제 화면 px 기준) · 세기
// #opWater는 #stage 안에 있어서 CSS로 축소(scale)돼 보여요 — 엘리먼트 자신의 "내부" 좌표 공간(Ripples가
// 쓰는 좌표)은 화면에 보이는 크기보다 몇 배 커요. 그래서 화면 px로 잰 클릭 위치·반경을 그대로 넘기면
// 자리도 어긋나고(축소된 만큼 왼쪽 위로 쏠려요) 반경도 캔버스 격자 한 칸보다 작아져 각지게 보였어요.
// --pt(= 1/축소배율)를 곱해 "엘리먼트 내부 좌표"로 바꿔 넘겨야 실제 누른 자리에 또렷하게 떠요.
function ptScale() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pt')) || 1; }
function waterStart() {
  if (!$water || typeof $water.ripples !== 'function') return;
  try { $water.ripples({ resolution: 320, dropRadius: OP_DROP_RADIUS * ptScale(), perturbance: .03, interactive: false }); OP.water = true; }
  catch (e) { OP.water = false; }   // WebGL을 못 쓰는 기기면 조용히 포기하고 배경 이미지만 보여요
}
function waterStop() {
  if (!OP.water || !$water) return;
  try { $water.ripples('destroy'); } catch (e) {}
  OP.water = false;
}
function opStop() { OP.timers.forEach(clearTimeout); OP.timers = []; waterStop(); }
function opFinish() { OP.done = true; titleEl.classList.add('on'); opEl.classList.add('revealed'); }
function opIntro() {
  opStop();
  opEl.classList.remove('revealed'); OP.done = false;
  titleEl.classList.remove('on');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { opFinish(); return; }
  waterStart();
  OP.timers.push(setTimeout(() => titleEl.classList.add('on'), 300));
  OP.timers.push(setTimeout(opFinish, 1500));
}
opEl.addEventListener('pointerdown', e => {
  if (OP.water && $water && !e.target.closest('button')) {
    const r = $('#opWater').getBoundingClientRect();
    const k = ptScale();
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    try { $water.ripples('drop', x, y, OP_DROP_RADIUS * k, OP_DROP_STRENGTH); } catch (err) {}
  }
  if (!OP.done && !e.target.closest('button')) opFinish();
});
addEventListener('resize', () => { if (scene === 'open' && OP.water) { waterStop(); waterStart(); } });
function startGame(e) {
  buzz(14);
  const p = e && e.clientX != null ? toStage(e.clientX, e.clientY) : null;
  go('hud', { flash: true, at: p });
  setTimeout(() => say(lineFor()), 450);
}
/* 출발하기 · 이어하기 토글: 물방울 손잡이가 고른 쪽으로 미끄러진 뒤 톡 터지며 들어가요.
   데스크톱에서는 마우스를 올린 쪽으로 손잡이가 먼저 따라가고, 손잡이를 끌어서 골라도 돼요. */
/* 시작 버튼은 피그마 디자인을 받으면 다시 넣어요 */

/* ───────── ② HUD ───────── */
const ROOMS = [
  { name: '메인홀' },
  { name: '내 방', icon: 'a/sp-bed.webp' },
  { name: '연구실', icon: 'a/sp-scope.webp' },
  { name: '도킹장', icon: 'a/sp-sub.webp' }
];
const hud = { loc: '관측실', mode: 'base', time: 207, tick: null, depth: 47, t: .02 };
const topbar = $('#topbar'), spawn = $('#spawn'), endp = $('#endp'), dlg = $('#dialog'), choices = $('#choices');
const bubble = $('#talkBubble'), talkBot = $('#talkBot');
/* 몽글이 말풍선 · 대답 선택 말풍선이 겹칠 때, 대답 선택 말풍선(앞)에 가려지는 몽글이
   말풍선(뒤)의 모퉁이를 실제로 마스크에서 도려내요 — 겹치는 자리에 두 테두리가 같이 보이는
   걸 막아요. 두 말풍선 좌표 체계(기기별 breakpoint마다 수식이 달라요)를 다시 계산하는 대신,
   실제 렌더된 자리를 읽어서 대답 말풍선의 위치 · 크기를 몽글이 말풍선 기준 %로 바꿔
   CSS 변수로 넘겨요. */
function syncBubbleNotch() {
  if (choices.classList.contains('off')) { bubble.classList.remove('notch'); return; }
  const a = bubble.getBoundingClientRect(), b0 = choices.getBoundingClientRect();
  if (!a.width || !a.height) return;
  // 대답 선택 말풍선 모양 밑에 깔리는 자리만 정확히 도려내요(그보다 더 넓게 자르지 않게)
  const NOTCH_SCALE = 1;
  const cx = b0.left + b0.width / 2, cy = b0.top + b0.height / 2;
  const w = b0.width * NOTCH_SCALE, h = b0.height * NOTCH_SCALE;
  const b = { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
  // mask-position의 %는 "이미지 안의 %지점"을 "그릇 안의 %지점"에 맞추는 background-position 방식이라
  // (왼쪽위 0,0 기준이 아니에요) — 실제 왼쪽위 좌표(dx,dy)를 그 공식에 맞게 역산해요:
  // dx = pct * (container - image)  →  pct = dx / (container - image)
  const dx = b.left - a.left, dy = b.top - a.top;
  const pctL = a.width === b.width ? 0 : dx / (a.width - b.width) * 100;
  const pctT = a.height === b.height ? 0 : dy / (a.height - b.height) * 100;
  bubble.style.setProperty('--notch-l', pctL + '%');
  bubble.style.setProperty('--notch-t', pctT + '%');
  bubble.style.setProperty('--notch-w', b.width / a.width * 100 + '%');
  bubble.style.setProperty('--notch-h', b.height / a.height * 100 + '%');
  bubble.classList.add('notch');
}
choices.addEventListener('transitionend', e => { if (e.propertyName === 'transform') syncBubbleNotch(); });
addEventListener('resize', () => requestAnimationFrame(syncBubbleNotch));
/* 대사: [강조할 이름, 나머지 문장] — 이름은 파란색 */
/* 대사 묶음: 한 페이지에 최대 2줄. ▶ 화살표는 '다음 대사가 있을 때'만 떠요
   (대사가 2줄을 넘겨 다음 페이지로 이어지거나, 물음표로 물은 뒤 이어지는 말이 있을 때).
   마지막 페이지가 끝나면 화살표 없이 바로 대답 고르기 창이 뜨거나 다음 동작으로 넘어가요. */
const INTRO = {
  pages: [
    { name: '몽글대원', text: ', 오늘 기지 앞에\n알이 있는 거 봤어?' },
    { text: '반짝반짝 빛나는 알이었어.\n가까이 가서 보고 싶은데…' },
    { text: '나랑 같이 보러 갈래?' }
  ],
  ask: true
};
const lineFor = () => INTRO;

/* ── 몽글이 대화 ── */
let typeT = null, talkThen = null, autoT = null;
const MAXL = 2;
function paginate(pages) {        // 2줄 넘는 대사는 2줄씩 나눠요
  const out = [];
  pages.forEach(p => {
    const lines = ((p.name || '') + (p.text || '')).split('\n');
    for (let k = 0; k < lines.length; k += MAXL) {
      const chunk = lines.slice(k, k + MAXL).join('\n');
      if (k === 0 && p.name) out.push({ name: p.name, text: chunk.slice(p.name.length) });
      else out.push({ text: chunk });
    }
  });
  return out;
}
function say(line, opt = {}) {
  if (typeof line === 'string') line = { pages: [{ text: line }] };
  const pages = paginate(line.pages || [line]);
  clearTimeout(autoT);
  dlg.classList.remove('off'); choices.classList.add('off');
  talkBot.src = opt.smile ? 'a/bot-smile.webp' : 'a/bot-talk.webp';
  talkBot.classList.remove('hop'); void talkBot.offsetWidth; talkBot.classList.add('hop');
  let pi = 0;
  const finish = () => {
    if (line.ask) { setTimeout(() => { choices.classList.remove('off'); faceTo($('.ch.on')); requestAnimationFrame(syncBubbleNotch); }, 220); return; }
    if (opt.then) autoT = setTimeout(opt.then, opt.auto || 900);
  };
  const show = () => {
    const pg = pages[pi], last = pi === pages.length - 1;
    typePage(pg, () => {
      if (!last) { bubble.classList.add('more'); talkThen = () => { pi++; show(); }; }
      else { talkThen = null; finish(); }
    });
  };
  show();
}
function typePage(pg, done) {
  const el = $('#dlTxt');
  clearTimeout(typeT);
  bubble.classList.remove('more', 'typing'); bubble.classList.add('typing');
  el.innerHTML = '';
  const chars = [];
  const add = (t, cls) => [...t].forEach(ch => {
    if (ch === '\n') { el.appendChild(document.createElement('br')); return; }
    const s = document.createElement('span'); s.textContent = ch; s.className = 'ch-c' + (cls ? ' ' + cls : ''); s.style.setProperty('--tw', ((Math.random() - .5) * 14).toFixed(1) + 'deg'); el.appendChild(s); chars.push(s);
  });
  if (pg.name) add(pg.name, 'nm');
  add(pg.text || '');
  let i = 0;
  const end = () => { clearTimeout(typeT); chars.forEach(s => s.classList.add('on')); bubble.classList.remove('typing'); typeT = null; done(); };
  bubble._end = end;
  // 모동숲처럼: 글자가 한 자씩 통통 튀어 오르며 빠르게 나타나고, 문장부호 뒤엔 살짝 쉬어요 (커서 없음)
  const tick = () => {
    if (i >= chars.length) { end(); return; }
    const s = chars[i++]; s.classList.add('on');
    const ch = s.textContent;
    const wait = /[.?!…]/.test(ch) ? 220 : ch === ',' ? 140 : ch === ' ' ? 10 : 38;
    typeT = setTimeout(tick, wait);
  };
  typeT = setTimeout(tick, 120);
}
function next() {
  if (bubble.classList.contains('typing')) { bubble._end && bubble._end(); return; }   // 타이핑 중이면 한 번에 다 보여주기
  if (!bubble.classList.contains('more')) return;
  const f = talkThen; talkThen = null;
  if (f) { buzz(); f(); }
}
bubble.addEventListener('click', next);

/* ── 이동 다이얼 ── */
const dial = $('#spawn');
const DIAL = { a0: 168, a1: 12, idx: 0 };   // 아래쪽 반원: 왼쪽(168°)에서 오른쪽(12°)까지 4칸
function slotAng(i) { const n = ROOMS.length, w = (DIAL.a0 - DIAL.a1) / n; return DIAL.a0 - w * (i + .5); }
function arcPath(R, r, a0, a1, c = 0) {
  const p = (rad, a) => [c + Math.cos(a * Math.PI / 180) * rad, c + Math.sin(a * Math.PI / 180) * rad].map(v => v.toFixed(2)).join(' ');
  const large = Math.abs(a0 - a1) > 180 ? 1 : 0;
  return `M${p(R, a0)} A${R} ${R} 0 ${large} 0 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${large} 1 ${p(r, a0)} Z`;
}
function buildDial() {
  const W = dial.offsetWidth, R = W / 2, r = R * .42, mid = (R + r) / 2;
  DIAL.R = R; DIAL.r = r;
  const ring = arcPath(R, r, DIAL.a0 + 8, DIAL.a1 - 8);
  const svg = $('#dialSvg');
  svg.setAttribute('viewBox', `${-R} ${-R} ${W} ${W}`);
  svg.innerHTML = `<defs><linearGradient id="dlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient></defs>
    <path d="${ring}" fill="rgba(206,222,238,.28)" stroke="url(#dlg)" stroke-width="${R * .012}" stroke-linejoin="round"/>`;
  // 유리 흐림은 같은 모양으로 잘라서
  $('#dialGlass').style.clipPath = `path('${arcPath(R, r, DIAL.a0 + 8, DIAL.a1 - 8, R)}')`;
  // 고른 칸 타일 (조금 더 크게 튀어나온 조각)
  const w = (DIAL.a0 - DIAL.a1) / ROOMS.length;
  // 고른 칸 타일: 피그마의 비정형 유리 조각(Ellipse 567)을 그대로 써요
  $('#dialTile').innerHTML = `<img class="dial-tile-img" src="a/dial-tile.svg" alt="" style="left:${R}px;top:${R + mid}px;width:${R * .8}px">`;
  const box = $('#spList'); box.innerHTML = '';
  ROOMS.forEach((rm, i) => {
    const a = slotAng(i) * Math.PI / 180;
    const b = document.createElement('button'); b.className = 'dial-room'; b.setAttribute('role', 'radio');
    b.style.left = (R + Math.cos(a) * mid) + 'px'; b.style.top = (R + Math.sin(a) * mid) + 'px';
    b.innerHTML = (rm.icon ? `<img src="${rm.icon}" alt="">` : '<i></i>') + `<span>${rm.name}</span>`;
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') dialSel(i); });
    b.onclick = () => { dialSel(i); setTimeout(() => moveTo(rm.name), 260); };
    box.appendChild(b);
  });
  dialSel(DIAL.idx, true);
}
function dialSel(i, instant) {
  DIAL.idx = i;
  const tile = $('#dialTile');
  tile.classList.toggle('instant', !!instant);
  tile.style.transform = `rotate(${slotAng(i) - 90}deg)`;
  $$('.dial-room', dial).forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-checked', k === i); });
}
/* 이동: 위치 바가 펼쳐져 장소 목록이 돼요 */
const tbRooms = $('#tbRooms'), tbPill = $('#tbPill');
let tbOpenAt = 0;   // 펼친 직후 커서가 우연히 올라간 칸은 무시해요
ROOMS.forEach((rm, i) => {
  const b = document.createElement('button');
  b.className = 'tb-room'; b.setAttribute('role', 'radio'); b.dataset.i = i;
  b.innerHTML = `<span>${rm.name}</span><i class="here"></i>`;
  b.onclick = e => {
    e.stopPropagation();
    // 누르면: 따라오던 유리 물방울만 밝게 차올라요(opacity 50%) — 글자색 · 굵기는 그대로.
    // 흰 알약(진짜 "지금 있는 곳" 표시)은 여기서 미리 당겨오지 않아요: 고른 순간 바로 덮으면
    // 글자가 묻혀 잘 안 보였고, 어차피 목록은 곧 닫히고 moveTo()가 따로 위치를 반영해요
    hovSvg.classList.add('pick'); b.classList.add('pick');
    setTimeout(() => { hovSvg.classList.remove('pick'); $$('.tb-room.pick', tbRooms).forEach(x => x.classList.remove('pick')); }, 900);
    if (hud.mode === 'swim') { setTimeout(() => { endSwim(rm.name); go('hud', { flash: true }); moveTo(rm.name); }, 300); return; }
    if (rm.name === hud.loc) { openSpawn(false); return; }
    setTimeout(() => moveTo(rm.name), 420);
  };
  tbRooms.appendChild(b);
});
/* 장소 목록 hover: 옅은 유리 물방울 하나가 커서를 따라 흘러가요.
   앞쪽 끝은 빠른 용수철, 뒤쪽 끝은 느린 용수철로 따라와서 늘어나고,
   빠르게 움직일수록 뒤꼬리가 가늘어졌다가(물방울 꼬리) 멈추면 다시 동그란 알약으로 모여요. */
const NS = 'http://www.w3.org/2000/svg';
const hovSvg = document.createElementNS(NS, 'svg'); hovSvg.setAttribute('class', 'tb-hov');
const hovPath = document.createElementNS(NS, 'path'); hovSvg.appendChild(hovPath); tbRooms.prepend(hovSvg);
const HV = { L: 0, R: 0, vL: 0, vR: 0, tL: 0, tR: 0, dir: 0, on: false, raf: 0 };
function hovDraw() {
  const H = tbRooms.offsetHeight, W = tbRooms.offsetWidth, cy = H / 2, r = H / 2;
  hovSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let L = HV.L, R = Math.max(HV.R, L + H);
  const tw = HV.tR - HV.tL, stretch = Math.max(0, (R - L) - tw) / H;
  const taper = Math.min(.24, stretch * .1);          // 뒤꼬리 가늘어지는 정도
  const rl = r, rt = r * (1 - taper);                    // 앞 · 뒤 반지름
  const lead = HV.dir >= 0 ? 'R' : 'L';
  // 왼쪽 끝 · 오른쪽 끝 반지름
  const ra = lead === 'R' ? rt : rl, rb = lead === 'R' ? rl : rt;
  const xa = L + ra, xb = R - rb, k = (xb - xa) * .5;
  hovPath.setAttribute('d',
    `M${xa} ${cy - ra} C${xa + k} ${cy - ra} ${xb - k} ${cy - rb} ${xb} ${cy - rb}` +
    ` A${rb} ${rb} 0 0 1 ${xb} ${cy + rb}` +
    ` C${xb - k} ${cy + rb} ${xa + k} ${cy + ra} ${xa} ${cy + ra}` +
    ` A${ra} ${ra} 0 0 1 ${xa} ${cy - ra}Z`);
}
function hovStep() {
  const lead = HV.dir >= 0 ? 'R' : 'L', trail = lead === 'R' ? 'L' : 'R';
  const kLead = .16, kTrail = .09, damp = .62;
  for (const [e, kk] of [[lead, kLead], [trail, kTrail]]) {
    const v = 'v' + e, t = 't' + e;
    HV[v] = (HV[v] + (HV[t] - HV[e]) * kk) * damp; HV[e] += HV[v];
  }
  hovDraw();
  const moving = Math.abs(HV.vL) + Math.abs(HV.vR) > .05 || Math.abs(HV.tL - HV.L) + Math.abs(HV.tR - HV.R) > .3;
  HV.raf = moving ? requestAnimationFrame(hovStep) : 0;
}
function hovTo(b) {
  if (!b) { hovSvg.classList.remove('on'); HV.on = false; return; }
  const L = b.offsetLeft, R = b.offsetLeft + b.offsetWidth;
  if (!HV.on) { HV.L = HV.tL = L; HV.R = HV.tR = R; HV.vL = HV.vR = 0; HV.dir = 0; hovDraw(); }
  else if (L !== HV.tL) { HV.dir = L > HV.tL ? 1 : -1; HV.tL = L; HV.tR = R; }
  HV.on = true; hovSvg.classList.add('on');
  if (!HV.raf) HV.raf = requestAnimationFrame(hovStep);
}
tbRooms.addEventListener('pointermove', e => { const b = e.target.closest('.tb-room'); if (b && e.pointerType === 'mouse') hovTo(b); });
tbRooms.addEventListener('pointerleave', () => hovTo(null));
/* 같은 '물 흐르는' hover를 다른 목록에도: 컨테이너 안 항목들 사이를 옅은 유리 물방울이 따라가요 */
function flowHover(box, sel) {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'tb-hov');
  const path = document.createElementNS(NS, 'path'); svg.appendChild(path); box.prepend(svg);
  const F = { L: 0, R: 0, vL: 0, vR: 0, tL: 0, tR: 0, dir: 0, on: false, raf: 0 };
  const draw = () => {
    const BH = box.offsetHeight, W = box.offsetWidth, H = F.h || BH, cy = (F.top || 0) + H / 2, r = H / 2;
    svg.setAttribute('viewBox', `0 0 ${W} ${BH}`);
    const L = F.L, R = Math.max(F.R, L + H), tw = F.tR - F.tL, st = Math.max(0, (R - L) - tw) / H;
    const rt = r * (1 - Math.min(.24, st * .1)), ra = F.dir >= 0 ? rt : r, rb = F.dir >= 0 ? r : rt;
    const xa = L + ra, xb = R - rb, k = (xb - xa) * .5;
    path.setAttribute('d', `M${xa} ${cy - ra} C${xa + k} ${cy - ra} ${xb - k} ${cy - rb} ${xb} ${cy - rb} A${rb} ${rb} 0 0 1 ${xb} ${cy + rb} C${xb - k} ${cy + rb} ${xa + k} ${cy + ra} ${xa} ${cy + ra} A${ra} ${ra} 0 0 1 ${xa} ${cy - ra}Z`);
  };
  const step = () => {
    const lead = F.dir >= 0 ? 'R' : 'L', trail = lead === 'R' ? 'L' : 'R';
    for (const [e, kk] of [[lead, .16], [trail, .09]]) { F['v' + e] = (F['v' + e] + (F['t' + e] - F[e]) * kk) * .62; F[e] += F['v' + e]; }
    draw();
    F.raf = (Math.abs(F.vL) + Math.abs(F.vR) > .05 || Math.abs(F.tL - F.L) + Math.abs(F.tR - F.R) > .3) ? requestAnimationFrame(step) : 0;
  };
  const to = b => {
    if (!b) { svg.classList.remove('on'); F.on = false; return; }
    const L = b.offsetLeft, R = L + b.offsetWidth; F.h = b.offsetHeight; F.top = b.offsetTop;
    if (!F.on) { F.L = F.tL = L; F.R = F.tR = R; F.vL = F.vR = 0; F.dir = 0; draw(); }
    else if (L !== F.tL) { F.dir = L > F.tL ? 1 : -1; F.tL = L; F.tR = R; }
    F.on = true; svg.classList.add('on');
    if (!F.raf) F.raf = requestAnimationFrame(step);
  };
  box.addEventListener('pointermove', e => { const b = e.target.closest(sel); if (b && e.pointerType === 'mouse') to(b); });
  box.addEventListener('pointerleave', () => to(null));
  return to;
}
function pillTo(b) {
  $$('.tb-room', tbRooms).forEach(x => x.classList.toggle('on', x === b));
  if (!b) { tbPill.classList.remove('on'); return; }
  tbPill.style.left = b.offsetLeft + 'px'; tbPill.style.width = b.offsetWidth + 'px';
  tbPill.classList.add('on');
}
/* ── 위치 바 모핑 ──
   바 하나가 상태(view)를 바꿀 때: 폭은 용수철처럼 살짝 넘쳤다 자리 잡고,
   나가는 항목은 흐려지며 작아지고, 들어오는 항목은 흐림에서 또렷해지며 차례로 떠올라요. 왼쪽 핀은 그대로. */
const MB_MIN = { swim: 'bar-ws', ask: 'bar-ws' };   // 평소(base)는 최소 폭 없이 내용만큼 — 아일랜드처럼 작게
function mbWidth(v) {
  const view = $(`.mb-view[data-v="${v}"]`, topbar);
  const cs = getComputedStyle(topbar), pt = parseFloat(cs.getPropertyValue('--pt')) || 1;
  // 내용 폭 = 사이띄움(mb-flex)을 뺀 항목들 폭 + 간격 (view가 지금 넓어도 내용만큼으로 줄어들 수 있게)
  const kids = [...view.children].filter(c => !c.classList.contains('mb-flex'));
  const gap = parseFloat(getComputedStyle(view).columnGap) || 0;
  // 간격은 사이띄움(mb-flex) 양옆에도 생기니까, 실제 자식 수 기준으로 세요
  const content = kids.reduce((a, c) => a + c.offsetWidth, 0) + gap * Math.max(0, view.children.length - 1);
  const left = view.offsetLeft, natural = left + content + parseFloat(cs.paddingRight) + 4 * pt;
  const min = MB_MIN[v] ? parseFloat(cs.getPropertyValue('--' + MB_MIN[v])) * pt : 0;
  return Math.max(natural, min);
}
function mbSet(v) {
  if (topbar.dataset.v === v) return;
  topbar.dataset.v = v;
  topbar.style.width = mbWidth(v) + 'px';
  if (v === 'list') {
    $$('.tb-room', tbRooms).forEach(b => { const cur = ROOMS[b.dataset.i].name === hud.loc && hud.mode === 'base'; b.classList.toggle('cur', cur); b.setAttribute('aria-checked', cur); });
    tbOpenAt = performance.now();
    requestAnimationFrame(() => pillTo($('.tb-room.cur', tbRooms)));
  } else pillTo(null);
}
// 각 view 안에서 차례로 떠오를 순서
$$('.mb-view', topbar).forEach(view => $$(':scope .tb-loc, :scope .tb-r > *, :scope .tb-room, :scope .tb-fold, :scope .mb-chip, :scope .mb-live, :scope .mb-swimlbl, :scope .mb-note, :scope .mb-note-sub', view).forEach((el, i) => el.style.setProperty('--i', i)));
flowHover($('.mb-view[data-v="ask"]', topbar), '.mb-chip');
const mbRest = () => mbSet(hud.mode === 'swim' ? 'swim' : 'base');
/* 아일랜드 평소 모양엔 위치 이름만 — 누르면 펼쳐져서 위치(▾ 이동 목록) · 설정 · 마이페이지가 나와요 */
$('#tbIsl').onclick = e => { e.stopPropagation(); if (hud.mode === 'base') { buzz(); mbSet('menu'); } };
new MutationObserver(() => { $('#islLoc').textContent = $('#locName').textContent; if (topbar.dataset.v === 'base') topbar.style.width = mbWidth('base') + 'px'; })
  .observe($('#locName'), { childList: true, characterData: true, subtree: true });
function openSpawn(v = topbar.dataset.v !== 'list') {
  if (v) { endp.classList.remove('on'); mbSet('list'); } else mbRest();
}
function closePanels() { mbRest(); endp.classList.remove('on'); }
$('#tbLoc').onclick = e => { e.stopPropagation(); if (hud.mode === 'base') { buzz(); openSpawn(true); } };
$('#tbFold').onclick = e => { e.stopPropagation(); buzz(); hud.mode === 'swim' ? mbSet('ask') : mbRest(); };
$('#askSpawn').onclick = e => { e.stopPropagation(); buzz(); mbSet('list'); };
$('#askSwim').onclick = e => { e.stopPropagation(); buzz(); mbSet('swim'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ['list', 'ask', 'menu'].includes(topbar.dataset.v)) mbRest(); });
document.addEventListener('pointerdown', e => { if (['list', 'ask', 'menu'].includes(topbar.dataset.v) && !e.target.closest('#topbar')) mbRest(); });
addEventListener('resize', () => requestAnimationFrame(() => { topbar.style.width = mbWidth(topbar.dataset.v) + 'px'; }));
/* 아일랜드는 화면(무대) 맨 위 가장자리에 붙어 있어야 해요. 위치 바가 들어 있는 틀(.frame)이 기기마다
   화면 가운데로 옮겨져 있어서, 그만큼 위로 끌어올려 무대 꼭대기에 딱 맞춰요. */
function pinIsland() {
  const f = topbar.offsetParent; if (!f || !stage.offsetWidth) return;
  const k = stage.getBoundingClientRect().width / stage.offsetWidth;
  const cur = parseFloat(topbar.style.top) || 0;
  const gap = (topbar.getBoundingClientRect().top - stage.getBoundingClientRect().top) / k;
  const cs = getComputedStyle(topbar), pt = parseFloat(cs.getPropertyValue('--pt')) || 1;
  const want = (parseFloat(cs.getPropertyValue('--isl-gap')) || 0) * pt;   // 화면 위 가장자리에서 살짝 떠 있게
  topbar.style.top = (cur - gap + want) + 'px';
}
addEventListener('resize', () => requestAnimationFrame(pinIsland));
/* 아일랜드 전체를 한 덩어리 모양으로: 가운데 몸통 + 위 양끝 오목한 어깨를 하나의 경로로 그려서
   같은 유리(블러·그라데이션)가 끊김 없이 이어지고, 테두리 빛도 어깨 곡선 → 옆선 → 아래 모서리까지 한 줄로 흘러요.
   크기·모서리가 용수철처럼 바뀌는 동안에도 매 프레임 따라 그려요. */
const islBg = $('.isl-bg', topbar), islRim = $('.isl-rim', topbar), islRimP = $('.isl-rim path:not(.isl-rim-glow)', topbar);
function islShape() {
  const W0 = topbar.offsetWidth, H = topbar.offsetHeight; if (!W0 || !H) return;
  const r = Math.min(parseFloat(getComputedStyle(topbar).borderBottomLeftRadius) || 0, H, W0 / 2);
  const e = Math.max(0, (H - r) * .92);                 // 어깨 크기: 몸통 옆 직선 길이에 맞춰 함께 커지고 작아져요
  const W = W0 + 2 * e, f = n => n.toFixed(2);
  const body = `M0,0 H${f(W)} A${f(e)},${f(e)} 0 0 0 ${f(W - e)},${f(e)} V${f(H - r)} A${f(r)},${f(r)} 0 0 1 ${f(W - e - r)},${f(H)} H${f(e + r)} A${f(r)},${f(r)} 0 0 1 ${f(e)},${f(H - r)} V${f(e)} A${f(e)},${f(e)} 0 0 0 0,0 Z`;
  const rim = `M${f(W)},0 A${f(e)},${f(e)} 0 0 0 ${f(W - e)},${f(e)} V${f(H - r)} A${f(r)},${f(r)} 0 0 1 ${f(W - e - r)},${f(H)} H${f(e + r)} A${f(r)},${f(r)} 0 0 1 ${f(e)},${f(H - r)} V${f(e)} A${f(e)},${f(e)} 0 0 0 0,0`;
  islBg.style.left = islRim.style.left = -e + 'px';
  islBg.style.width = islRim.style.width = W + 'px';
  islBg.style.height = islRim.style.height = H + 'px';
  islBg.style.clipPath = `path('${body}')`;
  islRim.setAttribute('viewBox', `0 0 ${f(W)} ${f(H)}`);
  islRimP.setAttribute('d', rim);
  islRim.querySelector('.isl-rim-glow')?.setAttribute('d', rim);   // 오른쪽 아래 모서리 빛 (도감 카드 테두리와 같은 느낌)
}
new ResizeObserver(islShape).observe(topbar);
(function islLoop() { if (topbar.closest('.scene')?.classList.contains('on')) islShape(); requestAnimationFrame(islLoop); })();
$$('#bar .seg button').forEach(b => b.addEventListener('click', () => requestAnimationFrame(() => { pinIsland(); topbar.style.width = mbWidth(topbar.dataset.v) + 'px'; })));   // 기기를 바꾸면 폭도 그 기기 크기로 다시 재요
requestAnimationFrame(pinIsland); setTimeout(pinIsland, 400);
requestAnimationFrame(() => { topbar.style.width = mbWidth(topbar.dataset.v) + 'px'; });
document.fonts && document.fonts.ready.then(() => { topbar.style.width = mbWidth(topbar.dataset.v) + 'px'; });

let toastT;
/* 도착 알림: 오른쪽 위 따로 뜨던 토스트 대신, 아일랜드(위치 바)가 잠깐 펼쳐져 "연구실 도착"을 보여주고 원래 모양으로 돌아가요.
   위치 바가 안 보이는 화면이거나 목록을 고르는 중이면 예전 토스트로 대신 보여줘요. */
function toast(text) {
  clearTimeout(toastT);
  const islandOk = topbar.closest('.scene')?.classList.contains('on') && !['list', 'ask', 'menu'].includes(topbar.dataset.v);
  if (islandOk) {
    $('#islNote').textContent = text;
    topbar.classList.remove('pop'); void topbar.offsetWidth; topbar.classList.add('pop');
    if (topbar.dataset.v === 'note') topbar.style.width = mbWidth('note') + 'px'; else mbSet('note');
    toastT = setTimeout(() => { topbar.classList.remove('pop'); if (topbar.dataset.v === 'note') mbRest(); }, 2200);
    return;
  }
  $('#toastTxt').textContent = text;
  const t = $('#toast'); t.classList.add('on');
  toastT = setTimeout(() => t.classList.remove('on'), 2200);
}
function moveTo(room) {
  buzz(12);
  hud.loc = room; const ln = $('#locName'); ln.textContent = room; ln.classList.remove('roll'); void ln.offsetWidth; ln.classList.add('roll');
  openSpawn(false); toast(room);
  say(`${room}에 도착했어!`, { smile: true, auto: 1400, then: () => say(lineFor()) });
}

/* 대답 고르기: 내 캐릭터 얼굴이 고른 대답 줄의 가운데로 형광펜과 함께 따라 내려가요 */
function faceTo(c) {
  const face = $('.reply-face'), box = $('.reply-in');
  if (!face || !c || !box.offsetHeight) return;
  const t = $('.ch-t', c);
  const cy = c.offsetTop + t.offsetTop + t.offsetHeight / 2;
  face.style.setProperty('--fy', (cy - face.offsetTop - face.offsetHeight / 2) + 'px');
}

$$('.ch').forEach(c => {
  c.addEventListener('pointerenter', () => { $$('.ch').forEach(x => x.classList.toggle('on', x === c)); faceTo(c); });
  c.onclick = e => {
    e.stopPropagation(); buzz();
    choices.classList.add('off');
    if (c.dataset.ch === 'yes') say('좋아, 같이 보러 가자!', { smile: true, auto: 1100, then: startSwim });
    else say('그럼 어디로 갈까?', { auto: 500, then: () => openSpawn(true) });
  };
});

/* 탐사 모드 */
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function startSwim() {
  closePanels();
  hud.mode = 'swim'; hud.time = 23; hud.depth = 47; hud.t = .02;   // 탐사 시간은 0:23부터 위로 세요
  topbar.classList.add('swim'); $('#s-hud').classList.add('swim');
  mbSet('swim');
  $('#timer').textContent = fmt(hud.time); $('.tb-timer').classList.remove('low');
  $('#minimap').classList.remove('on'); void $('#minimap').offsetWidth; $('#minimap').classList.add('on');
  go('hud', { flash: true });
  clearInterval(hud.tick);
  hud.tick = setInterval(() => {
    hud.time++; $('#timer').textContent = fmt(hud.time);
    hud.depth = clamp(hud.depth + Math.round((Math.random() - .35) * 3), 30, 120);
    $('#depth').textContent = hud.depth;
  }, 1000);
}
function endSwim(room) {
  clearInterval(hud.tick);
  hud.mode = 'base';
  topbar.classList.remove('swim'); $('#s-hud').classList.remove('swim');
  $('#minimap').classList.remove('on');
  closePanels();
  if (room) hud.loc = room;
  $('#locName').textContent = hud.loc;
  mbSet('base');
}
$('#tbUp').onclick = e => { e.stopPropagation(); buzz(); mbSet('ask'); };
$$('.ep-row').forEach(r => {
  r.addEventListener('pointerenter', () => $$('.ep-row').forEach(x => x.classList.toggle('on', x === r)));
  r.onclick = () => {
    buzz(12);
    if (r.dataset.end === 'hall') { endSwim('메인홀'); go('hud', { flash: true }); toast('메인홀'); setTimeout(() => say(lineFor()), 500); }
    else { endSwim(); go('hud', { flash: true }); setTimeout(() => openSpawn(true), 500); }
  };
});

/* 미니맵: 위치 점이 해구 선을 따라 천천히 이동 */
const mmPath = $('#mmPath'), mmLen = mmPath.getTotalLength();
mmPath.style.setProperty('--len', mmLen);
function layoutMinimap() {
  const p = mmPath.getPointAtLength((hud.t % 1) * mmLen);
  const me = $('#mmMe');
  me.style.left = (167.75 + p.x) + 'px'; me.style.top = (130.36 + p.y) + 'px';
}
(function mmLoop() {
  if (hud.mode === 'swim') { hud.t += 0.00006; layoutMinimap(); }
  requestAnimationFrame(mmLoop);
})();

/* ───────── ③ 심해 도감 ───────── */
const FOLDERS = [
  { id: 'mariana', name: '마리아나 해구', count: 12, peek: 'a/jelly.webp' },
  { id: 'tonga', name: '통가 해구', count: 0 },
  { id: 'philippine', name: '필리핀 해구', count: 0 }
];
const SHEET = {s01:[355.5,67.5,123.0,166.0],s02:[75.5,90.0,164.5,151.5],s03:[868.5,91.5,108.5,100.5],s04:[264.5,102.5,35.5,35.5],s05:[526.5,112.5,71.0,71.0],s06:[691.5,127.5,114.5,87.0],s07:[256.0,194.0,87.5,103.0],s08:[538.5,197.5,125.5,125.5],s09:[724.0,260.0,92.5,93.0],s10:[386.5,279.5,106.0,100.5],s11:[95.5,292.5,113.0,169.5],s12:[892.0,300.5,53.5,46.0],s13:[215.5,353.5,180.0,225.5],s14:[617.0,353.5,90.5,102.5],s15:[785.0,382.0,206.0,193.5],s16:[434.5,403.5,114.0,111.0],s17:[592.0,473.5,138.5,97.5],s18:[128.5,495.5,35.0,35.0]};
const ST = { flower: { w: 90.53, h: 87.74, src: 'a/st-flower.svg' }, sparkle: { w: 61, h: 61, src: 'a/st-sparkle.svg' } };
const FOLD_K = .62;   // 폴더에 붙일 때 크기 (시트 위 크기 대비)
Object.entries(SHEET).forEach(([k, [x, y, w, h]]) => ST[k] = { w: w * FOLD_K, h: h * FOLD_K, sw: w, sh: h, px: x, py: y, src: `a/stk/${k}.webp`, sheet: true });
const FRONT = { w: 500.77, h: 263.95 };
// 기본 스티커: 기울기 없이 똑바로, 앞판 왼쪽 아래에 한 줄로 바닥선을 맞춰 붙어 있어요
let stickers = store.get('bn.glass.stickers5', null) || {
  mariana: [{ k: 'flower', x: 112, y: 156, r: 0, s: 1 }, { k: 'sparkle', x: 204, y: 169.5, r: 0, s: 1 }],
  tonga: [], philippine: []
};
for (const id in stickers) stickers[id] = (stickers[id] || []).filter(s => ST[s.k]);
const saveStk = () => store.set('bn.glass.stickers5', stickers);

function stickerEl(st) {
  const d = ST[st.k], el = document.createElement('div');
  el.className = 'stk';
  el.style.width = d.w + 'px'; el.style.height = d.h + 'px';
  el.innerHTML = `<img src="${d.src}" alt="">`;
  placeStk(el, st);
  return el;
}
function placeStk(el, st) {
  const d = ST[st.k];
  el.style.left = (st.x - d.w / 2) + 'px'; el.style.top = (st.y - d.h / 2) + 'px';
  el.style.setProperty('--tf', `rotate(${st.r}deg) scale(${st.s})`);
}
function folderEl(f) {
  const el = document.createElement('div'); el.className = 'folder';
  el.innerHTML = `<img class="f-back" src="a/folder-back.svg" alt="">${f.peek ? `<img class="f-peek" src="${f.peek}" alt="">` : ''}
    <div class="f-front"><div class="f-blur"></div><div class="f-stk"></div></div>`;
  const box = $('.f-stk', el);
  (stickers[f.id] || []).forEach(st => box.appendChild(stickerEl(st)));
  return el;
}
function renderGrid() {
  const g = $('#dgGrid'); g.innerHTML = '';
  FOLDERS.forEach(f => {
    const c = document.createElement('div'); c.className = 'fcell'; c.dataset.id = f.id; c.dataset.name = f.name;
    c.appendChild(folderEl(f));
    c.insertAdjacentHTML('beforeend', `<p class="t-title f-name">${f.name}</p><p class="f-count">${f.count} cards</p>`);
    c.onclick = () => openFolder(f, c);
    g.appendChild(c);
  });
  filterGrid();
}
function openFolder(f, c) {
  buzz();
  if ($('#s-dogam').classList.contains('edit')) { setEdit(false); leaveDogam(() => openDecor(f.id)); return; }
  if (!f.count) {
    c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    const n = $('.f-count', c); n.textContent = '아직 찾은 카드가 없어요';
    setTimeout(() => n.textContent = '0 cards', 1600);
    return;
  }
  c.classList.add('opening');
  leaveDogam(() => { openCards(f); c.classList.remove('opening'); });
}
/* 도감 → 카드/꾸미기로 넘어갈 때: 네비게이션 바는 옆으로 빠지고, 제목·버튼·폴더들은 살짝 위로 떠오르며 사라진 뒤 다음 화면으로 */
let leavingDg = false;
function leaveDogam(then) {
  if (leavingDg) return; leavingDg = true;
  $('#s-dogam').classList.add('leaving');
  nav.classList.add('off');
  setTimeout(() => { leavingDg = false; then(); }, 460);
}
function setEdit(v) { $('#s-dogam').classList.toggle('edit', v); }
$('#dgEdit').onclick = () => { buzz(); setEdit(!$('#s-dogam').classList.contains('edit')); };
$('#dgSBtn').onclick = () => {
  buzz();
  const s = $('#dgSearch'), v = !s.classList.contains('open');
  s.classList.toggle('open', v);
  if (v) setTimeout(() => $('#dgQ').focus(), 200); else { $('#dgQ').value = ''; filterGrid(); }
};
$('#dgQ').addEventListener('input', filterGrid);
function filterGrid() {
  const v = ($('#dgQ').value || '').trim();
  $$('.fcell').forEach(c => c.classList.toggle('hide', !!v && !c.dataset.name.includes(v)));
}

/* ───────── ④ 도감 카드 (양방향 스와이프) ───────── */
const CARDS = {
  mariana: [
    { name: '검은악마아귀', desc: ['머리 위 작은 불빛으로 먹이를 꾀어내는', '깊은 바다의 사냥꾼이에요.'], depth: '수심 1000 ~ 4000m' },
    { name: '빗해파리', img: 'a/jelly.webp', desc: ['빛을 반사하는 빗살 구조로 헤엄치는', '신비로운 심해의 유영자에요.'], depth: '수심 200 ~ 1000m' }
  ]
};
const deck = $('#deck');
const D = { list: [], pos: 1, vel: 0, target: 1, drag: null, tilt: 0, raf: 0, folder: null, last: 1 };
function openCards(f) {
  D.folder = f;
  $('#cvTitle').textContent = f.name;
  const known = CARDS[f.id] || [];
  D.list = Array.from({ length: f.count }, (_, i) => known[i] || null);
  deck.innerHTML = '';
  D.list.forEach((c, i) => {
    const el = document.createElement('article'); el.className = 'glass card';
    const num = `<p class="c-num"><b>${String(i + 1).padStart(2, '0')}</b> / ${String(D.list.length).padStart(2, '0')}</p>`;
    el.innerHTML = (c && c.img ? `<img class="c-img fade" src="${c.img}" alt="" decoding="async">`
        : `<div class="c-ph fade"><i>${c ? '' : '?'}</i><b>${c ? '아직 사진을 찍지 못했어요' : '아직 만나지 못한 친구예요'}</b></div>`)
      + '<div class="c-txt">' + num + `<p class="t-h2 c-name">${c ? c.name : '???'}</p>`
      + `<p class="t-bodyl c-desc fade">${c ? c.desc.join('<br> ') : '바다에서 이 친구를 찾아<br>관찰하면 카드가 열려요.'}</p>`
      + `<img class="c-line fade" src="a/line-card.svg" alt="">`
      + `<div class="c-meta t-body fade"><img class="loc" src="a/ic-location.svg" alt="">${f.name}<span class="vl"></span>${c ? c.depth : '수심 ???'}</div></div>`
      + `<span class="sheen"></span><span class="fold"></span>`;
    if (c && !c.img) $('.c-ph i', el).innerHTML = '<img src="a/ic-location.svg" alt="" style="width:110px;height:auto;opacity:.6">';
    el.dataset.i = i;
    deck.appendChild(el);
  });
  D.pos = D.target = D.last = 1; D.vel = 0;
  renderDeck();
  go('cards', { flash: false });
}
const N = () => D.list.length;
const wrapD = d => { const n = N(); return ((d % n) + n * 1.5) % n - n / 2; };
function renderDeck() {
  const cards = deck.children;
  for (const el of cards) {
    const i = +el.dataset.i;
    const d = wrapD(i - D.pos), a = Math.abs(d), sg = Math.sign(d);
    if (a > 2.6) { el.style.display = 'none'; continue; }
    el.style.display = '';
    // 아코디언: 옆 카드는 안쪽 모서리(가운데 쪽)가 뒤로 접혀 짧아 보이고, 가운데로 올수록 쫙 펴져요
    const f = Math.min(a, 1), far = Math.max(a - 1, 0);
    const x = sg * (840 * f + 520 * far);
    const y = 70 * f;
    const sc = 1 - .12 * f - .1 * far;
    const ry = -sg * (56 * f + 12 * far) + D.tilt * (1 - f * .5);
    el.style.transformOrigin = sg < 0 ? '0% 50%' : '100% 50%';
    el.style.transform = `translate3d(${x}px,${y}px,${-60 * f}px) rotateY(${ry}deg) scale(${sc})`;
    el.style.setProperty('--fold', (f * .55 + far * .2).toFixed(3));
    el.style.setProperty('--fdir', sg < 0 ? '90deg' : '270deg');
    el.style.opacity = a <= 1 ? 1 : Math.max(0, 1 - (a - 1) * 1.4);
    el.style.zIndex = 100 - Math.round(a * 10);
    el.classList.toggle('side', a > .5);
    el.style.setProperty('--sx', (50 + d * 160) + '%');
    const img = $('.c-img', el); if (img) img.style.transform = `translateX(${-d * 140}px) scale(${1 - a * .06})`;
  }
}
function settle() {
  cancelAnimationFrame(D.raf);
  let prev = performance.now();
  const step = now => {
    const dt = Math.min(.032, (now - prev) / 1000); prev = now;
    const k = 170, c = 19;
    const a = -k * (D.pos - D.target) - c * D.vel;
    D.vel += a * dt; D.pos += D.vel * dt;
    D.tilt *= .86;
    renderDeck();
    if (Math.abs(D.pos - D.target) < .0008 && Math.abs(D.vel) < .002 && Math.abs(D.tilt) < .05) {
      D.pos = D.target; D.tilt = 0; renderDeck(); return;
    }
    D.raf = requestAnimationFrame(step);
  };
  D.raf = requestAnimationFrame(step);
}
function goCard(t) {
  const dir = Math.sign(t - D.target);
  D.target = t;
  const idx = ((Math.round(t) % N()) + N()) % N();
  if (idx !== D.last) {
    D.last = idx; buzz(10);
    const dots = $('#cvDots'); dots.classList.remove('l', 'r'); void dots.offsetWidth; dots.classList.add(dir > 0 ? 'l' : 'r');
  }
  settle();
}
const cview = $('#s-cards');
cview.addEventListener('pointerdown', e => {
  if (e.target.closest('.cv-close')) return;
  cancelAnimationFrame(D.raf);
  const p = toStage(e.clientX, e.clientY);
  D.drag = { x0: p.x, pos0: D.pos, lx: p.x, lt: performance.now(), v: 0, moved: 0, el: e.target.closest('.card') };
  deck.classList.add('drag');
  cview.setPointerCapture(e.pointerId);
});
cview.addEventListener('pointermove', e => {
  if (!D.drag) return;
  const p = toStage(e.clientX, e.clientY), now = performance.now();
  const g = document.documentElement.classList.contains('phone') ? .9 : 1;
  const dx = (p.x - D.drag.x0) / g;
  D.drag.moved = Math.max(D.drag.moved, Math.abs(dx));
  const v = ((p.x - D.drag.lx) / g) / Math.max(1, now - D.drag.lt);
  D.drag.v = D.drag.v * .6 + v * .4; D.drag.lx = p.x; D.drag.lt = now;
  D.pos = D.drag.pos0 - dx / 890;
  D.tilt = clamp(-D.drag.v * 9, -14, 14);
  renderDeck();
});
const endDrag = e => {
  if (!D.drag) return;
  const dr = D.drag; D.drag = null; deck.classList.remove('drag');
  if (dr.moved < 10) {
    if (dr.el) {
      const d = wrapD(+dr.el.dataset.i - D.pos);
      if (Math.abs(d) > .5) { goCard(D.target + Math.round(d)); return; }
      dr.el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 380 });
    }
    goCard(Math.round(D.pos)); return;
  }
  let t = Math.round(D.pos);
  if (Math.abs(dr.v) > .35 && t === Math.round(dr.pos0)) t += dr.v < 0 ? 1 : -1;
  D.vel = -dr.v * 1000 / 890 * .6;
  goCard(t);
};
cview.addEventListener('pointerup', endDrag);
cview.addEventListener('pointercancel', endDrag);
cview.addEventListener('wheel', e => {
  if (scene !== 'cards' || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
  e.preventDefault();
  if (!D.wheelLock) { D.wheelLock = true; goCard(D.target + Math.sign(e.deltaX)); setTimeout(() => D.wheelLock = false, 420); }
}, { passive: false });
$('#cvClose').onclick = () => { buzz(); go('dogam'); renderGrid(); };

/* ───────── ⑤ 폴더 꾸미기 ───────── */
let decorId = 'mariana', sel = null;
function openDecor(id) {
  decorId = id;
  const f = FOLDERS.find(x => x.id === id);
  $('#dcTitle').textContent = f.name;
  const box = $('#dcFolder'); box.innerHTML = '';
  box.appendChild(folderEl(f));
  $$('.stk', box).forEach((el, i) => bindPlaced(el, stickers[id][i]));
  const grid = $('#dcGrid');
  if (!grid.children.length) {
    Object.entries(ST).filter(([, d]) => d.sheet).forEach(([k, d], i) => {
      const b = document.createElement('button'); b.className = 'dc-st'; b.dataset.k = k;
      b.style.cssText = `left:${d.px}px;top:${d.py}px;width:${d.sw}px;height:${d.sh}px;animation-delay:${.03 * i}s`;
      b.innerHTML = `<img src="${d.src}" alt="">`;
      b.setAttribute('aria-label', '스티커 ' + (i + 1));
      bindPanelSticker(b);
      grid.appendChild(b);
    });
  }
  // 들어올 때마다 봉투부터: 누르면 봉투가 찢기며 스티커 시트가 나와요
  $('#s-decor').classList.remove('opened');
  $('#dcTip').textContent = '스티커 봉투를 눌러 열어 보세요';
  go('decor');
}
const frontBox = () => stageRect($('#dcFolder .f-front'));
function inFront(p, m = 0) { const r = frontBox(); return p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m; }

/* 스티커는 폴더 하나에 최대 10개: 넘치면 붙지 않고 말풍선이 떠요 */
const STK_MAX = 10;
let fullT;
function stickerFull() {
  let tip = $('#dcFull');
  if (!tip) {
    tip = document.createElement('div'); tip.id = 'dcFull'; tip.className = 'glass dc-full'; tip.setAttribute('role', 'status');
    tip.innerHTML = '<span>지금도 충분히 예뻐요!</span><small>스티커는 10개까지 붙일 수 있어요</small>';
    $('#dcFolder').appendChild(tip);
  }
  tip.classList.remove('on'); void tip.offsetWidth; tip.classList.add('on');
  const f = $('#dcFolder .folder'); f.classList.remove('full'); void f.offsetWidth; f.classList.add('full');
  clearTimeout(fullT); fullT = setTimeout(() => tip.classList.remove('on'), 2000);
  buzz(20);
}
function addSticker(k, x, y, fromRect) {
  if (stickers[decorId].length >= STK_MAX) { stickerFull(); return; }
  const st ={ k, x: clamp(x, 40, FRONT.w - 40), y: clamp(y, 40, FRONT.h - 30), r: Math.round((Math.random() - .5) * 30), s: 1 };
  stickers[decorId].push(st);
  const el = stickerEl(st);
  $('#dcFolder .f-stk').appendChild(el);
  bindPlaced(el, st);
  if (fromRect) {
    const fr = frontBox(), d = ST[k];
    const dx = fromRect.x + fromRect.w / 2 - (fr.x + st.x), dy = fromRect.y + fromRect.h / 2 - (fr.y + st.y);
    el.animate([{ transform: `translate(${dx}px,${dy}px) rotate(0) scale(1.2)` }, { transform: `translate(${dx * .4}px,${dy * .4 - 120}px) rotate(${st.r / 2}deg) scale(1.3)`, offset: .55 }, { transform: `rotate(${st.r}deg) scale(1)` }],
      { duration: 560, easing: 'cubic-bezier(.3,.7,.3,1.15)' });
  } else { el.classList.add('pop'); }
  saveStk(); buzz(12);
}
function bindPanelSticker(b) {
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    const k = b.dataset.k, d = ST[k], p0 = toStage(e.clientX, e.clientY);
    let ghost = null;
    const move = ev => {
      const p = toStage(ev.clientX, ev.clientY);
      if (!ghost && Math.hypot(p.x - p0.x, p.y - p0.y) > 14) {
        ghost = document.createElement('div'); ghost.className = 'ghost';
        ghost.style.cssText = `width:${d.w}px;height:${d.h}px`; ghost.innerHTML = b.innerHTML;
        stage.appendChild(ghost);
      }
      if (ghost) {
        ghost.style.left = p.x - d.w / 2 + 'px'; ghost.style.top = p.y - d.h / 2 + 'px';
        ghost.style.transform = `rotate(${clamp((p.x - p0.x) / 30, -12, 12)}deg) scale(1.15)`;
        $('#dcFolder').classList.toggle('hot', inFront(p, 30));
      }
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      $('#dcFolder').classList.remove('hot');
      const p = toStage(ev.clientX, ev.clientY);
      if (!ghost) {
        addSticker(k, 70 + Math.random() * (FRONT.w - 140), 70 + Math.random() * (FRONT.h - 120), stageRect(b));
        return;
      }
      const fr = frontBox();
      if (inFront(p, 30)) { ghost.remove(); addSticker(k, p.x - fr.x, p.y - fr.y); }
      else ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.4)' }], { duration: 260 }).onfinish = () => ghost.remove();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
}
function bindPlaced(el, st) {
  // 누르면 스티커를 집어 든 것처럼 살짝 커지고, 놓으면 톡 내려앉아요 (점선·× 없음 — 떼려면 폴더 밖으로 끌어요)
  const img = $('img', el);
  const lift = () => img.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16) rotate(-3deg)' }], { duration: 160, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
  const drop = () => img.animate([{ transform: 'scale(1.16) rotate(-3deg)' }, { transform: 'scale(.92)', offset: .45 }, { transform: 'scale(1.03)', offset: .75 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
  el.addEventListener('pointerdown', e => {
    if (scene !== 'decor') return;
    e.preventDefault(); e.stopPropagation();
    lift(); buzz(6);
    const p0 = toStage(e.clientX, e.clientY), x0 = st.x, y0 = st.y;
    let moved = false;
    const move = ev => {
      const p = toStage(ev.clientX, ev.clientY);
      if (Math.hypot(p.x - p0.x, p.y - p0.y) > 8) moved = true;
      st.x = x0 + p.x - p0.x; st.y = y0 + p.y - p0.y;
      placeStk(el, st);
      el.style.opacity = inFront(p, 40) ? 1 : .45;
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const p = toStage(ev.clientX, ev.clientY);
      st.s = 1; el.style.opacity = 1;
      if (moved && !inFront(p, 40)) { removeSticker(el, st); return; }
      st.x = clamp(st.x, 0, FRONT.w); st.y = clamp(st.y, 0, FRONT.h);
      placeStk(el, st); saveStk(); drop();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
}
/* 처음부터: 이 폴더에 붙인 스티커를 차례로 톡톡 떼어내요 */
$('#dcReset').addEventListener('click', () => {
  const btn = $('#dcReset'); btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
  const els = $$('#dcFolder .stk');
  stickers[decorId] = []; saveStk(); buzz(14);
  els.forEach((el, i) => el.animate([{ opacity: 1, transform: getComputedStyle(el).transform }, { opacity: 0, transform: 'translateY(-40px) scale(.3) rotate(30deg)' }],
    { duration: 300, delay: i * 45, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove());
});
function removeSticker(el, st) {
  const arr = stickers[decorId], i = arr.indexOf(st); if (i > -1) arr.splice(i, 1);
  saveStk(); buzz(6);
  el.animate([{ opacity: 1, transform: getComputedStyle(el).transform }, { opacity: 0, transform: 'scale(.2) rotate(40deg)' }], { duration: 280, easing: 'ease-in' }).onfinish = () => el.remove();
}
$('#s-decor').addEventListener('pointerdown', e => { if (!e.target.closest('.stk')) $$('.stk.sel').forEach(s => s.classList.remove('sel')); });
$('#dcPack').onclick = () => {
  buzz(14);
  $('#s-decor').classList.add('opened');
  $('#dcTip').textContent = '스티커를 눌러 붙이고, 끌어서 옮겨요. 폴더 밖으로 끌면 떼어져요.';
};
$('#dcDone').onclick = () => { buzz(12); saveStk(); go('dogam'); renderGrid(); };

/* ───────── 키보드 ───────── */
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (scene === 'cards') { if (e.key === 'ArrowRight') goCard(D.target + 1); if (e.key === 'ArrowLeft') goCard(D.target - 1); if (e.key === 'Escape') $('#cvClose').click(); }
  if (e.key === 'Escape') closePanels();
  if (scene === 'open' && (e.key === 'Enter' || e.key === ' ')) startGame();
});

/* ───────── 장면 바로가기 ───────── */
function jump(k) {
  clearTimeout(typeT);
  if (hud.mode === 'swim' && k !== 'swim') endSwim();
  if (k === 'open') go('open');
  if (k === 'hud') { go('hud'); say(lineFor()); }
  if (k === 'spawn') { go('hud'); dlg.classList.add('off'); choices.classList.add('off'); setTimeout(() => openSpawn(true), 200); }
  if (k === 'swim') { if (hud.mode !== 'swim') startSwim(); }
  if (k === 'dogam') { setEdit(false); go('dogam'); renderGrid(); }
  if (k === 'cards') openCards(FOLDERS[0]);
  if (k === 'decor') openDecor('mariana');
}
$$('[data-jump]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); jump(b.dataset.jump); }));

/* ───────── 디자인 시스템 페이지 ───────── */
let dsBuilt = false;
function buildDS() {
  if (dsBuilt) return; dsBuilt = true;
  const PAD = .3734, PH = .34;
  const TYPE = [
    // 이름, Regular pt, 행간, Compact pt, 행간, 굵기, 자간, 쓰임, 예시
    ['Hero', 80, 88, 56, 64, 700, '-2%', '오프닝 로고', '바다너머'],
    ['Display', 64, 72, 48, 56, 700, '-2%', '카드 화면 지역 이름', '마리아나 해구'],
    ['Heading 1', 32, 40, 24, 32, 700, '-1.5%', '페이지 제목', '심해 도감'],
    ['Heading 2', 24, 32, 20, 28, 600, '-1%', '생물 이름 · 수심 숫자는 700', '빗해파리'],
    ['Heading 3', 20, 28, 16, 24, 600, '-1%', '대사 · 선택지 · 스티커 선택', '바다를 더 가까이 볼까?'],
    ['Title', 16, 24, 14, 20, 600, '-0.5%', '폴더 이름 · 카드 설명은 500', '마리아나 해구'],
    ['Label', 14, 20, 12, 16, 700, '0', '위치 바 · 타이머 · 패널 제목 · 토스트(600)', '관측실 · 3:27 · 3°'],
    ['Body', 14, 20, 12, 16, 500, '0', '목록 · 카드 정보', '메인홀로 돌아가기'],
    ['Caption', 12, 16, 12, 16, 400, '0', '개수 · 도움말', '12 cards']
  ];
  $('#dsType').innerHTML = TYPE.map(t => `<div class="ds-row">
    <div class="nm"><b>${t[0]}</b><span>${t[5]} · 자간 ${t[6]}</span></div>
    <div class="sp" style="font-size:${t[1]}px;font-weight:${t[5]};letter-spacing:${t[6] === '0' ? 0 : parseFloat(t[6]) / 100 + 'em'};line-height:${t[2]}px">${t[8]}</div>
    <div class="mt">iPad <b>${t[1]} / ${t[2]}pt</b> · iPhone <b>${t[3]} / ${t[4]}pt</b><br>${t[7]}</div></div>`).join('');
  const SP = [4, 8, 12, 16, 24, 32, 40, 48, 56, 64, 80];
  const COMP = [
    ['화면 여백 (위 · 옆 · 아래)', '48 · 40 · 48', '16 · 56 · 16', '아이폰 옆 56은 노치·홈 바 안전 영역 포함'],
    ['위치 바 높이 · 너비', '48 · 340 (탐사 360)', '40 · 288 (탐사 304)', '안쪽 버튼과 4pt 간격'],
    ['원형 버튼 (설정 · 내 정보 · 접기 · 닫기)', '40', '32', ''],
    ['내비 너비 · 버튼', '56 · 48', '48 · 40', '버튼 사이 8, 날씨 묶음 96 / 80'],
    ['대화창 높이 · 얼굴', '80 · 48', '56 · 40', '얼굴 둘레 여백 = (높이 − 얼굴) ÷ 2'],
    ['선택지 너비 · 줄 높이', '200 · 40', '168 · 32', '대화창 왼쪽에서 216 / 176, 대화창과 16 겹침'],
    ['패널 (이동 목록 · 수영 마치기)', '192, 줄 40', '176, 줄 32', '위치 바 아래 8'],
    ['토스트 높이', '48', '40', ''],
    ['미니맵', '272 × 288', '160 × 168', ''],
    ['시작 버튼 높이', '56', '40', '화살표 원 40 / 32'],
    ['도감 카드', '352 × 448', '256 × 320', '아이폰은 0.9배, 글자는 pt 크기 유지']
  ];
  $('#dsSpace').innerHTML = `<div class="ds-sp">${SP.map(v => `<div><i style="width:${v}px;height:${v}px"></i><b>${v}</b></div>`).join('')}</div>
    <table class="ds-tbl"><tr><th>요소</th><th>iPad Air 4 (Regular)</th><th>iPhone 16 Plus (Compact)</th><th>메모</th></tr>${COMP.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</table>`;
  const C = [
    ['글자 · 아이콘', [
      ['Ink', '#2E3957', '밝은 유리 위 글자'], ['Navy · Dark Blue', '#2B3F6C', '아이콘 · 강조 원'], ['White', '#FFFFFF', '어두운 바다 위 글자'],
      ['Mist', '#EBEBEB', '카드 설명 · 정보'], ['Fog', '#E1E1E1', '개수 · 보조'], ['Line', '#D6D6D6', '패널 구분선']]],
    ['유리 채움 (어두운 바다 위)', [
      ['Glass Clear', 'rgba(255,255,255,.10)', '내비 · 카드 · 미니맵', 1], ['Glass Light', 'rgba(255,255,255,.40)', '위치 바 · 패널 · 아이콘 버튼', 1],
      ['Glass Panel', 'rgba(255,255,255,.50)', '스티커 패널', 1], ['Glass Frost', 'rgba(255,255,255,.70)', '탐사 바 · 선택 강조', 1],
      ['Glass Solid', 'rgba(255,255,255,.90)', '대화창 · 시작 버튼', 1], ['Sky 40', 'rgba(166,201,238,.40)', '위치 토스트', 1],
      ['Sky 90', 'rgba(166,201,238,.90)', '선택지 상자', 1], ['Gray 40', 'rgba(221,221,221,.40)', '타이머 · 접기 버튼', 1]]],
    ['포인트', [
      ['Signal', '#FFDD00', '지도 위 내 위치 (85%)'], ['Sun', 'linear-gradient(135deg,#FFD88B,#FFA900)', '날씨 해'], ['Cloud', '#BAC7CB', '날씨 구름 · 그림자']]],
    ['스티커 팔레트', [
      ['Bright Sun', '#FED33D', ''], ['Cotton Candy', '#FFADE3', ''], ['Royal Blue', '#5C59ED', ''], ['Ocean Green', '#3F9672', ''],
      ['Sunset Orange', '#FA543C', ''], ['Linen', '#F8DCD8', ''], ['Blue Ribbon', '#098AF5', ''], ['Dark Uva', '#26103D', '스티커 선']]]
  ];
  $('#dsColor').innerHTML = C.map(([h, items]) => `<div class="ds-cgroup"><h3>${h}</h3><div class="ds-sw">${items.map(c =>
    `<div class="sw${c[3] ? ' ondark' : ''}"><i style="background:${c[1]};--c:${c[1]}"></i><div><b>${c[0]}</b><span>${c[1].startsWith('linear') ? '#FFD88B → #FFA900' : c[1].toUpperCase().replace('RGBA', 'rgba')}</span>${c[2] ? `<em>${c[2]}</em>` : ''}</div></div>`).join('')}</div></div>`).join('');
  const G = [
    ['Clear', 'rgba(255,255,255,.1)', '4px', 'white', '내비게이션 · 카드'], ['Light', 'rgba(255,255,255,.4)', '40px', 'white', '위치 바 · 이동 목록'],
    ['Panel', 'rgba(255,255,255,.5)', '35px', 'white', '스티커 패널'], ['Frost', 'rgba(255,255,255,.7)', '20px', '#2E3957', '탐사 바'],
    ['Solid', 'rgba(255,255,255,.9)', '20px', '#2E3957', '대화창'], ['Sky', 'rgba(166,201,238,.9)', '20px', '#2E3957', '선택지']
  ];
  $('#dsGlass').innerHTML = G.map(g => `<div class="glass gs" style="--fill:${g[1]};--blur:${parseFloat(g[2]) * .5}px;color:${g[3]}"><b>${g[0]}</b><span>${g[1]}<br>${g[4]}</span></div>`).join('');
  $('#dsGlassTbl').innerHTML = `<tr><th>쓰임</th><th>피그마 Glass</th><th>빛 각도</th><th>굴절</th><th>깊이</th><th>색 번짐</th><th>웹에서</th></tr>
    <tr><td>작은 버튼 · 대화창 · 패널</td><td>radius 4</td><td>-45°</td><td>0.80</td><td>20</td><td>0.50</td><td>테두리 빛 135° · 안쪽 깊이 20</td></tr>
    <tr><td>위치 바 · 이동 목록 · 아이콘 버튼</td><td>radius 40</td><td>-45°</td><td>0.52</td><td>45</td><td>0.50</td><td>흐림 40u · 깊이 45</td></tr>
    <tr><td>미니맵</td><td>radius 30</td><td>0°</td><td>0.25</td><td>50</td><td>0.68</td><td>위에서 비추는 빛 · 색 번짐 강하게</td></tr>
    <tr><td>도감 카드</td><td>radius 27</td><td>0°</td><td>1.00</td><td>100</td><td>0.68</td><td>깊이 100 · 스와이프 때 빛줄기 이동</td></tr>
    <tr><td>스티커 패널</td><td>radius 25 + 배경 흐림 35</td><td>-45°</td><td>0.80</td><td>20</td><td>0.50</td><td>흐림 35u · 채움 50%</td></tr>`;
  const R = [[8, '작은 칩'], [16, '스티커 패널 · 목록 강조'], [24, '패널'], [40, '카드'], [56, '미니맵'], ['pill', '바 · 버튼 · 대화창 (높이 ÷ 2)']];
  $('#dsRadius').innerHTML = R.map(r => `<div class="rd"><i style="border-radius:${r[0] === 'pill' ? 32 : Math.min(32, r[0] / 2)}px"></i><b>${r[0] === 'pill' ? '알약' : r[0] + 'pt'}</b><span>${r[1]}</span></div>`).join('');
  const I = [['ic-home', 'Home', 1], ['ic-book', 'Book'], ['ic-location', 'Location'], ['ic-down', 'Down'], ['ic-right', 'Right', 1], ['ic-user', 'User'], ['ic-settings', 'Settings'], ['ic-search', 'Search', 1], ['ic-edit', 'Edit 2', 1], ['ic-close', 'Close', 1]];
  $('#dsIcons').innerHTML = I.map(i => `<div class="ic${i[2] ? ' lt' : ''}"><img src="a/${i[0]}.svg" alt=""><span>${i[1]}</span></div>`).join('');
}

/* ───────── 시작 ───────── */
/* 스타일 전환: 글래스 ↔ 뉴모피즘 */
function setStyle(s) {
  document.documentElement.classList.toggle('neu', s === 'neu');
  $$('#bar .seg-s button').forEach(b => b.classList.toggle('on', b.dataset.style === s));
  store.set('bn.glass.style', s);
}
$$('#bar .seg-s button').forEach(b => b.onclick = () => setStyle(b.dataset.style));
setStyle('glass');   // 뉴모피즘은 일단 숨김 — 글래스만 개발해요 (예전에 뉴모피즘을 골라 저장돼 있어도 글래스로 시작)
/* ── 배경 밝기에 따라 바 글자 · 아이콘 색이 자동으로 바뀌어요 (iOS 상단바처럼) ──
   지금 배경 그림에서 위치 바 · 내비 뒤쪽 영역의 밝기를 재서, 밝으면 짙은 글자/아이콘, 어두우면 흰 글자/아이콘 */
const lumCv = document.createElement('canvas'), lumCx = lumCv.getContext('2d', { willReadFrequently: true });
function areaLum(img, el) {
  if (!img || !img.naturalWidth || !el || !el.offsetWidth) return null;
  const sr = stage.getBoundingClientRect(), k = sr.width / stage.offsetWidth;
  const SW = stage.offsetWidth, SH = stage.offsetHeight, nw = img.naturalWidth, nh = img.naturalHeight;
  const sc = Math.max(SW / nw, SH / nh), ox = (SW - nw * sc) / 2, oy = (SH - nh * sc) / 2;
  const r = el.getBoundingClientRect();
  const x = ((r.left - sr.left) / k - ox) / sc, y = ((r.top - sr.top) / k - oy) / sc, w = r.width / k / sc, h = r.height / k / sc;
  if (w < 1 || h < 1) return null;
  lumCv.width = 24; lumCv.height = 12;
  try {
    lumCx.drawImage(img, x, y, w, h, 0, 0, 24, 12);
    const d = lumCx.getImageData(0, 0, 24, 12).data; let L = 0;
    for (let i = 0; i < d.length; i += 4) L += (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255;
    return L / (d.length / 4);
  } catch (e) { return null; }
}
/* 상단바 · 사이드바뿐 아니라, .ink 클래스가 붙은 모든 유리 컴포넌트가 같은 방식으로
   배경 밝기에 맞춰 글자 · 아이콘 색을 바꿔요. 새 화면 · 새 컴포넌트는 class="ink"만 붙이면
   별도 코드 없이 그대로 동작해요 (다른 장면으로 넘어가도 동일하게 적용돼요). */
function setInk(el, L) {
  el.dataset.lum = L.toFixed(2);
  // 흔들림 없게: 밝아질 때는 0.55, 어두워질 때는 0.47 기준 (경계에서 깜빡이지 않도록)
  const light = el.classList.contains('on-light') ? L > .47 : L > .55;
  el.classList.toggle('on-light', light);
}
function adaptBars() {
  const img = $(`#bgs img[data-bg="${stage.dataset.bg}"]`);
  // 중앙 상단바(topbar) · 왼쪽 내비(sidenav)는 늘 같이 보이는 한 쌍이라, 한쪽 밑은 밝고 한쪽
  // 밑은 어두워서 각자 다른 밝기로 따로 뒤집히면 통일성이 깨져요. 그래서 둘 다 "같이 보일 때"는
  // 두 자리의 밝기를 평균 내 하나로 재고, 두 바가 항상 같이 밝아지거나 같이 어두워지게 해요.
  const topbarOn = topbar.closest('.scene')?.classList.contains('on');
  const navOn = !nav.classList.contains('off');
  if (topbarOn && navOn) {
    const Lt = areaLum(img, topbar), Ln = areaLum(img, nav);
    if (Lt !== null && Ln !== null) { const L = (Lt + Ln) / 2; setInk(topbar, L); setInk(nav, L); }
  } else {
    if (topbarOn) { const L = areaLum(img, topbar); if (L !== null) setInk(topbar, L); }
    if (navOn) { const L = areaLum(img, nav); if (L !== null) setInk(nav, L); }
  }
  $$('.ink').forEach(el => {
    if (el === topbar || el === nav) return;   // 위에서 이미 짝 맞춰 처리했어요
    // 지금 안 보이는 장면(visibility:hidden이라 크기는 있어도 안 보임) 안의 컴포넌트는 건너뛰어요 —
    // 다 재면 장면이 바뀔 때마다(특히 도감 카드처럼 등장 애니메이션이 있는 곳) 버벅였어요
    const sc = el.closest('.scene');
    if (sc && !sc.classList.contains('on')) return;
    const L = areaLum(img, el);
    if (L === null) return;
    setInk(el, L);
  });
}
new MutationObserver(() => setTimeout(adaptBars, 60)).observe(stage, { attributes: true, attributeFilter: ['data-bg'] });
$$('#bgs img').forEach(i => i.complete ? 0 : i.addEventListener('load', adaptBars));
addEventListener('resize', () => setTimeout(adaptBars, 120));
setInterval(adaptBars, 1500);   // 바 폭이 바뀌거나 배경이 천천히 움직여도 따라가요
setTimeout(adaptBars, 300);

setDev(bare ? 'pad' : dev);
renderGrid();
go(q.get('scene') || 'open');
if (q.get('scene')) jump(q.get('scene'));
})();
