import { describe, expect, it } from "vitest";
import { rollCaseDrop, rarityTiers } from "../src/case-data.ts";
import { dropPrice } from "../src/market.ts";
import { conditionOf, conditions, rollWear } from "../src/wear.ts";

const ak = { weapon: "AK-47", name: "Ice Coaled" };
const gloves = { weapon: "Sport Gloves", name: "Big Game" };

describe("CS2 wear", () => {
  it.each([
    [0.0699, "Factory New"],
    [0.07, "Minimal Wear"],
    [0.15, "Field-Tested"],
    [0.38, "Well-Worn"],
    [0.45, "Battle-Scarred"],
    [1, "Battle-Scarred"],
  ])("maps float %s to %s", (float, label) => {
    expect(conditionOf(float).label).toBe(label);
  });

  it("matches the in-game exterior weights", () => {
    expect(conditions.map((condition) => condition.weight)).toEqual([3, 24, 33, 7, 33]);
  });

  it("rolls a float inside the chosen exterior and StatTrak at 10%", () => {
    const wear = rollWear(ak, () => 0.5);
    expect(wear.condition.id).toBe("field-tested");
    expect(wear.float).toBeGreaterThanOrEqual(0.15);
    expect(wear.float).toBeLessThan(0.38);
    expect(wear.statTrak).toBe(false);
    expect(rollWear(ak, () => 0.05).statTrak).toBe(true);
  });

  it("never gives gloves StatTrak or floats below their minimum", () => {
    const wear = rollWear(gloves, () => 0);
    expect(wear.statTrak).toBe(false);
    expect(wear.float).toBeGreaterThanOrEqual(0.06);
  });

  it("prices Factory New and StatTrak above a Field-Tested copy", () => {
    const tier = rarityTiers[2];
    const base = { rarity: tier, item: tier.items[0] };
    const field = { ...base, wear: { float: 0.2, condition: conditionOf(0.2), statTrak: false } };
    const fresh = { ...base, wear: { float: 0.01, condition: conditionOf(0.01), statTrak: false } };
    const counter = { ...field, wear: { ...field.wear, statTrak: true } };
    expect(dropPrice(fresh)).toBeGreaterThan(dropPrice(field));
    expect(dropPrice(counter)).toBeGreaterThan(dropPrice(field));
    expect(rollCaseDrop(() => 0.5).wear).toBeDefined();
  });
});
