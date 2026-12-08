import type { Car } from "../types";
import { carBySlug } from "../data/cars";
import { money } from "./format";

interface Meta {
  title: string;
  description: string;
  image?: string;
  jsonLd?: Record<string, unknown>;
}

const setMetaTag = (key: string, content: string, attr: "name" | "property" = "name") => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
};

const setCanonical = (href: string) => {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = href;
};

const carJsonLd = (car: Car) => ({
  "@context": "https://schema.org",
  "@type": "Car",
  name: `${car.year} ${car.brand} ${car.model}`,
  brand: { "@type": "Brand", name: car.brand },
  model: car.model,
  vehicleModelDate: String(car.year),
  bodyType: car.body,
  fuelType: car.fuel,
  vehicleTransmission: car.gearbox,
  numberOfDoors: car.doors,
  seatingCapacity: car.seats,
  mileageFromOdometer: {
    "@type": "QuantitativeValue",
    value: car.mileage,
    unitCode: "KMT",
  },
  description: car.description,
  offers: {
    "@type": "Offer",
    price: car.price,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url: `${location.origin}/car/${car.slug}`,
  },
});

const PAGES: { test: RegExp; title: string; description: string }[] = [
  {
    test: /^\/buy/,
    title: "Inventory — Veyera",
    description:
      "Twelve inspected cars near Denver with open pricing, a 140-point check and a seven-day money-back guarantee.",
  },
  {
    test: /^\/saved\/compare/,
    title: "Compare cars — Veyera",
    description: "Compare price, power, drivetrain and running costs side by side.",
  },
  {
    test: /^\/saved/,
    title: "Saved cars — Veyera",
    description: "The cars you are watching, with price-drop alerts on Pro.",
  },
  {
    test: /^\/finance/,
    title: "Finance — Veyera",
    description:
      "Work out a monthly payment, compare four lenders and follow your order from deposit to delivery.",
  },
  {
    test: /^\/pro/,
    title: "Veyera Pro",
    description: "Price alerts, full history reports and 48-hour holds for $9 a month.",
  },
  {
    test: /^\/drives/,
    title: "Test drives — Veyera",
    description: "Book a 45-minute test drive at the Denver hub. No deposit, no salesperson.",
  },
  {
    test: /^\/sell/,
    title: "Sell your car — Veyera",
    description:
      "Get an instant estimate, then a 20-minute appraisal at the Denver hub. Payment the same day.",
  },
  {
    test: /^\/settings/,
    title: "Settings — Veyera",
    description: "Your details, units, alerts and demo data.",
  },
  {
    test: /^\/help/,
    title: "Help — Veyera",
    description: "Delivery, returns, warranty and finance questions, answered by people.",
  },
  {
    test: /^\/$/,
    title: "Veyera — Find your best dream car",
    description:
      "A calmer way to buy a car: every listing inspected at 140 points, priced in the open and delivered to your door.",
  },
];

export function metaForPath(path: string): Meta {
  if (path.startsWith("/car/")) {
    const car = carBySlug(path.split("/")[2] ?? "");
    if (car) {
      const title = `${car.year} ${car.brand} ${car.model} — ${money(car.price)} | Veyera`;
      return {
        title,
        description: `${car.tagline} ${car.power} hp, ${car.seats} seats, ${car.fuel.toLowerCase()}. Inspected at 140 points, delivery included, ${money(car.price)}.`,
        image: `/cars/${car.slug}.jpg`,
        jsonLd: carJsonLd(car),
      };
    }
  }
  const page = PAGES.find((p) => p.test.test(path));
  return {
    title: page?.title ?? "Veyera — Showroom",
    description:
      page?.description ??
      "Veyera is a calmer way to buy a car: checked inventory, transparent pricing and finance you can see through.",
    image: "/cars/vantis-gt-r.jpg",
  };
}

export function applyMeta(meta: Meta) {
  document.title = meta.title;
  setMetaTag("description", meta.description);
  setMetaTag("og:title", meta.title, "property");
  setMetaTag("og:description", meta.description, "property");
  setMetaTag("og:type", "website", "property");
  setMetaTag("og:url", location.href, "property");
  setMetaTag("twitter:card", "summary_large_image");
  setMetaTag("twitter:title", meta.title);
  setMetaTag("twitter:description", meta.description);
  if (meta.image) {
    const absolute = new URL(meta.image, location.origin).href;
    setMetaTag("og:image", absolute, "property");
    setMetaTag("twitter:image", absolute);
  }
  setCanonical(location.origin + location.pathname);

  const existing = document.getElementById("veyra-jsonld");
  existing?.remove();
  if (meta.jsonLd) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "veyra-jsonld";
    script.textContent = JSON.stringify(meta.jsonLd);
    document.head.appendChild(script);
  }
}
