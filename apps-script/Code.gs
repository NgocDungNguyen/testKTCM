/**
 * Nhận đơn vé "Khi Ta Còn Mơ": lưu vào Google Sheet, giữ ghế, gửi email.
 * Cài đặt: xem README.md. Script phải được tạo từ chính Google Sheet nhận đơn.
 */
const SHEET_NAME = 'DonHang';
const HEADER = ['Thời gian', 'Mã đơn', 'Họ tên', 'Email', 'Điện thoại', 'Ghế', 'Số ghế', 'Tạm tính', 'Mã giảm', 'Tổng tiền', 'Trạng thái', 'Nội dung CK'];
const CANCELLED = 'Huỷ'; // đổi cột "Trạng thái" thành Huỷ để mở lại ghế

// Giữ giống assets/js/config.js
const MAX_SEATS = 10;
const DISCOUNT_CODE = 'khitaconmo';
const DISCOUNT_RATE = 0.05;
const GOLD_WING_FROM = null;
const CONTACT = '';

const PRICES = { sao: 400000, nguoi: 300000, tho: 200000 };
const TIER_NAMES = { sao: 'Ngàn Vì Sao', nguoi: 'Người và Ta', tho: 'Một Đêm Thơ' };

// [tầng, hàng, số lẻ lớn nhất, số chẵn lớn nhất, số nhỏ nhất bên lẻ, bên chẵn]
const ROWS = [
  [1, 'C', 17, 18], [1, 'D', 19, 18], [1, 'E', 19, 20], [1, 'G', 21, 20], [1, 'H', 21, 22],
  [1, 'I', 19, 18], [1, 'K', 19, 18], [1, 'L', 19, 18], [1, 'M', 19, 18], [1, 'N', 19, 18], [1, 'O', 19, 18],
  [1, 'P', 29, 28], [1, 'Q', 29, 28], [1, 'R', 29, 28], [1, 'S', 25, 24], [1, 'T', 27, 26],
  [1, 'U', 29, 30, 9, 10], [1, 'V', 29, 30, 9, 10], [1, 'X', 29, 30, 9, 10], [1, 'Y', 23, 24, 9, 10],
  [2, 'A', 25, 26, 9, 10], [2, 'B', 25, 26, 9, 10], [2, 'C', 23, 24, 9, 10]
];
// Hàng A, B tầng 1 đã khoá nên không có trong danh sách.

function seatTable_() {
  const table = {};
  ROWS.forEach(([floor, row, oddMax, evenMax, oddMin, evenMin]) => {
    const nums = [];
    for (let n = oddMin || 1; n <= oddMax; n += 2) nums.push(n);
    for (let n = evenMin || 2; n <= evenMax; n += 2) nums.push(n);
    nums.forEach(num => {
      let tier = 'nguoi';
      if (floor === 2) tier = 'tho';
      else if ('CDEGH'.indexOf(row) >= 0 && !(GOLD_WING_FROM && num >= GOLD_WING_FROM)) tier = 'sao';
      table[floor === 2 ? 'T2-' + row + num : row + num] = tier;
    });
  });
  return table;
}

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function rows_(sheet) {
  return sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADER.length).getValues();
}

function booked_(rows) {
  const seats = [];
  rows.forEach(r => {
    if (String(r[10]).trim() !== CANCELLED) String(r[5]).split(/[\s,]+/).forEach(s => { if (s) seats.push(s); });
  });
  return seats;
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, booked: booked_(rows_(sheet_())) });
}

// Chặn công thức độc hại và giữ số 0 đầu của số điện thoại
const safe_ = v => /^[=+\-@0]/.test(v) ? "'" + v : v;
const clean_ = (v, max) => String(v || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
const esc_ = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vnd_ = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }

  const table = seatTable_();
  const order = {
    id: clean_(body.orderId, 20),
    name: clean_(body.name, 100),
    email: clean_(body.email, 120),
    phone: clean_(body.phone, 20).replace(/\D/g, ''),
    code: clean_(body.code, 30).toLowerCase(),
    seats: Array.isArray(body.seats) ? body.seats.map(String) : []
  };
  const unique = new Set(order.seats);
  if (body.website || !/^KTCM-[A-Z0-9]{6}$/.test(order.id) || order.name.length < 2 ||
      !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(order.email) || !/^0\d{9}$/.test(order.phone) ||
      !order.seats.length || order.seats.length > MAX_SEATS || unique.size !== order.seats.length ||
      !order.seats.every(s => Object.prototype.hasOwnProperty.call(table, s))) {
    return json_({ ok: false, error: 'bad_request' });
  }

  const subtotal = order.seats.reduce((sum, s) => sum + PRICES[table[s]], 0);
  const valid = order.code === DISCOUNT_CODE;
  const total = subtotal - (valid ? Math.round(subtotal * DISCOUNT_RATE) : 0);
  const note = order.seats.length + ' ' + order.seats.map(s => s.replace('-', '')).join(' ');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let sheet, rowNumber;
  try {
    sheet = sheet_();
    const rows = rows_(sheet);
    const same = rows.find(r => r[1] === order.id);
    if (same) return json_({ ok: true, orderId: order.id, emailSent: String(same[10]).indexOf('chưa gửi mail') < 0 });
    const taken = new Set(booked_(rows));
    const clash = order.seats.filter(s => taken.has(s));
    if (clash.length) return json_({ ok: false, error: 'seat_taken', seats: clash });
    sheet.appendRow([new Date(), order.id, safe_(order.name), safe_(order.email), safe_(order.phone),
      order.seats.join(' '), order.seats.length, subtotal, valid ? order.code : '', total, 'Chờ xác nhận', note]);
    rowNumber = sheet.getLastRow();
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  let emailSent = true;
  try {
    sendMail_(order, table, total, note);
  } catch (err) {
    emailSent = false;
    sheet.getRange(rowNumber, 11).setValue('Chờ xác nhận (chưa gửi mail)');
  }
  return json_({ ok: true, orderId: order.id, emailSent: emailSent });
}

function sendMail_(order, table, total, note) {
  const seats = order.seats.map(s => (s.indexOf('T2-') === 0 ? 'Tầng 2 ' + s.slice(3) : s) + ' (' + TIER_NAMES[table[s]] + ')');
  const html =
    '<div style="background:#0B1849;color:#EBEDE3;padding:32px;font-family:Arial,sans-serif;line-height:1.6">' +
    '<h1 style="color:#E4B028;font-family:Georgia,serif;margin:0 0 16px">Khi Ta Còn Mơ</h1>' +
    '<p>Chào ' + esc_(order.name) + ',</p>' +
    '<p>CNA Musical Hub đã nhận được đơn đặt vé của bạn. Ban tổ chức sẽ đối chiếu chuyển khoản và xác nhận vé. ' +
    'Thư này là phiếu ghi nhận đơn, chưa phải vé vào cửa.</p>' +
    '<p><b>Mã đơn:</b> ' + esc_(order.id) + '<br><b>Ghế:</b> ' + esc_(seats.join(', ')) +
    '<br><b>Tổng tiền:</b> ' + vnd_(total) + '<br><b>Nội dung chuyển khoản:</b> ' + esc_(note) + '</p>' +
    '<p><b>20:00, ngày 9 tháng 1 năm 2027</b><br>Nhà Hát Tuổi Trẻ, 11 Ngô Thì Nhậm, Hà Nội</p>' +
    (CONTACT ? '<p>Hỗ trợ: ' + esc_(CONTACT) + '</p>' : '') +
    '<p>Hẹn gặp bạn dưới ánh đèn sân khấu.</p></div>';
  MailApp.sendEmail({
    to: order.email,
    subject: 'Đã nhận đơn vé ' + order.id + ' · Khi Ta Còn Mơ',
    htmlBody: html,
    name: 'CNA Musical Hub'
  });
}
