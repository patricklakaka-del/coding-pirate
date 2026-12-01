import "./style.css";
import { cases, rollCaseDrop, type CaseDrop, type RarityTier } from "./case-data";
import {
  conditionOf,
  conditions,
  floatRange,
  isGlove,
  statTrakChance,
  type ConditionId,
} from "./wear";
import {
  isValidUpgrade,
  loadBalance,
  loadFreeOpens,
  saveFreeOpens,
  saveBalance,
  loadInventory,
  newItemId,
  rollUpgrade,
  saveInventory,
  upgradeChance,
  houseEdge,
  type InventoryItem,
} from "./upgrade";
import { dayChange, dropPrice, formatPrice } from "./market";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("The page is missing its #app main element.");

let currentCase = cases[0] as (typeof cases)[number];
const allItems = [
  ...new Map(
    cases
      .flatMap((entry) => entry.tiers)
      .flatMap((tier) =>
        tier.items.map((item) => [`${item.weapon}|${item.name}`, { item, rarity: tier }] as const),
      ),
  ).values(),
];

function itemCard(drop: CaseDrop, compact = false, lazy = false): string {
  const weaponClass = drop.item.weapon
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const finishClass = drop.item.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const isGloves = /gloves|wraps/i.test(drop.item.weapon);
  const glovePhoto = drop.item.weapon.startsWith("Specialist Gloves")
    ? "glove-specialist"
    : drop.item.weapon.startsWith("Driver Gloves")
      ? "glove-driver"
      : drop.item.weapon.startsWith("Sport Gloves")
        ? "glove-sport"
        : drop.item.weapon.startsWith("Moto Gloves")
          ? "glove-moto"
          : drop.item.weapon.startsWith("Hand Wraps")
            ? "glove-wraps"
            : "glove-sport";
  const photo = isGloves ? glovePhoto : weaponClass;

  return `
    <article class="drop-card rarity-${drop.rarity.id} skin-${finishClass}${compact ? " drop-card-compact" : ""}">
      <div class="item-art" aria-hidden="true">
        <img class="skin-photo weapon-${weaponClass}${isGloves ? " glove-photo" : ""}" src="./skins/${drop.item.image ?? photo}.png" alt="" draggable="false"${lazy ? ' loading="lazy"' : ""} />
      </div>
      <div class="item-meta">
        <span class="item-weapon${drop.wear?.statTrak ? " stattrak" : ""}">${drop.wear?.statTrak ? "StatTrak™ " : ""}${drop.item.weapon}</span>
        <strong>${drop.item.name}</strong>
        ${drop.wear ? `<span class="item-wear">${drop.wear.condition.label} · ${drop.wear.float.toFixed(4)}</span>` : ""}
        <span class="item-footer">
          <span class="item-rarity">${drop.rarity.label}</span>
          <span class="item-price">${formatPrice(dropPrice(drop))}</span>
        </span>
      </div>
    </article>`;
}

function marketNote(drop: CaseDrop): string {
  const change = dayChange(drop.item);
  const direction = change >= 0 ? "up" : "down";
  return `<span class="market-note ${direction}">Market ${formatPrice(dropPrice(drop))} <i>${change >= 0 ? "▲" : "▼"} ${Math.abs(change * 100).toFixed(1)}% 24h</i></span>`;
}

function sessionValue(): string {
  return formatPrice(recentDrops.reduce((sum, drop) => sum + dropPrice(drop), 0));
}

function renderLootPool(tiers: RarityTier[]): string {
  return tiers
    .map(
      (tier) => `
        <section class="pool-tier rarity-${tier.id}" aria-labelledby="tier-${tier.id}">
          <div class="pool-tier-heading">
            <h3 id="tier-${tier.id}">${tier.label}</h3>
            <span>${tier.items.length} ${tier.items.length === 1 ? "item" : "items"}</span>
          </div>
          <div class="pool-grid">
            ${tier.items.map((item) => itemCard({ item, rarity: tier }, true)).join("")}
          </div>
        </section>`,
    )
    .join("");
}

function renderOddsTable(tiers: RarityTier[]): string {
  const pct = (value: number) => `${value.toFixed(3)}%`;
  const rows = tiers
    .map((tier) => {
      const canStatTrak = tier.items.every((item) => !isGlove(item));
      const statTrak = canStatTrak ? tier.chance * statTrakChance : 0;
      return `<tr class="rarity-${tier.id}">
        <th scope="row">${tier.label} <span>(${tier.items.length} ${tier.items.length === 1 ? "skin" : "skins"})</span></th>
        <td>${tier.chance.toFixed(2)}%</td>
        <td>${pct(tier.chance - statTrak)}</td>
        <td>${canStatTrak ? pct(statTrak) : "0% (no StatTrak™)"}</td>
      </tr>`;
    })
    .join("");
  return `<table class="odds-table">
    <thead><tr><th scope="col">Rarity tier</th><th scope="col">Total drop rate</th><th scope="col">Normal</th><th scope="col">StatTrak™</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderOdds(tiers: RarityTier[]): string {
  return tiers
    .map(
      (tier) => `
        <div class="odds-row rarity-${tier.id}">
          <span class="odds-name"><i aria-hidden="true"></i>${tier.label}</span>
          <span class="odds-bar" aria-hidden="true"><i style="width: ${tier.chance}%"></i></span>
          <strong>${tier.chance.toFixed(tier.chance < 1 ? 2 : tier.chance % 1 ? 2 : 0)}%</strong>
        </div>`,
    )
    .join("");
}

app.innerHTML = `
  <div class="site-shell">
    <header class="topbar">
      <a class="wordmark" href="#top" aria-label="Case Lab home">
        <span class="wordmark-icon" aria-hidden="true"><span>C</span></span>
        <span>CASE<span class="wordmark-accent">LAB</span></span>
      </a>
      <nav aria-label="Main navigation">
        <a href="#opening">Open case</a>
        <a href="#inventory">Inventory</a>
        <a href="#upgrader">Upgrader</a>
        <a href="#loot-pool">Loot pool</a>
        <a href="#odds">Drop odds</a>
      </nav>
      <span class="simulator-badge"><i aria-hidden="true"></i>SIMULATOR</span>
    </header>

    <main id="top">
      <section class="hero" aria-labelledby="page-title">
        <div class="hero-copy">
          <p class="eyebrow"><span>COUNTER-STRIKE 2 CASE SIMULATOR</span><span class="eyebrow-line"></span></p>
          <h1 id="page-title">The Recoil Case.<br /><span>Just one more.</span></h1>
          <p class="hero-description" id="hero-description">Explore the Recoil Case drop pool and odds in a free, no-stakes simulator. No keys, no purchases, just the spin.</p>
          <a class="text-link" href="#odds">See the drop odds <span aria-hidden="true">↘</span></a>
        </div>
        <div class="case-visual" aria-hidden="true">
          <div class="case-aura"></div>
          <div class="case-orbit case-orbit-one"></div>
          <div class="case-orbit case-orbit-two"></div>
          <img class="case-photo" id="case-photo" src="./skins/recoil-case.png" alt="" />
          <span class="visual-caption">COLLECTION 01 <span>—</span> 2022</span>
        </div>
        <div class="hero-index" aria-hidden="true"><span>01</span> / CASE SERIES</div>
      </section>

      <div class="balance-corner" role="status" aria-label="Your balance">BALANCE <strong id="balance"></strong><span id="free-left"></span></div>

      <section class="opening-section" id="opening" aria-labelledby="opening-title">
        <div class="section-title">
          <div>
            <p class="eyebrow">THE DROP</p>
            <h2 id="opening-title">Take your shot</h2>
          </div>
          <span class="section-note" id="case-note"></span>
        </div>
        <div class="chip-row case-picker" id="case-picker" role="group" aria-label="Choose a case">${cases.map((entry, index) => `<button type="button" class="chip${index === 0 ? " is-on" : ""}" data-case="${entry.id}" aria-pressed="${index === 0}">${entry.name}</button>`).join("")}</div>
        <div class="opening-panel">
          <div class="reel-marker" aria-hidden="true"></div>
          <div class="reels" id="reels">
            <div
              class="reel-viewport"
              role="img"
              aria-label="Animated case roulette. The result is announced after the spin."
            >
              <div class="reel-track" aria-hidden="true"></div>
            </div>
          </div>
          <div class="opening-controls">
            <button class="open-button" id="open-case" type="button" data-count="1">
              <span class="button-icon" aria-hidden="true">↗</span>
              <span class="button-label">Open the case</span>
            </button>
            <button class="open-button" id="open-five" type="button" data-count="5">
              <span class="button-icon" aria-hidden="true">↗</span>
              <span class="button-label">Open 5 cases</span>
            </button>
            <p>Virtual money <span>·</span> No real items or money</p>
          </div>
          <div class="drop-result" id="drop-result" role="status" aria-live="polite">
            <span class="result-indicator" aria-hidden="true"></span>
            Your next drop is waiting.
          </div>
        </div>
        <div class="recent-section">
          <div class="recent-heading"><h3>Latest drops</h3><span id="session-value">THIS SESSION · $0.00</span></div>
          <div class="recent-list" id="recent-list"><p class="recent-empty">Open a case to start your drop history.</p></div>
        </div>
      </section>

      <section class="inventory-section" id="inventory" aria-labelledby="inventory-title">
        <div class="section-title">
          <div>
            <p class="eyebrow">YOUR UNBOXINGS</p>
            <h2 id="inventory-title">Inventory</h2>
          </div>
          <span class="section-note" id="inventory-total"></span>
        </div>
        <div id="inventory-body"></div>
      </section>

      <section class="upgrader-section" id="upgrader" aria-labelledby="upgrader-title">
        <div class="section-title">
          <div>
            <p class="eyebrow">RISK IT</p>
            <h2 id="upgrader-title">Upgrader</h2>
          </div>
          <span class="section-note">VIRTUAL ITEMS ONLY · NO REAL MONEY</span>
        </div>
        <div id="upgrader-body"></div>
      </section>
      <section class="odds-section" id="odds" aria-labelledby="odds-title">
        <div class="section-title">
          <div>
            <p class="eyebrow">KNOW THE NUMBERS</p>
            <h2 id="odds-title">Drop odds</h2>
          </div>
          <span class="section-note">STANDARD CASE RARITY ODDS</span>
        </div>
        <div class="odds-panel">
          <div class="odds-list" id="odds-list">${renderOdds(currentCase.tiers)}</div>
          <div id="odds-table">${renderOddsTable(currentCase.tiers)}</div>
          <p class="odds-disclaimer">Odds shown are the commonly published CS case rarity probabilities. Items within each rarity tier are selected evenly for this simulation; skin prices are simulated estimates that drift hourly around typical Steam Community Market values, not live data; each drop also rolls a CS2 exterior (Factory New 3%, Minimal Wear 24%, Field-Tested 33%, Well-Worn 7%, Battle-Scarred 33%), an exact float, and a 10% StatTrak™ chance on non-glove skins.</p>
        </div>
      </section>

      <section class="loot-section" id="loot-pool" aria-labelledby="loot-title">
        <div class="section-title">
          <div>
            <p class="eyebrow">INSIDE THE CASE</p>
            <h2 id="loot-title">The loot pool</h2>
          </div>
          <span class="section-note" id="loot-count"></span>
        </div>
        <div class="loot-pool" id="loot-pool-body">${renderLootPool(currentCase.tiers)}</div>
      </section>
    </main>

    <footer class="footer">
      <a class="wordmark" href="#top"><span class="wordmark-icon" aria-hidden="true"><span>C</span></span><span>CASE<span class="wordmark-accent">LAB</span></span></a>
      <p>Community-made case simulator. Not affiliated with Valve or Counter-Strike.</p>
      <a href="#top">BACK TO TOP ↑</a>
    </footer>
  </div>`;

let isOpening = false;

function renderCaseViews(): void {
  const set = (selector: string, html: string) => {
    const el = app?.querySelector<HTMLElement>(selector);
    if (el) el.innerHTML = html;
  };
  const photo = app?.querySelector<HTMLImageElement>("#case-photo");
  if (photo) photo.src = `./skins/${currentCase.image}.png`;
  set("#page-title", `The ${currentCase.name}.<br /><span>Just one more.</span>`);
  set(
    "#hero-description",
    `Explore the ${currentCase.name} drop pool and odds in a free, no-stakes simulator. No keys, no purchases, just the spin.`,
  );
  set(
    "#case-note",
    `${currentCase.name.toUpperCase()} ${formatPrice(currentCase.price)} <span>·</span> FIRST 250 OPENS FREE`,
  );
  set("#odds-list", renderOdds(currentCase.tiers));
  set("#odds-table", renderOddsTable(currentCase.tiers));
  set("#loot-pool-body", renderLootPool(currentCase.tiers));
  set(
    "#loot-count",
    `${currentCase.tiers.reduce((sum, tier) => sum + tier.items.length, 0)} POSSIBLE DROPS`,
  );
  app?.querySelectorAll<HTMLElement>("[data-case]").forEach((button) => {
    const on = button.dataset.case === currentCase.id;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
  });
}
let balance = loadBalance();
let freeLeft = loadFreeOpens();

function renderBalance(): void {
  const el = app?.querySelector<HTMLElement>("#balance");
  if (el) el.textContent = formatPrice(balance);
  const free = app?.querySelector<HTMLElement>("#free-left");
  if (free) free.textContent = freeLeft > 0 ? ` · ${freeLeft} FREE OPENS` : "";
}

function sellItems(ids: Set<string>): void {
  const sold = inventory.filter((entry) => ids.has(entry.id));
  if (!sold.length) return;
  const total = sold.reduce((sum, entry) => sum + dropPrice(entry.drop), 0);
  balance += total;
  inventory = inventory.filter((entry) => !ids.has(entry.id));
  for (const id of ids) selected.delete(id);
  upgradeMessage = `Sold ${sold.length} ${sold.length === 1 ? "item" : "items"} for ${formatPrice(total)}.`;
  saveInventory(inventory);
  saveBalance(balance);
  renderBalance();
  renderInventory();
}
const recentDrops: CaseDrop[] = [];
let inventory: InventoryItem[] = loadInventory();
const selected = new Set<string>();
let targetKey: string | null = null;
let isUpgrading = false;
let statTrakTargets = false;
let targetCondition: ConditionId = "field-tested";
let upgradeMessage = "Pick items from your inventory, then choose a skin to upgrade into.";
let wheelAngle = 0;

function targetDrops(): CaseDrop[] {
  const band = conditions.find((condition) => condition.id === targetCondition) ?? conditions[2];
  return allItems
    .map(({ item, rarity }) => {
      const [low, high] = floatRange(item);
      const lo = Math.max(band?.min ?? 0, low);
      const hi = Math.min(band?.max ?? 1, high);
      const float = lo < hi ? (lo + hi) / 2 : lo;
      return {
        item,
        rarity,
        wear: { float, condition: conditionOf(float), statTrak: statTrakTargets && !isGlove(item) },
      };
    })
    .sort((a, b) => dropPrice(a) - dropPrice(b));
}

function stakeValue(): number {
  return inventory
    .filter((entry) => selected.has(entry.id))
    .reduce((sum, entry) => sum + dropPrice(entry.drop), 0);
}

function renderInventory(): void {
  const body = app?.querySelector<HTMLElement>("#inventory-body");
  const upgrader = app?.querySelector<HTMLElement>("#upgrader-body");
  const total = app?.querySelector<HTMLElement>("#inventory-total");
  if (!body || !upgrader || !total) return;

  for (const id of [...selected])
    if (!inventory.some((entry) => entry.id === id)) selected.delete(id);
  const stake = stakeValue();
  const inventoryValue = inventory.reduce((sum, entry) => sum + dropPrice(entry.drop), 0);
  total.textContent = `${inventory.length} ITEMS · ${formatPrice(inventoryValue)}`;

  body.innerHTML = inventory.length
    ? `<div class="inventory-actions"><button type="button" class="chip" id="sell-selected" ${isUpgrading || !selected.size ? "disabled" : ""}>Sell selected (${formatPrice(stake)})</button><button type="button" class="chip" id="sell-all" ${isUpgrading ? "disabled" : ""}>Sell all (${formatPrice(inventoryValue)})</button></div><div class="inventory-grid">${inventory
        .map(
          (entry) =>
            `<button type="button" class="inventory-item${selected.has(entry.id) ? " is-selected" : ""}" data-inv-id="${entry.id}" aria-pressed="${selected.has(entry.id)}" ${isUpgrading ? "disabled" : ""}>${itemCard(entry.drop, true)}</button>`,
        )
        .join("")}</div>`
    : '<p class="recent-empty">Your inventory is empty. Open a case and every skin you unbox lands here.</p>';

  const targets = targetDrops().filter((drop) => isValidUpgrade(stake, dropPrice(drop)));
  if (targetKey && !targets.some((drop) => `${drop.item.weapon}|${drop.item.name}` === targetKey))
    targetKey = null;
  const target = targets.find((drop) => `${drop.item.weapon}|${drop.item.name}` === targetKey);
  const chance = target ? upgradeChance(stake, dropPrice(target)) : 0;
  const degrees = chance * 360;

  upgrader.innerHTML = `
    <div class="upgrader-panel">
      <div class="upgrader-wheel">
        <div class="wheel" style="--win: ${degrees}deg">
          <div class="wheel-pointer" id="wheel-pointer" style="transform: rotate(${wheelAngle}deg)"></div>
          <div class="wheel-center"><strong>${target ? `${(chance * 100).toFixed(2)}%` : "—"}</strong><span>${target ? `x${(dropPrice(target) / stake).toFixed(2)}` : "chance"}</span></div>
        </div>
        <button class="open-button" id="upgrade-go" type="button" ${target && !isUpgrading ? "" : "disabled"}>
          <span class="button-icon" aria-hidden="true">↗</span><span class="button-label">${isUpgrading ? "Upgrading..." : "Upgrade"}</span>
        </button>
        <p class="upgrade-summary">Stake <strong>${formatPrice(stake)}</strong> (${selected.size} ${selected.size === 1 ? "item" : "items"}). ${houseEdge * 100}% house edge. Lose and the staked items are gone.</p>
        <div class="drop-result" id="upgrade-result" role="status" aria-live="polite">${upgradeMessage}</div>
      </div>
      <div class="upgrader-targets-wrap">
      <div class="upgrade-controls">
        <div class="chip-row" role="group" aria-label="Wear to gamble for">${conditions.map((c) => `<button type="button" class="chip${c.id === targetCondition ? " is-on" : ""}" data-wear="${c.id}" aria-pressed="${c.id === targetCondition}" ${isUpgrading ? "disabled" : ""}>${c.short}</button>`).join("")}</div>
        <div class="chip-row" role="group" aria-label="Aim for a win chance">${[1, 25, 50, 75].map((n) => `<button type="button" class="chip" data-chance="${n}" ${isUpgrading || stake <= 0 ? "disabled" : ""}>${n}%</button>`).join("")}</div>
      </div>
      <button type="button" class="st-toggle${statTrakTargets ? " is-on" : ""}" id="st-toggle" aria-pressed="${statTrakTargets}" ${isUpgrading ? "disabled" : ""}>StatTrak™ targets: ${statTrakTargets ? "ON" : "OFF"}</button>
      <div class="upgrader-targets">
        ${
          stake > 0
            ? targets.length
              ? targets
                  .map((drop) => {
                    const key = `${drop.item.weapon}|${drop.item.name}`;
                    const odds = upgradeChance(stake, dropPrice(drop));
                    return `<button type="button" class="target-item${key === targetKey ? " is-selected" : ""}" data-target="${key}" ${isUpgrading ? "disabled" : ""}>${itemCard(drop, true, true)}<span class="target-chance">${(odds * 100).toFixed(2)}% chance</span></button>`;
                  })
                  .join("")
              : '<p class="recent-empty">No skin is worth enough to upgrade into with that stake.</p>'
            : '<p class="recent-empty">Select inventory items to choose an upgrade target.</p>'
        }
      </div>
      </div>
    </div>`;
}

app.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || isUpgrading) return;
  const inventoryButton = event.target.closest<HTMLElement>("[data-inv-id]");
  const targetButton = event.target.closest<HTMLElement>("[data-target]");
  if (inventoryButton?.dataset.invId) {
    const id = inventoryButton.dataset.invId;
    if (!selected.delete(id)) selected.add(id);
    upgradeMessage = "Pick items from your inventory, then choose a skin to upgrade into.";
    renderInventory();
  } else if (targetButton?.dataset.target) {
    targetKey = targetButton.dataset.target;
    renderInventory();
  } else if (event.target.closest("[data-wear]")) {
    targetCondition = event.target.closest<HTMLElement>("[data-wear]")?.dataset.wear as ConditionId;
    targetKey = null;
    renderInventory();
  } else if (event.target.closest("[data-chance]")) {
    const goal = Number(event.target.closest<HTMLElement>("[data-chance]")?.dataset.chance) / 100;
    const stake = stakeValue();
    const best = targetDrops()
      .filter((drop) => isValidUpgrade(stake, dropPrice(drop)))
      .sort(
        (a, b) =>
          Math.abs(upgradeChance(stake, dropPrice(a)) - goal) -
          Math.abs(upgradeChance(stake, dropPrice(b)) - goal),
      )[0];
    if (best) targetKey = `${best.item.weapon}|${best.item.name}`;
    renderInventory();
  } else if (event.target.closest("#sell-selected")) {
    sellItems(new Set(selected));
  } else if (event.target.closest("#sell-all")) {
    sellItems(new Set(inventory.map((entry) => entry.id)));
  } else if (event.target.closest("#st-toggle")) {
    statTrakTargets = !statTrakTargets;
    targetKey = null;
    renderInventory();
  } else if (event.target.closest("#upgrade-go")) {
    runUpgrade();
  }
});

function celebrate(won: boolean): void {
  const resultBox = app?.querySelector<HTMLElement>("#upgrade-result");
  resultBox?.classList.add(won ? "is-win" : "is-loss");
  if (typeof document.createElement !== "function") return;
  const flash = document.createElement("div");
  flash.className = `result-flash ${won ? "is-win" : "is-loss"}`;
  flash.setAttribute("aria-hidden", "true");
  if (won && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const colors = ["#3ddc84", "#ffd23f", "#ff6b4a", "#4aa3ff", "#d946ef", "#ffffff"];
    for (let burst = 0; burst < 5; burst += 1) {
      const cx = 15 + Math.random() * 70;
      const cy = 15 + Math.random() * 45;
      const color = colors[burst % colors.length];
      for (let i = 0; i < 28; i += 1) {
        const angle = (i / 28) * Math.PI * 2;
        const dist = 60 + Math.random() * 90;
        const spark = document.createElement("i");
        spark.className = "spark";
        spark.style.cssText = `left:${cx}%;top:${cy}%;background:${color};--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist}px;animation-delay:${burst * 0.25}s`;
        flash.append(spark);
      }
    }
  }
  document.body.append(flash);
  window.setTimeout(() => flash.remove(), 2600);
}

function runUpgrade(): void {
  const stake = stakeValue();
  const target = targetDrops().find(
    (drop) => `${drop.item.weapon}|${drop.item.name}` === targetKey,
  );
  if (!target || !isValidUpgrade(stake, dropPrice(target))) return;

  const chance = upgradeChance(stake, dropPrice(target));
  const { roll, won } = rollUpgrade(chance);
  const staked = new Set(selected);
  const pointer = app?.querySelector<HTMLElement>("#wheel-pointer");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  isUpgrading = true;

  const finish = () => {
    isUpgrading = false;
    inventory = inventory.filter((entry) => !staked.has(entry.id));
    selected.clear();
    if (won) {
      inventory.unshift({ id: newItemId(), drop: target });
      upgradeMessage = `YOU WON! ${target.item.weapon} | ${target.item.name} (${formatPrice(dropPrice(target))}) added to your inventory.`;
    } else {
      upgradeMessage = `You lost ${formatPrice(stake)} — the staked items are gone. Roll ${(roll * 100).toFixed(2)}% needed under ${(chance * 100).toFixed(2)}%.`;
    }
    targetKey = null;
    saveInventory(inventory);
    renderInventory();
    celebrate(won);
  };

  if (!pointer || reducedMotion) {
    finish();
    return;
  }

  renderInventory();
  const spinner = app?.querySelector<HTMLElement>("#wheel-pointer");
  if (!spinner) {
    finish();
    return;
  }
  wheelAngle = (Math.floor(wheelAngle / 360) + 6) * 360 + roll * 360;
  window.requestAnimationFrame(() => {
    spinner.style.transition = "transform 5000ms cubic-bezier(0.15, 0.6, 0.15, 1)";
    spinner.style.transform = `rotate(${wheelAngle}deg)`;
  });
  window.setTimeout(finish, 5100);
}

renderInventory();
renderBalance();
renderCaseViews();
const openingDuration = 5200;

app.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const caseButton = event.target.closest<HTMLElement>("[data-case]");
  if (caseButton && !isOpening) {
    currentCase = cases.find((entry) => entry.id === caseButton.dataset.case) ?? currentCase;
    renderCaseViews();
    return;
  }
  const trigger = event.target.closest<HTMLElement>("#open-case, #open-five");
  if (!trigger || isOpening) return;
  const count = Number(trigger.dataset.count) || 1;
  const cost = currentCase.price * Math.max(0, count - freeLeft);

  const button = app.querySelector<HTMLButtonElement>(`#${trigger.id}`);
  const buttons = app.querySelectorAll<HTMLButtonElement>("#open-case, #open-five");
  const reels = app.querySelector<HTMLElement>("#reels");
  const result = app.querySelector<HTMLElement>("#drop-result");
  const recentList = app.querySelector<HTMLElement>("#recent-list");
  const buttonLabel = button?.querySelector<HTMLSpanElement>(".button-label");
  if (!button || !buttonLabel || !reels || !result || !recentList) {
    throw new Error("The case simulator is missing an opening control.");
  }

  if (balance + 1e-9 < cost) {
    result.innerHTML = `<span class="result-indicator" aria-hidden="true"></span>Not enough balance. You need ${formatPrice(cost)} — sell some skins from your inventory.`;
    return;
  }
  freeLeft = Math.max(0, freeLeft - count);
  saveFreeOpens(freeLeft);
  balance -= cost;
  saveBalance(balance);
  renderBalance();

  isOpening = true;
  const originalLabel = buttonLabel.textContent ?? "";
  buttons.forEach((each) => (each.disabled = true));
  buttonLabel.textContent = "Opening...";
  result.innerHTML =
    '<span class="result-indicator" aria-hidden="true"></span>Rolling for your drop…';

  const activeCase = currentCase;
  const drops = Array.from({ length: count }, () => rollCaseDrop(Math.random, activeCase.tiers));
  const winningIndex = 26;
  reels.innerHTML = drops
    .map(
      (drop) =>
        `<div class="reel-viewport" role="img" aria-label="Animated case roulette. The result is announced after the spin."><div class="reel-track" aria-hidden="true">${Array.from(
          { length: 36 },
          (_, index) =>
            itemCard(
              index === winningIndex ? drop : rollCaseDrop(Math.random, activeCase.tiers),
              true,
            ),
        ).join("")}</div></div>`,
    )
    .join("");
  const spins = [...reels.querySelectorAll<HTMLElement>(".reel-viewport")].map((viewport) => {
    const track = viewport.querySelector<HTMLElement>(".reel-track");
    const card = track?.children[winningIndex] as HTMLElement | undefined;
    if (!track || !card) throw new Error("The case roulette could not render its winning drop.");
    return { viewport, track, card };
  });

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finishOpening = () => {
    isOpening = false;
    buttons.forEach((each) => (each.disabled = false));
    buttonLabel.textContent = originalLabel;
    result.innerHTML = `
      <span class="result-indicator" aria-hidden="true"></span>
      <span class="result-copy">YOU UNBOXED${count > 1 ? ` ${count} SKINS` : ""}</span>
      ${count > 1 ? `<div class="recent-list">${drops.map((drop) => itemCard(drop, true)).join("")}</div>` : `${itemCard(drops[0] as CaseDrop, true)}${marketNote(drops[0] as CaseDrop)}`}`;
    for (const drop of drops) inventory.unshift({ id: newItemId(), drop });
    saveInventory(inventory);
    renderInventory();
    recentDrops.unshift(...drops);
    recentDrops.splice(5);
    recentList.innerHTML = recentDrops.map((drop) => itemCard(drop, true)).join("");
    const value = app.querySelector<HTMLElement>("#session-value");
    if (value) value.textContent = `LAST ${recentDrops.length} · ${sessionValue()}`;
  };

  if (reducedMotion) {
    finishOpening();
    return;
  }

  window.requestAnimationFrame(() => {
    for (const { viewport, track, card } of spins) {
      const offset = viewport.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2);
      track.style.transition = `transform ${openingDuration}ms cubic-bezier(0.42, 0, 0.58, 1)`;
      track.style.transform = `translateX(${offset}px)`;
    }
  });
  window.setTimeout(finishOpening, openingDuration + 100);
});
