import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { cases, feverTiers, rarityTiers, rollCaseDrop } from "../src/case-data.ts";

describe("Recoil Case drop table", () => {
  it("uses the standard case rarity probabilities and a glove-only rare item pool", () => {
    expect(rarityTiers.reduce((sum, tier) => sum + tier.chance, 0)).toBeCloseTo(100);
    expect(rarityTiers.map((tier) => tier.chance)).toEqual([79.92, 15.98, 3.2, 0.64, 0.26]);
    expect(rarityTiers.map((tier) => tier.items.length)).toEqual([7, 6, 2, 2, 4]);
    const rareSpecial = rarityTiers.find((tier) => tier.id === "rare-special");
    expect(rareSpecial?.items.every(({ weapon }) => /(?:gloves|wraps)$/i.test(weapon))).toBe(true);
  });

  it.each([
    [0.7991, "mil-spec"],
    [0.7993, "restricted"],
    [0.9591, "classified"],
    [0.9911, "covert"],
    [0.9975, "rare-special"],
  ])("selects the correct rarity for random value %s", (randomValue, rarityId) => {
    const drop = rollCaseDrop(() => randomValue);

    expect(drop.rarity.id).toBe(rarityId);
    expect(drop.rarity.items).toContain(drop.item);
  });

  it.each([-0.01, 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid random values: %s",
    (randomValue) => {
      expect(() => rollCaseDrop(() => randomValue)).toThrow(RangeError);
    },
  );
});

describe("Fever Case drop table", () => {
  it("has the published tier sizes, a knife rare pool and a price for every skin", async () => {
    const { marketPrice } = await import("../src/market.ts");
    expect(feverTiers.map((tier) => tier.items.length)).toEqual([7, 5, 3, 2, 4]);
    expect(feverTiers.map((tier) => tier.chance)).toEqual([79.92, 15.98, 3.2, 0.64, 0.26]);
    const rare = feverTiers.find((tier) => tier.id === "rare-special");
    expect(rare?.items.every(({ weapon }) => /knife$/i.test(weapon))).toBe(true);
    for (const tier of feverTiers)
      for (const item of tier.items) expect(marketPrice(item)).toBeGreaterThan(0);
  });

  it("rolls from the tiers it is given", () => {
    expect(feverTiers).toContain(rollCaseDrop(() => 0.5, feverTiers).rarity);
  });
});

describe("All cases", () => {
  it("have normalised odds, a local photo and a price for every skin", async () => {
    const { marketPrice } = await import("../src/market.ts");
    expect(cases.length).toBeGreaterThan(40);
    for (const entry of cases) {
      expect(entry.tiers.reduce((sum, tier) => sum + tier.chance, 0)).toBeCloseTo(100, 2);
      expect(existsSync(`public/skins/${entry.image}.png`)).toBe(true);
      for (const item of entry.tiers.flatMap((tier) => tier.items)) {
        if (item.image) expect(existsSync(`public/skins/${item.image}.png`)).toBe(true);
        expect(marketPrice(item)).toBeGreaterThan(0);
      }
    }
  });
});
