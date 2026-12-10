(function () {
  const CFG = window.KTCM_CONFIG;
  const { byId, vnd, short } = window.KTCM;
  const { store, constellation, reduce } = window.KTCMUI;
  const $ = s => document.querySelector(s);

  history.scrollRestoration = 'manual';
  scrollTo({ top: 0, behavior: 'instant' });

  const order = store.get('order', null);
  if (!order) { location.replace('index.html'); return; }

  $('#o-id').textContent = order.orderId;
  $('#o-name').textContent = order.name;
  $('#o-seats').textContent = order.seats.map(id => short(byId.get(id))).join(', ');
  $('#o-total').textContent = vnd(order.total);
  constellation($('#cons'), order.seats);
  $('#ticket').hidden = false;

  if (order.demo) {
    $('#demo').hidden = false;
    $('#lead').textContent = `Khi chạy thật, khách sẽ được báo kiểm tra email ${order.email}.`;
    $('#sub').hidden = true;
  } else if (order.emailSent) {
    $('#lead').textContent = `Hãy kiểm tra email ${order.email} để nhận xác nhận đặt vé.`;
  } else {
    $('#lead').textContent = `Đơn đã được ghi nhận. Xác nhận sẽ được gửi đến ${order.email}.`;
    $('#sub').textContent = 'Email chưa gửi được ngay. Hãy giữ lại mã đơn bên cạnh.';
  }
  if (CFG.CONTACT) {
    $('#contact').hidden = false;
    $('#contact').textContent = `Cần hỗ trợ? Liên hệ ${CFG.CONTACT}.`;
  }

  /* pháo sao */
  const canvas = $('.fireworks');
  if (reduce.matches) { canvas.remove(); return; }
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth, h = innerHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  const colors = ['#E4B028', '#9DB2FF', '#E7A9F0', '#EBEDE3'];
  const parts = [];
  const volleys = [[0.2, 0.35, 0], [0.78, 0.25, 350], [0.5, 0.18, 750], [0.1, 0.6, 1200], [0.9, 0.55, 1500]];
  const start = performance.now();
  let last = start;

  function volley(x, y) {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 5;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1, r: 3 + Math.random() * 7, c: colors[i % 4], spin: Math.random() * 6 });
    }
  }
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.7); last = now;
    volleys.forEach(v => { if (!v[3] && now - start >= v[2]) { v[3] = true; volley(v[0] * w, v[1] * h); } });
    ctx.clearRect(0, 0, w, h);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 0.07 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= 0.009 * dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin + now / 400);
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.c;
      const r = p.r;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r);
      ctx.fill();
      ctx.restore();
    }
    if (parts.length || now - start < 1600) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
})();
