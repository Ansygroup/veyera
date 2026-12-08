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
.car-card{max-width:720px;margin-inline-end:auto}
.car-main{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap}
.car-media{flex:0 0 210px;display:flex;flex-direction:column;gap:6px}
.car-media form{display:block;margin:0}
.car-media .main{width:210px;height:158px;object-fit:cover;border-radius:12px;border:1px solid var(--line);display:block}
.car-media .placeholder{display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:13px;background:var(--panel-2)}
.car-media button{padding:4px 10px;font-size:12px;margin-top:6px}
.car-info{flex:1 1 220px;min-width:0}
.car-info h2{margin:0 0 6px;font-size:17px}
.car-info p{margin:0 0 8px}
.car-info form{margin-top:10px}
.thumbs{display:flex;gap:6px;flex-wrap:wrap}
.thumbs form{display:flex;flex-direction:column;align-items:center;gap:4px;margin:0}
.thumbs img{width:64px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--line);display:block}
.thumbs button{padding:2px 8px;font-size:11px}
form.upload{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
form.upload input{flex:1 1 200px}
form.upload button{flex:0 0 auto}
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
        <span class="who">لوحة التحكم · <a href="/d/${esc(dealer.slug)}" target="_blank" rel="noopener">صفحة المعرض</a> · <a href="/leads">العملاء</a> · <a href="/brand">هوية المعرض</a> · <a href="/chat">الشات</a> · <a href="/account">الحساب</a></span>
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
  const n = (v: number) => new Intl.NumberFormat("en-US").format(v);
  const price = car.price === null ? "السعر مش محدد" : `${n(car.price)} ج.م`;
  const meta = [price, car.year ? String(car.year) : "", car.mileage !== null ? `${n(car.mileage)} كم` : ""]
    .filter(Boolean)
    .join(" · ");
  const [main, ...rest] = car.photos;
  const mainPhoto = main
    ? `<form method="post" action="/dashboard/cars/${esc(car.id)}/photos/${esc(main.id)}/delete">
        <img class="main" src="/media/${esc(main.id)}" alt="">
        <button class="danger" type="submit">امسح الصورة</button>
      </form>`
    : `<div class="main placeholder">مفيش صورة</div>`;
  const thumbs = rest.length
    ? `<div class="thumbs">${rest
        .map(
          (p) => `<form method="post" action="/dashboard/cars/${esc(car.id)}/photos/${esc(p.id)}/delete">
            <img src="/media/${esc(p.id)}" alt="">
            <button class="danger" type="submit">امسح</button>
          </form>`,
        )
        .join("")}</div>`
    : "";
  return `<div class="card car-card">
    <div class="car-main">
      <div class="car-media">${mainPhoto}${thumbs}</div>
      <div class="car-info">
        <h2 dir="auto">${esc(car.title)}</h2>
        <p class="muted">${meta}</p>
        <span class="pill ${car.status === "published" ? "live" : ""}">${car.status === "published" ? "منشورة" : "مسودة"}</span>
        <form method="post" action="/dashboard/cars/${esc(car.id)}/delete">
          <button class="danger" type="submit">امسح العربية</button>
        </form>
      </div>
    </div>
    <form class="upload" method="post" action="/dashboard/cars/${esc(car.id)}/photos" enctype="multipart/form-data">
      <input id="p-${esc(car.id)}" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="أضف صورة (jpeg أو png أو webp، أقصى 900 كيلو)" required>
      <button type="submit">ارفع صورة</button>
    </form>
    <details style="margin-top:14px"><summary class="muted">تعديل بيانات العربية</summary>${carForm(`/dashboard/cars/${esc(car.id)}`, car)}</details>
  </div>`;
}

export type UiLead = {
  id: string;
  name: string;
  phone: string;
  car_title: string | null;
  created_at: string;
  seen_at: string | null;
};

const when = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const waFrom = (phone: string): string => `https://wa.me/${phone.replace(/[^\d]/g, "")}`;

export function leadsPage(dealer: UiDealer, leads: UiLead[]): string {
  const rows = leads
    .map(
      (lead) => `<tr>
      <td dir="auto">${esc(lead.name)}${lead.seen_at ? "" : ' <span class="pill live">جديد</span>'}</td>
      <td dir="ltr"><a href="tel:${esc(lead.phone)}">${esc(lead.phone)}</a></td>
      <td dir="auto">${lead.car_title ? esc(lead.car_title) : `<span class="muted">مش محدد</span>`}</td>
      <td class="muted" dir="ltr">${esc(when(lead.created_at))}</td>
      <td><a href="${esc(waFrom(lead.phone))}" target="_blank" rel="noopener">واتساب</a></td>
    </tr>`,
    )
    .join("");
  const body = `<h1>العملاء المهتمين</h1>
  <p class="muted">كل واحد ساب رقمه على صفحة معرضك. اللي عليه علامة "جديد" محدش فتحه قبل كده.</p>
  ${
    leads.length
      ? `<div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px">
      <thead><tr class="muted"><th style="text-align:start;padding:8px">الاسم</th><th style="text-align:start;padding:8px">التليفون</th><th style="text-align:start;padding:8px">العربية</th><th style="text-align:start;padding:8px">الوقت</th><th style="text-align:start;padding:8px"></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`
      : `<p class="empty">لسه مفيش عملاء سابوا أرقامهم.</p>`
  }`;
  return layout("العملاء المهتمين", body, dealer);
}

export function chatPage(dealer: UiDealer & { chatora_key: string | null; chatora_on: number }, opts: { error?: string; ok?: string } = {}): string {
  const on = dealer.chatora_on === 1 && !!dealer.chatora_key;
  const body = `<h1>شات المعرض</h1>
  ${notice(opts.error, opts.ok)}
  <p class="muted">الشات ده بيشتغل على حساب chatora بتاعك إنت. من Chatora: Settings ← Web chat، خد كود التضمين أو اللينك وحطه هنا.</p>
  <form class="card" method="post" action="/chat">
    <label for="chatora_key">كود الشات أو لينكه</label>
    <textarea id="chatora_key" name="chatora_key" rows="5" maxlength="4000" dir="ltr" placeholder="https://chatora.us.ci/embed/...  أو  <script src=...>">${esc(dealer.chatora_key ?? "")}</textarea>
    <label style="display:flex;gap:8px;align-items:center;margin-top:14px">
      <input type="checkbox" name="chatora_on" ${on ? "checked" : ""} style="width:auto">
      <span>شغّل الشات على صفحات المعرض</span>
    </label>
    <div style="margin-top:16px"><button type="submit">احفظ</button></div>
  </form>
  <div class="card">
    <h2 style="margin-top:0">الشات بيرشح من مخزونك إنت</h2>
    <p class="muted">لو الزائر قال ميزانيته، الشات بيسأل المنصة عن العربيات المتاحة في حدودها ويرشح واحدة بالاسم والسعر. لو مخزونك فاضي أو مفيش مطابق، بيقول كده ويحوّله للواتساب، ومش بيخترع عربية.</p>
    <p class="muted">اللينك اللي الفلو بيقرأ منه: <span dir="ltr">/d/${esc(dealer.slug)}/match?budget=1200000</span></p>
  </div>
  <div class="card">
    <h2 style="margin-top:0">كل زائر بيسيب رقمه</h2>
    <p class="muted">بيتحفظ في <a href="/leads">العملاء المهتمين</a> مع العربية اللي كان بيسأل عنها، وجنبه زر واتساب وزر اتصال.</p>
  </div>`;
  return layout("شات المعرض", body, dealer);
}

export function dashboardPage(
  dealer: UiDealer,
  cars: UiCar[],
  opts: { error?: string; ok?: string; newLeads?: number; lastLead?: UiLead | null } = {},
): string {
  const list = cars.length ? cars.map(carBlock).join("\n") : `<p class="empty">لسه مضفتش عربيات. ابدأ من الفورم اللي تحت.</p>`;
  const leadCard = `<div class="card" style="display:flex;gap:16px;justify-content:space-between;align-items:center;flex-wrap:wrap">
    <div>
      <h2 style="margin:0 0 4px">العملاء المهتمين</h2>
      <p class="muted" style="margin:0">${
        opts.lastLead
          ? `آخر عميل: <b dir="auto">${esc(opts.lastLead.name)}</b>${opts.lastLead.car_title ? ` · ${esc(opts.lastLead.car_title)}` : ""} · <span dir="ltr">${esc(when(opts.lastLead.created_at))}</span>`
          : "لسه مفيش حد ساب رقمه."
      }</p>
    </div>
    <div style="display:flex;gap:10px;align-items:center">
      <span class="pill ${opts.newLeads ? "live" : ""}">${opts.newLeads ?? 0} جديد</span>
      <a class="pill" href="/leads">افتح القايمة</a>
    </div>
  </div>`;
  const body = `<h1>عربيات ${esc(dealer.name)}</h1>
  ${notice(opts.error, opts.ok)}
  <p class="muted">صفحتك العامة: <a href="/d/${esc(dealer.slug)}" target="_blank" rel="noopener">/d/${esc(dealer.slug)}</a></p>
  ${leadCard}
  <h2>عربياتك (${cars.length})</h2>
  ${list}
  <h2>أضف عربية جديدة</h2>
  ${carForm("/dashboard/cars")}`;
  return layout(`لوحة تحكم ${dealer.name}`, body, dealer);
}

export type UiBrand = {
  brand_color: string | null;
  logo_type: string | null;
  address: string | null;
  map_url: string | null;
  whatsapp: string | null;
  hours: string | null;
  about: string | null;
};

export function brandPage(dealer: UiDealer & UiBrand, opts: { error?: string; ok?: string } = {}): string {
  const base = `/d/${esc(dealer.slug)}`;
  const logo = dealer.logo_type
    ? `<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">
        <img src="${base}/logo" alt="شعار المعرض" style="width:56px;height:56px;object-fit:contain;border:1px solid var(--line);border-radius:12px;background:var(--panel-2)">
        <span class="muted">الشعار الحالي. ارفع غيره لو عايز تبدله.</span>
      </div>`
    : `<p class="muted">مفيش شعار لسه. من غير شعار الصفحة بتطلع باسم المعرض بس.</p>`;
  const body = `<h1>هوية ${esc(dealer.name)}</h1>
  ${notice(opts.error, opts.ok)}
  <p class="muted">كل اللي بتكتبه هنا بيظهر على صفحات معرضك، واللي تسيبه فاضي مش بيظهر خالص.</p>
  <form class="card" method="post" action="/brand">
    <div class="row">
      <div><label for="color">لون المعرض</label>
        <input id="color" name="brand_color" type="color" value="${esc(dealer.brand_color ?? "#d4f03a")}"></div>
      <div><label for="whatsapp">رقم الواتساب</label>
        <input id="whatsapp" name="whatsapp" dir="ltr" placeholder="+201000000000" maxlength="20" value="${esc(dealer.whatsapp ?? "")}"></div>
    </div>
    <label for="address">عنوان المعرض</label>
    <input id="address" name="address" maxlength="200" value="${esc(dealer.address ?? "")}">
    <label for="map_url">لينك الموقع على الخريطة</label>
    <input id="map_url" name="map_url" dir="ltr" placeholder="https://maps.google.com/..." maxlength="400" value="${esc(dealer.map_url ?? "")}">
    <label for="hours">مواعيد العمل</label>
    <input id="hours" name="hours" maxlength="200" placeholder="السبت للخميس، 10 الصبح لـ8 بالليل" value="${esc(dealer.hours ?? "")}">
    <label for="about">نبذة عن المعرض</label>
    <textarea id="about" name="about" maxlength="600" rows="4">${esc(dealer.about ?? "")}</textarea>
    <div style="margin-top:16px"><button type="submit">احفظ الهوية</button></div>
  </form>
  <form class="card" method="post" action="/brand/logo" enctype="multipart/form-data">
    <h2 style="margin-top:0">شعار المعرض</h2>
    ${logo}
    <label for="logo">ارفع الشعار (jpeg أو png أو webp، أقصى 400 كيلو)</label>
    <div class="row"><input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" required>
      <div style="flex:0 0 auto"><button type="submit">ارفع الشعار</button></div></div>
  </form>
  <div class="card">
    <h2 style="margin-top:0">صفحات معرضك</h2>
    <p class="muted">كلهم بنفس الشعار واللون والاسم.</p>
    <p><a href="${base}" target="_blank" rel="noopener">الرئيسية</a> · <a href="${base}/cars" target="_blank" rel="noopener">العربيات</a> · <a href="${base}/about" target="_blank" rel="noopener">من نحن</a> · <a href="${base}/contact" target="_blank" rel="noopener">اتصل بنا</a></p>
  </div>`;
  return layout(`هوية ${dealer.name}`, body, dealer);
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
