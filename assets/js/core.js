/* Dùng chung cho mọi trang: bầu trời sao, điều hướng, hiệu ứng, lưu lựa chọn, chòm sao ghế. */
(function () {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- lưu trạng thái ---------- */
  const store = {
    get(key, fallback) {
      try { const v = sessionStorage.getItem('ktcm:' + key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) { try { sessionStorage.setItem('ktcm:' + key, JSON.stringify(value)); } catch (e) {} },
    del(key) { try { sessionStorage.removeItem('ktcm:' + key); } catch (e) {} }
  };

  /* Ghế đã bán: từ config và (nếu có) từ Google Sheet */
  async function fetchBooked() {
    const cfg = window.KTCM_CONFIG;
    const booked = new Set(cfg.BOOKED);
    if (!cfg.ENDPOINT) return { booked, live: false, error: false };
    try {
      const res = await fetch(cfg.ENDPOINT + '?action=booked', { cache: 'no-store' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      data.booked.forEach(id => booked.add(id));
      return { booked, live: true, error: false };
    } catch (e) {
      return { booked, live: false, error: true };
    }
  }

  /* ---------- bầu trời sao ---------- */
  function sky() {
    const canvas = document.createElement('canvas');
    canvas.className = 'sky';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const ctx = canvas.getContext('2d');
    const lite = matchMedia('(hover: none), (max-width: 960px)').matches;
    let w = 0, h = 0, stars = [], shoot = null, nextShoot = 2400, px = 0, py = 0, tx = 0, ty = 0, raf = 0, last = 0;

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, lite ? 1.25 : 2);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(lite ? 110 : 260, w * h / (lite ? 4200 : 5200)));
      stars = Array.from({ length: count }, () => {
        const depth = Math.random();
        return {
          x: Math.random() * w, y: Math.random() * h, depth,
          r: depth > 0.95 ? 3.2 + Math.random() * 2.4 : 0.4 + depth * 1.1,
          phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 1.6,
          gold: Math.random() < 0.28
        };
      });
      draw(performance.now());
    }

    function sparkle(x, y, r) {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.fill();
    }

    function draw(now) {
      const dt = Math.min(50, now - last || 16); last = now;
      ctx.clearRect(0, 0, w, h);
      px += (tx - px) * 0.04; py += (ty - py) * 0.04;
      const scroll = scrollY;
      for (const s of stars) {
        const twinkle = reduce.matches ? 0.8 : 0.55 + 0.45 * Math.sin(now / 1000 * s.speed + s.phase);
        const x = s.x + px * s.depth * 18;
        const y = ((s.y + py * s.depth * 14 - scroll * s.depth * 0.12) % h + h) % h;
        ctx.globalAlpha = twinkle * (0.35 + s.depth * 0.6);
        ctx.fillStyle = s.gold ? '#E4B028' : '#EBEDE3';
        if (s.r > 3) sparkle(x, y, s.r * (0.8 + twinkle * 0.4));
        else { ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill(); }
      }
      if (!reduce.matches) {
        nextShoot -= dt;
        if (!shoot && nextShoot <= 0) shoot = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.35, t: 0 };
        if (shoot) {
          shoot.t += dt / 900;
          const hx = shoot.x + shoot.t * 460, hy = shoot.y + shoot.t * 190;
          ctx.strokeStyle = '#EBEDE3'; ctx.lineCap = 'round';
          for (let i = 0; i < 10; i++) {
            ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, shoot.t)) * (1 - i / 10) * 0.8;
            ctx.lineWidth = 2.2 * (1 - i / 12);
            ctx.beginPath(); ctx.moveTo(hx - i * 11, hy - i * 4.5); ctx.lineTo(hx - (i + 1) * 11, hy - (i + 1) * 4.5); ctx.stroke();
          }
          if (shoot.t >= 1) { shoot = null; nextShoot = 3500 + Math.random() * 6000; }
        }
      }
      ctx.globalAlpha = 1;
    }

    // điện thoại: vẽ 30 hình/giây là đủ mượt cho sao lấp lánh, đỡ nửa công việc
    let prev = 0;
    function loop(now) { if (!lite || now - prev > 31) { prev = now; draw(now); } raf = requestAnimationFrame(loop); }
    function start() { cancelAnimationFrame(raf); if (!reduce.matches && !document.hidden) raf = requestAnimationFrame(loop); else draw(performance.now()); }

    // thanh địa chỉ trên điện thoại co giãn liên tục: chỉ dựng lại khi đổi chiều rộng hoặc cao hẳn ra
    addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h) > 160) resize(); });
    addEventListener('pointermove', e => { tx = e.clientX / w - 0.5; ty = e.clientY / h - 0.5; }, { passive: true });
    document.addEventListener('visibilitychange', start);
    reduce.addEventListener('change', start);
    resize(); start();
  }

  /* ---------- bụi sao + vòng con trỏ ---------- */
  const STAR_PATH = 'M12 0C12.8 7.4 16.6 11.2 24 12C16.6 12.8 12.8 16.6 12 24C11.2 16.6 7.4 12.8 0 12C7.4 11.2 11.2 7.4 12 0Z';

  function spawnStar(x, y, size, dx, dy, ms, color) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'spark');
    svg.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', STAR_PATH);
    p.setAttribute('fill', color || '#E4B028');
    svg.appendChild(p);
    document.body.appendChild(svg);
    svg.animate(
      [{ transform: 'translate(0,0) scale(.4) rotate(0deg)', opacity: 0 },
       { transform: `translate(${dx * 0.4}px,${dy * 0.4}px) scale(1) rotate(60deg)`, opacity: 1, offset: 0.25 },
       { transform: `translate(${dx}px,${dy}px) scale(.2) rotate(180deg)`, opacity: 0 }],
      { duration: ms, easing: 'cubic-bezier(.16,1,.3,1)' }
    ).onfinish = () => svg.remove();
  }

  function burst(x, y, color, count = 10) {
    if (reduce.matches) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const d = 28 + Math.random() * 34;
      spawnStar(x, y, 7 + Math.random() * 11, Math.cos(a) * d, Math.sin(a) * d, 650 + Math.random() * 300, color);
    }
  }

  function cursor() {
    if (!fine.matches || reduce.matches) return;
    const ring = document.createElement('div'), dot = document.createElement('div');
    ring.className = 'cursor'; dot.className = 'cursor-dot';
    ring.setAttribute('aria-hidden', 'true'); dot.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    let x = -100, y = -100, rx = -100, ry = -100, last = 0, lx = 0, ly = 0;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      ring.classList.add('on'); dot.classList.add('on');
      ring.classList.toggle('big', !!e.target.closest('a, button, .panel, .seat, [data-cursor]'));
      const now = performance.now();
      if (now - last > 60 && Math.hypot(x - lx, y - ly) > 16) {
        last = now; lx = x; ly = y;
        spawnStar(x + (Math.random() - 0.5) * 14, y + 10, 6 + Math.random() * 6, (Math.random() - 0.5) * 20, 28, 700);
      }
    }, { passive: true });
    document.addEventListener('pointerleave', () => { ring.classList.remove('on'); dot.classList.remove('on'); });
    (function loop() {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      dot.style.transform = `translate(${x}px, ${y}px)`;
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- hiện dần khi cuộn ---------- */
  function split() {
    document.querySelectorAll('[data-split]').forEach(el => {
      const words = el.textContent.trim().split(/\s+/);
      el.setAttribute('aria-label', el.textContent.trim());
      el.textContent = '';
      words.forEach((word, i) => {
        const w = document.createElement('span'), inner = document.createElement('span');
        w.className = 'w'; w.setAttribute('aria-hidden', 'true');
        inner.textContent = word; inner.style.setProperty('--i', i);
        w.appendChild(inner); el.append(w, ' ');
      });
    });
  }
  function reveals() {
    const items = document.querySelectorAll('[data-reveal], [data-split]');
    if (!('IntersectionObserver' in window) || reduce.matches) { items.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
  }

  function magnetic() {
    if (!fine.matches || reduce.matches) return;
    document.querySelectorAll('[data-magnetic]').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.22}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = '0px 0px'; });
    });
  }

  /* ---------- điều hướng ---------- */
  function nav() {
    const bar = document.querySelector('[data-nav]');
    if (!bar) return;
    const flow = bar.classList.contains('nav--flow');
    let lastY = scrollY, queued = false;
    function onScroll() {
      queued = false;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      bar.classList.toggle('is-solid', y > 24);
      bar.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
      if (!flow && !document.body.classList.contains('locked')) bar.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.6);
      lastY = y;
    }
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    // chỉ báo trượt theo liên kết đang trỏ
    const links = bar.querySelector('.nav-links');
    if (links) {
      const ind = links.querySelector('.nav-ind');
      const anchors = Array.from(links.querySelectorAll('a'));
      const move = a => {
        ind.style.setProperty('--x', a.offsetLeft + 'px');
        ind.style.setProperty('--w', a.offsetWidth + 'px');
      };
      anchors.forEach(a => { a.addEventListener('pointerenter', () => move(a)); a.addEventListener('focus', () => move(a)); });
      // đánh dấu mục đang xem
      const targets = anchors.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
      if ('IntersectionObserver' in window) {
        const spy = new IntersectionObserver(entries => {
          entries.forEach(en => {
            if (!en.isIntersecting) return;
            anchors.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id));
          });
        }, { rootMargin: '-45% 0px -50% 0px' });
        targets.forEach(t => spy.observe(t));
      }
    }

    // menu toàn màn hình trên điện thoại
    const burger = bar.querySelector('.burger');
    const menu = document.getElementById('menu');
    if (!burger || !menu) return;
    menu.querySelectorAll('ol a').forEach((a, i) => a.style.setProperty('--i', i));
    let lastFocus = null;
    function setOpen(open) {
      const r = burger.getBoundingClientRect();
      menu.style.setProperty('--ox', `${r.left + r.width / 2}px`);
      menu.style.setProperty('--oy', `${r.top + r.height / 2}px`);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      menu.inert = !open;
      document.body.classList.toggle('locked', open);
      bar.classList.remove('is-hidden');
      if (open) { lastFocus = document.activeElement; setTimeout(() => menu.querySelector('a').focus(), 350); }
      else if (lastFocus) burger.focus();
    }
    menu.inert = true;
    menu.setAttribute('aria-hidden', 'true');
    burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (burger.getAttribute('aria-expanded') !== 'true') return;
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab') return;
      const items = [burger, ...menu.querySelectorAll('a')];
      const i = items.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
    });
    matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
  }

  /* ---------- chòm sao từ ghế đã chọn ---------- */
  function constellation(svg, ids) {
    const { byId, sortIds, TIERS, short, SEATS } = window.KTCM;
    const ns = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    };
    svg.textContent = '';
    const W = 320, H = 200;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pos = s => ({ x: W / 2 + s.x * 9.2, y: 34 + s.y * 5.35 });
    svg.appendChild(make('path', { d: `M${W / 2 - 66} 4H${W / 2 + 66}Q${W / 2 + 56} 22 ${W / 2} 23Q${W / 2 - 56} 22 ${W / 2 - 66} 4Z`, class: 'cons-stage' }));
    SEATS.forEach(s => {
      const p = pos(s);
      svg.appendChild(make('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 1.7, class: 'cons-house' }));
    });
    if (!ids.length) return;
    const seats = sortIds(ids).map(id => byId.get(id));
    const pts = seats.map(pos);
    if (pts.length > 1) {
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
      svg.appendChild(make('path', { d, class: 'cons-line', pathLength: 1 }));
    }
    seats.forEach((s, i) => {
      const p = pts[i];
      const g = make('g', { transform: `translate(${p.x} ${p.y})` });
      const star = make('path', { d: STAR_PATH, transform: 'translate(-9 -9) scale(.75)', fill: TIERS[s.tier].color, class: 'cons-star' });
      star.style.animationDelay = `${i * 90}ms`;
      const title = make('title', {});
      title.textContent = short(s);
      g.append(title, star);
      svg.appendChild(g);
    });
  }

  /* nhạc nền chạy xuyên các trang: nhớ vị trí bài và lựa chọn tắt/bật */
  function music() {
    const audio = document.getElementById('bgm'), btn = document.getElementById('sound');
    if (!audio || !btn) return;
    const VOL = 0.4, SRC = audio.getAttribute('src');
    const muted = {
      get() { try { return localStorage.getItem('ktcm:muted') === '1'; } catch (e) { return false; } },
      set(v) { try { localStorage.setItem('ktcm:muted', v ? '1' : '0'); } catch (e) {} }
    };
    const saveTime = () => { if (!audio.paused || audio.currentTime) store.set('beat-t', audio.currentTime); };
    let fadeTimer = null, waiting = false;
    function ui(playing) {
      btn.classList.toggle('is-playing', playing);
      btn.classList.toggle('is-muted', muted.get());
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', playing ? 'Tắt nhạc nền' : 'Bật nhạc nền');
    }
    function fade(to, ms, done) {
      clearInterval(fadeTimer);
      const from = audio.volume, steps = Math.max(1, Math.round(ms / 40));
      let i = 0;
      fadeTimer = setInterval(() => {
        i++;
        audio.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps)));
        if (i >= steps) { clearInterval(fadeTimer); if (done) done(); }
      }, 40);
    }
    function play(fadeMs) {
      const t = parseFloat(store.get('beat-t', 0)) || 0;
      if (t > 1 && !audio.currentTime) audio.src = `${SRC}#t=${t.toFixed(1)}`;
      audio.volume = 0;
      return audio.play().then(() => { waiting = false; ui(true); fade(VOL, fadeMs); })
        .catch(() => { waiting = true; ui(false); });   // trình duyệt chặn tự phát: chờ lần chạm đầu tiên
    }
    btn.addEventListener('click', () => {
      if (!audio.paused && !waiting) { muted.set(true); ui(false); fade(0, 400, () => { audio.pause(); saveTime(); }); }
      else { muted.set(false); play(800); }
    });
    const unlock = e => {
      if (!waiting || muted.get() || (e.target.closest && e.target.closest('#sound'))) return;
      play(1200);
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, unlock, { passive: true }));
    let last = 0;
    audio.addEventListener('timeupdate', () => { if (audio.currentTime - last > 2 || audio.currentTime < last) { last = audio.currentTime; saveTime(); } });
    let wasPlaying = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { wasPlaying = !audio.paused; saveTime(); audio.pause(); }
      else if (wasPlaying && !muted.get()) audio.play().catch(() => {});
    });
    addEventListener('pagehide', saveTime);
    ui(false);
    if (muted.get()) return;
    // trang chủ: đợi màn nhung mở xong; các trang khác: phát tiếp ngay
    const curtain = document.querySelector('.curtain') && !root.classList.contains('no-curtain');
    const resumed = (parseFloat(store.get('beat-t', 0)) || 0) > 1;
    setTimeout(() => play(resumed ? 700 : 2000), curtain ? 1250 : 0);
  }

  /* ---------- đếm ngược đến giờ mở màn ---------- */
  function countdown() {
    const at = Date.parse((window.KTCM_CONFIG || {}).SHOW_AT || '');
    if (!at) return;
    const tags = document.querySelectorAll('[data-countdown]');
    const vnDate = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);   // ngày theo giờ Việt Nam
    function label(now) {
      const ms = at - now;
      if (ms <= -3 * 3600e3) return 'Đã hạ màn';
      if (ms <= 0) return 'Đang diễn';
      if (vnDate(now) === vnDate(at)) return ms < 3600e3 ? 'Sắp mở màn' : 'Tối nay, 20:00';
      const days = Math.round((Date.parse(vnDate(at)) - Date.parse(vnDate(now))) / 864e5);
      return days === 1 ? 'Ngày mai, 20:00' : `Còn ${days} ngày`;
    }
    function tick() {
      const now = Date.now(), ms = Math.max(0, at - now), text = label(now);
      tags.forEach(el => { if (el.textContent !== text) el.textContent = text; el.hidden = false; });
      // đèn khán phòng dịu dần trong 60 ngày cuối
      root.style.setProperty('--house', Math.min(1, Math.max(0, 1 - ms / (60 * 864e5))).toFixed(3));
    }
    tick();
    setInterval(tick, 60e3);   // nhãn chỉ đổi theo ngày/giờ, không cần mỗi giây
  }

  window.KTCMUI = { store, fetchBooked, burst, constellation, reduce, fine, STAR_PATH };

  /* ---------- tạm dừng hoạt ảnh ngoài màn hình ---------- */
  function offscreen() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => entries.forEach(en => en.target.classList.toggle('is-off', !en.isIntersecting)), { rootMargin: '120px 0px' });
    document.querySelectorAll('main > section, .ribbon, .cta, .foot').forEach(el => io.observe(el));
  }

  root.classList.add('js');
  sky();
  split();
  reveals();
  magnetic();
  nav();
  cursor();
  music();
  countdown();
  offscreen();
})();
