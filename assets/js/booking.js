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
    if (g) { setCurrent(g.dataset.id, false); toggle(g.dataset.id); }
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
  viewport.addEventListener('touchstart', e => {
    dragged = false;
    if (e.touches.length === 2) pinch = { d: dist(e.touches), z: zoom };
  }, { passive: true });
  viewport.addEventListener('touchmove', e => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      dragged = true;
      const r = viewport.getBoundingClientRect();
      setZoom(pinch.z * dist(e.touches) / pinch.d, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top);
    }
  }, { passive: false });
  viewport.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });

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
