import { describe, expect, it } from "vitest";
import { rarityTiers } from "../src/case-data";
import { dayChange, marketPrice } from "../src/market";

describe("market prices", () => {
  const items = rarityTiers.flatMap((tier) => tier.items);

  it("prices every item with positive real prices", () => {
    for (const item of items) {
      expect(marketPrice(item)).toBe(marketPrice(item));
      expect(marketPrice(item)).toBeGreaterThan(0);
      expect(Math.abs(dayChange(item))).toBeLessThan(1);
    }
  });

  it("values gloves above classified and covert skins", () => {
    const cheapestGloves = Math.min(...rarityTiers[4].items.map((item) => marketPrice(item)));
    const priciestSkin = Math.max(
      ...rarityTiers.slice(0, 4).flatMap((tier) => tier.items.map((item) => marketPrice(item))),
    );
    expect(cheapestGloves).toBeGreaterThan(priciestSkin);
  });
});
