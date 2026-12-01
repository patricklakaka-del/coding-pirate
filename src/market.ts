import type { CaseDrop, CaseItem } from "./case-data";
import { generatedPrices } from "./generated-cases";
import { realPrices, realTrend } from "./generated-prices";
import { wearMultiplier, type Wear } from "./wear";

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

export function itemKey(item: CaseItem): string {
  return `${item.weapon} ${item.name}`;
}

const wearOrder = ["factory-new", "minimal-wear", "field-tested", "well-worn", "battle-scarred"];

// Real Steam Community Market price for this exact exterior, or 0 when it is not listed.
function realPrice(item: CaseItem, wear?: Wear): number {
  const row = realPrices[itemKey(item)];
  if (!row) return 0;
  const index = wearOrder.indexOf(wear?.condition.id ?? "field-tested") + (wear?.statTrak ? 5 : 0);
  return row[index] ?? 0;
}

// The Field-Tested price, or the nearest listed exterior for items that never wear that far.
function anchorPrice(item: CaseItem): number {
  const row = realPrices[itemKey(item)];
  const listed = [2, 1, 0, 3, 4].map((index) => row?.[index] ?? 0).find((value) => value > 0);
  const base = listed ?? basePrices[itemKey(item)];
  if (base === undefined) throw new Error(`No market price is defined for ${itemKey(item)}.`);
  return base;
}

export function marketPrice(item: CaseItem): number {
  return anchorPrice(item);
}

export function dropPrice(drop: CaseDrop): number {
  if (!drop.wear) return marketPrice(drop.item);
  const real = realPrice(drop.item, drop.wear);
  if (real > 0) return real;
  const base = anchorPrice(drop.item);
  return Math.round(base * wearMultiplier(drop.item, base, drop.wear) * 100) / 100;
}

export function dayChange(item: CaseItem): number {
  return realTrend[itemKey(item)] ?? 0;
}

export function formatPrice(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
