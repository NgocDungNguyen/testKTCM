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

## Photo credits

The homepage uses these photos, cropped to fit their frames. The credit line was taken off the page at the organiser's request.

| Photo | Author | Licence | Source |
| --- | --- | --- | --- |
| Admiring the Galaxy | ESO/A. Fitzsimmons | CC BY 4.0 | https://commons.wikimedia.org/w/index.php?curid=26190225 |
| Under the Spell of the Magellanic Clouds | ESO/C. Malin | CC BY 4.0 | https://commons.wikimedia.org/w/index.php?curid=25599077 |
| Sigur Rós | the_girl | CC BY 2.0 | https://www.flickr.com/photos/57977817@N00/44909360 |
| UDI Tango | Cecilia Heinen | CC BY 2.0 | https://www.flickr.com/photos/10464821@N05/6381669967 |
| Flamenco | Flavio~ | CC BY 2.0 | https://www.flickr.com/photos/37873897@N06/6307824825 |
| Four Dancers by Edgar Degas | Cliff | CC BY 2.0 | https://commons.wikimedia.org/w/index.php?curid=40940275 |
| Film projector | rawpixel | CC0 | https://www.rawpixel.com/image/5905433/photo-image-background-public-domain-vintage |

**Before launch:** the six CC BY photos may only be used if the website itself credits them. Credits in this README are not enough, because visitors never see it. Choose one:

1. Put a small credit line or a "Nguồn ảnh" link back in the site footer, or
2. Replace those six photos with the production's own photos (rehearsals, cast, the venue).

The rawpixel photo is CC0 and needs no credit.
