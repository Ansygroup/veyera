export type Body =
  | "Coupe"
  | "Sedan"
  | "SUV"
  | "Hatchback"
  | "Convertible"
  | "Estate"
  | "Pickup";

export type Fuel = "Petrol" | "Hybrid" | "Electric" | "Diesel";
export type Drive = "FWD" | "RWD" | "AWD";

export interface Car {
  slug: string;
  brand: string;
  model: string;
  year: number;
  body: Body;
  fuel: Fuel;
  condition: "New" | "Used";
  price: number;
  mileage: number;
  gearbox: string;
  drive: Drive;
  engine: string;
  power: number;
  torque: number;
  zeroTo100: number;
  topSpeed: number;
  economy: string;
  seats: number;
  doors: number;
  range?: number;
  color: string;
  paint: string;
  ink: string;
  stock: string;
  tagline: string;
  description: string;
  highlights: string[];
  views: number;
  listedDays: number;
  priceDrop?: number;
  dealer: { name: string; city: string; rating: number; since: string };
  history: number[];
}

export interface DriveSlot {
  id: string;
  slug: string;
  date: string;
  slot: string;
}

export interface Order {
  id: string;
  slug: string;
  placed: string;
  status: "Reserved" | "Paperwork" | "Delivery";
  deposit: number;
  monthly: number;
  months: number;
  apr: number;
  down: number;
}

export interface Prefs {
  name: string;
  location: string;
  units: "km" | "mi";
  priceAlerts: boolean;
  weeklyDigest: boolean;
}
