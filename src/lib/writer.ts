import type { Car } from "../types";
import { DELIVERY, carBySlug } from "../data/cars";
import { money } from "./format";
import { monthlyPayment } from "./finance";

export type Tone = "warm" | "concise" | "formal";
export type DraftKind =
  | "listing"
  | "caption"
  | "dealer"
  | "offer"
  | "trade"
  | "compare";

export const DRAFT_KINDS: { id: DraftKind; label: string }[] = [
  { id: "listing", label: "Listing description" },
  { id: "caption", label: "Social caption" },
  { id: "dealer", label: "Email to the dealer" },
  { id: "offer", label: "Offer / negotiation" },
  { id: "trade", label: "Trade-in pitch" },
  { id: "compare", label: "Comparison summary" },
];

export const TONES: { id: Tone; label: string }[] = [
  { id: "warm", label: "Warm" },
  { id: "concise", label: "Concise" },
  { id: "formal", label: "Formal" },
];

const monthlyFor = (car: Car) =>
  Math.round(monthlyPayment((car.price + DELIVERY) * 0.9, 4.9, 60));

const summary = (car: Car) =>
  `${car.year} ${car.brand} ${car.model} — ${money(car.price)}, ${car.power} hp, 0–100 in ${car.zeroTo100}s` +
  `${car.range ? `, ${car.range} km of range` : ""}, ${car.fuel.toLowerCase()}, ${car.seats} seats`;

const closing = (tone: Tone) =>
  tone === "formal"
    ? "I would be glad to arrange a viewing at your convenience."
    : tone === "concise"
      ? "Happy to arrange a viewing."
      : "If it sounds like your kind of car, I'd love to get you behind the wheel.";

export function draft(opts: {
  car: Car;
  kind: DraftKind;
  tone: Tone;
  compareSlugs: string[];
  name: string;
}): string {
  const { car, kind, tone, name } = opts;
  const first = name.split(" ")[0] || "there";
  const pay = monthlyFor(car);
  const comparisons = opts.compareSlugs
    .map((s) => carBySlug(s))
    .filter((c): c is Car => !!c && c.slug !== car.slug);

  switch (kind) {
    case "listing":
      return [
        car.tagline,
        "",
        `${car.year} ${car.brand} ${car.model} · ${car.color} · ${car.mileage.toLocaleString("en-US")} km`,
        "",
        car.description,
        "",
        "What stands out:",
        ...car.highlights.map((h) => `• ${h}`),
        "",
        `On the road at ${money(car.price + DELIVERY)} including delivery, or about ${money(pay)} a month over 60 months with 10% down at 4.9% APR. Stock ${car.stock}, inspected and photographed at our Denver hub.`,
      ].join("\n");

    case "caption":
      return [
        tone === "concise"
          ? `${car.year} ${car.brand} ${car.model}. ${car.power} hp. ${money(car.price)}.`
          : `${car.tagline} ${car.year} ${car.brand} ${car.model}, ${car.color.toLowerCase()} over ${car.seats} seats — ${money(car.price)} on the road.`,
        `Ask me for the inspection report or a test drive in ${car.brand} country.`,
        "",
        ["#Veyera", `#${car.brand.replace(/\s+/g, "")}`, `#${car.body}`, "#UsedCarsDenver", "#CarOfTheDay"].join(" "),
      ].join("\n");

    case "dealer":
      return [
        `Subject: ${car.year} ${car.brand} ${car.model} — availability and out-the-door price`,
        "",
        `Hi ${car.dealer.name} team,`,
        "",
        `I'm interested in the ${car.year} ${car.brand} ${car.model} listed at ${money(car.price)} (stock ${car.stock}).`,
        "",
        "Could you confirm:",
        "1. That it is still available and not reserved.",
        "2. The full out-the-door figure, including delivery and any fees.",
        "3. Whether the 140-point inspection report is available to share.",
        "4. Two or three times this week for a 45-minute test drive.",
        "",
        closing(tone),
        "",
        tone === "formal" ? `Kind regards,\n${name}` : `${first}`,
      ].join("\n");

    case "offer":
      return [
        `Subject: Offer on the ${car.year} ${car.brand} ${car.model} (${car.stock})`,
        "",
        `Hello ${car.dealer.name},`,
        "",
        tone === "formal"
          ? `Thank you for listing the ${car.year} ${car.brand} ${car.model}. Having reviewed comparable cars, I would like to offer ${money(Math.round((car.price * 0.955) / 50) * 50)}.`
          : `I've been watching the ${car.year} ${car.brand} ${car.model} for ${car.listedDays} days${car.priceDrop ? ` and noticed it came down ${money(car.priceDrop)}` : ""}, and I'd like to move quickly at ${money(Math.round((car.price * 0.955) / 50) * 50)}.`,
        "",
        `The car has been listed for ${car.listedDays} days and is ${car.condition.toLowerCase()}. I can collect this week and pay the deposit today.`,
        "",
        "Would that work? If not, tell me the closest number you can do and I'll come back to you either way.",
        "",
        tone === "formal" ? `Kind regards,\n${name}` : `${first}`,
      ].join("\n");

    case "trade":
      return [
        `Subject: Trading in against the ${car.brand} ${car.model}`,
        "",
        `Hi ${car.dealer.name} team,`,
        "",
        `I'm looking at the ${car.year} ${car.brand} ${car.model} (${money(car.price)}) and I'd like to trade in my current car against it.`,
        "",
        `Could you send me:`,
        "• The trade-in range once you've seen photos and mileage.",
        "• The difference in monthly payment at 60 months.",
        "• Whether the $500 buy-within-30-days bonus applies.",
        "",
        "I can bring the car to the Denver hub for a 20-minute appraisal this week.",
        "",
        tone === "formal" ? `Kind regards,\n${name}` : `${first}`,
      ].join("\n");

    case "compare": {
      const cars = [car, ...comparisons].slice(0, 3);
      if (cars.length < 2) {
        return `Add a second car to your compare tray and I'll write the side-by-side summary. For now: ${summary(car)}.`;
      }
      const cheapest = [...cars].sort((a, b) => a.price - b.price)[0];
      const quickest = [...cars].sort((a, b) => a.zeroTo100 - b.zeroTo100)[0];
      return [
        `Comparing ${cars.length} cars for ${first}`,
        "",
        ...cars.map((c) => `• ${summary(c)}`),
        "",
        `On price, the ${cheapest.brand} ${cheapest.model} leads at ${money(cheapest.price)}. On pace, the ${quickest.brand} ${quickest.model} gets to 100 km/h first (${quickest.zeroTo100}s).`,
        cars.some((c) => c.fuel === "Electric")
          ? "If running costs matter more than outright pace, start the test drives with the electric car — it is the cheapest to keep."
          : "All three run on petrol or hybrid, so the difference comes down to seats, boot and how you drive.",
        "",
        `My suggestion: drive the ${cheapest.brand} ${cheapest.model} first, then the ${quickest.brand} ${quickest.model} back to back.`,
      ].join("\n");
    }
  }
}
