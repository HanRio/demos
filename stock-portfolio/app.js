(() => {
  const D = window.DATA, S = D.stocks, N = D.dates.length, $ = (id) => document.getElementById(id);
  const C = { bg: '#101216', grid: '#1c2026', text: '#e4e7eb', muted: '#8f97a3', up: '#f5475b', down: '#4c8dff', ai: '#f2a51f', me: '#2fbfa4', hold: '#8f97a3' };
  const TINT = ['#dfe5ec', '#8fa9c4', '#5d7690', '#b9a58a', '#7f8f7c', '#a795b8', '#6b8f94', '#c7c2a6'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const by = Object.fromEntries(S.map((s, i) => [s.code, i]));
  const won = (n) => Math.round(n).toLocaleString('ko-KR'), man = (v) => won(v / 1e4) + '만';
  const pct = (r) => (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r * 100).toFixed(2) + '%';
  const cls = (r) => (r > 0 ? 'u' : r < 0 ? 'd' : '');
  const day = (t) => D.dates[t].replaceAll('-', '.');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  // ── 계좌: 체결 목록만 있으면 어느 날짜든 다시 계산된다
  function account(trades, t) {
    let cash = D.seed; const q = S.map(() => 0), cost = S.map(() => 0);
    for (const x of trades) {
      if (x.d > t) break;
      const i = by[x.code];
      if (x.side === 'buy') { cash -= x.qty * x.price; q[i] += x.qty; cost[i] += x.qty * x.price; }
      else { cash += x.qty * x.price; cost[i] -= cost[i] * (x.qty / q[i]); q[i] -= x.qty; }
    }
    return { cash, q, cost, total: cash + q.reduce((a, n, i) => a + n * S[i].close[t], 0) };
  }
  const curve = (tr) => D.dates.map((_, t) => account(tr, t).total);
  const valid = (tr) => {
    let cash = D.seed; const q = S.map(() => 0);
    return tr.every((x) => { const g = x.side === 'buy' ? 1 : -1, i = by[x.code]; cash -= g * x.qty * x.price; q[i] += g * x.qty; return cash >= 0 && q[i] >= 0; });
  };
  const KEY = 'claude-paper-trades';
  let mine = [];
  try { const m = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(m) && m.every((x) => x.code in by && S[by[x.code]].close[x.d] === x.price && x.qty > 0) && valid(m)) mine = m; } catch {}
  const aiCurve = curve(D.trades);
  const holdCurve = D.dates.map((_, t) => S.reduce((a, s) => a + D.seed / S.length * s.close[t] / s.close[0], 0));
  let myCurve = curve(mine);
  for (const s of S) for (const n of [20, 60]) { let sum = 0; s['ma' + n] = s.close.map((c, i) => { sum += c - (i >= n ? s.close[i - n] : 0); return i >= n - 1 ? sum / n : null; }); }

  let t = N - 1, sel = 1, who = 'ai', view = 'candle', range = innerWidth < 640 ? 120 : 245, hover = null, playing = false, speed = 1;

  // ── 캔버스 공통
  const cv = $('cv'), cx = cv.getContext('2d'); let W = 0, H = 0;
  const FONT = '12px "IBM Plex Sans KR", sans-serif';
  function fit(c, w, h) { const k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return g; }
  const nice = (a, b, n) => { const raw = (b - a) / n, m = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw); };
  const AX = () => (W < 640 ? 62 : 78);
  function windowOf() { const n = range || N, b = t, a = Math.max(0, b - n + 1); return [a, b, Math.min(n, N)]; }
  function axes(X, Y, lo, hi, a, b, bottom, fmt) {
    cx.font = FONT; cx.textBaseline = 'middle'; cx.lineWidth = 1;
    const st = nice(lo, hi, 5), R = W - AX();
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) {
      const y = Math.round(Y(v)) + .5; cx.strokeStyle = C.grid; cx.beginPath(); cx.moveTo(0, y); cx.lineTo(R, y); cx.stroke();
      cx.fillStyle = C.muted; cx.textAlign = 'left'; cx.fillText(fmt(v), R + 8, y);
    }
    let last = -99; cx.textAlign = 'center';
    for (let i = Math.max(1, a); i <= b; i++) if (D.dates[i].slice(5, 7) !== D.dates[i - 1].slice(5, 7)) {
      const x = X(i); if (x - last < 58 || x < 24 || x > R - 20) continue; last = x;
      cx.strokeStyle = C.grid; cx.beginPath(); cx.moveTo(Math.round(x) + .5, 0); cx.lineTo(Math.round(x) + .5, bottom); cx.stroke();
      const m = +D.dates[i].slice(5, 7); cx.fillStyle = m === 1 ? C.text : C.muted; cx.fillText(m === 1 ? D.dates[i].slice(0, 4) + '년' : m + '월', x, H - 12);
    }
  }
  function tag(y, text, bg, fg = '#fff') { const R = W - AX(); cx.font = FONT; cx.fillStyle = bg; cx.fillRect(R + 1, y - 10, AX() - 1, 20); cx.fillStyle = fg; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(text, R + 8, y + .5); }
  function cross(X, a, b, bottom, unY, fmt) {
    if (!hover) return null;
    const R = W - AX(), i = Math.max(a, Math.min(b, Math.round((hover.x - X(a)) / ((X(b) - X(a)) / (b - a || 1)) + a))), x = Math.round(X(i)) + .5;
    cx.strokeStyle = '#6d7582'; cx.setLineDash([4, 4]); cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, bottom);
    if (hover.y < bottom) { cx.moveTo(0, hover.y); cx.lineTo(R, hover.y); } cx.stroke(); cx.setLineDash([]);
    if (hover.y < bottom) tag(hover.y, fmt(unY(hover.y)), '#3a414c');
    const w = 78, l = Math.max(0, Math.min(R - w, x - w / 2)); cx.fillStyle = '#3a414c'; cx.fillRect(l, H - 23, w, 21); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.fillText(day(i), l + w / 2, H - 12);
    return i;
  }

  function candle() {
    const s = S[sel], [a, b, n] = windowOf(), R = W - AX(), bottom = H - 26, vh = H * .16, top = 74, cw = R / (n + 2);
    let lo = Infinity, hi = 0, vm = 1;
    for (let i = a; i <= b; i++) { lo = Math.min(lo, s.low[i], s.ma20[i] ?? Infinity, s.ma60[i] ?? Infinity); hi = Math.max(hi, s.high[i], s.ma20[i] ?? 0, s.ma60[i] ?? 0); vm = Math.max(vm, s.vol[i]); }
    const pad = (hi - lo || hi * .05) * .07; lo -= pad; hi += pad;
    const base = bottom - vh - 14, X = (i) => (i - a + 1) * cw, Y = (v) => top + (hi - v) / (hi - lo) * (base - top), unY = (y) => hi - (y - top) / (base - top) * (hi - lo);
    axes(X, Y, lo, hi, a, b, bottom, won);
    const bw = Math.max(1, Math.min(14, cw * .68));
    for (let i = a; i <= b; i++) {
      const x = X(i), c = s.close[i] >= s.open[i] ? C.up : C.down;
      cx.fillStyle = c; cx.globalAlpha = .38; const v = s.vol[i] / vm * vh; cx.fillRect(x - bw / 2, bottom - v, bw, v); cx.globalAlpha = 1;
      cx.fillRect(x - .5, Y(s.high[i]), 1, Math.max(1, Y(s.low[i]) - Y(s.high[i])));
      const y1 = Y(Math.max(s.open[i], s.close[i])), y2 = Y(Math.min(s.open[i], s.close[i])); cx.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1));
    }
    for (const [k, col] of [['ma20', '#d9dde3'], ['ma60', '#7d8693']]) { cx.strokeStyle = col; cx.lineWidth = 1.3; cx.beginPath(); let on = 0; for (let i = a; i <= b; i++) if (s[k][i] != null) cx[on++ ? 'lineTo' : 'moveTo'](X(i), Y(s[k][i])); cx.stroke(); }
    // 체결 표시
    const mark = (x, col, fg, label) => {
      const buy = x.side === 'buy', px = X(x.d), py = buy ? Y(s.low[x.d]) + 7 : Y(s.high[x.d]) - 7, g = buy ? 1 : -1;
      cx.fillStyle = col; cx.beginPath(); cx.moveTo(px, py); cx.lineTo(px + 6, py + g * 7); cx.lineTo(px - 6, py + g * 7); cx.fill();
      cx.font = '600 11.5px "IBM Plex Sans KR", sans-serif'; const w = cx.measureText(label).width + 10; const lx = Math.max(w / 2 + 2, Math.min(R - w / 2 - 2, px)); cx.fillRect(lx - w / 2, buy ? py + 7 : py - 25, w, 18); cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(label, lx, buy ? py + 16.5 : py - 15.5);
    };
    const short = n > 260 || W < 640;
    for (const x of D.trades) if (x.code === s.code && x.d >= a && x.d <= b) mark(x, C.ai, '#191204', (x.side === 'buy' ? '매수' : '매도') + (short ? '' : ' ' + x.qty));
    for (const x of mine) if (x.code === s.code && x.d >= a && x.d <= b) mark(x, C.me, '#04211b', '내 ' + (x.side === 'buy' ? '매수' : '매도'));
    const up = s.close[t] >= (s.close[t - 1] ?? s.close[t]), yc = Y(s.close[t]);
    cx.strokeStyle = up ? C.up : C.down; cx.setLineDash([2, 3]); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(0, yc); cx.lineTo(R, yc); cx.stroke(); cx.setLineDash([]);
    tag(yc, won(s.close[t]), up ? '#cf2f43' : '#2563d4');
    const i = cross(X, a, b, bottom, unY, won) ?? t, ch = i ? s.close[i] / s.close[i - 1] - 1 : 0;
    $('legend').innerHTML = `<p><b>${esc(s.name)}</b><b class="${cls(ch)}">${won(s.close[i])}</b><span class="${cls(ch)}">${pct(ch)}</span></p><p><span>시 ${won(s.open[i])}</span><span>고 ${won(s.high[i])}</span><span>저 ${won(s.low[i])}</span><span>거래량 ${won(s.vol[i])}</span>${W > 640 ? '<span style="color:#d9dde3">20일선</span><span>60일선</span>' : ''}</p>`;
  }

  function race() {
    const sets = [['그냥 보유', holdCurve, C.hold], ['나', myCurve, C.me], ['Claude', aiCurve, C.ai]], [a, b, n] = windowOf();
    const R = W - AX(), bottom = H - 26, top = 74, r = (v) => (v / D.seed - 1) * 100;
    let lo = Infinity, hi = -Infinity; for (const [, v] of sets) for (let i = a; i <= b; i++) { lo = Math.min(lo, r(v[i])); hi = Math.max(hi, r(v[i])); }
    const pad = Math.max(1, (hi - lo) * .08); lo -= pad; hi += pad;
    const X = (i) => (i - a + 1) / (n + 2) * R, Y = (v) => top + (hi - v) / (hi - lo) * (bottom - 8 - top), unY = (y) => hi - (y - top) / (bottom - 8 - top) * (hi - lo), f = (v) => (v > 0 ? '+' : '') + v.toFixed(v % 1 ? 1 : 0) + '%';
    axes(X, Y, lo, hi, a, b, bottom, f);
    if (lo < 0 && hi > 0) { cx.strokeStyle = '#59616d'; cx.beginPath(); cx.moveTo(0, Y(0)); cx.lineTo(R, Y(0)); cx.stroke(); }
    const g = cx.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, 'rgba(242,165,31,.22)'); g.addColorStop(1, 'rgba(242,165,31,0)');
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(X(a), bottom); for (let i = a; i <= b; i++) cx.lineTo(X(i), Y(r(aiCurve[i]))); cx.lineTo(X(b), bottom); cx.fill();
    for (const [, v, c] of sets) { cx.strokeStyle = c; cx.lineWidth = 2; cx.lineJoin = 'round'; cx.beginPath(); for (let i = a; i <= b; i++) cx[i > a ? 'lineTo' : 'moveTo'](X(i), Y(r(v[i]))); cx.stroke(); }
    let ys = sets.map(([, v, c]) => [Y(r(v[t])), r(v[t]), c]).sort((p, q) => p[0] - q[0]); ys.forEach((e, i) => { if (i) e[0] = Math.max(e[0], ys[i - 1][0] + 21); }); ys.forEach(([y, v, c]) => tag(y, f(+v.toFixed(1)), c, '#111'));
    const i = cross(X, a, b, bottom, unY, (v) => f(+v.toFixed(1))) ?? t;
    $('legend').innerHTML = `<p><b>수익률 비교</b><span>${day(i)}</span></p><p>${[...sets].reverse().map(([nm, v, c]) => `<span style="color:${c}">${nm} ${pct(v[i] / D.seed - 1)}</span>`).join('')}</p>`;
  }

  // ── 3D: 종목마다 시작일 대비 등락을 산줄기로
  const logs = S.map((s) => s.close.map((c) => Math.log(c / s.close[0]))), mins = logs.map((l) => Math.min(...l)), span = Math.max(...logs.map((l, i) => Math.max(...l) - mins[i]));
  const order = S.map((_, i) => i).sort((a, b) => Math.max(...logs[b]) - mins[b] - Math.max(...logs[a]) + mins[a]); let yaw = 0, want = 0;
  function ridge() {
    const L = 14, R = W - (W < 640 ? 118 : 180), mid = (L + R) / 2, half = (R - L) / 2, step = Math.max(1, Math.floor(N / 300));
    const P = (row, d, h) => { const z = 1 - row / (S.length - 1), k = 1 / (1 + z * .6), base = H * .95 - H * .5 * (1 - k) / .375; return [mid + (d / (N - 1) * 2 - 1) * half * (k * .8 + .2) + yaw * z * 90, base - h * H * .4 * k, base]; };
    const ht = (i, d) => .04 + .96 * (logs[i][d] - mins[i]) / span, names = [];
    order.forEach((i, row) => {
      const pts = []; for (let d = 0; d < t; d += step) pts.push([d, ...P(row, d, ht(i, d))]); pts.push([t, ...P(row, t, ht(i, t))]);
      const base = pts[0][3], on = i === sel, end = pts.at(-1), up = logs[i][t] >= 0, top = Math.min(...pts.map((p) => p[2])), g = cx.createLinearGradient(0, top, 0, base + 1);
      const rgb = up ? '245,71,91' : '76,141,255';
      const shape = () => { cx.beginPath(); cx.moveTo(pts[0][1], base); for (const p of pts) cx.lineTo(p[1], p[2]); cx.lineTo(end[1], base); cx.closePath(); };
      cx.fillStyle = C.bg; shape(); cx.fill(); g.addColorStop(0, `rgba(${rgb},${on ? .55 : .26})`); g.addColorStop(1, `rgba(${rgb},.02)`); cx.fillStyle = g; shape(); cx.fill();
      cx.lineWidth = .7; for (let k = 1; k < 6; k++) { cx.strokeStyle = `rgba(${rgb},${.1 + k * .04})`; cx.beginPath(); pts.forEach((p, n) => cx[n ? 'lineTo' : 'moveTo'](p[1], base + (p[2] - base) * k / 6)); cx.stroke(); }
      cx.strokeStyle = on ? '#fff' : `rgb(${rgb})`; cx.lineWidth = on ? 2.4 : 1.5; cx.lineJoin = 'round'; cx.beginPath(); pts.forEach((p, n) => cx[n ? 'lineTo' : 'moveTo'](p[1], p[2])); cx.stroke();
      for (const x of D.trades) if (x.d <= t && by[x.code] === i) { const [px, py] = P(row, x.d, ht(i, x.d)); cx.fillStyle = C.ai; cx.beginPath(); if (x.side === 'buy') { cx.moveTo(px, py - 11); cx.lineTo(px + 5, py - 3); cx.lineTo(px - 5, py - 3); } else { cx.moveTo(px, py - 3); cx.lineTo(px + 5, py - 11); cx.lineTo(px - 5, py - 11); } cx.fill(); }
      names.push([base - 8, i, on, up]);
    });
    for (let r = names.length - 2; r >= 0; r--) names[r][0] = Math.min(names[r][0], names[r + 1][0] - 18);
    cx.textBaseline = 'middle';
    for (const [y, i, on, up] of names) { cx.font = (on ? '600 ' : '') + FONT; cx.textAlign = 'right'; cx.fillStyle = up ? C.up : C.down; const v = (Math.exp(logs[i][t]) - 1) * 100, s = (v > 0 ? '+' : '') + v.toFixed(0) + '%'; cx.fillText(s, W - 12, y); cx.fillStyle = on ? '#fff' : C.muted; if (W >= 640) cx.fillText(S[i].name, W - 62, y); else cx.fillText(S[i].name.slice(0, 6), W - 50, y); }
    $('legend').innerHTML = `<p><b>여덟 종목 지형</b><span>${day(t)}</span></p><p>높이는 등락 폭(로그), 삼각형은 Claude의 매매</p>`;
  }
  const chart = () => { cx.clearRect(0, 0, W, H); ({ candle, race, ridge })[view](); };

  // ── 패널
  $('watch').innerHTML = S.map((s, i) => `<button type="button" data-i="${i}"><strong>${esc(s.name)}<small>${s.code}</small></strong><canvas></canvas><span></span></button>`).join('');
  const rows = [...$('watch').children]; rows.forEach((b) => { b.g = fit(b.querySelector('canvas'), 52, 26); });
  function renderWatch() {
    rows.forEach((b, i) => {
      const c = S[i].close, r = t ? c[t] / c[t - 1] - 1 : 0, a = Math.max(0, t - 59), w = c.slice(a, t + 1), lo = Math.min(...w), hi = Math.max(...w), g = b.g;
      b.setAttribute('aria-pressed', i === sel); b.lastChild.className = cls(r); b.lastChild.innerHTML = `${won(c[t])}<small>${pct(r)}</small>`;
      g.clearRect(0, 0, 52, 26); g.strokeStyle = w.at(-1) >= w[0] ? C.up : C.down; g.lineWidth = 1.4; g.beginPath(); w.forEach((v, k) => g[k ? 'lineTo' : 'moveTo'](k / 59 * 50 + 1, 24 - (v - lo) / (hi - lo || 1) * 22)); g.stroke();
    });
  }
  function renderTop() {
    const r = [['Claude', aiCurve, C.ai], ['나', myCurve, C.me], ['그냥 보유', holdCurve, C.hold]];
    $('score').innerHTML = r.map(([n, v, c], k) => `<div${k ? '' : ' class="lead"'}><span><i style="background:${c}"></i>${n}</span><b>${won(v[t])}원</b><em class="${cls(v[t] - D.seed)}">${pct(v[t] / D.seed - 1)}</em></div>`).join('');
    const x = D.trades.findLast((a) => a.d <= t);
    $('toast').innerHTML = x ? `<b>Claude</b><strong>${day(x.d)} ${esc(S[by[x.code]].name)} ${x.qty}주 ${x.side === 'buy' ? '매수' : '매도'}</strong>${esc(x.why)}` : 'Claude가 첫 60일의 흐름을 지켜보는 중입니다.';
    $('scrub').value = t; $('scrub').setAttribute('aria-valuetext', day(t)); $('date').textContent = day(t);
  }
  function renderBook() {
    const s = S[sel], me = account(mine, t), a = who === 'ai' ? account(D.trades, t) : me;
    $('tName').textContent = s.name; $('tDate').textContent = day(t); $('tPrice').textContent = won(s.close[t]) + '원'; $('tCash').textContent = won(me.cash) + '원'; $('tHold').textContent = me.q[sel] + '주';
    const h = S.map((s, i) => ({ n: s.name, q: a.q[i], avg: a.cost[i] / a.q[i], v: a.q[i] * s.close[t], r: a.q[i] * s.close[t] / a.cost[i] - 1, c: TINT[i] })).filter((x) => x.q).sort((x, y) => y.v - x.v);
    h.push({ n: '현금', v: a.cash, c: '#343a44', cash: 1 });
    let ang = -Math.PI / 2;
    $('donut').innerHTML = h.filter((x) => x.v > 0).map((x) => {
      const f = Math.min(.99999, x.v / a.total), e = ang + f * 2 * Math.PI, P = (r, q) => `${100 + r * Math.cos(q)} ${100 + r * Math.sin(q)}`, big = f > .5 ? 1 : 0;
      const d = `<path d="M${P(96, ang)}A96 96 0 ${big} 1 ${P(96, e)}L${P(70, e)}A70 70 0 ${big} 0 ${P(70, ang)}z" fill="${x.c}" stroke="${C.bg}" stroke-width="3"><title>${esc(x.n)} ${(f * 100).toFixed(1)}%</title></path>`;
      ang = e; return d;
    }).join('') + `<text x="100" y="102">${man(a.total)}</text><text class="s" x="100" y="124">원</text>`;
    $('holdRows').innerHTML = h.map((x) => `<tr><td><i style="background:${x.c}"></i>${esc(x.n)}</td><td>${x.cash ? '' : won(x.q)}</td><td>${x.cash ? '' : won(x.avg)}</td><td>${won(x.v)}</td><td>${(x.v / a.total * 100).toFixed(1)}%</td><td class="${x.cash ? '' : cls(x.r)}">${x.cash ? '' : pct(x.r)}</td></tr>`).join('');
    const log = [...D.trades.map((x) => ({ ...x, ai: 1 })), ...mine].filter((x) => x.d <= t).sort((x, y) => y.d - x.d);
    $('log').innerHTML = log.length ? log.map((x) => `<li><time>${day(x.d)}</time><div><span class="${x.ai ? 'ai' : 'me'}">${x.ai ? 'Claude' : '나'}</span> ${esc(S[by[x.code]].name)} ${x.qty}주 <span class="${x.side === 'buy' ? 'u' : 'd'}">${x.side === 'buy' ? '매수' : '매도'}</span></div>${x.why ? `<p>${esc(x.why)}</p>` : ''}</li>`).join('') : '<li class="empty">아직 매매가 없습니다.</li>';
  }
  function render() { renderTop(); renderWatch(); renderBook(); chart(); }

  // ── 재생
  let raf = 0, prev = 0, acc = 0, slow = 0;
  const icon = () => { $('play').querySelector('path').setAttribute('d', playing ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M3 1.5 14 8 3 14.5z'); const s = playing ? '멈추기' : '처음부터 재생'; const l = !playing && t < N - 1 ? '이어서 재생' : s; $('play').lastElementChild.textContent = l; $('play').setAttribute('aria-label', l); };
  const wake = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  function loop(now) {
    raf = 0; const dt = Math.min(100, now - prev); prev = now; let more = false;
    if (view === 'ridge' && Math.abs(want - yaw) > .002) { yaw += (want - yaw) * .09; more = true; }
    if (playing) {
      acc += dt * speed * N / 40000; const n = Math.floor(acc); acc -= n;     // 1배속이면 전체가 40초
      if (n) { t = Math.min(N - 1, t + n); renderTop(); renderWatch(); if (now - slow > 150 || t === N - 1) { slow = now; renderBook(); } }
      if (t === N - 1) { playing = false; icon(); } else more = true;
    }
    chart(); if (more) wake();
  }
  const press = (box, b) => [...box.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
  const stop = () => { playing = false; icon(); };
  $('play').onclick = () => { playing = !playing; if (playing && t === N - 1) t = 0; if (!playing) render(); icon(); wake(); };
  $('scrub').max = N - 1; $('scrub').oninput = (e) => { t = +e.target.value; stop(); render(); };
  $('speed').onclick = () => { speed = { 1: 2, 2: 4, 4: 1 }[speed]; $('speed').textContent = speed + '배'; };
  $('watch').onclick = (e) => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.i; render(); } };
  $('views').onclick = (e) => { const b = e.target.closest('button'); if (b) { view = b.dataset.v; press($('views'), b); $('ranges').style.visibility = view === 'ridge' ? 'hidden' : ''; if (view === 'race' && range !== 0) $('ranges').lastElementChild.click(); chart(); } };
  $('ranges').onclick = (e) => { const b = e.target.closest('button'); if (b) { range = +b.dataset.n; press($('ranges'), b); chart(); } };
  $('who').onclick = (e) => { const b = e.target.closest('button'); if (b) { who = b.dataset.who; press($('who'), b); renderBook(); } };
  cv.onpointermove = (e) => { const r = cv.getBoundingClientRect(); hover = { x: e.clientX - r.left, y: e.clientY - r.top }; if (!calm) want = .5 - hover.x / W; wake(); };
  cv.onpointerleave = () => { hover = null; wake(); };

  // ── 내 주문
  $('ticket').onsubmit = (e) => {
    e.preventDefault(); const side = e.submitter?.value || 'buy', qty = Math.floor(+$('qty').value), s = S[sel]; if (!(qty > 0)) return; stop();
    const next = [...mine, { d: t, code: s.code, side, qty, price: s.close[t], why: $('memo').value.trim() }].sort((a, b) => a.d - b.d);
    if (!valid(next)) { $('msg').textContent = side === 'buy' ? '현금이 모자랍니다. 수량을 줄여 보세요.' : '가진 수량보다 많이 팔 수 없습니다.'; return; }
    mine = next; save(); $('memo').value = ''; who = 'me'; press($('who'), $('who').lastElementChild);
    $('msg').textContent = `${s.name} ${qty}주를 ${side === 'buy' ? '샀습니다' : '팔았습니다'}.` + (t < N - 1 ? ' 재생해서 결과를 보세요.' : ''); render();
  };
  function save() { myCurve = curve(mine); try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} }
  document.querySelector('.qty').onclick = (e) => { const p = +e.target.dataset.p; if (p) $('qty').value = Math.max(1, Math.floor(account(mine, t).cash * p / S[sel].close[t])); };
  $('reset').onclick = () => { mine = []; save(); $('msg').textContent = '내 기록을 지웠습니다.'; render(); };

  const note = `${D.source}의 실제 일별 시세. 매매는 종목명과 날짜를 가린 채 Claude가 미리 내린 결정입니다. 수수료·세금 제외, 투자 조언 아님.`;
  $('note').textContent = note; document.body.dataset.note = note;
  press($('ranges'), $('ranges').querySelector(`[data-n="${range}"]`));
  icon(); new ResizeObserver(() => { const r = $('stage').getBoundingClientRect(); W = r.width; H = r.height; fit(cv, W, H); chart(); }).observe($('stage')); render();
  document.fonts?.ready.then(chart);
})();
