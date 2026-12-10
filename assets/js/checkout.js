(function () {
  const CFG = window.KTCM_CONFIG;
  const { TIERS, byId, vnd, short, sortIds, quote, transferNote } = window.KTCM;
  const { store, fetchBooked, constellation, burst } = window.KTCMUI;
  const $ = s => document.querySelector(s);

  let ids = sortIds(store.get('seats', []).filter(id => byId.has(id) && !byId.get(id).locked));
  if (!ids.length) { location.replace('dat-ve.html'); return; }

  const form = $('#form');
  const fields = ['name', 'email', 'phone', 'code'];
  const saved = store.get('buyer', {});
  fields.forEach(f => { if (saved[f]) form.elements[f].value = saved[f]; });
  let applied = store.get('code', '');

  $('#demo').hidden = !!CFG.ENDPOINT;
  $('#b-name').textContent = CFG.BANK.name;
  $('#b-holder').textContent = CFG.BANK.holder;
  $('#b-account').textContent = CFG.BANK.account;

  // VietQR (EMVCo) built on the organiser's own static code; generated in the page, nothing is sent anywhere.
  const QR_BASE = '38540010A00000072701240006970432011009427814260208QRIBFTTA';
  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
  function crc16(str) {
    let c = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      c ^= str.charCodeAt(i) << 8;
      for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }
  function vietqr(amount, note) {
    let p = tlv('00', '01') + tlv('01', '12') + QR_BASE + tlv('53', '704') + tlv('54', String(Math.round(amount))) + tlv('58', 'VN');
    if (note) p += tlv('62', tlv('08', note));
    p += '6304';
    return p + crc16(p);
  }
  window.KTCM_QR = { vietqr, crc16 };
  function drawQR(amount, note) {
    const cv = $('#qr');
    if (!cv || typeof qrcode !== 'function') return;
    const fits = note.length <= 25;
    const qr = qrcode(0, 'Q');
    qr.addData(vietqr(amount, fits ? note : ''));
    qr.make();
    const n = qr.getModuleCount(), quiet = 3, size = 264 * 2;
    const cell = Math.floor(size / (n + quiet * 2));
    const off = Math.floor((size - cell * n) / 2);
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, size, size);
    g.fillStyle = '#0B1849';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
    $('#qr-amount').textContent = vnd(amount);
    $('#qr-hint').textContent = fits ? 'Mã đã điền sẵn số tiền và nội dung.' : 'Mã đã điền số tiền. Hãy dán nội dung chuyển khoản vào ứng dụng.';
    $('#qr-save').href = cv.toDataURL('image/png');
  }

  function render() {
    const q = quote(ids, applied);
    const list = $('#lines');
    list.textContent = '';
    ids.forEach(id => {
      const s = byId.get(id), t = TIERS[s.tier];
      const li = document.createElement('li');
      const dot = document.createElement('i');
      dot.style.background = t.color;
      const seat = document.createElement('b');
      seat.textContent = short(s);
      const tier = document.createElement('span');
      tier.textContent = t.name;
      const price = document.createElement('em');
      price.textContent = vnd(t.price);
      li.append(dot, seat, tier, price);
      list.appendChild(li);
    });
    $('#subtotal').textContent = vnd(q.subtotal);
    $('#discount-row').hidden = !q.discount;
    $('#discount').textContent = '−' + vnd(q.discount);
    $('#grand').textContent = vnd(q.total);
    $('#b-amount').textContent = vnd(q.total);
    $('#b-note').textContent = transferNote(ids);
    drawQR(q.total, transferNote(ids));
    constellation($('#cons'), ids);
  }

  function applyCode(silent) {
    const input = form.elements.code, status = $('#code-status');
    const value = input.value.trim();
    const ok = quote(ids, value).codeValid;
    applied = ok ? value : '';
    store.set('code', applied);
    status.className = 'code-status' + (value ? (ok ? ' ok' : ' bad') : '');
    status.textContent = !value ? '' : ok ? 'Đã áp dụng mã, bạn được giảm 5%.' : 'Mã này không đúng. Kiểm tra lại chính tả nhé.';
    render();
    if (ok && !silent) {
      const r = $('#apply').getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, '#E4B028', 16);
      $('#grand').animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 600, easing: 'ease-out' });
    }
  }
  $('#apply').addEventListener('click', () => applyCode(false));
  form.elements.code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCode(false); } });
  form.elements.code.addEventListener('input', () => {
    // số tiền chuyển khoản phải luôn khớp với mã đang nằm trong ô
    if (applied && form.elements.code.value.trim() !== applied) {
      applied = ''; store.set('code', '');
      $('#code-status').textContent = ''; $('#code-status').className = 'code-status';
      render();
    }
  });
  form.elements.code.addEventListener('change', () => applyCode(true));
  // số điện thoại: chỉ giữ chữ số, tối đa 10 (đổi +84 thành 0 khi dán)
  const phone = form.elements.phone;
  const digits = v => { let d = v.replace(/\D/g, ''); if (d.startsWith('84') && d.length > 10) d = '0' + d.slice(2); return d.slice(0, 10); };
  phone.value = digits(phone.value);
  phone.addEventListener('input', () => { const d = digits(phone.value); if (d !== phone.value) phone.value = d; });

  /* ---------- kiểm tra thông tin ---------- */
  const rules = {
    name: v => v.length >= 2 ? '' : 'Nhập họ và tên của bạn.',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Nhập email đúng dạng, ví dụ ten@gmail.com.',
    phone: v => /^0\d{9}$/.test(v) ? '' : 'Nhập số điện thoại 10 chữ số, bắt đầu bằng 0.'
  };
  function check(name) {
    const input = form.elements[name];
    const message = rules[name](input.value.trim());
    input.setAttribute('aria-invalid', String(!!message));
    $(`#${name}-error`).textContent = message;
    return message;
  }
  Object.keys(rules).forEach(name => {
    const input = form.elements[name];
    input.addEventListener('blur', () => { if (input.value.trim()) check(name); });
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') check(name); });
  });
  form.addEventListener('input', () => {
    const data = {};
    fields.forEach(f => { data[f] = form.elements[f].value; });
    store.set('buyer', data);
  });

  /* ---------- sao chép ---------- */
  document.querySelectorAll('.copy').forEach(btn => btn.addEventListener('click', async () => {
    const el = document.getElementById(btn.dataset.copy);
    const text = btn.hasAttribute('data-digits') ? el.textContent.replace(/\D/g, '') : el.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Đã chép';
      btn.classList.add('done');
    } catch (e) {
      getSelection().selectAllChildren(el);
      btn.textContent = 'Hãy giữ để chép';
    }
    setTimeout(() => { btn.textContent = 'Sao chép'; btn.classList.remove('done'); }, 2200);
  }));

  /* ---------- ghế còn trống không ---------- */
  function fail(message) {
    const el = $('#submit-error');
    el.textContent = message;
    el.hidden = !message;
    if (message) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  const contact = CFG.CONTACT ? ` Liên hệ Ban tổ chức: ${CFG.CONTACT}.` : ' Vui lòng liên hệ Ban tổ chức.';
  function seatsTaken(taken) {
    fail(`Ghế ${taken.map(id => short(byId.get(id))).join(', ')} đã có người đặt. Bấm “Đổi ghế” để chọn lại. Nếu bạn đã chuyển khoản,${contact.toLowerCase().replace('ban tổ chức', 'Ban tổ chức')}`);
    store.set('seats', ids.filter(id => !taken.includes(id)));
    $('#confirm').disabled = true;
  }
  fetchBooked().then(({ booked }) => {
    const taken = ids.filter(id => booked.has(id));
    // đơn đang gửi dở (mất mạng) thì để máy chủ quyết định
    if (taken.length && !store.get('pending', null)) seatsTaken(taken);
  });

  /* ---------- gửi đơn ---------- */
  const randomId = () => 'KTCM-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
  let sending = false;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    fail('');
    applyCode(true);

    const bad = Object.keys(rules).map(name => [name, check(name)]).filter(([, m]) => m);
    const box = $('#errors');
    const list = box.querySelector('ul');
    list.textContent = '';
    box.hidden = !bad.length;
    if (bad.length) {
      bad.forEach(([name, message]) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + name;
        a.textContent = message;
        a.addEventListener('click', ev => { ev.preventDefault(); form.elements[name].focus(); });
        li.appendChild(a);
        list.appendChild(li);
      });
      box.focus();
      return;
    }

    // giữ nguyên mã đơn khi gửi lại để không bị ghi hai lần
    const signature = ids.join(',') + '|' + form.elements.email.value.trim();
    let pending = store.get('pending', null);
    if (!pending || pending.signature !== signature) pending = { signature, orderId: randomId() };
    store.set('pending', pending);

    const q = quote(ids, applied);
    const order = {
      orderId: pending.orderId,
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      code: applied,
      seats: ids,
      total: q.total,
      website: form.elements.website.value
    };

    const button = $('#confirm');
    sending = true;
    button.disabled = true;
    button.textContent = 'Đang gửi đơn…';

    let emailSent = false;
    if (CFG.ENDPOINT) {
      try {
        // text/plain để Apps Script nhận được mà không cần preflight CORS
        const res = await fetch(CFG.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(order) });
        const data = await res.json();
        if (!data.ok) {
          sending = false;
          button.textContent = 'Xác nhận đã chuyển khoản';
          if (data.error === 'seat_taken') { store.del('pending'); seatsTaken(data.seats); return; }
          button.disabled = false;
          fail('Hệ thống chưa nhận được đơn. Hãy thử lại sau ít phút.' + contact);
          return;
        }
        emailSent = data.emailSent === true;
      } catch (err) {
        sending = false;
        button.disabled = false;
        button.textContent = 'Xác nhận đã chuyển khoản';
        fail('Mất kết nối khi gửi đơn. Bạn không cần chuyển khoản lại, chỉ cần bấm xác nhận một lần nữa.');
        return;
      }
    }

    store.set('order', { ...order, subtotal: q.subtotal, discount: q.discount, demo: !CFG.ENDPOINT, emailSent });
    ['seats', 'code', 'pending'].forEach(k => store.del(k));
    location.href = 'cam-on.html';
  });

  applyCode(true);

  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
