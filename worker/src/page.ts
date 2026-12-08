// The dealer's public showroom: a white-label site that belongs to that dealer.
// Every value on it comes from the dealer's own row or their own cars. Nothing
// here names the platform, and a field the dealer left empty renders as nothing
// rather than as an invented fact.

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

export type Brand = {
  name: string;
  slug: string;
  color: string | null;
  hasLogo: boolean;
  address: string;
  mapUrl: string;
  whatsapp: string;
  hours: string;
  about: string;
  lat: number | null;
  lon: number | null;
  chatOn: boolean;
  chatEmbed: string | null;
  flash?: string;
};

export type Nav = "home" | "cars" | "about" | "contact";

export const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const DEFAULT_ACCENT = "#d4f03a";

/** Only a plain 6-digit hex is accepted; anything else falls back to the default. */
export function safeColor(color: string | null | undefined): string {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : DEFAULT_ACCENT;
}

/** A lighter take on the dealer's colour, for text on the dark background. */
export function textAccent(color: string): string {
  const n = parseInt(color.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.45);
  const [r, g, b] = [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)];
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** OpenStreetMap embed for the stored coordinates. */
export function osmEmbed(lat: number, lon: number): string {
  const d = 0.008;
  const bbox = [lon - d, lat - d, lon + d, lat + d].map((v) => v.toFixed(5)).join("%2C");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lon.toFixed(5)}`;
}

/** Dark ink on a light accent, light ink on a dark one. */
function inkFor(color: string): string {
  const n = parseInt(color.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#15181b" : "#ffffff";
}

const money = (v: number): string => new Intl.NumberFormat("en-US").format(v);
const km = (v: number): string => `${new Intl.NumberFormat("en-US").format(v)} كم`;
const digits = (v: string): string => v.replace(/[^\d]/g, "");

export function waLink(number: string, text: string): string {
  const n = digits(number);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : "";
}

function carCard(brand: Brand, car: PageCar): string {
  const photo = car.photos[0];
  const bits: string[] = [];
  if (car.year) bits.push(`<span dir="ltr">${car.year}</span>`);
  if (car.mileage !== null) bits.push(`<span dir="ltr">${km(car.mileage)}</span>`);
  const price =
    car.price === null
      ? `<span class="price muted">السعر على الطلب</span>`
      : `<span class="price" dir="ltr">${money(car.price)} <small>ج.م</small></span>`;
  return `<a class="car" href="/d/${esc(brand.slug)}/cars/${esc(car.id)}">
    <div class="shot">${photo ? `<img src="${esc(photo)}" alt="${esc(car.title)}" loading="lazy">` : `<span class="noshot">لا توجد صورة بعد</span>`}</div>
    <div class="body">
      <h3 dir="auto">${esc(car.title)}</h3>
      <p class="meta">${bits.join(" · ")}</p>
      ${price}
    </div>
  </a>`;
}

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);
  font:400 16px/1.6 system-ui,-apple-system,"Segoe UI","IBM Plex Sans Arabic",sans-serif}
a{color:var(--accent-text);text-decoration:none}
.wrap{max-width:1100px;margin:0 auto;padding:0 16px}
header{border-bottom:1px solid var(--line);background:var(--panel)}
header .wrap{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding-top:14px;padding-bottom:14px}
.brand{display:flex;align-items:center;gap:10px;color:var(--text)}
.brand img{width:40px;height:40px;object-fit:contain;border-radius:10px;background:var(--panel-2)}
.brand b{font-size:19px;font-weight:700}
nav{display:flex;gap:16px;flex-wrap:wrap;font-size:15px}
nav a{color:var(--muted)}
nav a.on{color:var(--accent)}
h1{font-size:26px;margin:0 0 6px}
h2{font-size:20px;margin:0 0 12px}
main{padding:26px 0 40px}
.hero{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:22px;margin-bottom:22px;
  display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.hero .txt{flex:1 1 320px;min-width:0}
.hero .cta{flex:0 0 auto}
.brand .mark{width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;
  font-weight:800;font-size:18px;line-height:1}
.hero p{margin:0;color:var(--muted)}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.car{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;color:var(--text)}
.shot{aspect-ratio:4/3;background:var(--panel-2);display:flex;align-items:center;justify-content:center}
.shot img{width:100%;height:100%;object-fit:cover;display:block}
.noshot{color:var(--muted);font-size:14px}
.body{padding:14px;display:flex;flex-direction:column;gap:6px}
h3{margin:0;font-size:17px}
.meta{margin:0;color:var(--muted);font-size:14px}
.price{font-weight:700;font-size:18px;color:var(--accent-text)}
.price small{color:var(--muted);font-weight:500;font-size:13px}
.muted{color:var(--muted);font-weight:500;font-size:14px}
.notes{margin:0;color:var(--muted);font-size:14px;white-space:pre-wrap}
.empty{padding:40px 0;color:var(--muted);text-align:center}
.btn{display:inline-block;background:var(--accent);color:var(--accent-ink);font-weight:700;
  border-radius:999px;padding:11px 20px;margin-top:12px}
.btn.ghost{background:transparent;color:var(--text);border:1px solid var(--line);font-weight:500}
.detail{display:grid;gap:22px;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start}
.detail .big{border-radius:14px;overflow:hidden;border:1px solid var(--line);background:var(--panel-2)}
.detail .big img{width:100%;display:block}
.thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.thumbs img{width:92px;height:70px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0;font-size:15px}
dt{color:var(--muted)}
dd{margin:0}
.map{margin-top:16px;border:1px solid var(--line);border-radius:14px;overflow:hidden;line-height:0}
.map{margin-top:16px;border:1px solid var(--line);border-radius:14px;overflow:hidden;line-height:0}
.map iframe{width:100%;height:300px;border:0}
.mapcard{margin-top:16px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px}
.flash{background:var(--panel);border:1px solid var(--accent);color:var(--text);border-radius:12px;padding:12px 14px;margin:16px 0}
.chat-fab{position:fixed;inset-inline-start:18px;bottom:18px;z-index:50;background:var(--accent);color:var(--accent-ink);
  border:0;border-radius:999px;padding:13px 20px;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.chat-panel{position:fixed;inset-inline-start:18px;bottom:18px;z-index:51;width:360px;max-width:calc(100vw - 24px);
  height:520px;max-height:calc(100vh - 36px);background:var(--panel);border:1px solid var(--line);border-radius:16px;
  display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.45)}
.chat-panel[hidden]{display:none}
.chat-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line)}
.chat-head b{font-size:15px}
.chat-head button{background:transparent;border:0;color:var(--muted);font-size:20px;cursor:pointer;line-height:1}
.chat-body{flex:1 1 auto;min-height:0;overflow:auto;background:var(--panel-2)}
.chat-body iframe{width:100%;height:100%;border:0;display:block}
.chat-body .empty-chat{padding:18px;color:var(--muted);font-size:14px}
.chat-lead{display:grid;gap:8px;padding:12px 14px;border-top:1px solid var(--line)}
.chat-lead input{background:var(--panel-2);border:1px solid var(--line);color:var(--text);border-radius:10px;padding:9px 11px;font:inherit}
.chat-lead button{background:var(--accent);color:var(--accent-ink);border:0;border-radius:999px;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer}
.chat-wa{display:block;text-align:center;padding:10px 14px;border-top:1px solid var(--line);font-size:14px}
@media (max-width:560px){.chat-panel{inset:auto 0 0 0;width:100%;max-width:100%;height:78vh;border-radius:16px 16px 0 0}}
footer{border-top:1px solid var(--line);padding:20px 0;color:var(--muted);font-size:13px}
footer .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
@media (max-width:760px){.detail{grid-template-columns:1fr}}
`;

function chatPanel(brand: Brand, path: string): string {
  if (!brand.chatOn || !brand.chatEmbed) return "";
  const embed = brand.chatEmbed.trim();
  const inner = /^https?:\/\//i.test(embed)
    ? `<iframe src="${esc(embed)}" title="شات ${esc(brand.name)}" loading="lazy" allow="clipboard-write"></iframe>`
    : embed;
  const wa = waLink(brand.whatsapp, `مرحبا ${brand.name}، كنت بسأل في الشات وعايز أكمل معاك`);
  return `<button class="chat-fab" type="button" id="chatOpen" aria-expanded="false" aria-controls="chatPanel">اسأل المعرض</button>
<section class="chat-panel" id="chatPanel" hidden aria-label="شات ${esc(brand.name)}">
  <div class="chat-head"><b dir="auto">اسأل ${esc(brand.name)}</b>
    <button type="button" id="chatClose" aria-label="اقفل الشات">×</button></div>
  <div class="chat-body">${inner}</div>
  <form class="chat-lead" method="post" action="/d/${esc(brand.slug)}/lead">
    <input type="hidden" name="path" value="${esc(path)}">
    <input name="name" placeholder="اسمك" required maxlength="60" autocomplete="name">
    <input name="phone" placeholder="رقم تليفونك" required maxlength="20" inputmode="tel" dir="ltr" autocomplete="tel">
    <input name="car" placeholder="عربية معينة؟ (اختياري)" maxlength="120">
    <button type="submit">سيب رقمك والمعرض يكلمك</button>
  </form>
  ${wa ? `<a class="chat-wa" href="${esc(wa)}" target="_blank" rel="noopener">مش عايز تسيب رقمك؟ كلم المعرض على واتساب</a>` : ""}
</section>
<script>(function(){var o=document.getElementById('chatOpen'),p=document.getElementById('chatPanel'),c=document.getElementById('chatClose');
if(!o||!p)return;function show(v){p.hidden=!v;o.style.display=v?'none':'block';o.setAttribute('aria-expanded',v?'true':'false');}
o.addEventListener('click',function(){show(true);});if(c)c.addEventListener('click',function(){show(false);o.focus();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!p.hidden)show(false);});})();</script>`;
}

function shell(brand: Brand, nav: Nav, title: string, body: string): string {
  const accent = safeColor(brand.color);
  const initial = (brand.name.trim()[0] ?? "?").toUpperCase();
  const logo = brand.hasLogo
    ? `<img src="/d/${esc(brand.slug)}/logo" alt="${esc(brand.name)}">`
    : `<span class="mark" aria-hidden="true">${esc(initial)}</span>`;
  const link = (href: string, key: Nav, text: string) =>
    `<a href="${href}"${nav === key ? ' class="on"' : ""}>${text}</a>`;
  const base = `/d/${esc(brand.slug)}`;
  const footerBits = [esc(brand.name), brand.address ? esc(brand.address) : "", brand.hours ? esc(brand.hours) : ""].filter(Boolean);
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(brand.name)}">
${brand.hasLogo ? `<link rel="icon" href="${base}/logo">` : ""}
<style>:root{
  --bg:#0d0f10; --panel:#15181b; --panel-2:#1b1f23; --line:#262b30;
  --text:#f1f3f4; --muted:#9aa0a6;
  --accent:${accent}; --accent-ink:${inkFor(accent)}; --accent-text:${textAccent(accent)};
}${CSS}</style>
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="${base}">${logo}<b dir="auto">${esc(brand.name)}</b></a>
  <nav>${link(base, "home", "الرئيسية")}${link(`${base}/cars`, "cars", "العربيات")}${link(`${base}/about`, "about", "من نحن")}${link(`${base}/contact`, "contact", "اتصل بنا")}</nav>
</div></header>
<main><div class="wrap">${brand.flash ? `<div class="flash">${esc(brand.flash)}</div>` : ""}${body}</div></main>
<footer><div class="wrap">${footerBits.map((b) => `<span dir="auto">${b}</span>`).join("")}</div></footer>
${chatPanel(brand, `/${nav === "home" ? `d/${brand.slug}` : `d/${brand.slug}/${nav === "cars" ? "cars" : nav}`}`)}
</body>
</html>`;
}

function whatsappButton(brand: Brand, text: string): string {
  const href = waLink(brand.whatsapp, text);
  return href ? `<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">كلم المعرض على واتساب</a>` : "";
}

export function homePage(brand: Brand, cars: PageCar[]): string {
  const lead = cars.length
    ? `<p>${cars.length} عربية معروضة${brand.hours ? ` · ${esc(brand.hours)}` : ""}</p>`
    : `<p>المعرض لسه مضافش عربيات.</p>`;
  const hero = `<section class="hero">
    <div class="txt"><h1 dir="auto">${esc(brand.name)}</h1>${lead}
      ${brand.address ? `<p dir="auto">${esc(brand.address)}</p>` : ""}</div>
    <div class="cta">${whatsappButton(brand, `مرحبا، عايز أستفسر عن العربيات المتاحة عند ${brand.name}`)}</div>
  </section>`;
  const shown = cars.slice(0, 6);
  const grid = shown.length ? `<section class="grid">${shown.map((c) => carCard(brand, c)).join("")}</section>` : "";
  const more = cars.length > shown.length ? `<p style="margin-top:18px"><a href="/d/${esc(brand.slug)}/cars">شوف كل العربيات (${cars.length})</a></p>` : "";
  return shell(brand, "home", `${brand.name}`, `${hero}${grid}${more}`);
}

export function carsPage(brand: Brand, cars: PageCar[]): string {
  const head = `<h1>عربيات ${esc(brand.name)}</h1><p class="muted">${cars.length} عربية معروضة</p>`;
  const grid = cars.length
    ? `<section class="grid" style="margin-top:18px">${cars.map((c) => carCard(brand, c)).join("")}</section>`
    : `<section class="empty">المعرض لسه مضافش عربيات.</section>`;
  return shell(brand, "cars", `عربيات ${brand.name}`, `${head}${grid}`);
}

export function carPage(brand: Brand, car: PageCar): string {
  const [first, ...rest] = car.photos;
  const rows: string[] = [];
  if (car.year) rows.push(`<dt>سنة الصنع</dt><dd dir="ltr">${car.year}</dd>`);
  if (car.mileage !== null) rows.push(`<dt>العداد</dt><dd dir="ltr">${km(car.mileage)}</dd>`);
  if (car.make) rows.push(`<dt>الماركة</dt><dd dir="auto">${esc(car.make)}</dd>`);
  if (car.model) rows.push(`<dt>الموديل</dt><dd dir="auto">${esc(car.model)}</dd>`);
  const price =
    car.price === null ? "السعر على الطلب" : `<span dir="ltr">${money(car.price)} ج.م</span>`;
  const body = `<p class="muted"><a href="/d/${esc(brand.slug)}/cars">كل العربيات</a></p>
  <div class="detail">
    <div>
      <div class="big">${first ? `<img src="${esc(first)}" alt="${esc(car.title)}">` : `<div class="empty">لا توجد صورة بعد</div>`}</div>
      ${rest.length ? `<div class="thumbs">${rest.map((p) => `<img src="${esc(p)}" alt="">`).join("")}</div>` : ""}
    </div>
    <div>
      <h1 dir="auto">${esc(car.title)}</h1>
      <p class="price" style="font-size:22px">${price}</p>
      ${rows.length ? `<dl>${rows.join("")}</dl>` : ""}
      ${car.notes ? `<p class="notes" dir="auto" style="margin-top:14px">${esc(car.notes)}</p>` : ""}
      ${whatsappButton(brand, `مرحبا، مهتم بعربية ${car.title}${car.price === null ? "" : ` بسعر ${money(car.price)} ج.م`} عند ${brand.name}`)}
    </div>
  </div>`;
  return shell(brand, "cars", `${car.title} · ${brand.name}`, body);
}

export function aboutPage(brand: Brand): string {
  const body = `<h1>عن ${esc(brand.name)}</h1>
    ${brand.about ? `<p class="notes" dir="auto">${esc(brand.about)}</p>` : `<p class="muted">المعرض لسه مضافش نبذة عنه.</p>`}
    ${brand.address ? `<p class="muted" dir="auto">${esc(brand.address)}</p>` : ""}
    ${brand.hours ? `<p class="muted" dir="auto">${esc(brand.hours)}</p>` : ""}
    ${whatsappButton(brand, `مرحبا، عايز أعرف أكتر عن ${brand.name}`)}`;
  return shell(brand, "about", `عن ${brand.name}`, body);
}

export function contactPage(brand: Brand): string {
  const wa = digits(brand.whatsapp);
  const mapLink = brand.mapUrl
    ? `<a class="btn ghost" href="${esc(brand.mapUrl)}" target="_blank" rel="noopener">افتح الموقع على الخريطة</a>`
    : brand.address
      ? `<a class="btn ghost" href="https://maps.google.com/maps?q=${encodeURIComponent(brand.address)}" target="_blank" rel="noopener">افتح الموقع على الخريطة</a>`
      : "";
  const mapCard =
    brand.address || brand.mapUrl
      ? `<div class="mapcard"><p class="muted" style="margin:0 0 4px">موقع المعرض</p>
          <p dir="auto" style="margin:0">${esc(brand.address || brand.mapUrl)}</p>
          ${mapLink}</div>`
      : "";
  const call = wa ? `<a class="btn ghost" href="tel:+${wa}" dir="ltr">اتصل: +${wa}</a>` : "";
  const map =
    brand.lat !== null && brand.lon !== null
      ? `<div class="map"><iframe title="خريطة ${esc(brand.name)}" loading="lazy" src="${esc(osmEmbed(brand.lat, brand.lon))}"></iframe></div>`
      : mapCard;
  const body = `<h1>اتصل بـ${esc(brand.name)}</h1>
    ${brand.address ? `<p class="muted" dir="auto">${esc(brand.address)}</p>` : ""}
    ${brand.hours ? `<p class="muted" dir="auto">المواعيد: ${esc(brand.hours)}</p>` : ""}
    ${wa ? `<p class="muted" dir="ltr">+${wa}</p>` : ""}
    <div style="display:flex;gap:10px;flex-wrap:wrap">${whatsappButton(brand, `مرحبا ${brand.name}، عايز أستفسر عن عربية`)}${call}</div>
    ${map}`;
  return shell(brand, "contact", `اتصل بـ${brand.name}`, body);
}

export function notFoundPage(): string {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>الصفحة مش موجودة</title>
<style>body{margin:0;background:#0d0f10;color:#f1f3f4;font:400 16px/1.6 system-ui,sans-serif;
display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}</style>
</head><body><div><h1>الصفحة مش موجودة</h1><p style="color:#9aa0a6">اللينك غلط أو المعرض شال الصفحة.</p></div></body></html>`;
}
