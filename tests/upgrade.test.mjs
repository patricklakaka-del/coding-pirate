import { describe, expect, it } from "vitest";
import { rarityTiers } from "../src/case-data.ts";
import {
  isValidUpgrade,
  loadInventory,
  maxChance,
  rollUpgrade,
  saveInventory,
  upgradeChance,
} from "../src/upgrade.ts";

describe("upgrader", () => {
  it("scales chance by stake over target value with a house edge and a cap", () => {
    expect(upgradeChance(10, 100)).toBeCloseTo(0.095);
    expect(upgradeChance(99, 100)).toBe(maxChance);
    expect(upgradeChance(0, 100)).toBe(0);
    expect(upgradeChance(0.14, 1000)).toBeCloseTo(0.000133);
    expect(upgradeChance(0.01, 1000)).toBe(0.0001);
  });

  it("allows any target once something is staked, as long as the chance is at most 75%", () => {
    expect(isValidUpgrade(0, 10)).toBe(false);
    expect(isValidUpgrade(10, 10)).toBe(false);
    expect(isValidUpgrade(10, 14)).toBe(true);
    expect(isValidUpgrade(10, 20)).toBe(true);
    expect(isValidUpgrade(1, 1000)).toBe(true);
  });

  it("wins only when the roll lands inside the chance", () => {
    expect(rollUpgrade(0.3, () => 0.29).won).toBe(true);
    expect(rollUpgrade(0.3, () => 0.3).won).toBe(false);
  });

  it("round-trips the inventory through storage", () => {
    const item = rarityTiers[0].items[0];
    const store = new Map();
    const storage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    };
    saveInventory(
      [
        {
          id: "a",
          drop: {
            rarity: rarityTiers[0],
            item,
            wear: { float: 0.03, condition: { id: "factory-new" }, statTrak: true },
          },
        },
      ],
      storage,
    );
    const [loaded] = loadInventory(storage);
    expect(loaded.drop.item).toBe(item);
    expect(loaded.drop.wear.condition.id).toBe("factory-new");
    expect(loaded.drop.wear.statTrak).toBe(true);
  });
});
