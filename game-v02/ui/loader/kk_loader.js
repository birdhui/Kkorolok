/* 꼬로록 · loading screen — simple version.
   Images only: one flat ivory colour and a school of small flat fish circling in a tilted ring
   (back fish darker and smaller, front fish lighter and larger). No text, no progress bar.
   In:  the colour fades up while the school swims in from the left and settles into the ring.
   Out: the school breaks off and swims away to the right, and the colour fades so the new scene is
        revealed behind the departing fish.

   const loader = KkLoader.create(container);
   await loader.show({ title: '메인홀로 이동 중' });   // resolves once the screen is covered
   loader.setProgress(.6);                               // optional; progress also creeps on its own
   await loader.hide();                                  // resolves when the fish have left
   loader.cover({ title })                               // start already covered (first page load)
*/
(function () {
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  const CSS = `
.kl{position:absolute;inset:0;z-index:40;pointer-events:none;overflow:hidden;font-family:"Pretendard",system-ui,-apple-system,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.kl.on{pointer-events:auto}
.kl-bg{position:absolute;inset:0;background:#FFFDF9;opacity:0}
.kl canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
`;

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3), easeIn = t => t * t * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BACK = [58, 132, 122], FRONT = [110, 204, 172];      // school colours on ivory: deep sea-green → mint

  function injectCSS() {
    if (document.getElementById('kl-style')) return;
    const s = document.createElement('style'); s.id = 'kl-style'; s.textContent = CSS; document.head.appendChild(s);
  }
  // seeded random so every visit draws the same school
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function create(container, opts = {}) {
    injectCSS();
    const root = document.createElement('div'); root.className = 'kl'; root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `<div class="kl-bg"></div><canvas></canvas>`;
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    const bg = root.querySelector('.kl-bg'), cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    // visuals only: no text, no progress bar

    let W = 1, H = 1, dpr = 1, pt = 1;
    function resize() {
      const r = container.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height); pt = Math.min(W / 1180, H / 820);
      root.style.setProperty('--pt', pt + 'px'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    new ResizeObserver(resize).observe(container); resize();

    // the school
    const R = rng(7), N = opts.count || 84, fish = [];
    for (let i = 0; i < N; i++) {
      fish.push({
        a: R() * Math.PI * 2,                    // angle on the ring
        band: (R() - .5) * 2, lift: (R() - .5) * 2,  // spread across / above the ring
        spd: .5 + R() * .18, size: .75 + R() * .5, flap: R() * 6, wob: R() * 6,
        inDelay: R() * .55, outDelay: R() * .35, inY: (R() - .5) * 2, outY: (R() - .5) * 2, outX: R(),
        x: 0, y: 0, px: null, py: null, hd: 0
      });
    }

    let phase = 'idle', t0 = 0, clock = 0, raf = 0, last = 0, prog = 0, target = 0, done = false, onCovered = null, onDone = null, coverAlpha = 0;
    const IN = reduce ? .3 : .6, OUT = reduce ? .3 : .7;

    function ringPos(f, t) {
      const cx = W / 2, cy = H / 2, rx = 150 * pt, ry = 54 * pt;
      const a = f.a + t * f.spd * .9;
      const r = 1 + f.band * .3 + Math.sin(t * .7 + f.wob) * .03;
      return { x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r + f.lift * 20 * pt + Math.sin(t * 1.3 + f.wob) * 3 * pt, depth: Math.sin(a) };
    }
    function drawFish(x, y, hd, len, col, flap, alpha) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(hd); ctx.globalAlpha = alpha;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 2.2 * dpr;
      const L = len, h = L * .3, tail = Math.sin(flap) * .45;
      ctx.beginPath();
      ctx.moveTo(L * .55, 0);                                          // nose
      ctx.bezierCurveTo(L * .4, -h * .95, -L * .1, -h, -L * .32, -h * .28);
      ctx.lineTo(-L * .5, -h * .2);
      ctx.save(); ctx.translate(-L * .5, 0); ctx.rotate(tail);           // tail fin flaps
      ctx.lineTo(-L * .2, -h * .85); ctx.quadraticCurveTo(-L * .12, 0, -L * .2, h * .85); ctx.lineTo(0, h * .2);
      ctx.restore();
      ctx.lineTo(-L * .32, h * .28);
      ctx.bezierCurveTo(-L * .1, h, L * .4, h * .95, L * .55, 0);
      ctx.fill(); ctx.restore();
    }

    function frame(now) {
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; clock += dt;
      const e = (now - t0) / 1000;
      // backdrop
      if (phase === 'enter') {
        coverAlpha = easeOut(clamp(e / (reduce ? .3 : .25)));
        if (e > .2) root.classList.add('txt');
        if (coverAlpha >= 1 && onCovered) { const f = onCovered; onCovered = null; f(); }
        if (e >= IN) phase = 'hold';
      } else if (phase === 'exit') {
        coverAlpha = 1 - ease(clamp((e - (reduce ? 0 : .05)) / (reduce ? .3 : .4)));
        if (e >= OUT) { stop(); const f = onDone; onDone = null; f && f(); return; }
      }
      bg.style.opacity = coverAlpha.toFixed(3);
      // progress
      if (!done) target = Math.max(target, Math.min(.92, target + (.92 - target) * dt * .5));
      prog += ((done ? 1 : target) - prog) * Math.min(1, dt * (done ? 10 : 4));

      // fish
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const list = [];
      for (const f of fish) {
        const ring = ringPos(f, clock);
        let x = ring.x, y = ring.y, vis = 1;
        if (phase === 'enter' && !reduce) {         // swim in from the left along a gentle stream
          const k = easeOut(clamp((e - f.inDelay) / .9));
          const sx = -60 * pt - (1 - f.inDelay) * 260 * pt, sy = H / 2 + f.inY * 120 * pt;
          x = sx + (ring.x - sx) * k; y = sy + (ring.y - sy) * k + Math.sin(k * Math.PI) * -40 * pt * f.inY;
        } else if (phase === 'exit' && !reduce) {    // break off and swim away to the right
          const k = easeIn(clamp((e - f.outDelay) / .95));
          const tx = W + 80 * pt + f.outX * 260 * pt, ty = H / 2 - 60 * pt + f.outY * 200 * pt;
          x = ring.x + (tx - ring.x) * k; y = ring.y + (ty - ring.y) * k;
        } else if (reduce) vis = coverAlpha;
        // heading from actual motion, smoothed
        if (f.px !== null) {
          const dx = x - f.px, dy = y - f.py;
          if (dx * dx + dy * dy > .0004) { let target = Math.atan2(dy, dx), d = target - f.hd; d = Math.atan2(Math.sin(d), Math.cos(d)); f.hd += d * Math.min(1, dt * 10); }
        }
        f.px = x; f.py = y;
        const speed = phase === 'exit' ? 2.2 : 1;
        f.flap += dt * (9 + f.spd * 4) * speed;
        list.push({ f, x, y, depth: ring.depth, vis });
      }
      list.sort((a, b) => a.depth - b.depth);        // back of the ring first
      for (const { f, x, y, depth, vis } of list) {
        const k = (depth + 1) / 2, c = BACK.map((b, i) => Math.round(b + (FRONT[i] - b) * k));
        drawFish(x, y, f.hd, (12 + 10 * k) * f.size * pt * 1.35, `rgb(${c[0]},${c[1]},${c[2]})`, f.flap, (.72 + .28 * k) * vis);
      }
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    function stop() {
      cancelAnimationFrame(raf); raf = 0; phase = 'idle'; coverAlpha = 0; bg.style.opacity = 0;
      root.classList.remove('on', 'txt', 'leave'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    }
    function reset(o) {
      prog = 0; target = .08; done = false;
      for (const f of fish) f.px = f.py = null; resize();
    }
    return {
      el: root,
      show(o) {
        reset(o); root.classList.remove('txt', 'leave'); root.classList.add('on'); phase = 'enter'; t0 = performance.now(); coverAlpha = 0; start();
        return new Promise(r => { onCovered = r; });
      },
      cover(o) {
        reset(o); root.classList.add('on', 'txt'); root.classList.remove('leave'); phase = 'hold'; coverAlpha = 1; bg.style.opacity = 1; start();
        return Promise.resolve();
      },
      setProgress(p) { target = Math.max(target, Math.min(.98, p)); },
      hide() {
        if (phase === 'idle') return Promise.resolve();
        const go = () => new Promise(r => {
          done = true;
          setTimeout(() => { root.classList.add('leave'); root.classList.remove('on'); phase = 'exit'; t0 = performance.now(); onDone = r; }, reduce ? 0 : 40);
        });
        if (onCovered) return new Promise(r => { const prev = onCovered; onCovered = () => { prev(); go().then(r); }; });
        return go();
      },
      get visible() { return phase !== 'idle'; }
    };
  }
  globalThis.KkLoader = { create };
})();
