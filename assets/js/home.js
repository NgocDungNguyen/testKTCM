(function () {
  const { store, reduce, fine, STAR_PATH } = window.KTCMUI;
  const { SEATS, TIERS } = window.KTCM;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  /* màn nhung: chỉ diễn một lần, chạm để bỏ qua */
  const curtain = $('.curtain');
  store.set('curtain', true);
  curtain.addEventListener('click', () => { curtain.style.display = 'none'; });
  setTimeout(() => { curtain.style.display = 'none'; }, 1300);

  /* nhạc nền: bắt đầu ngay khi màn nhung mở xong, nút tắt/bật nhớ lựa chọn */
  (function music() {
    const audio = $('#bgm'), btn = $('#sound');
    if (!audio || !btn) return;
    const VOL = 0.4;
    const prefs = { get muted() { try { return localStorage.getItem('ktcm:muted') === '1'; } catch (e) { return false; } },
                    set muted(v) { try { localStorage.setItem('ktcm:muted', v ? '1' : '0'); } catch (e) {} } };
    let fadeTimer = null, waiting = false;
    function ui(playing) {
      btn.classList.toggle('is-playing', playing);
      btn.classList.toggle('is-muted', prefs.muted);
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', playing ? 'Tắt nhạc nền' : 'Bật nhạc nền');
    }
    function fade(to, done) {
      clearInterval(fadeTimer);
      fadeTimer = setInterval(() => {
        const v = audio.volume + (to > audio.volume ? 0.02 : -0.04);
        if ((to > audio.volume && v >= to) || (to <= audio.volume && v <= to)) { audio.volume = Math.max(0, Math.min(1, to)); clearInterval(fadeTimer); if (done) done(); }
        else audio.volume = Math.max(0, Math.min(1, v));
      }, 50);
    }
    function play() {
      const saved = parseFloat(store.get('bgm-t', 0)) || 0;
      if (saved && !audio.currentTime) { try { audio.currentTime = saved; } catch (e) {} }
      audio.volume = 0;
      return audio.play().then(() => { waiting = false; ui(true); fade(VOL); }).catch(() => {
        // trình duyệt chặn tự phát có tiếng: chờ lần chạm/nhấn phím đầu tiên
        waiting = true; ui(false);
      });
    }
    function stop() { fade(0, () => audio.pause()); ui(false); }
    btn.addEventListener('click', () => {
      if (!audio.paused && !waiting) { prefs.muted = true; stop(); }
      else { prefs.muted = false; play(); }
    });
    const unlock = e => {
      if (!waiting || prefs.muted || (e.target.closest && e.target.closest('#sound'))) return;
      play();
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, unlock, { passive: true }));
    // tạm dừng khi rời tab, phát tiếp khi quay lại
    let wasPlaying = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { wasPlaying = !audio.paused; audio.pause(); }
      else if (wasPlaying && !prefs.muted) audio.play().catch(() => {});
    });
    addEventListener('pagehide', () => store.set('bgm-t', audio.currentTime));
    ui(false);
    if (prefs.muted) return;
    const opened = document.documentElement.classList.contains('no-curtain') ? 0 : 1250;
    setTimeout(play, opened);
  })();

  /* đếm ngược */
  const target = new Date(window.KTCM_CONFIG.SHOW_AT).getTime();
  const cells = {};
  $$('.countdown b').forEach(b => { cells[b.dataset.unit] = b; });
  function tick() {
    const left = Math.max(0, Math.floor((target - Date.now()) / 1000));
    const values = { d: Math.floor(left / 86400), h: Math.floor(left / 3600) % 24, m: Math.floor(left / 60) % 60, s: left % 60 };
    for (const k in values) {
      const text = String(values[k]);
      if (cells[k].textContent !== text) {
        cells[k].textContent = text;
        cells[k].classList.remove('tick');
        void cells[k].offsetWidth;
        cells[k].classList.add('tick');
      }
    }
  }
  tick();
  setInterval(tick, 1000);

  /* ngày diễn hiện từng chữ */
  const date = $('[data-letters]');
  const dateText = date.textContent;
  date.setAttribute('aria-label', dateText);
  date.textContent = '';
  [...dateText].forEach((c, i) => {
    const span = document.createElement('span');
    span.className = 'ch';
    span.setAttribute('aria-hidden', 'true');
    span.style.setProperty('--i', i);
    span.textContent = c === ' ' ? ' ' : c;
    date.appendChild(span);
  });

  /* nốt nhạc bay */
  const notes = $('.notes');
  const colors = ['#E4B028', '#9DB2FF', '#E7A9F0', '#EBEDE3'];
  const shapes = ['M9 3v10.6A4 4 0 1 0 11 17V8l5 2V6z', 'M8 4v11.1A3.5 3.5 0 1 0 10 18V9l8-2v7.1A3.5 3.5 0 1 0 20 17V2z'];
  for (let i = 0; i < 9; i++) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const size = 18 + (i * 7) % 20;
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.style.left = `${4 + (i * 41) % 92}%`;
    svg.style.setProperty('--t', `${11 + (i % 4) * 3}s`);
    svg.style.setProperty('--w', `${i * 1.4}s`);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', shapes[i % 2]);
    p.setAttribute('fill', colors[i % 4]);
    svg.appendChild(p);
    notes.appendChild(svg);
  }
  if (reduce.matches) $('.orbit-ring').pauseAnimations();

  /* tên vở nghiêng và đèn rọi theo chuột */
  const hero = $('.hero');
  const art = $('.title-art');
  const spot = $('.spot');
  if (fine.matches && !reduce.matches) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      art.style.setProperty('--ry', `${(e.clientX / innerWidth - 0.5) * 14}deg`);
      art.style.setProperty('--rx', `${(0.5 - e.clientY / innerHeight) * 10}deg`);
      spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
      spot.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
    hero.addEventListener('pointerleave', () => { art.style.setProperty('--ry', '0deg'); art.style.setProperty('--rx', '0deg'); });
  }

  /* hai dải chữ */
  const star = `<svg viewBox="0 0 24 24"><path d="${STAR_PATH}"/></svg>`;
  const fill = (el, words) => { el.innerHTML = words.map(t => `<span>${t}${star}</span>`).join('').repeat(4); };
  fill($('.ribbon--gold .ribbon-track'), ['Khi Ta Còn Mơ', '9 tháng 1, 2027', 'Nhà Hát Tuổi Trẻ', 'Connect Musical Hearts']);
  fill($('.ribbon--blue .ribbon-track'), ['Dám mơ', 'Dám yêu', 'Dám bước tiếp', 'CNA Musical Hub']);

  /* hai giấc mơ */
  const panels = $$('.panel');
  const open = panel => panels.forEach(p => p.classList.toggle('is-open', p === panel));
  const stacked = matchMedia('(max-width: 960px)');
  panels.forEach(p => {
    p.addEventListener('click', () => { if (!stacked.matches) open(p); });
    p.addEventListener('focus', () => open(p));
    p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(p); });
  });

  const track = $('.panels-track'), panelBox = $('.panels');
  const panelTop = () => parseFloat(getComputedStyle(panelBox).top) || 0;

  /* ảnh lộ ra như màn kéo */
  const wipes = $$('[data-wipe]');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-wiped'); io.unobserve(en.target); }
    }), { threshold: 0.2 });
    wipes.forEach(w => io.observe(w));
  } else wipes.forEach(w => w.classList.add('is-wiped'));

  /* câu hỏi hiện từng chữ, chòm sao vẽ theo cuộn */
  const qText = $('.q-text');
  qText.innerHTML = qText.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
  const words = Array.from(qText.children);
  const qStars = $('.q-stars');
  const points = $('.q-line').getAttribute('d').slice(1).split('L').map(p => p.split(' ').map(Number));
  points.forEach(([x, y]) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', STAR_PATH);
    p.setAttribute('transform', `translate(${x - 12} ${y - 12})`);
    const g = document.createElementNS(NS, 'g');
    g.appendChild(p);
    qStars.appendChild(g);
  });
  const stars = Array.from(qStars.querySelectorAll('path'));

  const question = $('.question');
  const parallax = $$('[data-parallax]');
  const footMark = $('.foot-mark');
  const org = $('.org');
  let queued = false;
  function onScroll() {
    queued = false;
    const vh = innerHeight;
    if (reduce.matches) return;
    const r = question.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (-r.top + vh * 0.25) / (r.height - vh * 0.8)));
    question.style.setProperty('--p', p.toFixed(3));
    words.forEach((w, i) => w.classList.toggle('on', i < p * words.length * 1.08));
    stars.forEach((s, i) => s.classList.toggle('on', p > i / stars.length));

    // điện thoại: tiến độ cuộn qua khung ghim quyết định phần nào mở
    if (stacked.matches && track) {
      const r = track.getBoundingClientRect(), stage = panelBox.offsetHeight;
      const prog = Math.min(1, Math.max(0, -(r.top - panelTop()) / Math.max(1, r.height - stage)));
      const idx = Math.min(panels.length - 1, Math.floor(prog * panels.length));
      if (!panels[idx].classList.contains('is-open')) open(panels[idx]);
    }

    parallax.forEach(el => {
      const b = el.getBoundingClientRect();
      if (b.bottom < 0 || b.top > vh) return;
      const t = (b.top + b.height / 2 - vh / 2) / vh;
      el.style.setProperty('--py', `${(t * -b.height * 0.08).toFixed(1)}px`);
    });

    // vòm của phần ban tổ chức duỗi phẳng dần khi cuộn tới
    const o = org.getBoundingClientRect();
    const flat = Math.min(1, Math.max(0, (vh - o.top) / vh));
    org.style.setProperty('--curve-h', `${Math.round((1 - flat) * (innerWidth < 600 ? 60 : 160))}px`);

    const f = footMark.getBoundingClientRect();
    const grow = Math.min(1, Math.max(0, (vh - f.top) / (f.height + 120)));
    footMark.style.setProperty('--mk', (0.92 + grow * 0.08).toFixed(3));

    const heroOut = Math.min(1, scrollY / vh);
    art.style.setProperty('--sc', (1 - heroOut * 0.12).toFixed(3));
    art.style.setProperty('--bl', `${(heroOut * 6).toFixed(1)}px`);
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* sơ đồ thu nhỏ theo hạng vé */
  const mini = $('#mini-map');
  mini.setAttribute('viewBox', '-170 -50 340 360');
  const stage = document.createElementNS(NS, 'path');
  stage.setAttribute('d', 'M-90 -48H90Q76 -18 0 -16Q-76 -18 -90 -48Z');
  mini.appendChild(stage);
  const label = document.createElementNS(NS, 'text');
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('y', -28);
  label.textContent = 'Sân khấu';
  mini.appendChild(label);
  const dots = SEATS.map(s => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', (s.x * 10).toFixed(1));
    c.setAttribute('cy', (s.y * 10).toFixed(1));
    c.setAttribute('r', 4);
    c.setAttribute('fill', TIERS[s.tier].color);
    if (s.locked) c.classList.add('off');
    mini.appendChild(c);
    return { c, s };
  });

  const tierLinks = $$('.tier');
  const order = ['sao', 'nguoi', 'tho'];
  let current = 0, auto = 0;
  function light(id) {
    dots.forEach(({ c, s }) => {
      const on = !s.locked && s.tier === id;
      c.classList.toggle('lit', on);
      c.style.transitionDelay = on ? `${Math.abs(s.x) * 14}ms` : '0ms';
    });
    tierLinks.forEach(a => a.classList.toggle('is-lit', a.dataset.tier === id));
  }
  function cycle() {
    clearInterval(auto);
    if (!reduce.matches) auto = setInterval(() => { current = (current + 1) % 3; light(order[current]); }, 3200);
  }
  tierLinks.forEach(a => {
    const on = () => { clearInterval(auto); current = order.indexOf(a.dataset.tier); light(a.dataset.tier); };
    a.addEventListener('pointerenter', on);
    a.addEventListener('focus', on);
    a.addEventListener('pointerleave', () => { a.style.setProperty('--tx', '0deg'); a.style.setProperty('--ty', '0deg'); cycle(); });
    a.addEventListener('blur', cycle);
    if (fine.matches && !reduce.matches) a.addEventListener('pointermove', e => {
      const r = a.getBoundingClientRect();
      a.style.setProperty('--ty', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
      a.style.setProperty('--tx', `${(0.5 - (e.clientY - r.top) / r.height) * 12}deg`);
    });
  });
  light('sao');
  cycle();
})();
