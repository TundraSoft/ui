import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Badge } from "../badge/badge.ts";
import { NumberInput, type NumberInputLabels } from "../number-input/number-input.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";
import { Segmented } from "../segmented/segmented.ts";
import { Slider } from "../slider/slider.ts";
import { InfoTip } from "../tooltip/tooltip.ts";

/** The text `PricingTable` prints of its own. */
export type PricingLabels = {
  /** Accessible name of the monthly / yearly switch. Default "Billing period". */
  billingPeriod: string;
  /**
   * Printed after a yearly price on a page without the script, where both
   * prices show (pricing.css reads it from `data-label-yearly-suffix`).
   * Default " / yr".
   */
  yearlySuffix: string;
  /**
   * The saving badge of `toggle.save: true`; `{percent}` is the saving,
   * worked out from the plans' `amount` and `amountYearly`. Default "Save {percent}%".
   */
  save: string;
  /** Label of a plan's seat control (a `seats.label` wins). Default "Seats". */
  seats: string;
  /** Word before a plan's seat total. Default "Total". */
  total: string;
  /** Words after a plan's seat total (a `seats.period` wins). Default "per month". */
  totalPeriod: string;
  /** What a screen reader hears after a feature a plan lacks. Default "Not included". */
  excluded: string;
  /** The badge on a `recommended` plan that sets no `badge`. Default "Recommended". */
  recommended: string;
  /** Name of a feature's help button; `{feature}` is its label. Default "About {feature}". */
  hint: string;
  /**
   * The line under a plan's price while Yearly is picked (`toggle.billedYearly`);
   * `{amount}` is what the year costs. Default "{amount} billed yearly".
   */
  billedYearly: string;
  /**
   * What a screen reader hears when the switch changes every price;
   * `{period}` is the option picked (`toggle.monthly` / `toggle.yearly`).
   * Default "{period} prices shown".
   */
  periodShown: string;
};

/** English defaults of `PricingLabels`. */
export const PRICING_LABELS: PricingLabels = {
  billingPeriod: "Billing period",
  yearlySuffix: " / yr",
  save: "Save {percent}%",
  seats: "Seats",
  total: "Total",
  totalPeriod: "per month",
  excluded: "Not included",
  recommended: "Recommended",
  hint: "About {feature}",
  billedYearly: "{amount} billed yearly",
  periodShown: "{period} prices shown",
};

/** A billing period of the monthly / yearly switch. */
export type PricingPeriod = "monthly" | "yearly";

/**
 * The control a plan's seat count is set with: the kit's `Slider` (a
 * native range) or its `NumberInput` (a native number field with − / +).
 */
export type PricingSeatsControl = "slider" | "number";

/**
 * A seat count on a plan. The control is a real named field — put the
 * table inside a `<form>` (the plan's `action` a submit button) and the
 * checkout route receives the count. pricing.js multiplies the plan's
 * current `amount` by it and rolls the total as it changes; without the
 * script the field still posts and the per-seat price line stands, the
 * total hidden.
 */
export type PricingSeats = {
  /** Id of the field (its label's `for`). */
  id: string;
  /** The field's name, what the form posts. Give each plan its own when several carry seats. @default "seats" */
  name?: string;
  /** The lowest count the control allows. @default 1 */
  min?: number;
  /** The highest count the control allows. */
  max: number;
  /** How much one step of the control adds. @default 1 */
  step?: number;
  /** The count the page opens with (the server's, after a round trip). @default min */
  value?: number;
  /** The control's label. @default labels.seats */
  label?: string;
  /** Which control sets the count (see {@link PricingSeatsControl}). @default "slider" */
  control?: PricingSeatsControl;
  /** Words after the total: what `amount` is per. @default labels.totalPeriod */
  period?: string;
};

/**
 * Plans per row: one on a phone; two or three side by side from 768px;
 * four are two by two from 768px and four across from 992px.
 */
export type PricingColumns = "2" | "3" | "4";

/** The heading level of the plans' names. */
export type PricingHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type PricingFeature = string | {
  label: string | Html;
  /**
   * `false` draws it struck through with an x — what this plan lacks —
   * and a screen reader hears `labels.excluded` after it. @default true
   */
  included?: boolean;
  /** A sentence about the feature, in a tooltip on a help button beside it (as `CompareTable` rows have). */
  hint?: string | Html;
};

/** A plan. It needs a price: `price` as text, or `amount` as a number. */
export type PricingPlan = {
  /** The plan's name, a heading of `headingLevel`. */
  name: string;
  /**
   * The price as shown — "$12", "Free", "Let's talk". Required unless
   * `amount` is set, which replaces it.
   */
  price?: string | Html;
  /** The price under the yearly toggle; without it the plan shows `price` in both. */
  priceYearly?: string | Html;
  /**
   * The price as a number, in the table's `currency`: printed with
   * `Intl.NumberFormat` (no fraction digits when every amount of the plan
   * is whole) as a `RollingNumber`, so the digits roll when the period
   * changes. Replaces `price`.
   */
  amount?: number;
  /** The `amount` under the yearly toggle, in the same unit (per seat per month, say). @default amount */
  amountYearly?: number;
  /** A seat count whose total (`amount` × seats) rolls as it changes. Needs `amount`. */
  seats?: PricingSeats;
  /** "per seat / month" — the line under the price. */
  period?: string;
  /** A line under the name. */
  description?: string | Html;
  /** What the plan offers, one row each; a feature it lacks is struck through. */
  features: PricingFeature[];
  /** The call to action — a `Button({ href })`. */
  action: Html;
  /**
   * The plan to steer towards: raised, accent-framed, badged (`badge`,
   * else `labels.recommended`). The same word `CompareTable` uses.
   */
  recommended?: boolean;
  /** A label on the card's top edge — "Most popular". @default labels.recommended on a `recommended` plan */
  badge?: string;
  /**
   * Extra attributes on this plan's card, such as `effectAttrs({ beam: true })`
   * or an `id`; a `class` merges, and the plan's own attributes win.
   */
  attrs?: Attrs;
} & ({ price: string | Html } | { amount: number });

export type PricingToggle = {
  /** Label of the first option. */
  monthly: string;
  /** Label of the second option. */
  yearly: string;
  /** The switch's id (a `Segmented`). @default `<table id>-period`, else `<name>-period` */
  id?: string;
  /** The radio group's name, if the choice should submit. @default "billing" */
  name?: string;
  /** A note beside the yearly option — "save 20%". Always shown. */
  note?: string;
  /**
   * The period the page opens on — what the server read from the
   * submitted `name`, so a `?billing=yearly` round trip renders yearly.
   * @default "monthly"
   */
  value?: PricingPeriod;
  /**
   * A badge that pops in beside the switch while yearly is picked and
   * leaves when monthly is: its text, or `true` for `labels.save` with
   * the saving worked out from the plans' `amount` / `amountYearly` (the
   * recommended plan's, else the largest). Without the script it shows.
   */
  save?: string | true;
  /**
   * A line under the price of each plan with `amount` and an `amountYearly` above zero,
   * shown only while Yearly is picked: what is charged once a year,
   * `amountYearly` × 12 (× the seat count of a plan with `seats`, kept
   * current as it changes), in the table's currency and locale and worded
   * by `labels.billedYearly`. Without the script, where both prices show,
   * it shows under them. @default false
   */
  billedYearly?: boolean;
};

export type PricingTableProps = {
  /** The table's id; also the base of its feature hints' ids (`<id>-hint-<plan>-<feature>`). */
  id?: string;
  /** The plans, side by side, in order. */
  plans: PricingPlan[];
  /**
   * How many plans sit in a row from 768px (one on a phone; `"4"` is two by two
   * until 992px). @default "3"
   */
  columns?: PricingColumns;
  /** The plans' names' heading level — one below the section's title. @default 3 */
  headingLevel?: PricingHeadingLevel;
  /** On a phone (below 768px, where plans stack), list the recommended plan first. */
  recommendedFirst?: boolean;
  /**
   * A monthly / yearly switch above the plans: the kit's `Segmented` —
   * real radios (they submit, they work without JS) under a sliding
   * thumb; pricing.js mirrors the choice to `data-billing` on the root
   * and the stylesheet shows the matching price. Without JS both prices
   * show, labelled.
   */
  toggle?: PricingToggle;
  /** ISO 4217 code every `amount` is in. @default "USD" */
  currency?: string;
  /** The locale amounts are formatted in, on the server and when they roll in the browser. @default "en" */
  locale?: string;
  /**
   * How the currency is written (`Intl.NumberFormat`'s `currencyDisplay`):
   * `"narrowSymbol"` always prints a plain "$", where `"symbol"` prints
   * "US$" in a locale whose own dollar differs. @default "symbol"
   */
  currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name";
  /** Built-in text; see `PricingLabels`. */
  labels?: Partial<PricingLabels>;
  /** Built-in text of a `control: "number"` seat field's steppers. */
  numberLabels?: Partial<NumberInputLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

type Money = { currency: string; locale: string; display?: Intl.NumberFormatOptions["currencyDisplay"] };

/** `Intl.NumberFormat` options for a plan's amounts: whole numbers lose the fraction digits. */
function moneyFormat(p: PricingPlan, m: Money): Intl.NumberFormatOptions {
  const whole = [p.amount, p.amountYearly].every((n) => n === undefined || Number.isInteger(n));
  return whole
    ? {
      style: "currency",
      currency: m.currency,
      currencyDisplay: m.display,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }
    : { style: "currency", currency: m.currency, currencyDisplay: m.display };
}

const money = (n: number, format: Intl.NumberFormatOptions, m: Money): string =>
  new Intl.NumberFormat(m.locale, format).format(n);

/** A seat total, kept to cents as pricing.js keeps it. */
const totalOf = (amount: number, seats: number): number => Math.round(amount * seats * 100) / 100;

/** The saving `toggle.save: true` prints: the recommended plan's, else the largest. */
function savingPercent(plans: PricingPlan[]): number | undefined {
  const saving = (p: PricingPlan) =>
    p.amount && p.amountYearly !== undefined && p.amountYearly < p.amount
      ? Math.round((1 - p.amountYearly / p.amount) * 100)
      : undefined;
  const recommended = plans.find((p) => p.recommended && saving(p) !== undefined);
  if (recommended) return saving(recommended);
  const all = plans.map(saving).filter((n): n is number => n !== undefined);
  return all.length ? Math.max(...all) : undefined;
}

/** A sentence around `{amount}`: the words before it and after it. */
function splitAmount(sentence: string): [string, string] {
  const at = sentence.indexOf("{amount}");
  return at < 0 ? [`${sentence} `, ""] : [sentence.slice(0, at), sentence.slice(at + "{amount}".length)];
}

type FeatureContext = { l: PricingLabels; base: string; plan: number };

function feature(f: PricingFeature, i: number, ctx: FeatureContext): Html {
  const label = typeof f === "string" ? f : f.label;
  const included = typeof f === "string" ? true : f.included !== false;
  const hint = typeof f === "string" ? undefined : f.hint;
  const tip = hint !== undefined && hint !== "" &&
    InfoTip({
      id: `${ctx.base}-hint-${ctx.plan + 1}-${i + 1}`,
      content: hint,
      ariaLabel: typeof label === "string" ? fillLabel(ctx.l.hint, { feature: label }) : undefined,
    });
  return html`
    <li class="${cx("pricing__feature", !included && "pricing__feature--off")}"><span class="pricing__feature-icon"
        aria-hidden="true">${Icon(included ? "check" : "x", { size: 14 })}</span><span
        class="pricing__feature-label">${label}${included
          ? ""
          : html`<span class="sr-only">, ${ctx.l.excluded}</span>`}</span>${tip || ""}</li>
  `;
}

function seatsBlock(
  seats: PricingSeats,
  amount: number,
  format: Intl.NumberFormatOptions,
  m: Money,
  l: PricingLabels,
  numberLabels?: Partial<NumberInputLabels>,
): Html {
  const min = seats.min ?? 1;
  const value = Math.min(seats.max, Math.max(min, seats.value ?? min));
  const name = seats.name ?? "seats";
  const label = seats.label ?? l.seats;
  const control = seats.control === "number"
    ? html`
      <div
        class="pricing__seats-row"><label class="pricing__seats-label" for="${seats.id}">${label}</label>${NumberInput({
          id: seats.id,
          name,
          min,
          max: seats.max,
          step: seats.step ?? 1,
          value,
          size: "sm",
          labels: numberLabels,
        })}</div>
    `
    : Slider({ id: seats.id, name, label, min, max: seats.max, step: seats.step ?? 1, value });
  return html`<div class="pricing__seats" data-pricing-seats>${control}<p class="pricing__total" data-pricing-total
      aria-atomic="true"><span class="pricing__total-label">${l.total}</span> <span class="pricing__total-value">${
    RollingNumber({ value: totalOf(amount, value), format, locale: m.locale })
  }</span> <span class="pricing__total-period">${seats.period ?? l.totalPeriod}</span></p></div>`;
}

function planName(level: PricingHeadingLevel, name: string): Html {
  if (level === 2) return html`<h2 class="pricing__name">${name}</h2>`;
  if (level === 4) return html`<h4 class="pricing__name">${name}</h4>`;
  if (level === 5) return html`<h5 class="pricing__name">${name}</h5>`;
  if (level === 6) return html`<h6 class="pricing__name">${name}</h6>`;
  return html`<h3 class="pricing__name">${name}</h3>`;
}

type PlanContext = {
  period: PricingPeriod | undefined;
  l: PricingLabels;
  m: Money;
  level: PricingHeadingLevel;
  base: string;
  index: number;
  numberLabels?: Partial<NumberInputLabels>;
  billedYearly: boolean;
};

function plan(p: PricingPlan, ctx: PlanContext): Html {
  const { period, l, m, numberLabels } = ctx;
  const yearly = period !== undefined;
  const raised = p.recommended;
  const badgeText = p.badge ?? (p.recommended ? l.recommended : undefined);
  const badge = badgeText && html`<span class="pricing__badge">${badgeText}</span>`;
  const className = cx("pricing__plan", raised && "pricing__plan--recommended");
  const head = html`<div class="pricing__head">${planName(ctx.level, p.name)}${
    p.description &&
    html`<p class="pricing__description">${p.description}</p>`
  }</div>`;
  const features = html`<ul class="pricing__features">${
    p.features.map((f, i) => feature(f, i, { l, base: ctx.base, plan: ctx.index }))
  }</ul>`;
  if (p.amount !== undefined) {
    const format = moneyFormat(p, m);
    const amountYearly = p.amountYearly ?? p.amount;
    const current = period === "yearly" ? amountYearly : p.amount;
    // With a switch and two amounts, the two static prices are what a page
    // without the script shows (pricing.css), the rolling one what it hides.
    // What the year costs, under the price while Yearly is picked.
    const seatCount = p.seats
      ? Math.min(p.seats.max, Math.max(p.seats.min ?? 1, p.seats.value ?? p.seats.min ?? 1))
      : 1;
    const [before, after] = splitAmount(l.billedYearly);
    // A free plan has no yearly bill to state.
    const billed = yearly && ctx.billedYearly && p.amountYearly !== undefined && p.amountYearly > 0
      ? html`<p class="pricing__billed" data-pricing-billed aria-atomic="true">${before}${
        RollingNumber({ value: totalOf(p.amountYearly * 12, seatCount), format, locale: m.locale })
      }${after}</p>`
      : "";
    const statics = yearly && p.amountYearly !== undefined
      ? html`
        <span class="pricing__price pricing__price--static" data-period="monthly">${money(
          p.amount,
          format,
          m,
        )}</span><span${renderAttrs(labelAttrs({ yearlySuffix: l.yearlySuffix }))}
          class="pricing__price pricing__price--static" data-period="yearly">${money(amountYearly, format, m)}</span>
      `
      : "";
    return html`
      <div${classAttrs(
        className,
        mergeAttrs(p.attrs, {
          "data-pricing-plan": "",
          // Under effectAttrs({ spotlight }) only the plans glow, not the toggle beside them.
          "data-spotlight-item": "",
          "data-amount-monthly": String(p.amount),
          "data-amount-yearly": p.amountYearly === undefined ? undefined : String(p.amountYearly),
        }),
      )}>${badge}${head}<div class="pricing__amount"><span
          class="pricing__price pricing__price--live" data-pricing-price>${RollingNumber({
            value: current,
            format,
            locale: m.locale,
          })}</span>${statics}${p.period &&
            html`<span class="pricing__period">${p.period}</span>`}</div>${billed}${p.seats
            ? seatsBlock(p.seats, current, format, m, l, numberLabels)
            : ""}${features}<div class="pricing__action">${p.action}</div></div>
    `;
  }
  const prices = yearly && p.priceYearly !== undefined
    ? html`
      <span class="pricing__price" data-period="monthly">${p.price}</span><span${renderAttrs(
        labelAttrs({ yearlySuffix: l.yearlySuffix }),
      )} class="pricing__price"
        data-period="yearly">${p.priceYearly}</span>
    `
    : html`<span class="pricing__price">${p.price}</span>`;
  const { class: extra, "data-spotlight-item": _own, ...rest } = p.attrs ?? {};
  return html`
    <div
      class="${cx(className, extra)}"
      data-spotlight-item${renderAttrs(rest)}>${badge}${head}<div class="pricing__amount">${prices}${p.period &&
        html`<span class="pricing__period">${p.period}</span>`}</div>${features}<div class="pricing__action">${p
        .action}</div></div>
  `;
}

/**
 * Plans side by side, one of them the obvious choice. Stacks on a phone;
 * the action buttons line up along the bottom whatever the feature
 * counts. A `toggle` adds the monthly/yearly switch.
 *
 * A plan with a numeric `amount` prints it as a `RollingNumber` in the
 * table's `currency`, so the digits roll when the period changes, and may
 * carry `seats`: a Slider or NumberInput whose total (amount × seats)
 * rolls as it moves. `toggle.save` adds a saving badge that pops in while
 * yearly is picked. Everything posts and reads without the script: both
 * prices show, the seat field submits, the total is hidden.
 */
export function PricingTable(props: PricingTableProps): Html {
  const l = resolveLabels(PRICING_LABELS, props.labels);
  const period: PricingPeriod | undefined = props.toggle ? props.toggle.value ?? "monthly" : undefined;
  const name = props.toggle?.name ?? "billing";
  const m: Money = {
    currency: props.currency ?? "USD",
    locale: props.locale ?? "en",
    display: props.currencyDisplay,
  };
  const attrs = mergeAttrs(props.attrs, {
    "data-pricing": "",
    "data-billing": period,
    ...(period ? labelAttrs({ periodShown: l.periodShown }) : {}),
  });
  const percent = props.toggle?.save === true ? savingPercent(props.plans) : undefined;
  const saveText = typeof props.toggle?.save === "string"
    ? props.toggle.save
    : percent === undefined
    ? undefined
    : fillLabel(l.save, { percent });
  // Shown while yearly is picked: `hidden` otherwise, which a page without
  // the script overrides (data-noscript-open, reset.css) — it shows both prices.
  const save = saveText &&
    html`<span${
      renderAttrs({
        class: "pricing__save",
        "data-pricing-save": "",
        "data-noscript-open": "",
        hidden: period === "yearly" ? undefined : "",
      })
    }>${Badge({ label: saveText, tone: "success" })}</span>`;
  // The switch is the kit's Segmented (its radios, thumb, keys, RTL and
  // forced colours), wearing `.pricing__toggle` for a theme's rules; the
  // note and the saving badge sit beside it, outside the radio group.
  const toggle = props.toggle &&
    html`<div class="pricing__switch">${
      Segmented({
        id: props.toggle.id ?? (props.id ? `${props.id}-period` : `${name}-period`),
        name,
        value: period,
        ariaLabel: l.billingPeriod,
        options: [
          { value: "monthly", label: props.toggle.monthly },
          { value: "yearly", label: props.toggle.yearly },
        ],
        inputAttrs: { "data-pricing-period": "" },
        attrs: { class: "pricing__toggle" },
      })
    }${props.toggle.note && html`<span class="pricing__toggle-note">${props.toggle.note}</span>`}${save}</div>`;
  const level = props.headingLevel ?? 3;
  const base = props.id ?? "pricing";
  const cls = cx("pricing", `pricing--${props.columns ?? "3"}`, props.recommendedFirst && "pricing--recommended-first");
  return html`
    <div${classAttrs(cls, mergeAttrs(attrs, { id: props.id }))}>${toggle}<div class="pricing__plans">${props.plans.map((
      p,
      index,
    ) =>
      plan(p, {
        period,
        l,
        m,
        level,
        base,
        index,
        numberLabels: props.numberLabels,
        billedYearly: props.toggle?.billedYearly === true,
      })
    )}</div></div>
  `;
}
