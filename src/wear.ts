import type { CaseItem } from "./case-data";

export type ConditionId =
  "factory-new" | "minimal-wear" | "field-tested" | "well-worn" | "battle-scarred";

export interface Condition {
  id: ConditionId;
  label: string;
  short: string;
  min: number;
  max: number;
  // Share of drops that land in this exterior, matching the in-game float distribution.
  weight: number;
}

// Counter-Strike 2 exterior float bands and drop weights.
export const conditions: Condition[] = [
  { id: "factory-new", label: "Factory New", short: "FN", min: 0, max: 0.07, weight: 3 },
  { id: "minimal-wear", label: "Minimal Wear", short: "MW", min: 0.07, max: 0.15, weight: 24 },
  { id: "field-tested", label: "Field-Tested", short: "FT", min: 0.15, max: 0.38, weight: 33 },
  { id: "well-worn", label: "Well-Worn", short: "WW", min: 0.38, max: 0.45, weight: 7 },
  { id: "battle-scarred", label: "Battle-Scarred", short: "BS", min: 0.45, max: 1, weight: 33 },
];

const lastCondition = conditions[conditions.length - 1] as Condition;

export const statTrakChance = 0.1;

const gloveRange: [number, number] = [0.06, 0.8];

export function isGlove(item: CaseItem): boolean {
  return /gloves|wraps/i.test(item.weapon);
}

export function isKnife(item: CaseItem): boolean {
  return /knife|bayonet|karambit|daggers/i.test(item.weapon);
}

const knifeRange: [number, number] = [0, 0.08];

export function floatRange(item: CaseItem): [number, number] {
  if (isKnife(item)) return knifeRange;
  return isGlove(item) ? gloveRange : [0, 1];
}

export function conditionOf(float: number): Condition {
  return conditions.find((condition) => float < condition.max) ?? lastCondition;
}

export interface Wear {
  float: number;
  condition: Condition;
  statTrak: boolean;
}

export function rollWear(item: CaseItem, random: () => number): Wear {
  const [low, high] = floatRange(item);
  const available = conditions.filter((condition) => condition.max > low && condition.min < high);
  const total = available.reduce((sum, condition) => sum + condition.weight, 0);

  let pick = random() * total;
  const condition =
    available.find((candidate) => (pick -= candidate.weight) < 0) ??
    available[available.length - 1] ??
    lastCondition;

  const from = Math.max(low, condition.min);
  const to = Math.min(high, condition.max);
  const float = Math.min(to - 1e-9, from + random() * (to - from));

  return { float, condition, statTrak: !isGlove(item) && random() < statTrakChance };
}

// Price multipliers relative to a Field-Tested, non-StatTrak copy.
export function wearMultiplier(item: CaseItem, base: number, wear: Wear): number {
  const spread = isKnife(item)
    ? {
        "factory-new": 1,
        "minimal-wear": 0.85,
        "field-tested": 0.7,
        "well-worn": 0.6,
        "battle-scarred": 0.5,
      }
    : isGlove(item)
      ? {
          "factory-new": 2.2,
          "minimal-wear": 1.4,
          "field-tested": 1,
          "well-worn": 0.85,
          "battle-scarred": 0.7,
        }
      : base < 1
        ? {
            "factory-new": 2.6,
            "minimal-wear": 1.5,
            "field-tested": 1,
            "well-worn": 0.9,
            "battle-scarred": 0.8,
          }
        : {
            "factory-new": 2,
            "minimal-wear": 1.3,
            "field-tested": 1,
            "well-worn": 0.88,
            "battle-scarred": 0.78,
          };
  const statTrak = !wear.statTrak ? 1 : isKnife(item) ? 1.5 : base < 1 ? 4 : base < 10 ? 2.8 : 2.2;
  return spread[wear.condition.id] * statTrak;
}
