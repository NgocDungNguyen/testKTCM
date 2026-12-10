(function () {
  const CFG = window.KTCM_CONFIG;
  const { SEATS, ROW_INFO, TIERS, byId, vnd, label, short, sortIds, quote } = window.KTCM;
  const { store, fetchBooked, burst, constellation, reduce, STAR_PATH } = window.KTCMUI;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = s => document.querySelector(s);

  const U = 30;                               // 1 đơn vị ghế = 30px trong viewBox
  const VB = { x: -540, y: -165, w: 1080, h: 1070 };
  const map = $('#map');
  const viewport = $('#viewport');
  const tip = $('#tip');
  const cart = $('.cart');
  const els = new Map();
  let booked = new Set(CFG.BOOKED);
  let selected = new Set(store.get('seats', []).filter(id => byId.has(id)));

  const make = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  const isTaken = s => s.locked || booked.has(s.id);

  /* ---------- dựng khán phòng ---------- */
  function build() {
    map.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
    const deco = make('g', { 'aria-hidden': 'true' }, map);
    make('path', { class: 'beam', d: 'M-170 -90L-120 -90L-40 620L-420 620Z' }, deco);
    make('path', { class: 'beam', d: 'M120 -90L170 -90L420 620L40 620Z' }, deco);
    make('path', { class: 'stage-shape', d: 'M-310 -165H310Q270 -52 0 -48Q-270 -52 -310 -165Z' }, deco);
    make('text', { class: 'stage-text', x: 0, y: -90, 'text-anchor': 'middle' }, deco).textContent = 'Sân khấu';
    make('line', { class: 'floor-dash', x1: -480, x2: 480, y1: 24.6 * U, y2: 24.6 * U }, deco);
    make('text', { class: 'floor-text', x: 0, y: 26.1 * U, 'text-anchor': 'middle' }, deco).textContent = 'Tầng 2';

    ROW_INFO.forEach(info => {
      const row = make('g', { class: 'row' }, map);
      row.style.setProperty('--r', info.index);
      [-16.6, 16.6].forEach(x => {
        make('text', { class: 'row-label', x: x * U, y: info.y * U + 6, 'text-anchor': 'middle', 'aria-hidden': 'true' }, row).textContent = info.row;
      });
      SEATS.filter(s => s.rowIndex === info.index).forEach(s => {
        const g = make('g', {
          class: 'seat', 'data-id': s.id, 'data-tier': s.tier, role: 'button', tabindex: -1,
          transform: `translate(${(s.x * U).toFixed(1)} ${(s.y * U).toFixed(1)})`
        }, row);
        make('rect', { class: 'hit', x: -15, y: -15, width: 30, height: 30 }, g);
        make('circle', { class: 'halo', r: 15 }, g);
        const chair = make('g', { class: 'chair' }, g);
        make('path', { class: 'body', d: 'M-12 -6Q-12 -13 -5 -13H5Q12 -13 12 -6V7H-12ZM-13 9H13Q13 13 9 13H-9Q-13 13 -13 9Z' }, chair);
        make('text', { y: 3 }, chair).textContent = s.num;
        make('path', { class: 'sel-star', d: STAR_PATH, transform: 'translate(3 -19) scale(.62)' }, g);
        els.set(s.id, g);
      });
    });
  }

  function paintSeat(id) {
    const s = byId.get(id), el = els.get(id);
    const taken = isTaken(s), on = selected.has(id);
    el.setAttribute('aria-pressed', String(on));
    if (taken) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
    el.setAttribute('aria-label', `${label(s)}, ${TIERS[s.tier].name}, ${vnd(TIERS[s.tier].price)}, ${taken ? 'đã đặt' : on ? 'đang chọn' : 'còn trống'}`);
  }

  /* ---------- giỏ ghế ---------- */
  let shownTotal = 0, countRaf = 0;
  function countTo(value) {
    const el = $('#total');
    cancelAnimationFrame(countRaf);
    const from = shownTotal, start = performance.now();
    shownTotal = value;
    if (reduce.matches) { el.textContent = vnd(value); return; }
    const step = now => {
      const t = Math.min(1, (now - start) / 450);
      el.textContent = vnd(Math.round((from + (value - from) * (1 - Math.pow(1 - t, 3))) / 1000) * 1000);
      if (t < 1) countRaf = requestAnimationFrame(step);
    };
    countRaf = requestAnimationFrame(step);
  }

  function renderCart() {
    const ids = sortIds([...selected]);
    const list = $('.picked');
    list.textContent = '';
    ids.forEach(id => {
      const s = byId.get(id), t = TIERS[s.tier];
      const li = document.createElement('li');
      const dot = document.createElement('i');
      dot.style.background = t.color;
      const info = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = short(s);
      const small = document.createElement('small');
      small.textContent = `${t.name} · ${vnd(t.price)}`;
      info.append(b, small);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Bỏ ghế ${label(s)}`);
      remove.addEventListener('click', () => toggle(id));
      li.append(dot, info, remove);
      list.appendChild(li);
    });
    $('.cart-empty').hidden = ids.length > 0;
    $('#count').textContent = `${ids.length} ghế`;
    $('#next').disabled = ids.length === 0;
    countTo(quote(ids).subtotal);
    constellation($('#cons'), ids);
    store.set('seats', ids);
  }

  function say(text) { $('#announce').textContent = text; }
  function notice(text) {
    const n = $('#map-notice');
    n.textContent = text;
    n.hidden = !text;
    clearTimeout(notice.t);
    if (text) notice.t = setTimeout(() => { n.hidden = true; }, 6000);
  }

  function toggle(id) {
    const s = byId.get(id), el = els.get(id);
    if (isTaken(s)) {
      el.classList.remove('shake');
      void el.getBoundingClientRect();
      el.classList.add('shake');
      say(`Ghế ${label(s)} đã được đặt`);
      return;
    }
    if (selected.has(id)) {
      selected.delete(id);
      say(`Đã bỏ ghế ${label(s)}`);
    } else {
      if (selected.size >= CFG.MAX_SEATS) { notice(`Mỗi đơn tối đa ${CFG.MAX_SEATS} ghế. Bỏ bớt một ghế để chọn ghế khác.`); return; }
      selected.add(id);
      const r = el.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, TIERS[s.tier].color);
      say(`Đã chọn ghế ${label(s)}, ${vnd(TIERS[s.tier].price)}`);
    }
    paintSeat(id);
    renderCart();
  }

  /* ---------- chuột, chạm, bàn phím ---------- */
  let dragged = false;
  map.addEventListener('click', e => {
    if (dragged) return;
    if (zoomedOut()) {
      const r = viewport.getBoundingClientRect();
      setZoom(comfortZoom(), e.clientX - r.left, e.clientY - r.top);
      return;
    }
    const g = e.target.closest('.seat');
    if (g) { setCurrent(g.dataset.id, false); toggle(g.dataset.id); showView(g.dataset.id, true); }
  });

  function showTip(g) {
    const s = byId.get(g.dataset.id), r = g.getBoundingClientRect();
    tip.textContent = '';
    const title = document.createElement('strong');
    title.textContent = `${s.floor === 2 ? 'Tầng 2 · ' : ''}Ghế ${s.row}${s.num}`;
    tip.append(title, document.createTextNode(isTaken(s) ? 'Đã đặt' : `${TIERS[s.tier].name} · ${vnd(TIERS[s.tier].price)}`));
    const half = tip.offsetWidth / 2 + 8;
    tip.style.left = `${Math.min(innerWidth - half, Math.max(half, r.left + r.width / 2))}px`;
    tip.style.top = `${r.top}px`;
    tip.classList.add('on');
  }
  const hideTip = () => tip.classList.remove('on');
  map.addEventListener('pointerover', e => { const g = e.target.closest('.seat'); if (g && e.pointerType === 'mouse') showTip(g); });
  map.addEventListener('pointerout', hideTip);
  map.addEventListener('focusin', e => { const g = e.target.closest('.seat'); if (g && g.matches(':focus-visible')) showTip(g); });
  map.addEventListener('focusout', hideTip);
  addEventListener('scroll', hideTip, { passive: true });

  let currentId = null;
  function setCurrent(id, focus) {
    if (currentId) els.get(currentId).setAttribute('tabindex', -1);
    currentId = id;
    const el = els.get(id);
    el.setAttribute('tabindex', 0);
    if (focus) { el.focus(); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  map.addEventListener('keydown', e => {
    const g = e.target.closest('.seat');
    if (!g) return;
    const s = byId.get(g.dataset.id);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(s.id); return; }
    let next = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const row = SEATS.filter(o => o.rowIndex === s.rowIndex).sort((a, b) => a.x - b.x);
      next = row[row.indexOf(s) + (e.key === 'ArrowLeft' ? -1 : 1)];
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const target = s.rowIndex + (e.key === 'ArrowUp' ? -1 : 1);
      next = SEATS.filter(o => o.rowIndex === target).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    } else return;
    e.preventDefault();
    if (next) setCurrent(next.id, true);
  });

  /* ---------- phóng to, kéo ---------- */
  let zoom = 1;
  const baseWidth = () => viewport.clientWidth;
  const maxZoom = () => Math.max(2.5, 42 * VB.w / U / baseWidth());
  function setZoom(z, cx, cy) {
    const before = zoom;
    zoom = Math.min(maxZoom(), Math.max(1, z));
    const ax = cx === undefined ? viewport.clientWidth / 2 : cx;
    const ay = cy === undefined ? viewport.clientHeight / 2 : cy;
    const left = (viewport.scrollLeft + ax) * (zoom / before) - ax;
    const top = (viewport.scrollTop + ay) * (zoom / before) - ay;
    map.style.width = `${zoom * 100}%`;
    syncHint();
    viewport.scrollLeft = left;
    viewport.scrollTop = top;
    hideTip();
  }
  const compact = () => matchMedia('(max-width: 1060px)').matches;
  // điện thoại: đang xem toàn cảnh (ghế quá nhỏ để chạm chính xác)
  const zoomedOut = () => compact() && zoom < comfortZoom() * 0.9;
  const hint = document.getElementById('map-hint');
  const syncHint = () => { if (hint) hint.hidden = !zoomedOut(); };
  function overview(smooth) {
    setZoom(1);
    viewport.scrollTo({ left: 0, top: 0, behavior: smooth && !reduce.matches ? 'smooth' : 'auto' });
  }
  const comfortZoom = () => Math.max(1, 30 * VB.w / U / baseWidth());   // mỗi ghế rộng ~30px
  // tầng 2 chia hai khối, giữa là khoảng trống, nên trên điện thoại ngắm vào khối trái
  const SPOTS = { sao: [0, 4], nguoi: [0, 13], tho: [-9.8, 28.2] };
  function centre([xUnits, yUnits], smooth) {
    const scale = map.clientWidth / VB.w;
    const y = (yUnits * U - VB.y) * scale;
    const behavior = smooth && !reduce.matches ? 'smooth' : 'auto';
    if (compact()) viewport.scrollTo({ left: (xUnits * U - VB.x) * scale - viewport.clientWidth / 2, top: y - viewport.clientHeight / 2, behavior });
    else scrollTo({ top: map.getBoundingClientRect().top + scrollY + y - innerHeight / 2, behavior });
  }

  document.querySelector('.zoom').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.zoom === 'in') setZoom(zoom * 1.3);
    else if (b.dataset.zoom === 'out') setZoom(zoom / 1.3);
    else if (b.dataset.zoom === 'fit') setZoom(1);
    else {
      if (compact() && zoom < comfortZoom()) setZoom(comfortZoom());
      centre(SPOTS[b.dataset.jump === 'floor2' ? 'tho' : 'sao'], true);
    }
  });

  let pinch = null;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  // Khi đang chụm ngón: chỉ phóng bằng transform (rẻ, chạy trên GPU).
  // Nhấc tay mới đổi kích thước thật một lần, thay vì dựng lại 700 ghế ở mỗi lần chạm.
  viewport.addEventListener('touchstart', e => {
    dragged = false;
    if (e.touches.length === 2) {
      const r = viewport.getBoundingClientRect();
      const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
      pinch = { d: dist(e.touches), z: zoom, target: zoom, cx, cy };
      map.style.transformOrigin = `${viewport.scrollLeft + cx}px ${viewport.scrollTop + cy}px`;
      map.style.willChange = 'transform';
      hideTip();
    }
  }, { passive: true });
  viewport.addEventListener('touchmove', e => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      dragged = true;
      pinch.target = Math.min(maxZoom(), Math.max(1, pinch.z * dist(e.touches) / pinch.d));
      map.style.transform = `scale(${(pinch.target / pinch.z).toFixed(4)})`;
    }
  }, { passive: false });
  const endPinch = () => {
    if (!pinch) return;
    const p = pinch; pinch = null;
    map.style.transform = ''; map.style.willChange = ''; map.style.transformOrigin = '';
    setZoom(p.target, p.cx, p.cy);
  };
  viewport.addEventListener('touchend', e => { if (e.touches.length < 2) endPinch(); });
  viewport.addEventListener('touchcancel', endPinch);

  let drag = null;
  viewport.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragged = false;
    drag = { x: e.clientX, y: e.clientY, l: viewport.scrollLeft, t: viewport.scrollTop };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) dragged = true;
    if (dragged) { viewport.scrollLeft = drag.l - dx; viewport.scrollTop = drag.t - dy; }
  });
  addEventListener('pointerup', () => { drag = null; });

  /* ---------- lọc theo hạng ---------- */
  const chips = Array.from(document.querySelectorAll('button.chip'));
  function filter(tier) {
    chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.tier === tier)));
    map.classList.toggle('filtering', !!tier);
    els.forEach((el, id) => el.classList.toggle('match', byId.get(id).tier === tier && !isTaken(byId.get(id))));
  }
  chips.forEach(c => c.addEventListener('click', () => {
    const on = c.getAttribute('aria-pressed') !== 'true';
    filter(on ? c.dataset.tier : null);
    if (compact()) overview(true);          // thấy trọn các hàng của hạng này
    else if (on) centre(SPOTS[c.dataset.tier], true);
  }));

  /* ---------- tầm nhìn từ ghế ---------- */
  // Mô hình ước lượng (mét): mép sân khấu z = 0, khán phòng về phía z dương, sân khấu cao 1 m.
  const sv = $('#seatview'), scene = $('#sv-scene');
  const W = 320, H = 180, F = 230;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function eyeOf(s) {
    if (s.floor === 2) return [s.x * 0.52, 6.6 + (s.y - 27.2) * 0.45, 15 + (s.y - 27.2) * 0.95];
    return [s.x * 0.52, 1.15 + s.rowIndex * 0.14, 2 + s.y * 0.92];
  }
  function camera(eye) {
    const f = norm(sub([0, 3, -4], eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    return p => { const d = sub(p, eye), z = Math.max(0.05, dot(d, f)); return [W / 2 + F * dot(d, r) / z, H / 2 - F * dot(d, u) / z, z]; };
  }
  const pts = (P, list) => list.map(p => P(p).slice(0, 2).map(n => n.toFixed(1)).join(' ')).join(' L');
  const poly = (P, list, attrs) => `<path d="M${pts(P, list)}Z" ${attrs}/>`;

  function drawScene(s) {
    const eye = eyeOf(s), P = camera(eye);
    let g = `<defs>
      <linearGradient id="svg-back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07102F"/><stop offset="1" stop-color="#1F327F"/></linearGradient>
      <linearGradient id="svg-stage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4317"/><stop offset="1" stop-color="#b98a22"/></linearGradient>
      <linearGradient id="svg-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EBEDE3" stop-opacity=".05"/><stop offset="1" stop-color="#EBEDE3" stop-opacity=".32"/></linearGradient>
    </defs><rect width="${W}" height="${H}" fill="#050B22"/>`;
    // phông nền, trăng, sao
    g += poly(P, [[-7, 1, -9], [7, 1, -9], [7, 9, -9], [-7, 9, -9]], 'fill="url(#svg-back)"');
    const m = P([2.6, 6.4, -8.95]), mr = F * 0.95 / m[2];
    g += `<circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="${mr.toFixed(1)}" fill="#E4B028"/><circle cx="${(m[0] + mr * .45).toFixed(1)}" cy="${(m[1] - mr * .3).toFixed(1)}" r="${(mr * .85).toFixed(1)}" fill="#0d1a52"/>`;
    [[-4.5, 7.6], [-2.2, 8.2], [-5.6, 5.4], [0.4, 7.1], [5.2, 8.1], [-1, 5.9]].forEach(([x, y]) => {
      const p = P([x, y, -8.95]);
      g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${Math.max(.6, F * .05 / p[2]).toFixed(1)}" fill="#EBEDE3"/>`;
    });
    // sàn sân khấu và cánh gà
    g += poly(P, [[-7, 1, -9], [7, 1, -9], [7, 1, 0], [-7, 1, 0]], 'fill="url(#svg-stage)"');
    [-1, 1].forEach(side => [-2.2, -5.2].forEach(z => {
      g += poly(P, [[side * 6, 1, z], [side * 4.9, 1, z], [side * 4.9, 8.4, z], [side * 6, 8.4, z]], 'fill="#152567"');
    }));
    // hai nhân vật dưới hai luồng đèn
    [[-1.1, '#E4B028'], [1.2, '#9DB2FF']].forEach(([x, c]) => {
      const z = -3.6;
      g += poly(P, [[x - 0.15, 9.5, z], [x + 0.15, 9.5, z], [x + 1, 1, z], [x - 1, 1, z]], 'fill="url(#svg-beam)"');
      const feet = P([x, 1, z]), head = P([x, 2.62, z]), sc = F / feet[2];
      g += `<path d="M${(feet[0] - .3 * sc).toFixed(1)} ${feet[1].toFixed(1)}L${(feet[0] + .3 * sc).toFixed(1)} ${feet[1].toFixed(1)}L${(head[0] + .22 * sc).toFixed(1)} ${(head[1] + .26 * sc).toFixed(1)}L${(head[0] - .22 * sc).toFixed(1)} ${(head[1] + .26 * sc).toFixed(1)}Z" fill="${c}"/>`;
      g += `<circle cx="${head[0].toFixed(1)}" cy="${head[1].toFixed(1)}" r="${(.13 * sc).toFixed(1)}" fill="${c}"/>`;
    });
    // khung sân khấu (tường có ô mở) và mặt trước sân khấu
    const a = P([-6, 1, -0.4]), b = P([6, 1, -0.4]), c = P([6, 8.2, -0.4]), d = P([-6, 8.2, -0.4]);
    const hole = [a, b, c, d].map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L');
    g += `<path fill-rule="evenodd" fill="#0B1849" d="M-2000 -2000H2320V2180H-2000Z M${hole}Z"/>`;
    g += `<path d="M${d[0].toFixed(1)} ${d[1].toFixed(1)}L${c[0].toFixed(1)} ${c[1].toFixed(1)}" stroke="#E4B028" stroke-width="1.5"/>`;
    g += poly(P, [[-7, 0, 0.02], [7, 0, 0.02], [7, 1, 0.02], [-7, 1, 0.02]], 'fill="#07102F"');
    g += poly(P, [[-7, 1, 0.02], [7, 1, 0.02]], 'stroke="#E4B028" stroke-width="1.2" fill="none"');
    // phía trước mặt: lan can tầng 2 hoặc đầu khán giả hàng trên
    if (s.floor === 2) {
      g += poly(P, [[eye[0] - 4, eye[1] - 0.75, eye[2] - 1.1], [eye[0] + 4, eye[1] - 0.75, eye[2] - 1.1], [eye[0] + 4, eye[1] - 3, eye[2] - 1.1], [eye[0] - 4, eye[1] - 3, eye[2] - 1.1]], 'fill="#07102F"');
      g += poly(P, [[eye[0] - 4, eye[1] - 0.75, eye[2] - 1.1], [eye[0] + 4, eye[1] - 0.75, eye[2] - 1.1]], 'stroke="#E4B028" stroke-width="2" fill="none"');
    } else if (s.rowIndex > 0) {
      [-0.8, -0.27, 0.27, 0.8].forEach(dx => {
        const p = P([eye[0] + dx, eye[1] - 0.2, eye[2] - 0.92]), sc = F / p[2];
        g += `<ellipse cx="${p[0].toFixed(1)}" cy="${(p[1] + .12 * sc).toFixed(1)}" rx="${(.1 * sc).toFixed(1)}" ry="${(.13 * sc).toFixed(1)}" fill="#02061a" opacity=".92"/>`;
        g += `<rect x="${(p[0] - .24 * sc).toFixed(1)}" y="${(p[1] + .3 * sc).toFixed(1)}" width="${(.48 * sc).toFixed(1)}" height="${(.6 * sc).toFixed(1)}" rx="${(.12 * sc).toFixed(1)}" fill="#02061a" opacity=".92"/>`;
      });
    }
    return g;
  }

  function facts(s) {
    const e = eyeOf(s);
    const dist = Math.hypot(e[0], e[2], s.floor === 2 ? e[1] - 1 : 0);
    const ang = Math.atan2(e[0], e[2] + 4) * 180 / Math.PI;
    const side = Math.abs(ang) < 5 ? 'Chính diện' : `Chếch ${ang < 0 ? 'trái' : 'phải'} ${Math.round(Math.abs(ang))}°`;
    return { dist: `≈ ${Math.round(dist)} m`, side, floor: s.floor === 2 ? 'Tầng 2, nhìn xuống' : `Tầng 1, hàng ${s.row}` };
  }

  let svId = null, svClosed = false;
  function showView(id, force) {
    if (!sv || (svClosed && !force)) return;
    if (force) svClosed = false;
    const s = byId.get(id);
    if (!s || id === svId) { if (s) sv.hidden = false; return; }
    svId = id;
    const f = facts(s), t = TIERS[s.tier];
    scene.innerHTML = drawScene(s);
    scene.setAttribute('aria-label', `Mô phỏng tầm nhìn từ ghế ${short(s)}: cách sân khấu ${f.dist.replace('≈ ', 'khoảng ')}, ${f.side.toLowerCase()}, ${f.floor}`);
    $('#sv-seat').textContent = `Tầm nhìn từ ghế ${short(s)}`;
    $('#sv-tier').textContent = `${t.name} · ${vnd(t.price)}`;
    $('#sv-tier').style.setProperty('--c', t.color);
    $('#sv-dist').textContent = f.dist;
    $('#sv-angle').textContent = f.side;
    $('#sv-floor').textContent = f.floor;
    sv.hidden = false;
    document.body.classList.add('sv-open');
    sv.classList.remove('is-new'); void sv.offsetWidth; sv.classList.add('is-new');
  }
  if (sv) {
    $('.sv-close').addEventListener('click', () => { sv.hidden = true; svClosed = true; document.body.classList.remove('sv-open'); });
    map.addEventListener('pointerover', e => { const g = e.target.closest('.seat'); if (g && e.pointerType === 'mouse') showView(g.dataset.id); });
    map.addEventListener('focusin', e => { const g = e.target.closest('.seat'); if (g && g.matches(':focus-visible')) showView(g.dataset.id); });
  }

  /* ---------- giỏ trên điện thoại, đi tiếp ---------- */
  $('.cart-toggle').addEventListener('click', e => {
    const open = cart.classList.toggle('is-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
    e.currentTarget.textContent = open ? 'Thu gọn' : 'Xem ghế';
  });
  $('#next').addEventListener('click', () => { location.href = 'thanh-toan.html'; });

  /* ---------- khởi động ---------- */
  function applyBooked(result) {
    booked = result.booked;
    const lost = [...selected].filter(id => isTaken(byId.get(id)));
    lost.forEach(id => selected.delete(id));
    els.forEach((_, id) => paintSeat(id));
    renderCart();
    if (lost.length) notice(`Ghế ${lost.map(id => short(byId.get(id))).join(', ')} vừa có người đặt. Bạn chọn ghế khác nhé.`);
    else if (result.error) notice('Chưa tải được danh sách ghế đã bán. Hãy tải lại trang trước khi chuyển khoản.');
  }

  build();
  applyBooked({ booked, error: false });
  setCurrent(SEATS.find(s => !isTaken(s)).id, false);
  fetchBooked().then(applyBooked);
  if (compact()) overview(false);          // mở trang: thấy toàn bộ khán phòng
  syncHint();


  const wanted = new URLSearchParams(location.search).get('hang');
  if (wanted && TIERS[wanted]) {
    filter(wanted);
    if (!compact()) setTimeout(() => centre(SPOTS[wanted], true), 400);
  }

  addEventListener('resize', () => { if (!compact() && zoom !== 1) setZoom(1); });
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    selected = new Set(store.get('seats', []));
    fetchBooked().then(applyBooked);
  });
})();
