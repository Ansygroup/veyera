// The public showroom page. Server-rendered HTML, dark theme, colours in CSS
// variables, and no claims the dealer did not make: every number here comes
// from that dealer's own car rows.

export type PageCar = {
  id: string;
  title: string;
  price: number | null;
  year: number | null;
  make: string;
  model: string;
  mileage: number | null;
  notes: string;
  photos: string[];
};

export type PageDealer = { name: string; slug: string };

export const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const money = (value: number): string => new Intl.NumberFormat("en-US").format(value);
const km = (value: number): string => `${new Intl.NumberFormat("en-US").format(value)} كم`;

function carCard(car: PageCar): string {
  const photo = car.photos[0];
  const bits: string[] = [];
  if (car.year) bits.push(`<span dir="ltr">${car.year}</span>`);
  if (car.mileage !== null) bits.push(`<span dir="ltr">${km(car.mileage)}</span>`);
  const price =
    car.price === null
      ? `<span class="price muted">السعر على الطلب</span>`
      : `<span class="price" dir="ltr">${money(car.price)} <small>ج.م</small></span>`;
  return `<article class="car">
    <div class="shot">${photo ? `<img src="${esc(photo)}" alt="${esc(car.title)}" loading="lazy">` : `<span class="noshot">لا توجد صورة بعد</span>`}</div>
    <div class="body">
      <h3 dir="auto">${esc(car.title)}</h3>
      <p class="meta">${bits.join(" · ")}</p>
      ${price}
      ${car.notes ? `<p class="notes" dir="auto">${esc(car.notes)}</p>` : ""}
    </div>
  </article>`;
}

export function showroomHtml(dealer: PageDealer, cars: PageCar[]): string {
  const list = cars.length
    ? `<section class="grid">${cars.map(carCard).join("\n")}</section>`
    : `<section class="empty"><p>المعرض لسه مضافش عربيات.</p></section>`;
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(dealer.name)}</title>
<meta name="description" content="عربيات ${esc(dealer.name)}">
<style>
:root{
  --bg:#0d0f10; --panel:#15181b; --panel-2:#1b1f23; --line:#262b30;
  --text:#f1f3f4; --muted:#9aa0a6; --accent:#d4f03a; --accent-ink:#15181b;
  --radius:14px; --pad:16px; --max:1100px;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);
  font:400 16px/1.6 system-ui,-apple-system,"Segoe UI","IBM Plex Sans Arabic",sans-serif;
  letter-spacing:0}
header{border-bottom:1px solid var(--line);padding:28px var(--pad)}
.wrap{max:var(--max);margin:0 auto}
header .wrap{display:flex;gap:12px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}
h1{font-size:26px;margin:0;letter-spacing:0}
.count{color:var(--muted);font-size:14px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));
  padding:24px var(--pad);max-width:var(--max);margin:0 auto}
.car{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column}
.shot{aspect-ratio:4/3;background:var(--panel-2);display:flex;align-items:center;justify-content:center}
.shot img{width:100%;height:100%;object-fit:cover;display:block}
.noshot{color:var(--muted);font-size:14px}
.body{padding:var(--pad);display:flex;flex-direction:column;gap:6px}
h3{margin:0;font-size:18px;letter-spacing:0}
.meta{margin:0;color:var(--muted);font-size:14px}
.price{font-weight:700;font-size:18px;color:var(--accent)}
.price small{color:var(--muted);font-weight:500;font-size:13px}
.muted{color:var(--muted);font-weight:500;font-size:14px}
.notes{margin:0;color:var(--muted);font-size:14px}
.empty{padding:48px var(--pad);color:var(--muted);text-align:center}
footer{border-top:1px solid var(--line);padding:20px var(--pad);color:var(--muted);font-size:13px}
footer .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
a{color:var(--accent)}
</style>
</head>
<body>
<header><div class="wrap"><h1 dir="auto">${esc(dealer.name)}</h1><span class="count">${cars.length} عربية معروضة</span></div></header>
${list}
<footer><div class="wrap"><span dir="auto">${esc(dealer.name)}</span><span>صفحة معرض على Veyera</span></div></footer>
</body>
</html>`;
}
