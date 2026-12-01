import { generatedCases } from "./generated-cases";
import { casePrices, keyPrice } from "./generated-prices";
import { rollWear, type Wear } from "./wear";

export type RarityId = "mil-spec" | "restricted" | "classified" | "covert" | "rare-special";

export interface CaseItem {
  weapon: string;
  name: string;
  image?: string;
}

export interface CaseDefinition {
  id: string;
  name: string;
  image: string;
  price: number;
  tiers: RarityTier[];
}

export interface RarityTier {
  id: RarityId;
  label: string;
  chance: number;
  items: CaseItem[];
}

export interface CaseDrop {
  rarity: RarityTier;
  item: CaseItem;
  wear?: Wear;
}

export const rarityTiers: RarityTier[] = [
  {
    id: "mil-spec",
    label: "Mil-Spec",
    chance: 79.92,
    items: [
      { weapon: "FAMAS", name: "Meow 36" },
      { weapon: "Galil AR", name: "Destroyer" },
      { weapon: "M4A4", name: "Poly Mag" },
      { weapon: "MAC-10", name: "Monkeyflage" },
      { weapon: "Negev", name: "Drop Me" },
      { weapon: "UMP-45", name: "Roadblock" },
      { weapon: "Glock-18", name: "Winterized" },
    ],
  },
  {
    id: "restricted",
    label: "Restricted",
    chance: 15.98,
    items: [
      { weapon: "R8 Revolver", name: "Crazy 8" },
      { weapon: "M249", name: "Downtown" },
      { weapon: "SG 553", name: "Dragon Tech" },
      { weapon: "P90", name: "Vent Rush" },
      { weapon: "Dual Berettas", name: "Flora Carnivora" },
      { weapon: "AK-47", name: "Ice Coaled" },
    ],
  },
  {
    id: "classified",
    label: "Classified",
    chance: 3.2,
    items: [
      { weapon: "P250", name: "Visions" },
      { weapon: "Sawed-Off", name: "Kiss♥Love" },
    ],
  },
  {
    id: "covert",
    label: "Covert",
    chance: 0.64,
    items: [
      { weapon: "AWP", name: "Chromatic Aberration" },
      { weapon: "USP-S", name: "Printstream" },
    ],
  },
  {
    id: "rare-special",
    label: "Rare special item",
    chance: 0.26,
    items: [
      { weapon: "Specialist Gloves", name: "Tiger Strike" },
      { weapon: "Driver Gloves", name: "Black Tie" },
      { weapon: "Sport Gloves", name: "Big Game" },
      { weapon: "Moto Gloves", name: "3rd Commando Company" },
    ],
  },
];

const feverItem = (weapon: string, name: string, image: string): CaseItem => ({
  weapon,
  name,
  image,
});

export const feverTiers: RarityTier[] = [
  {
    id: "mil-spec",
    label: "Mil-Spec",
    chance: 79.92,
    items: [
      feverItem("M4A4", "Choppa", "m4a4-choppa"),
      feverItem("MAG-7", "Resupply", "mag-7-resupply"),
      feverItem("SSG 08", "Memorial", "ssg-08-memorial"),
      feverItem("P2000", "Sure Grip", "p2000-sure-grip"),
      feverItem("USP-S", "PC-GRN", "usp-s-pc-grn"),
      feverItem("MP9", "Nexus", "mp9-nexus"),
      feverItem("XM1014", "Mockingbird", "xm1014-mockingbird"),
    ],
  },
  {
    id: "restricted",
    label: "Restricted",
    chance: 15.98,
    items: [
      feverItem("Desert Eagle", "Serpent Strike", "desert-eagle-serpent-strike"),
      feverItem("Zeus x27", "Tosai", "zeus-x27-tosai"),
      feverItem("Nova", "Rising Sun", "nova-rising-sun"),
      feverItem("Galil AR", "Control", "galil-ar-control"),
      feverItem("P90", "Wave Breaker", "p90-wave-breaker"),
    ],
  },
  {
    id: "classified",
    label: "Classified",
    chance: 3.2,
    items: [
      feverItem("AK-47", "Searing Rage", "ak-47-searing-rage"),
      feverItem("Glock-18", "Shinobu", "glock-18-shinobu"),
      feverItem("UMP-45", "K.O. Factory", "ump-45-ko-factory"),
    ],
  },
  {
    id: "covert",
    label: "Covert",
    chance: 0.64,
    items: [
      feverItem("FAMAS", "Bad Trip", "famas-bad-trip"),
      feverItem("AWP", "Printstream", "awp-printstream"),
    ],
  },
  {
    id: "rare-special",
    label: "Rare special item",
    chance: 0.26,
    items: [
      feverItem("★ Survival Knife", "Marble Fade", "survival-knife-marble-fade"),
      feverItem("★ Skeleton Knife", "Marble Fade", "skeleton-knife-marble-fade"),
      feverItem("★ Paracord Knife", "Marble Fade", "paracord-knife-marble-fade"),
      feverItem("★ Nomad Knife", "Marble Fade", "nomad-knife-marble-fade"),
    ],
  },
];

const baseCases: CaseDefinition[] = [
  {
    id: "recoil",
    name: "Recoil Case",
    image: "recoil-case",
    price: 2.5,
    tiers: rarityTiers,
  },
  {
    id: "fever",
    name: "Fever Case",
    image: "fever-case",
    price: 2.5,
    tiers: feverTiers,
  },
  ...generatedCases,
];

// Real Steam market price of the case plus the key needed to open it.
export const cases: CaseDefinition[] = baseCases.map((entry) => ({
  ...entry,
  price: Math.round(((casePrices[entry.name] ?? 0.5) + keyPrice) * 100) / 100,
}));

export function rollCaseDrop(
  random: () => number = Math.random,
  tiers: RarityTier[] = rarityTiers,
): CaseDrop {
  const rarityRoll = random();
  if (!Number.isFinite(rarityRoll) || rarityRoll < 0 || rarityRoll >= 1) {
    throw new RangeError("The random source must return a value from 0 to less than 1.");
  }

  const percentile = rarityRoll * 100;
  let cumulativeChance = 0;
  const rarity = tiers.find((tier) => {
    cumulativeChance += tier.chance;
    return percentile < cumulativeChance;
  });
  if (!rarity) {
    throw new Error("The case rarity probabilities do not cover the random roll.");
  }

  const itemRoll = random();
  if (!Number.isFinite(itemRoll) || itemRoll < 0 || itemRoll >= 1) {
    throw new RangeError("The random source must return a value from 0 to less than 1.");
  }

  const item = rarity.items[Math.floor(itemRoll * rarity.items.length)];
  if (!item) throw new Error(`The ${rarity.label} tier does not contain any items.`);

  return { rarity, item, wear: rollWear(item, random) };
}
