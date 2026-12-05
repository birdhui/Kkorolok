/* 꼬로록 · 게임과 원본 Glass UI(ui/bn/app.js, 바다너머 v188)를 잇는 다리.
   화면 UI(다이내믹 아일랜드 · 이동 목록 · 사이드 내비 · 미니맵 · 심해 도감 · 도감 카드 · 폴더 꾸미기)는 원본 코드가 그대로 그려요.
   여기서는 게임 값만 넣어 줘요: 탐사 시간 · 수심 · 지역 이름 · 미니맵 위치 · 지금 방 · 방 이동 · 홈 버튼,
   글자 · 아이콘은 배경 밝기와 상관없이 늘 기본(흰색)이에요.
   조이스틱(왼쪽 아래)과 위/아래 버튼(오른쪽 아래)은 게임 전용이라 #ghud에 따로 있어요. */
(function () {
  const q = new URLSearchParams(location.search);
  const ghud = document.getElementById('ghud'), view = document.getElementById('view');
  if (q.get('hud') === '0') { if (ghud) ghud.hidden = true; if (view) view.hidden = true; return; }
  const interior = q.get('interior') === '1';
  if (interior && ghud) ghud.classList.add('interior');

  const IDS = { '메인홀': 'hall', '내 방': 'bedroom', '연구실': 'lab' };
  const NAMES = { hall: '메인홀', bedroom: '내 방', lab: '연구실' };
  const SURFACE_Y = 42;

  // 원본과 같은 3단계 글래스 아이콘(기본 · hover · pressed) — 위/아래 버튼
  document.querySelectorAll('#ghud img[data-gi]').forEach(img => {
    const n = img.dataset.gi, base = `ui/bn/a/gi-${n}`, btn = img.parentElement;
    const set = s => { img.src = base + s + '.svg'; };
    set('');
    [base + '-hover.svg', base + '-pressed.svg'].forEach(u => { const i = new Image(); i.src = u; });
    btn.addEventListener('pointerenter', () => set('-hover'));
    btn.addEventListener('pointerleave', () => set(''));
    btn.addEventListener('pointerdown', () => set('-pressed'));
    btn.addEventListener('pointerup', () => set(btn.matches(':hover') ? '-hover' : ''));
  });
  if (ghud) {
    const joy = ghud.querySelector('.gh-joy');
    joy.addEventListener('pointerdown', () => joy.classList.add('on'));
    for (const e of ['pointerup', 'pointercancel']) joy.addEventListener(e, () => joy.classList.remove('on'));
    ghud.querySelectorAll('.gh-vert span').forEach(s => {
      s.addEventListener('pointerdown', () => s.classList.add('on'));
      for (const e of ['pointerup', 'pointercancel', 'pointerleave']) s.addEventListener(e, () => s.classList.remove('on'));
    });
  }

  // iPad 목업(부모 페이지)에 화면 전환을 부탁해요 — 혼자 열렸으면 주소를 바꿔요
  function goRoom(id) {
    if (parent !== window) { parent.postMessage({ kkorolok: 'view', view: id }, '*'); return; }
    const p = new URLSearchParams(location.search); p.set('interior', '1'); p.set('swimVfx', 'off'); p.set('ui', '0'); p.set('room', id);
    location.search = p.toString();
  }

  const BN = window.BN = window.BN || {};
  BN.external = !interior;
  BN.onScene = name => document.body.classList.toggle('bn-over', name !== 'hud');
  // 홈: 도감 쪽 화면이면 HUD로 돌아오고, 방 안이면 메인홀로
  BN.onNav = (go, scene) => {
    if (go !== 'hud') return false;
    if (scene !== 'hud') { BN.go('hud'); return true; }
    if (!interior || BN.hud.loc !== '메인홀') goRoom('hall');
    return true;
  };
  // 이동 목록에서 방을 고르면: 원본 애니메이션은 그대로, 실제 이동은 게임이
  BN.onRoom = (name, mode, loc) => {
    const id = IDS[name]; if (!id) return false;
    if (mode === 'swim') { setTimeout(() => goRoom(id), 300); return true; }
    if (name !== loc) setTimeout(() => goRoom(id), 420);
    return false;
  };
  BN.setLoc = name => {
    if (!name || BN.hud.loc === name) return;
    BN.hud.loc = name; document.getElementById('locName').textContent = name;
  };

  BN.ready = () => {
    const topbar = document.getElementById('topbar');
    // 아일랜드를 누르면 바로 이동 목록이 펼쳐져요 (탐사 중에도, 방 안에서도)
    document.getElementById('tbIsl').onclick = e => { e.stopPropagation(); if (BN.hud.mode === 'base') BN.openSpawn(true); };
    topbar.addEventListener('click', e => {
      if (topbar.dataset.v === 'swim' && !e.target.closest('.tb-r')) { e.stopPropagation(); BN.mbSet('list'); }
    });
    // 목록 접기(˄): 원래 모양으로
    document.getElementById('tbFold').onclick = e => { e.stopPropagation(); BN.mbRest(); };

    if (interior) {
      BN.setLoc(NAMES[q.get('room')] || '메인홀');
      const scene = document.getElementById('scene');
      setInterval(() => { const id = scene && scene.dataset.interiorRoom; if (id && NAMES[id] && topbar.dataset.v !== 'list') BN.setLoc(NAMES[id]); }, 300);
      const hook = setInterval(() => {
        const t = globalThis.badaOceanLifeTrial && globalThis.badaOceanLifeTrial.interiorTrial;
        if (!t || !t.previewRoom) return;
        clearInterval(hook);
        const orig = t.previewRoom.bind(t);
        t.previewRoom = id => { BN.setLoc(NAMES[id]); BN.closePanels(); return orig(id); };
        if (q.get('room')) t.previewRoom(q.get('room'));
      }, 300);
      return;
    }

    // ── 바다: 탐사 중 ──
    BN.startSwim();
    clearInterval(BN.hud.tick);               // 원본의 가짜 시간 · 수심 대신 게임 값을 써요
    const timer = document.getElementById('timer'), depth = document.getElementById('depth'), area = document.querySelector('.mm-area'), me = document.getElementById('mmMe');
    let t0 = null;
    const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    timer.textContent = fmt(0);
    setInterval(() => { if (t0 !== null) timer.textContent = fmt(Math.floor((performance.now() - t0) / 1000)); }, 500);
    // 미니맵: 해구 그림(388.5 × 346.89, 미니맵 안 167.75 · 130.36 자리)에 바다 전체 범위를 맞춰요
    const MAP = { x: 167.75, y: 130.36, w: 388.5, h: 346.89 };
    setInterval(() => {
      const g = globalThis.badaOceanLifeTrial, p = g && g.player && g.player.getPosition();
      if (!p) return;
      if (t0 === null) t0 = performance.now();
      const B = globalThis.badaTrench ? globalThis.badaTrench.bounds : { x0: -165, x1: 165, z0: -155, z1: 175 };
      const u = Math.min(1, Math.max(0, (p.x - B.x0) / (B.x1 - B.x0))), v = Math.min(1, Math.max(0, (p.z - B.z0) / (B.z1 - B.z0)));
      me.style.left = (MAP.x + MAP.w * (.08 + u * .84)) + 'px';
      me.style.top = (MAP.y + MAP.h * (.08 + v * .84)) + 'px';
      depth.textContent = Math.max(0, Math.round(SURFACE_Y - p.y));
      const name = p.y > -22 ? '몬터레이 만' : p.y > -110 ? '해구 가장자리' : '마리아나 해구';
      if (area.textContent !== name) area.textContent = name;
    }, 250);
  };
  if (BN.go) BN.ready();   // app.js가 먼저 끝났으면 바로
})();
