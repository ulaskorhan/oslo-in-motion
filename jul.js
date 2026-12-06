/* God jul: a festive tab in the header from 1 to 25 December (Oslo time). Tapping it lets it snow for a short
   while. The flakes blow away from your mouse or finger, settle in drifts along the bottom of the screen and give
   the bus in the logo a snow cap, and the wheels spin harder while it snows. Everything melts away afterwards.
   This file switches itself off after Christmas, so nothing needs removing. */
(() => {
  const today = osloInfo().date;
  const [year, month, day] = today.split('-').map(Number);
  if (month !== 12 || day > 25) return;

  const tab = document.getElementById('jul-tab');
  const countLabel = document.getElementById('jul-count');
  const brand = document.querySelector('.brand');
  if (!tab) return;
  tab.hidden = false;

  const no = () => document.documentElement.lang === 'nb';
  function countdown() {
    const days = Math.round((Date.UTC(year, 11, 24) - Date.UTC(year, month - 1, day)) / 86400000);
    if (days > 1) return no() ? `${days} dager til julaften` : `${days} days to Christmas Eve`;
    if (days === 1) return no() ? 'Julaften i morgen' : 'Christmas Eve tomorrow';
    if (days === 0) return no() ? 'God julaften!' : 'Happy Christmas Eve!';
    return no() ? 'Første juledag' : 'Christmas Day';
  }
  function renderTab() {
    countLabel.textContent = countdown();
    const hint = no() ? 'Trykk for å la det snø' : 'Tap to make it snow';
    tab.title = `${countdown()}. ${hint}.`;
    tab.setAttribute('aria-label', `God jul. ${countdown()}. ${hint}.`);
  }
  renderTab();
  new MutationObserver(renderTab).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ── Snow ─────────────────────────────────────────────────────────────── */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'jul-snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const COLUMN = 3; // drift resolution in px
  let width = 0, height = 0, ratio = 1, drift = new Float32Array(0);
  let flakes = [], last = 0, running = false, snowUntil = 0, intensity = 0, meltTimer = null;
  const pointer = { x: -999, y: -999, vx: 0 };

  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const oldDrift = drift, oldWidth = width;
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = width * ratio; canvas.height = height * ratio;
    drift = new Float32Array(Math.ceil(width / COLUMN) + 1);
    if (oldWidth) for (let i = 0; i < drift.length; i++) drift[i] = oldDrift[Math.min(oldDrift.length - 1, Math.floor(i * oldWidth / width))] || 0;
  }
  window.addEventListener('resize', () => { if (running) resize(); });
  const track = event => {
    pointer.vx = event.clientX - pointer.x;
    pointer.x = event.clientX; pointer.y = event.clientY;
  };
  window.addEventListener('pointermove', track, { passive: true });
  window.addEventListener('pointerdown', track, { passive: true });
  window.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });

  function isDark() {
    const bg = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255];
    return (Number(bg[0]) + Number(bg[1]) + Number(bg[2])) / 3 < 128;
  }
  function newFlake(top = false) {
    const crystal = Math.random() < 0.18;
    const r = crystal ? 4 + Math.random() * 3.5 : 0.9 + Math.random() * 1.9;
    return {
      x: Math.random() * (width + 80) - 40, y: top ? -10 - Math.random() * 40 : Math.random() * height * 0.6 - height * 0.6,
      r, crystal, vy: 55 + r * 16 + Math.random() * 35, vx: 0, // px per second
      phase: Math.random() * Math.PI * 2, sway: 0.3 + Math.random() * 0.6, spin: (Math.random() - 0.5) * 0.03, angle: Math.random() * Math.PI
    };
  }
  function drawCrystal(f, stroke) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.angle);
    ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.moveTo(0, 0); ctx.lineTo(0, -f.r);
      ctx.moveTo(0, -f.r * 0.55); ctx.lineTo(f.r * 0.28, -f.r * 0.8);
      ctx.moveTo(0, -f.r * 0.55); ctx.lineTo(-f.r * 0.28, -f.r * 0.8);
    }
    ctx.stroke(); ctx.restore();
  }
  function land(x, amount) {
    const i = Math.max(0, Math.min(drift.length - 1, Math.round(x / COLUMN)));
    const cap = width < 600 ? 22 : 34;
    // Spread a little sideways so the drift grows as soft mounds, not spikes.
    for (let d = -3; d <= 3; d++) {
      const j = i + d;
      if (j >= 0 && j < drift.length) drift[j] = Math.min(cap, drift[j] + amount * (4 - Math.abs(d)) / 16);
    }
  }
  function frame(time) {
    const now = performance.now();
    // Steps are scaled by the time since the last frame, so snow falls at the same speed at 30, 60 or 120 Hz.
    const k = Math.min(6, (now - (last || now - 16.7)) / 16.7), dt = k / 60;
    last = now;
    const snowing = now < snowUntil;
    const dark = isDark();
    const target = snowing ? Math.min(480, (width * height) / 3600) * intensity : 0;
    while (flakes.length < target) flakes.push(newFlake(true));

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const fill = dark ? 'rgba(255,255,255,.92)' : '#ffffff';
    const edge = dark ? 'rgba(255,255,255,.95)' : 'rgba(84,112,140,.75)';
    const wind = Math.sin(time / 2400) * 0.35;
    pointer.vx *= 0.9 ** k;

    ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.lineWidth = 0.8;
    const next = [];
    for (const f of flakes) {
      // Gentle sway, a slow breeze, and a push away from the mouse or finger.
      const dx = f.x - pointer.x, dy = f.y - pointer.y, dist = Math.hypot(dx, dy);
      if (dist < 110 && dist > 0.1) {
        const push = (1 - dist / 110) * 1.6;
        f.vx += ((dx / dist) * push + pointer.vx * 0.01) * k; f.y += (dy / dist) * push * 0.6 * k;
      }
      f.vx *= 0.94 ** k;
      f.phase += 0.02 * k;
      f.x += (f.vx + wind + Math.sin(f.phase) * f.sway) * k;
      f.y += f.vy * dt;
      f.angle += f.spin * k;
      const ground = height - (drift[Math.round(f.x / COLUMN)] || 0);
      if (f.y >= ground - f.r * 0.5 && f.x > -5 && f.x < width + 5) { land(f.x, f.r * f.r * 0.7); continue; }
      if (f.y > height + 20) continue;
      if (f.crystal) drawCrystal(f, edge);
      else { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); if (!dark) ctx.stroke(); }
      next.push(f);
    }
    flakes = next;

    // Snow slides off steep slopes, so the drift settles into soft mounds instead of spikes.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < drift.length - 1; i++) {
        const diff = drift[i] - drift[i + 1];
        if (Math.abs(diff) > 0.9) { const move = (diff - Math.sign(diff) * 0.9) * 0.5; drift[i] -= move; drift[i + 1] += move; }
      }
    }
    // Drifts along the bottom, melting slowly once the snowfall is over.
    let any = false;
    ctx.beginPath(); ctx.moveTo(0, height);
    for (let i = 0; i < drift.length; i++) {
      if (!snowing) drift[i] = Math.max(0, drift[i] * 0.994 ** k - 0.012 * k);
      if (drift[i] > 0.2) any = true;
      ctx.lineTo(i * COLUMN, height - drift[i]);
    }
    ctx.lineTo(width, height); ctx.closePath();
    if (any) {
      ctx.fillStyle = dark ? 'rgba(244,248,252,.95)' : '#ffffff';
      ctx.shadowColor = dark ? 'rgba(0,0,0,.4)' : 'rgba(60,90,120,.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = -1;
      ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }

    if (snowing || flakes.length || any) requestAnimationFrame(frame);
    else stop();
  }
  function stop() {
    running = false; intensity = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.classList.remove('on');
  }
  function letItSnow() {
    clearTimeout(meltTimer);
    brand?.classList.add('snowed');
    document.body.classList.add('snowing');
    tab.classList.remove('jingle'); void tab.offsetWidth; tab.classList.add('jingle');
    const length = reduced.matches ? 6000 : 10000;
    meltTimer = setTimeout(() => { brand?.classList.remove('snowed'); document.body.classList.remove('snowing'); }, length + 5000);
    if (reduced.matches) return; // only the quiet version: the snow cap on the logo, no falling flakes
    intensity = Math.min(3, intensity + 1); // tap again for heavier snow
    snowUntil = performance.now() + length;
    if (!running) {
      running = true; last = 0; resize(); canvas.classList.add('on');
      for (let i = 0; i < 40; i++) flakes.push(newFlake(false)); // a first handful already on its way down
      requestAnimationFrame(frame);
    }
  }
  tab.addEventListener('click', letItSnow);
})();
