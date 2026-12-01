import { cases, type CaseDrop } from "./case-data";
import { conditionOf } from "./wear";

export const houseEdge = 0.05;
export const minChance = 0.0001;
export const maxChance = 0.75;

export function upgradeChance(stake: number, targetPrice: number): number {
  if (stake <= 0 || targetPrice <= 0) return 0;
  return Math.max(minChance, Math.min(maxChance, (stake / targetPrice) * (1 - houseEdge)));
}

export function isValidUpgrade(stake: number, targetPrice: number): boolean {
  return stake > 0 && targetPrice > 0 && (stake / targetPrice) * (1 - houseEdge) <= maxChance;
}

export function rollUpgrade(chance: number, random: () => number = Math.random) {
  const roll = random();
  return { roll, won: roll < chance };
}

export interface InventoryItem {
  id: string;
  drop: CaseDrop;
}

interface StoredItem {
  id: string;
  weapon: string;
  name: string;
  float: number;
  statTrak: boolean;
}

const storageKey = "case-lab-inventory";

export function loadInventory(storage?: Pick<Storage, "getItem">): InventoryItem[] {
  try {
    storage ??= localStorage;
    const stored = JSON.parse(storage.getItem(storageKey) ?? "[]") as StoredItem[];
    return stored.flatMap((entry) => {
      const rarity = cases
        .flatMap((entry) => entry.tiers)
        .find((tier) =>
          tier.items.some((item) => item.weapon === entry.weapon && item.name === entry.name),
        );
      const item = rarity?.items.find(
        (candidate) => candidate.weapon === entry.weapon && candidate.name === entry.name,
      );
      if (!rarity || !item || !Number.isFinite(entry.float)) return [];
      const wear = {
        float: entry.float,
        condition: conditionOf(entry.float),
        statTrak: !!entry.statTrak,
      };
      return [{ id: entry.id, drop: { rarity, item, wear } }];
    });
  } catch {
    return [];
  }
}

export function saveInventory(
  inventory: InventoryItem[],
  storage?: Pick<Storage, "setItem">,
): void {
  const stored: StoredItem[] = inventory.flatMap(({ id, drop }) =>
    drop.wear
      ? [
          {
            id,
            weapon: drop.item.weapon,
            name: drop.item.name,
            float: drop.wear.float,
            statTrak: drop.wear.statTrak,
          },
        ]
      : [],
  );
  try {
    (storage ?? localStorage).setItem(storageKey, JSON.stringify(stored));
  } catch {
    // Storage can be unavailable (private mode); the inventory then lasts for the session only.
  }
}

let counter = 0;
export function newItemId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`;
}

export const casePrice = 2.5;
export const startingBalance = 100;
const balanceKey = "case-lab-balance";

export function loadBalance(storage?: Pick<Storage, "getItem">): number {
  try {
    const stored = (storage ?? localStorage).getItem(balanceKey);
    const value = stored === null ? NaN : Number(stored);
    return Number.isFinite(value) && value >= 0 ? value : startingBalance;
  } catch {
    return startingBalance;
  }
}

export function saveBalance(balance: number, storage?: Pick<Storage, "setItem">): void {
  try {
    (storage ?? localStorage).setItem(balanceKey, String(Math.round(balance * 100) / 100));
  } catch {
    // Storage can be unavailable; the balance then lasts for the session only.
  }
}

export const freeOpens = 250;
const freeKey = "case-lab-free-opens";

export function loadFreeOpens(storage?: Pick<Storage, "getItem">): number {
  try {
    const stored = (storage ?? localStorage).getItem(freeKey);
    const value = stored === null ? NaN : Number(stored);
    return Number.isInteger(value) && value >= 0 ? Math.min(value, freeOpens) : freeOpens;
  } catch {
    return freeOpens;
  }
}

export function saveFreeOpens(remaining: number, storage?: Pick<Storage, "setItem">): void {
  try {
    (storage ?? localStorage).setItem(freeKey, String(remaining));
  } catch {
    // Storage can be unavailable; the free opens then last for the session only.
  }
}
