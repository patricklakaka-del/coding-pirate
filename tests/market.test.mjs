import { describe, expect, it } from "vitest";
import { rarityTiers } from "../src/case-data";
import { dayChange, marketPrice } from "../src/market";

describe("market prices", () => {
  const items = rarityTiers.flatMap((tier) => tier.items);
  const now = Date.UTC(2026, 10, 24, 12);

  it("prices every item deterministically within a band of its anchor", () => {
    for (const item of items) {
      expect(marketPrice(item, now)).toBe(marketPrice(item, now));
      expect(marketPrice(item, now)).toBeGreaterThan(0);
      expect(Math.abs(dayChange(item, now))).toBeLessThan(0.35);
    }
  });

  it("values gloves above classified and covert skins", () => {
    const cheapestGloves = Math.min(...rarityTiers[4].items.map((item) => marketPrice(item, now)));
    const priciestSkin = Math.max(
      ...rarityTiers
        .slice(0, 4)
        .flatMap((tier) => tier.items.map((item) => marketPrice(item, now))),
    );
    expect(cheapestGloves).toBeGreaterThan(priciestSkin);
  });
});
