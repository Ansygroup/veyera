export const monthlyPayment = (principal: number, apr: number, months: number) => {
  if (principal <= 0) return 0;
  const r = apr / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
};

export const totalInterest = (principal: number, apr: number, months: number) =>
  Math.max(0, monthlyPayment(principal, apr, months) * months - principal);

export const payoffDate = (months: number, from = new Date()) => {
  const d = new Date(from.getFullYear(), from.getMonth() + months, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

/** Remaining balance at evenly spaced points across the term. */
export const balanceSeries = (
  principal: number,
  apr: number,
  months: number,
  points = 7,
) => {
  const r = apr / 100 / 12;
  const pay = monthlyPayment(principal, apr, months);
  const step = Math.max(1, Math.round(months / (points - 1)));
  const out: { month: number; balance: number }[] = [];
  let balance = principal;
  for (let m = 0; m <= months; m++) {
    if (m % step === 0 || m === months) out.push({ month: m, balance });
    balance = balance * (1 + r) - pay;
    // floating point leaves fractions of a cent on the last payment
    if (balance < 0.01) balance = 0;
  }
  return out;
};

export const TERMS = [24, 36, 48, 60, 72, 84];

export const LENDERS = [
  { name: "Veyera Finance", apr: 4.9, fee: 0, note: "Best offer for this amount" },
  { name: "Front Range Credit Union", apr: 5.4, fee: 0, note: "Local, member owned" },
  { name: "Alpine Bank", apr: 5.9, fee: 95, note: "$95 origination" },
  { name: "Summit Auto Credit", apr: 6.7, fee: 0, note: "Soft check, no score impact" },
];
