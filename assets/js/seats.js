/* Sơ đồ ghế Nhà Hát Tuổi Trẻ, dựng theo sơ đồ của Ban tổ chức. */
(function () {
  const CFG = window.KTCM_CONFIG;

  const TIERS = {
    sao:   { id: 'sao',   name: 'Ngàn Vì Sao', price: 400000, color: '#E4B028', zone: 'Hàng C đến H, chính giữa, gần sân khấu' },
    nguoi: { id: 'nguoi', name: 'Người và Ta', price: 300000, color: '#9DB2FF', zone: 'Hàng I đến Y, tầng 1' },
    tho:   { id: 'tho',   name: 'Một Đêm Thơ', price: 200000, color: '#E7A9F0', zone: 'Toàn bộ tầng 2' }
  };

  const range = (from, to) => {
    const out = [], step = from <= to ? 2 : -2;
    for (let n = from; step > 0 ? n <= to : n >= to; n += step) out.push(n);
    return out;
  };

  // [floor, row, y, left(odd, outer->inner), right(even, inner->outer), splitGap]
  const centred = (floor, row, y, oddMax, evenMax) => [floor, row, y, range(oddMax, 1), range(2, evenMax), 0];
  const split = (floor, row, y, oddMax, evenMax, gap) => [floor, row, y, range(oddMax, 9), range(10, evenMax), gap];

  const ROWS = [
    centred(1, 'A', 0, 15, 16), centred(1, 'B', 1, 17, 16),
    centred(1, 'C', 2, 17, 18), centred(1, 'D', 3, 19, 18), centred(1, 'E', 4, 19, 20),
    centred(1, 'G', 5, 21, 20), centred(1, 'H', 6, 21, 22),
    ...['I', 'K', 'L', 'M', 'N', 'O'].map((r, i) => centred(1, r, 7.8 + i, 19, 18)),
    ...['P', 'Q', 'R'].map((r, i) => centred(1, r, 13.8 + i, 29, 28)),
    centred(1, 'S', 16.8, 25, 24), centred(1, 'T', 17.8, 27, 26),
    split(1, 'U', 19.8, 29, 30, 4.3), split(1, 'V', 20.8, 29, 30, 4.3), split(1, 'X', 21.8, 29, 30, 4.3),
    split(1, 'Y', 22.8, 23, 24, 4.3),
    split(2, 'A', 27.2, 25, 26, 5.35), split(2, 'B', 28.2, 25, 26, 5.35), split(2, 'C', 29.2, 23, 24, 5.35)
  ];

  function tierOf(floor, row, num) {
    if (floor === 2) return 'tho';
    if ('CDEGH'.includes(row)) {
      return CFG.GOLD_WING_FROM && num >= CFG.GOLD_WING_FROM ? 'nguoi' : 'sao';
    }
    return 'nguoi';
  }

  const SEATS = [];
  const ROW_INFO = [];
  ROWS.forEach(([floor, row, y, left, right, gap], rowIndex) => {
    const total = left.length + right.length;
    ROW_INFO.push({ floor, row, y, index: rowIndex });
    const push = (num, x) => {
      const locked = floor === 1 && (row === 'A' || row === 'B');
      SEATS.push({
        id: floor === 2 ? `T2-${row}${num}` : `${row}${num}`,
        floor, row, num, x, y, rowIndex, locked,
        tier: tierOf(floor, row, num)
      });
    };
    if (gap) {
      left.forEach((n, i) => push(n, -gap - left.length + i + 0.5));
      right.forEach((n, i) => push(n, gap + i + 0.5));
    } else {
      left.concat(right).forEach((n, i) => push(n, i - total / 2 + 0.5));
    }
  });

  const byId = new Map(SEATS.map(s => [s.id, s]));
  const vnd = n => n.toLocaleString('vi-VN') + 'đ';
  const label = s => `${s.floor === 2 ? 'Tầng 2, ' : ''}hàng ${s.row} ghế ${s.num}`;
  const short = s => s.floor === 2 ? `T2 ${s.row}${s.num}` : `${s.row}${s.num}`;
  const sortIds = ids => ids.slice().sort((a, b) => {
    const p = byId.get(a), q = byId.get(b);
    return p.floor - q.floor || p.rowIndex - q.rowIndex || p.num - q.num;
  });

  function quote(ids, code) {
    const subtotal = ids.reduce((sum, id) => sum + TIERS[byId.get(id).tier].price, 0);
    const valid = (code || '').trim().toLowerCase() === CFG.DISCOUNT_CODE;
    const discount = valid ? Math.round(subtotal * CFG.DISCOUNT_RATE) : 0;
    return { subtotal, discount, total: subtotal - discount, codeValid: valid };
  }

  // Nội dung chuyển khoản: tổng số lượng + tên ghế
  const transferNote = ids => `${ids.length} ${sortIds(ids).map(id => id.replace('-', '')).join(' ')}`;

  window.KTCM = { TIERS, SEATS, ROW_INFO, byId, vnd, label, short, sortIds, quote, transferNote };
})();
