// Server-rendered dashboard: sign in, add a car, publish it, add photos.
// No client JavaScript, no build step, same dark theme and CSS variables as the
// public showroom page.
import { esc } from "./page";
import type { CarRow } from "./db";

export type UiDealer = { name: string; slug: string };
export type UiCar = CarRow & { photos: Array<{ id: string; content_type: string }> };

const CSS = `
:root{
  --bg:#0d0f10; --panel:#15181b; --panel-2:#1b1f23; --line:#262b30;
  --text:#f1f3f4; --muted:#9aa0a6; --accent:#d4f03a; --accent-ink:#15181b;
  --danger:#ff6b6b; --radius:14px; --pad:16px; --max:1000px;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);
  font:400 16px/1.6 system-ui,-apple-system,"Segoe UI","IBM Plex Sans Arabic",sans-serif;letter-spacing:0}
a{color:var(--accent)}
.wrap{max-width:var(--max);margin:0 auto;padding:20px var(--pad)}
header.top{border-bottom:1px solid var(--line);background:var(--panel)}
header.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px var(--pad)}
.brand{font-weight:700;font-size:18px}
.who{color:var(--muted);font-size:14px}
h1{font-size:22px;margin:0 0 16px}
h2{font-size:17px;margin:24px 0 12px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:var(--pad);margin-bottom:16px}
label{display:block;font-size:14px;color:var(--muted);margin:10px 0 4px}
input,textarea,select{width:100%;background:var(--panel-2);border:1px solid var(--line);color:var(--text);
  border-radius:10px;padding:10px 12px;font:inherit}
input[type=file]{padding:8px}
textarea{min-height:80px;resize:vertical}
button{background:var(--accent);color:var(--accent-ink);border:0;border-radius:999px;
  padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}
button.ghost{background:transparent;color:var(--text);border:1px solid var(--line);font-weight:500}
button.danger{background:transparent;color:var(--danger);border:1px solid var(--danger);font-weight:500}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}
.row > *{flex:1 1 180px}
.car{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.thumbs{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.thumbs form{display:flex;flex-direction:column;align-items:center;gap:6px;margin:0}
.thumbs img{width:132px;height:99px;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block}
img{max-width:100%;height:auto}
.auth{max-width:460px;margin:32px auto 0}
.auth h1{text-align:center}
.pill{font-size:12px;padding:2px 10px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.pill.live{color:var(--accent-ink);background:var(--accent);border-color:var(--accent);font-weight:700}
.muted{color:var(--muted);font-size:14px}
.err{background:#2a1517;border:1px solid var(--danger);color:#ffd7d7;border-radius:10px;padding:10px 12px;margin-bottom:14px}
.ok{background:#182315;border:1px solid var(--accent);color:#e8f8b8;border-radius:10px;padding:10px 12px;margin-bottom:14px}
form.inline{display:inline}
.empty{color:var(--muted)}
`;

function layout(title: string, body: string, dealer?: UiDealer): string {
  const top = dealer
    ? `<header class="top"><div class="wrap">
        <span class="brand" dir="auto">${esc(dealer.name)}</span>
        <span class="who">لوحة التحكم · <a href="/d/${esc(dealer.slug)}" target="_blank" rel="noopener">صفحة المعرض</a> · <a href="/account">الحساب</a></span>
        <form class="inline" method="post" action="/logout"><button class="ghost" type="submit">خروج</button></form>
      </div></header>`
    : "";
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head>
<body>${top}<div class="wrap">${body}</div></body></html>`;
}

const notice = (err?: string, ok?: string): string =>
  `${err ? `<div class="err">${esc(err)}</div>` : ""}${ok ? `<div class="ok">${esc(ok)}</div>` : ""}`;

export function authPage(mode: "login" | "signup", error?: string): string {
  const isLogin = mode === "login";
  const body = `<div class="auth"><h1>${isLogin ? "تسجيل الدخول" : "افتح حساب معرض"}</h1>
  ${notice(error)}
  <form class="card" method="post" action="/${isLogin ? "login" : "signup"}">
    ${isLogin ? "" : `<label for="name">اسم المعرض</label><input id="name" name="name" required maxlength="80" autocomplete="organization">`}
    ${isLogin ? "" : `<label for="code">كود الدعوة</label><input id="code" name="code" required autocomplete="off" spellcheck="false">`}
    <label for="email">الإيميل</label><input id="email" name="email" type="email" required autocomplete="email">
    <label for="password">الباسورد${isLogin ? "" : " (8 حروف على الأقل)"}</label>
    <input id="password" name="password" type="password" required minlength="8" autocomplete="${isLogin ? "current-password" : "new-password"}">
    <div style="margin-top:16px"><button type="submit">${isLogin ? "دخول" : "إنشاء الحساب"}</button></div>
  </form>
  <p class="muted">${isLogin ? `معندكش حساب؟ <a href="/signup">افتح حساب معرض</a>` : `عندك حساب؟ <a href="/login">ادخل</a>`}</p></div>`;
  return layout(isLogin ? "تسجيل الدخول" : "حساب معرض جديد", body);
}

const carForm = (action: string, car?: UiCar): string => `<form class="card" method="post" action="${action}">
  <label>عنوان العربية</label><input name="title" required maxlength="120" value="${car ? esc(car.title) : ""}">
  <div class="row">
    <div><label>الماركة</label><input name="make" maxlength="60" value="${car ? esc(car.make) : ""}"></div>
    <div><label>الموديل</label><input name="model" maxlength="60" value="${car ? esc(car.model) : ""}"></div>
    <div><label>سنة الصنع</label><input name="year" type="number" min="1900" max="2100" value="${car && car.year ? car.year : ""}"></div>
  </div>
  <div class="row">
    <div><label>السعر (ج.م)</label><input name="price" type="number" min="0" step="1" value="${car && car.price !== null ? car.price : ""}"></div>
    <div><label>العداد (كم)</label><input name="mileage" type="number" min="0" step="1" value="${car && car.mileage !== null ? car.mileage : ""}"></div>
    <div><label>الحالة</label><select name="status">
      <option value="draft"${car && car.status === "draft" ? " selected" : ""}>مسودة (مش ظاهرة)</option>
      <option value="published"${car && car.status === "published" ? " selected" : ""}>منشورة على صفحة المعرض</option>
    </select></div>
  </div>
  <label>وصف</label><textarea name="notes" maxlength="2000">${car ? esc(car.notes) : ""}</textarea>
  <div style="margin-top:14px"><button type="submit">${car ? "حفظ التعديلات" : "أضف العربية"}</button></div>
</form>`;

function carBlock(car: UiCar): string {
  const price = car.price === null ? "السعر مش محدد" : `${new Intl.NumberFormat("en-US").format(car.price)} ج.م`;
  const thumbs = car.photos.length
    ? `<div class="thumbs">${car.photos
        .map(
          (p) => `<form class="inline" method="post" action="/dashboard/cars/${esc(car.id)}/photos/${esc(p.id)}/delete">
            <img src="/media/${esc(p.id)}" alt=""><br><button class="danger" type="submit" style="margin-top:6px;padding:4px 10px;font-size:12px">امسح</button>
          </form>`,
        )
        .join("")}</div>`
    : `<p class="muted">مفيش صور لسه.</p>`;
  return `<div class="card">
    <div class="car">
      <div>
        <h2 style="margin:0 0 6px" dir="auto">${esc(car.title)}</h2>
        <p class="muted" style="margin:0">${price}${car.year ? ` · ${car.year}` : ""}${car.mileage !== null ? ` · ${new Intl.NumberFormat("en-US").format(car.mileage)} كم` : ""}</p>
        <span class="pill ${car.status === "published" ? "live" : ""}">${car.status === "published" ? "منشورة" : "مسودة"}</span>
      </div>
      <form class="inline" method="post" action="/dashboard/cars/${esc(car.id)}/delete">
        <button class="danger" type="submit">امسح العربية</button>
      </form>
    </div>
    ${thumbs}
    <form class="inline" method="post" action="/dashboard/cars/${esc(car.id)}/photos" enctype="multipart/form-data" style="margin-top:12px">
      <label for="p-${esc(car.id)}">أضف صورة (jpeg أو png أو webp، أقصى 900 كيلو)</label>
      <div class="row"><input id="p-${esc(car.id)}" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required>
      <div style="flex:0 0 auto"><button type="submit">ارفع الصورة</button></div></div>
    </form>
    <details style="margin-top:14px"><summary class="muted">تعديل بيانات العربية</summary>${carForm(`/dashboard/cars/${esc(car.id)}`, car)}</details>
  </div>`;
}

export function dashboardPage(dealer: UiDealer, cars: UiCar[], opts: { error?: string; ok?: string } = {}): string {
  const list = cars.length ? cars.map(carBlock).join("\n") : `<p class="empty">لسه مضفتش عربيات. ابدأ من الفورم اللي تحت.</p>`;
  const body = `<h1>عربيات ${esc(dealer.name)}</h1>
  ${notice(opts.error, opts.ok)}
  <p class="muted">صفحتك العامة: <a href="/d/${esc(dealer.slug)}" target="_blank" rel="noopener">/d/${esc(dealer.slug)}</a></p>
  <h2>عربياتك (${cars.length})</h2>
  ${list}
  <h2>أضف عربية جديدة</h2>
  ${carForm("/dashboard/cars")}`;
  return layout(`لوحة تحكم ${dealer.name}`, body, dealer);
}

export function accountPage(dealer: UiDealer, opts: { error?: string; ok?: string } = {}): string {
  const body = `<div class="auth"><h1>حساب ${esc(dealer.name)}</h1>
  ${notice(opts.error, opts.ok)}
  <form class="card" method="post" action="/account">
    <label for="current">الباسورد القديم</label>
    <input id="current" name="current" type="password" required autocomplete="current-password">
    <label for="next">الباسورد الجديد (10 حروف على الأقل)</label>
    <input id="next" name="next" type="password" required minlength="10" autocomplete="new-password">
    <label for="confirm">تأكيد الباسورد الجديد</label>
    <input id="confirm" name="confirm" type="password" required minlength="10" autocomplete="new-password">
    <div style="margin-top:16px"><button type="submit">غيّر الباسورد</button></div>
  </form>
  <p class="muted">بعد التغيير بنقفل أي جلسة تانية مفتوحة على الحساب، والجلسة اللي إنت عليها دي بتفضل شغالة.</p>
  <p class="muted"><a href="/dashboard">رجوع للوحة التحكم</a></p></div>`;
  return layout(`حساب ${dealer.name}`, body, dealer);
}

export function errorPage(message: string): string {
  return layout("خطأ", `<h1>${esc(message)}</h1><p class="muted"><a href="/dashboard">رجوع للوحة التحكم</a></p>`);
}
