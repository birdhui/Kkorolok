/* 카메라 모드: 탐사 중 카메라 버튼(#tbCam) → 두 손으로 카메라를 든 1인칭 시점.
   뷰파인더 안에 들어온 생물을 찍으면 사진이 수심에 맞는 도감 폴더(~50m · ~200m …)로 자동으로 들어가요.
   셀카 버튼을 누르면 카메라가 앞으로 돌아서 나와 생물이 같이 찍혀요. */
(function () {
  const CSS = `
#kkCam{position:fixed;inset:0;z-index:11;pointer-events:none;display:none;font-family:"Pretendard",system-ui,-apple-system,sans-serif;color:#fff}
#kkCam.on{display:block}
#kkCam .kc-box{position:absolute;left:max(0px,calc((100vw - 1180px) / 2));top:max(0px,calc((100vh - 820px) / 2));width:1180px;height:820px;-webkit-user-select:none;user-select:none}
#kkCam .kc-phone{position:absolute;inset:0;width:1180px;height:820px;pointer-events:none;
  animation:kcBob 4.2s ease-in-out infinite;transform-origin:50% 100%}
#kkCam.self .kc-phone{opacity:0;transform:translateY(60px)}
@keyframes kcBob{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}
#kkCam .kc-br{position:absolute;left:50%;top:50%;width:220px;height:300px;margin:-173px 0 0 -110px;transition:transform .25s,opacity .25s;opacity:.85}
#kkCam .kc-br i{position:absolute;width:36px;height:36px;border:0 solid #fff;border-radius:10px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.35));transition:border-color .2s}
#kkCam .kc-br i:nth-child(1){left:0;top:0;border-left-width:5px;border-top-width:5px}
#kkCam .kc-br i:nth-child(2){right:0;top:0;border-right-width:5px;border-top-width:5px}
#kkCam .kc-br i:nth-child(3){left:0;bottom:0;border-left-width:5px;border-bottom-width:5px}
#kkCam .kc-br i:nth-child(4){right:0;bottom:0;border-right-width:5px;border-bottom-width:5px}
#kkCam .kc-br b{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.28),0 1px 4px rgba(0,0,0,.35);transition:background .2s}
#kkCam.hit .kc-br i{border-color:#ffe14d}
#kkCam.hit .kc-br b{background:#ffe14d}
#kkCam.hit .kc-br{transform:scale(.96)}
#kkCam .kc-b{position:absolute;pointer-events:auto;display:grid;place-items:center;border-radius:50%;cursor:pointer;color:#fff;
  background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.34);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.3),0 6px 18px rgba(0,20,36,.25);
  -webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);transition:transform .25s cubic-bezier(.2,1.25,.32,1),background .2s;-webkit-tap-highlight-color:transparent}
#kkCam .kc-b:hover{background:rgba(255,255,255,.26)}
#kkCam .kc-b:active{transform:scale(.92)}
#kkCam .kc-x{right:34px;top:34px;width:48px;height:48px}
#kkCam .kc-x img{width:30px;height:auto;filter:brightness(0) invert(1)}
#kkCam .kc-flip,#kkCam .kc-zoom{display:none}
/* 목업 이미지 안에 이미 그려진 셔터 버튼(원형) 바로 위에 포갠, 보이지 않는 히트 영역 — 버튼이 두 개로 보이지 않도록 */
#kkCam .kc-shot{left:50%;top:624px;width:64px;height:64px;margin-left:-32px;border-radius:50%;background:transparent;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
#kkCam .kc-shot::after{content:"";position:absolute;inset:0;border-radius:50%;background:#fff;opacity:0;transition:opacity .15s,transform .2s cubic-bezier(.2,1.25,.32,1)}
#kkCam .kc-shot:hover{background:transparent}
#kkCam .kc-shot:active{transform:scale(.95)}
#kkCam .kc-shot:active::after{opacity:.22}
#kkCam .kc-thumb{left:34px;bottom:34px;width:64px;height:64px;border-radius:16px;background-size:cover;background-position:center;opacity:0;transform:scale(.6);transition:opacity .3s,transform .45s cubic-bezier(.2,1.25,.32,1);pointer-events:none;
  border:3px solid rgba(255,255,255,.6);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3),0 8px 20px rgba(0,20,36,.35);overflow:hidden}
#kkCam .kc-thumb.has{opacity:1;transform:none}
#kkCam .kc-tags{position:absolute;inset:0;pointer-events:none}
#kkCam .kc-tag{position:absolute;transform:translate(-50%,-100%);padding:7px 16px 8px;border-radius:999px;font-size:17px;font-weight:700;white-space:nowrap;
  background:rgba(255,255,255,.2);border:1.5px solid rgba(255,255,255,.42);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,20,36,.22);transition:opacity .2s}
#kkCam .kc-toast{position:absolute;left:50%;top:104px;transform:translate(-50%,-14px);padding:12px 26px;border-radius:999px;font-size:19px;font-weight:700;opacity:0;white-space:nowrap;
  background:rgba(255,255,255,.2);border:1.5px solid rgba(255,255,255,.42);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(0,20,36,.28);transition:opacity .3s,transform .4s cubic-bezier(.2,1.25,.32,1)}
#kkCam .kc-toast.go{opacity:1;transform:translate(-50%,0)}
#kkCam .kc-flash{position:absolute;left:432px;top:173px;width:316px;height:429px;border-radius:20px;background:#fff;opacity:0}
#kkCam .kc-pinch{position:absolute;left:432px;top:173px;width:316px;height:429px;pointer-events:auto;touch-action:none;background:transparent;-webkit-tap-highlight-color:transparent}
#kkCam .kc-flash.go{animation:kcFlash .5s ease-out}
@keyframes kcFlash{0%{opacity:.85}100%{opacity:0}}
#kkCam .kc-result{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:0;transition:opacity .3s}
#kkCam .kc-result.go{opacity:1;pointer-events:auto}
#kkCam .kc-rcard{width:380px;border-radius:40px;padding:28px 28px 26px;text-align:center;background:rgba(235,238,232,.92);color:#1a2a1f;
  box-shadow:0 30px 80px -20px rgba(0,10,20,.5);transform:translateY(18px) scale(.96);transition:transform .35s cubic-bezier(.2,1.1,.3,1)}
#kkCam .kc-result.go .kc-rcard{transform:translateY(0) scale(1)}
#kkCam .kc-rimg{width:100%;aspect-ratio:1/.72;border-radius:24px;object-fit:cover;background:#dfe6da;margin-bottom:18px}
#kkCam .kc-rname{font-size:26px;font-weight:800;letter-spacing:-.01em;margin-bottom:6px}
#kkCam .kc-rsci{font-style:italic;font-size:16px;opacity:.6;margin-bottom:14px}
#kkCam .kc-rrarity{display:inline-block;padding:7px 18px;border-radius:999px;background:rgba(26,42,31,.08);font-size:14px;font-weight:700;margin-bottom:22px}
#kkCam .kc-rdone{width:100%;padding:16px;border-radius:999px;border:0;background:#1a2a1f;color:#fff;font-size:17px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent}
#kkCam .kc-rdone:active{transform:scale(.97)}
#kkCam .kc-fly{position:absolute;border-radius:20px;background-size:cover;background-position:center;border:3px solid rgba(255,255,255,.6);box-shadow:0 8px 20px rgba(0,20,36,.35);transition:left .6s cubic-bezier(.3,.7,.2,1),top .6s cubic-bezier(.3,.7,.2,1),width .6s cubic-bezier(.3,.7,.2,1),height .6s cubic-bezier(.3,.7,.2,1),opacity .2s .5s}
html.kk-camon #ghud .gh-vert{opacity:.9}
body.kk-cam #topbar,body.kk-cam #sidenav,body.kk-cam .minimap,body.kk-cam .ob-talk,body.kk-cam .kk-go,body.kk-cam .kk-portal-btn,body.kk-cam .kk-z,body.kk-cam .ob-mark,body.kk-cam #ghud .gh-joy{opacity:0!important;visibility:hidden!important;pointer-events:none!important}
`;
  // 블렌더에서 렌더링한 "플레이어 손이 폰을 든" 목업 (투명 PNG, 화면 부분은 뚫려 있어서 실제 바다가 그대로 비쳐요)
  const PHONE_IMG = '<img class="kc-phone" src="ui/bn/a/cam_phone_hands.png" alt="" draggable="false">';
  const FLIP = '<svg viewBox="0 0 28 28" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11.5a9 9 0 0 1 15.5-3.2L22 10M23 16.5a9 9 0 0 1-15.5 3.2L6 18"/><path d="M22 4.5V10h-5.5M6 23.5V18h5.5"/></svg>';

  // 촬영 결과 카드에 쓰는 종별 학명 · 희귀도 (marine_life.js의 SP 키와 동일)
  const SPECIES_META = {
    fish:      { sci: 'Pomacentridae sp.',            rarity: 'Common' },
    jelly:     { sci: 'Aequorea victoria',             rarity: 'Common' },
    hammer:    { sci: 'Sphyrna mokarran',               rarity: 'Uncommon' },
    leopard:   { sci: 'Triakis semifasciata',           rarity: 'Uncommon' },
    otter:     { sci: 'Enhydra lutris',                 rarity: 'Common' },
    octopus:   { sci: 'Octopus vulgaris',               rarity: 'Common' },
    starfish:  { sci: 'Asteroidea sp.',                 rarity: 'Common' },
    whale:     { sci: 'Megaptera novaeangliae',          rarity: 'Rare' },
    butterfly: { sci: 'Clione limacina',                rarity: 'Rare' },
    comb:      { sci: 'Ctenophora sp.',                 rarity: 'Rare' },
    angler:    { sci: 'Melanocetus johnsonii',           rarity: 'Rare' },
    barreleye: { sci: 'Macropinna microstoma',           rarity: 'Rare' },
    vampire:   { sci: 'Vampyroteuthis infernalis',       rarity: 'Rare' },
    dumbo:     { sci: 'Grimpoteuthis sp.',               rarity: 'Rare' },
    seapig:    { sci: 'Scotoplanes globosa',             rarity: 'Rare' },
  };

  globalThis.createBadaCameraMode = function ({ app, pc, player, camera, canvas, marineLife }) {
    const btn = document.getElementById('tbCam');
    if (!btn) return null;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const root = document.createElement('div'); root.id = 'kkCam';
    root.innerHTML = `<div class="kc-box">${PHONE_IMG}<div class="kc-pinch"></div><div class="kc-br"><i></i><i></i><i></i><i></i><b></b></div>
      <div class="kc-tags"></div><div class="kc-flash"></div><div class="kc-toast"></div>
      <button class="kc-b kc-x" aria-label="카메라 닫기"><img src="ui/bn/a/gi-close.png" alt=""></button>
      <button class="kc-b kc-flip" aria-label="셀카">${FLIP}</button>
      <button class="kc-b kc-zoom" aria-label="확대">1×</button>
      <div class="kc-b kc-thumb"></div>
      <button class="kc-b kc-shot" aria-label="사진 찍기"></button>
      <div class="kc-result"><div class="kc-rcard">
        <img class="kc-rimg" alt="">
        <div class="kc-rname"></div>
        <div class="kc-rsci"></div>
        <div class="kc-rrarity"></div>
        <button class="kc-rdone">Done</button>
      </div></div></div>`;
    document.body.appendChild(root);
    const $ = s => root.querySelector(s);
    const box = $('.kc-box'), tags = $('.kc-tags'), toast = $('.kc-toast'), thumb = $('.kc-thumb'), zoomB = $('.kc-zoom');
    const result = $('.kc-result'), rImg = $('.kc-rimg'), rName = $('.kc-rname'), rSci = $('.kc-rsci'), rRarity = $('.kc-rrarity');
    // SCREEN = 폰 목업 이미지에서 화면이 뚫려 있는 영역 (/home/claude/concept/cam_phone/rects_v2.json 과 동일 값)
    const HOLE = { x: 432, y: 173, w: 316, h: 429 }, BR = { w: 220, h: 300 };
    const free = () => globalThis.badaFreeCam;
    const S = { on: false, self: false, zoom: 1, hit: [], t: 0, saved: null };
    const BASE_FOV = 56;

    // 1인칭일 때는 내 몸과 헬멧을 숨겨요
    const hideSet = [];
    function setBody(visible) {
      if (!visible) {
        hideSet.length = 0;
        const roots = [player, app.root.findByName('Swim bubble helmet')].filter(Boolean);
        for (const r of roots) for (const c of r.findComponents('render')) if (c.enabled) { hideSet.push(c); c.enabled = false; }
      } else { for (const c of hideSet) c.enabled = true; hideSet.length = 0; }
    }
    function say(msg) {
      toast.textContent = msg; toast.classList.add('go');
      clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('go'), 2100);
    }
    function open() {
      if (S.on) return; S.on = true; S.self = false; S.zoom = 1; zoomB.textContent = '1×';
      root.classList.add('on'); root.classList.remove('self', 'hit');
      document.body.classList.add('kk-cam'); document.documentElement.classList.add('kk-camon');
      globalThis.badaCamMode = true; setBody(false);
      const f = free(); if (f) { f.pitch = 0; f.dragAt = performance.now() + 1e7; }
      say('생물을 가운데에 담고 찰칵!');
    }
    function close() {
      if (!S.on) return; S.on = false;
      root.classList.remove('on'); document.body.classList.remove('kk-cam'); document.documentElement.classList.remove('kk-camon');
      globalThis.badaCamMode = false; setBody(true);
      const f = free(); if (f) { f.dragAt = performance.now(); f.pitch = .1; }
      tags.innerHTML = ''; result.classList.remove('go');
    }
    function flip() {
      S.self = !S.self; root.classList.toggle('self', S.self); setBody(S.self);
      const f = free(); if (f) f.pitch = S.self ? .12 : 0;
      say(S.self ? '셀카 모드! 생물과 함께 찍어요' : '카메라로 돌아왔어요');
    }
    btn.addEventListener('click', e => { e.stopPropagation(); S.on ? close() : open(); });
    $('.kc-x').addEventListener('click', close);
    $('.kc-flip').addEventListener('click', flip);
    zoomB.addEventListener('click', () => { S.zoom = S.zoom >= 3 ? 1 : S.zoom + 1; zoomB.textContent = S.zoom + '×'; });
    addEventListener('keydown', e => {
      if (!S.on) return;
      const resultOpen = result.classList.contains('go');
      if (e.key === 'Escape') { if (resultOpen) hideResult(); else close(); }
      if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (resultOpen) hideResult(); else shoot(); }
      if (e.key === 'e' || e.key === 'E') { e.preventDefault(); if (resultOpen) hideResult(); else shoot(); }
      if ((e.key === 'w' || e.key === 'W') && !resultOpen) { S.zoom = Math.min(3, S.zoom + .25); zoomB.textContent = S.zoom.toFixed(2).replace(/\.?0+$/, '') + '×'; }
      if ((e.key === 's' || e.key === 'S') && !resultOpen) { S.zoom = Math.max(1, S.zoom - .25); zoomB.textContent = S.zoom.toFixed(2).replace(/\.?0+$/, '') + '×'; }
    });

    // 폰 화면 안에서 한 손가락 드래그 = 조준 둘러보기(시점 회전), 두 손가락 핀치 = 줌인/줌아웃.
    // 바깥 화면을 스와이프하던 기존 이동 조작 대신, 목업의 "화면 안" 자체가 조준 터치패드가 돼요.
    const pinch = $('.kc-pinch');
    const touchPts = new Map();
    let pinchDist = null, lastSingle = null;
    const ptDist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    function syncZoomLabel() { zoomB.textContent = S.zoom.toFixed(2).replace(/\.?0+$/, '') + '×'; }
    pinch.addEventListener('pointerdown', e => {
      if (!S.on || result.classList.contains('go')) return;
      try { pinch.setPointerCapture(e.pointerId); } catch (err) {}
      touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPts.size === 2) { pinchDist = ptDist(...touchPts.values()); lastSingle = null; }
      else if (touchPts.size === 1) lastSingle = { x: e.clientX, y: e.clientY };
    });
    pinch.addEventListener('pointermove', e => {
      if (!touchPts.has(e.pointerId)) return;
      touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPts.size === 2 && pinchDist) {
        const d = ptDist(...touchPts.values());
        const ratio = d / pinchDist;
        S.zoom = pc.math.clamp(S.zoom * ratio, 1, 3);
        syncZoomLabel();
        pinchDist = d;
      } else if (touchPts.size === 1 && lastSingle) {
        const f = free();
        if (f) {
          const dx = e.clientX - lastSingle.x, dy = e.clientY - lastSingle.y;
          const k = Math.PI / Math.max(320, canvas.clientWidth * .55);
          f.yaw -= dx * k;
          f.pitch = pc.math.clamp(f.pitch + dy * k * .8, -.45, .9);
        }
        lastSingle = { x: e.clientX, y: e.clientY };
      }
    });
    function endTouch(e) {
      touchPts.delete(e.pointerId);
      pinchDist = null; lastSingle = null;
      if (touchPts.size === 2) pinchDist = ptDist(...touchPts.values());
      else if (touchPts.size === 1) lastSingle = [...touchPts.values()][0];
    }
    pinch.addEventListener('pointerup', endTouch);
    pinch.addEventListener('pointercancel', endTouch);
    pinch.addEventListener('pointerleave', endTouch);

    // 카메라 위치 · 방향 (게임 카메라 갱신 뒤에 덮어써요)
    const heading = new pc.Vec3(), tgt = new pc.Vec3(), pos = new pc.Vec3();
    function applyCamera(dt) {
      const f = free(); if (!f) return;
      const p = player.getPosition();
      heading.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
      if (!S.self) {
        const up = -f.pitch * 57.2958;
        camera.setPosition(p.x + heading.x * .3, p.y + .62, p.z + heading.z * .3);
        camera.setEulerAngles(up, f.yaw * 57.2958, 0);
        camera.camera.fov = BASE_FOV / S.zoom;
      } else {
        const d = 3.1, pit = pc.math.clamp(f.pitch, -.3, .7);
        tgt.set(p.x, p.y + .3, p.z);
        pos.set(tgt.x + heading.x * d * Math.cos(pit), tgt.y + d * Math.sin(pit) + .2, tgt.z + heading.z * d * Math.cos(pit));
        const OT = globalThis.badaOceanLifeTrial, safe = OT && OT.cameraCollision ? OT.cameraCollision(tgt, pos.clone()) : pos;
        camera.setPosition(safe); camera.lookAt(tgt);
        camera.camera.fov = 58 / (1 + (S.zoom - 1) * .6);
      }
    }
    // 뷰파인더 안에 들어온 생물 찾기
    const sc = new pc.Vec3();
    function scan() {
      const out = [], cr = canvas.getBoundingClientRect(), br = box.getBoundingClientRect();
      const ox = br.left - cr.left, oy = br.top - cr.top;
      const cx = ox + HOLE.x + HOLE.w / 2, cy = oy + HOLE.y + HOLE.h / 2;
      const fovT = Math.tan(camera.camera.fov * Math.PI / 360), cp = camera.getPosition();
      const pxPer = cr.height / (2 * fovT);
      const inner = { x0: ox + HOLE.x + 50, x1: ox + HOLE.x + HOLE.w - 50, y0: oy + HOLE.y + 50, y1: oy + HOLE.y + HOLE.h - 50 };
      let fishDone = false;
      const acts = (marineLife && marineLife.actors) || [];
      for (const a of acts) {
        if (!a.root.enabled) continue;
        const d = a.pos.distance(cp);
        const isFish = a.kind === 'fish' || a.kind === 'butterfly';
        if (d > (isFish ? 24 : 70)) continue;
        camera.camera.worldToScreen(a.pos, sc);
        if (sc.z <= 0 || sc.x < inner.x0 || sc.x > inner.x1 || sc.y < inner.y0 || sc.y > inner.y1) continue;
        const size = a.radius / Math.max(.5, sc.z) * pxPer;
        if (size < 12) continue;
        const dc = Math.hypot(sc.x - cx, sc.y - cy), inBr = Math.abs(sc.x - cx) < BR.w / 2 && Math.abs(sc.y - cy) < BR.h / 2;
        out.push({ a, x: sc.x - ox, y: sc.y - oy, d, dc, inBr, fish: isFish });
      }
      out.sort((u, v) => u.dc - v.dc);
      return out.filter(o => { if (!o.fish) return true; if (fishDone) return false; fishDone = true; return true; });
    }
    function labels(list) { return [...new Set(list.map(o => o.a.label || '바다 친구'))]; }
    // 조준 중에는 이름 태그를 띄우지 않고, 뷰파인더가 생물을 잡았을 때 테두리만 살짝 빛나게 해요.
    // 이름 · 학명 · 희귀도는 촬영 직후 결과 카드에서 한 번에 보여줘요.
    function updateTags(list) {
      tags.innerHTML = '';
      root.classList.toggle('hit', list.some(o => o.inBr));
    }
    function showResult(img, framed) {
      const first = framed[0], meta = (first && SPECIES_META[first.a.kind]) || {};
      const names = labels(framed);
      rImg.src = img;
      rName.textContent = names.join(' · ') || '바다 친구';
      rSci.textContent = meta.sci || '';
      rSci.style.display = meta.sci ? '' : 'none';
      rRarity.textContent = meta.rarity || '새로운 발견';
      result.classList.add('go');
    }
    function hideResult() {
      result.classList.remove('go');
      fly(rImg.src);
    }
    $('.kc-rdone').addEventListener('click', hideResult);
    function shoot() {
      if (!S.on || result.classList.contains('go')) return;
      const list = scan();
      const framed = list.filter(o => o.inBr).length ? list.filter(o => o.inBr) : list;
      if (!framed.length) { say('생물이 화면에 없어요'); return; }
      const names = labels(framed);
      const f = $('.kc-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
      const grab = () => {
        app.off('frameend', grab);
        try {
          const cr = canvas.getBoundingClientRect(), br = box.getBoundingClientRect();
          const k = canvas.width / cr.width;
          const sx = (br.left - cr.left + HOLE.x + 12) * k, sy = (br.top - cr.top + HOLE.y + 12) * k, sw = (HOLE.w - 24) * k, sh = (HOLE.h - 24) * k;
          const c2 = document.createElement('canvas'); c2.width = 480; c2.height = Math.round(480 * sh / sw);
          c2.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, c2.width, c2.height);
          const img = c2.toDataURL('image/jpeg', .78);
          const depth = parseInt((document.getElementById('depth') || {}).textContent, 10) || 0;
          const BN = globalThis.BN, bin = BN && BN.addPhoto ? BN.addPhoto({ img, depth, names }) : null;
          globalThis.badaLastPhoto = { img, depth, names, bin };
          showResult(img, framed);
        } catch (e) { console.error(e); say('사진을 저장하지 못했어요'); }
      };
      app.on('frameend', grab);
    }
    function fly(img) {
      const el = document.createElement('div'); el.className = 'kc-fly';
      el.style.cssText = `background-image:url(${img});left:${HOLE.x + 12}px;top:${HOLE.y + 12}px;width:${HOLE.w - 24}px;height:${HOLE.h - 24}px`;
      box.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.left = '34px'; el.style.top = (820 - 34 - 64) + 'px'; el.style.width = '64px'; el.style.height = '64px'; el.style.opacity = '0';
      }));
      thumb.style.backgroundImage = `url(${img})`; thumb.classList.remove('has'); void thumb.offsetWidth; setTimeout(() => thumb.classList.add('has'), 500);
      setTimeout(() => el.remove(), 900);
    }
    $('.kc-shot').addEventListener('click', shoot);

    return {
      get on() { return S.on; }, open, close, flip, shoot, scan, state: S,
      update(dt) {
        if (!S.on) return;
        applyCamera(dt);
        S.t += dt; if (S.t > .22) { S.t = 0; const l = scan(); S.hit = l; updateTags(l); }
      }
    };
  };
})();
