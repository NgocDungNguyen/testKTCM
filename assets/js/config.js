/* Cài đặt của Ban tổ chức. Chỉ cần sửa file này (và apps-script/Code.gs nếu đổi giá). */
window.KTCM_CONFIG = {
  // Dán URL Web App của Google Apps Script vào đây (xem README.md).
  // Để trống = chế độ xem thử: không lưu đơn, không gửi email.
  ENDPOINT: '',

  // Ghế đã bán ngoài website, ví dụ ['C1', 'C2', 'T2-A9']
  BOOKED: [],

  // Sơ đồ gốc tô vàng toàn bộ hàng C–H. Nếu muốn ghế cánh của C–H tính 300.000đ,
  // đặt số ghế bắt đầu tính là cánh, ví dụ 13 => ghế 13, 14, 15... của C–H là hạng "Người và Ta".
  GOLD_WING_FROM: null,

  MAX_SEATS: 10,
  DISCOUNT_CODE: 'khitaconmo',
  DISCOUNT_RATE: 0.05,

  BANK: { name: 'VPBank', holder: 'TRINH TUE NHI', account: '0942781426' },

  // Số Zalo / email hỗ trợ khách (để trống nếu chưa có)
  CONTACT: '',

  SHOW_AT: '2027-01-09T20:00:00+07:00'
};
