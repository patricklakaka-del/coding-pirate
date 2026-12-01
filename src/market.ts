import type { CaseDrop, CaseItem } from "./case-data";
import { generatedPrices } from "./generated-cases";
import { wearMultiplier } from "./wear";

// Approximate Steam Community Market prices in USD (Field-Tested, no StatTrak).
// The simulator has no network access, so prices drift on a deterministic,
// hourly schedule around these anchors instead of being fetched live.
const handPrices: Record<string, number> = {
  "FAMAS Meow 36": 0.12,
  "Galil AR Destroyer": 0.14,
  "M4A4 Poly Mag": 0.11,
  "MAC-10 Monkeyflage": 0.13,
  "Negev Drop Me": 0.15,
  "UMP-45 Roadblock": 0.12,
  "Glock-18 Winterized": 0.18,
  "R8 Revolver Crazy 8": 0.65,
  "M249 Downtown": 0.55,
  "SG 553 Dragon Tech": 0.7,
  "P90 Vent Rush": 0.8,
  "Dual Berettas Flora Carnivora": 0.75,
  "AK-47 Ice Coaled": 4.2,
  "P250 Visions": 2.1,
  "Sawed-Off Kiss♥Love": 1.9,
  "AWP Chromatic Aberration": 38,
  "USP-S Printstream": 52,
  "Specialist Gloves Tiger Strike": 410,
  "Driver Gloves Black Tie": 260,
  "Sport Gloves Big Game": 1350,
  "Moto Gloves 3rd Commando Company": 170,
  "M4A4 Choppa": 0.1,
  "MAG-7 Resupply": 0.11,
  "SSG 08 Memorial": 0.1,
  "P2000 Sure Grip": 0.12,
  "USP-S PC-GRN": 0.14,
  "MP9 Nexus": 0.1,
  "XM1014 Mockingbird": 0.13,
  "Desert Eagle Serpent Strike": 0.6,
  "Zeus x27 Tosai": 0.55,
  "Nova Rising Sun": 0.45,
  "Galil AR Control": 0.5,
  "P90 Wave Breaker": 0.6,
  "AK-47 Searing Rage": 3.8,
  "Glock-18 Shinobu": 2.4,
  "UMP-45 K.O. Factory": 1.7,
  "FAMAS Bad Trip": 16,
  "AWP Printstream": 30,
  "★ Survival Knife Marble Fade": 190,
  "★ Skeleton Knife Marble Fade": 340,
  "★ Paracord Knife Marble Fade": 160,
  "★ Nomad Knife Marble Fade": 185,
};

const basePrices: Record<string, number> = { ...generatedPrices, ...handPrices };

const hourMs = 3_600_000;

function seedOf(key: string): number {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) % 100_003;
  return hash / 100_003;
}

export function itemKey(item: CaseItem): string {
  return `${item.weapon} ${item.name}`;
}

export function marketPrice(item: CaseItem, time: number = Date.now()): number {
  const key = itemKey(item);
  const base = basePrices[key];
  if (base === undefined) throw new Error(`No market price is defined for ${key}.`);

  const hour = Math.floor(time / hourMs);
  const seed = seedOf(key) * 100;
  const factor = 1 + 0.07 * Math.sin(hour / 9 + seed) + 0.03 * Math.sin(hour / 2.7 + seed * 1.7);
  return Math.round(base * factor * 100) / 100;
}

export function dropPrice(drop: CaseDrop, time: number = Date.now()): number {
  const price = marketPrice(drop.item, time);
  if (!drop.wear) return price;
  const base = basePrices[itemKey(drop.item)] ?? price;
  return Math.round(price * wearMultiplier(drop.item, base, drop.wear) * 100) / 100;
}

export function dayChange(item: CaseItem, time: number = Date.now()): number {
  const before = marketPrice(item, time - 24 * hourMs);
  return (marketPrice(item, time) - before) / before;
}

export function formatPrice(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
