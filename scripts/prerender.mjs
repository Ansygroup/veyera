import fs from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
const indexHtml = fs.readFileSync(path.join(dist, "index.html"), "utf8");

// Parse car slugs/labels from the source data file (keeps this script dependency-free).
const carsSrc = fs.readFileSync(path.resolve("src/data/cars.ts"), "utf8");
const cars = [];
const re = /slug:\s*"([^"]+)",\s*\n\s*brand:\s*"([^"]+)",\s*\n\s*model:\s*"([^"]+)",\s*\n\s*year:\s*(\d+)/g;
let m;
while ((m = re.exec(carsSrc)) !== null) {
  cars.push({ slug: m[1], brand: m[2], model: m[3], year: Number(m[4]) });
}

const routes = [
  { path: "/", title: "Veyra — Find your best dream car", description: "A calmer way to buy a car: every listing inspected at 140 points, priced in the open and delivered to your door." },
  { path: "/buy", title: "Inventory — Veyra", description: "Twelve inspected cars near Denver with open pricing, a 140-point check and a seven-day money-back guarantee." },
  { path: "/saved", title: "Saved cars — Veyra", description: "The cars you are watching, with price-drop alerts on Pro." },
  { path: "/saved/compare", title: "Compare cars — Veyra", description: "Compare price, power, drivetrain and running costs side by side." },
  { path: "/finance", title: "Finance — Veyra", description: "Work out a monthly payment, compare four lenders and follow your order from deposit to delivery." },
  { path: "/finance/calculator", title: "Payment calculator — Veyra", description: "Work out a monthly payment for any Veyra car." },
  { path: "/finance/offers", title: "Lender offers — Veyra", description: "Compare four lenders side by side." },
  { path: "/finance/orders", title: "My orders — Veyra", description: "Track your reservation from deposit to delivery." },
  { path: "/pro", title: "Veyra Pro", description: "Price alerts, full history reports and 48-hour holds for $9 a month." },
  { path: "/drives", title: "Test drives — Veyra", description: "Book a 45-minute test drive at the Denver hub. No deposit, no salesperson." },
  { path: "/sell", title: "Sell your car — Veyra", description: "Get an instant estimate, then a 20-minute appraisal at the Denver hub. Payment the same day." },
  { path: "/settings", title: "Settings — Veyra", description: "Your details, units, alerts and demo data." },
  { path: "/help", title: "Help — Veyra", description: "Delivery, returns, warranty and finance questions, answered by people." },
  ...cars.map((c) => ({
    path: `/car/${c.slug}`,
    title: `${c.year} ${c.brand} ${c.model} | Veyra`,
    description: `${c.year} ${c.brand} ${c.model} — inspected at 140 points, delivery included.`,
  })),
];

function inject(html, route) {
  const { title, description, path: routePath } = route;
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${title}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${description}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="https://veyra.example${routePath}"`);
}

for (const r of routes) {
  const outDir = path.join(dist, r.path.replace(/^\//, ""));
  fs.mkdirSync(outDir, { recursive: true });
  const html = inject(indexHtml, r);
  fs.writeFileSync(path.join(outDir, "index.html"), html);
}
console.log(`Prerendered ${routes.length} routes.`);
