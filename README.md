# Khi Ta Còn Mơ: website đặt vé

Static site, no build step. Open `index.html` to preview, or upload the folder (`apps-script/` and this README are not needed online) to any host such as Vercel, Netlify or GitHub Pages.

| Page | File |
|---|---|
| Home | `index.html` |
| Interactive seat map | `dat-ve.html` |
| Details and bank transfer | `thanh-toan.html` |
| Thank you | `cam-on.html` |

## Before selling tickets: connect orders and email

Until this is done the site runs in **preview mode**: nothing is saved and no email is sent. The checkout page says so.

1. Create a Google Sheet, then open **Extensions → Apps Script**.
2. Replace the editor content with `apps-script/Code.gs` and save.
3. **Deploy → New deployment → Web app**. Execute as **Me**, who has access **Anyone**. Approve the permissions.
4. Copy the `/exec` URL into `ENDPOINT` in `assets/js/config.js`.
5. Place one test order with your own email. Check the `DonHang` tab and your inbox, then delete the test row.

After editing `Code.gs`, redeploy with **Manage deployments → Edit → New version**, so the URL stays the same.

## Running the box office

- Each order arrives as **Chờ xác nhận**. Check it against the bank statement and send the real ticket yourself.
- To free the seats of an unpaid order, set its status to **Huỷ**.
- Seats sold outside the website: add them to `BOOKED` in `config.js` (`'C1'`, floor 2 as `'T2-A9'`).
- A personal Gmail account can send about 100 emails a day from Apps Script.

## Settings (`assets/js/config.js`)

`MAX_SEATS` (10 per order), discount code and rate, bank details, `CONTACT`, `GOLD_WING_FROM`.
Prices live in `assets/js/seats.js`, `apps-script/Code.gs`, and the text of `index.html` and `dat-ve.html`. Change all of them together.

## Limits

- A seat is held only once the buyer presses confirm. Two people paying for the same seat at the same moment is possible; the second is told it is taken and asked to contact you.
- The confirm button does not prove money arrived. Always check the bank statement.
- The endpoint is public, so someone could submit fake orders. Cancel them with **Huỷ**.

## Photos and music

The homepage photos and the background track (`assets/audio/beat.mp3`) were supplied by the organiser. Before launch, confirm the production may use each photo; some look like they come from other photographers, and the sheet-music photo carries the watermark `_wistful.violin`.
