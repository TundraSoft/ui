import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Badge } from "../badge/badge.ts";
import { NumberInput, type NumberInputLabels } from "../number-input/number-input.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";
import { Slider } from "../slider/slider.ts";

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
};

/** English defaults of `PricingLabels`. */
export const PRICING_LABELS: PricingLabels = {
  billingPeriod: "Billing period",
  yearlySuffix: " / yr",
  save: "Save {percent}%",
  seats: "Seats",
  total: "Total",
  totalPeriod: "per month",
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
  /** @default 1 */
  min?: number;
  max: number;
  /** @default 1 */
  step?: number;
  /** The count the page opens with (the server's, after a round trip). @default min */
  value?: number;
  /** The control's label. @default labels.seats */
  label?: string;
  /** @default "slider" */
  control?: PricingSeatsControl;
  /** Words after the total: what `amount` is per. @default labels.totalPeriod */
  period?: string;
};

/** Plans per row from 768px up (they stack below). */
export type PricingColumns = "2" | "3" | "4";

export type PricingFeature = string | {
  label: string | Html;
  /** `false` draws it struck through with an x — what this plan lacks. @default true */
  included?: boolean;
};

export type PricingPlan = {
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
  description?: string | Html;
  features: PricingFeature[];
  /** The call to action — a `Button({ href })`. */
  action: Html;
  /** The plan to steer towards: raised, accent-framed, badged. */
  featured?: boolean;
  /** A label on the card's top edge — "Most popular". */
  badge?: string;
};

export type PricingToggle = {
  /** Label of the first option. @default "Monthly" */
  monthly: string;
  /** Label of the second option. @default "Yearly" */
  yearly: string;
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
   * featured plan's, else the largest). Without the script it shows.
   */
  save?: string | true;
};

export type PricingTableProps = {
  plans: PricingPlan[];
  /** @default "3" */
  columns?: PricingColumns;
  /**
   * A monthly / yearly switch above the plans: real radios (they submit,
   * they work without JS); pricing.js mirrors the choice to
   * `data-billing` on the root and the stylesheet shows the matching
   * price. Without JS both prices show, labelled.
   */
  toggle?: PricingToggle;
  /** ISO 4217 code every `amount` is in. @default "USD" */
  currency?: string;
  /** The locale the server formats amounts in (pricing.js uses `<html lang>`). @default "en" */
  locale?: string;
  /** Built-in text; see `PricingLabels`. */
  labels?: Partial<PricingLabels>;
  /** Built-in text of a `control: "number"` seat field's steppers. */
  numberLabels?: Partial<NumberInputLabels>;
  attrs?: Attrs;
};

type Money = { currency: string; locale: string };

/** `Intl.NumberFormat` options for a plan's amounts: whole numbers lose the fraction digits. */
function moneyFormat(p: PricingPlan, m: Money): Intl.NumberFormatOptions {
  const whole = [p.amount, p.amountYearly].every((n) => n === undefined || Number.isInteger(n));
  return whole
    ? { style: "currency", currency: m.currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }
    : { style: "currency", currency: m.currency };
}

const money = (n: number, format: Intl.NumberFormatOptions, m: Money): string =>
  new Intl.NumberFormat(m.locale, format).format(n);

/** A seat total, kept to cents as pricing.js keeps it. */
const totalOf = (amount: number, seats: number): number => Math.round(amount * seats * 100) / 100;

/** The saving `toggle.save: true` prints: the featured plan's, else the largest. */
function savingPercent(plans: PricingPlan[]): number | undefined {
  const saving = (p: PricingPlan) =>
    p.amount && p.amountYearly !== undefined && p.amountYearly < p.amount
      ? Math.round((1 - p.amountYearly / p.amount) * 100)
      : undefined;
  const featured = plans.find((p) => p.featured && saving(p) !== undefined);
  if (featured) return saving(featured);
  const all = plans.map(saving).filter((n): n is number => n !== undefined);
  return all.length ? Math.max(...all) : undefined;
}

function feature(f: PricingFeature): Html {
  const label = typeof f === "string" ? f : f.label;
  const included = typeof f === "string" ? true : f.included !== false;
  return html`
    <li class="${cx("pricing__feature", !included && "pricing__feature--off")}"><span class="pricing__feature-icon"
        aria-hidden="true">${Icon(included ? "check" : "x", { size: 14 })}</span>${label}</li>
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

function plan(
  p: PricingPlan,
  period: PricingPeriod | undefined,
  l: PricingLabels,
  m: Money,
  numberLabels?: Partial<NumberInputLabels>,
): Html {
  const yearly = period !== undefined;
  if (p.amount !== undefined) {
    const format = moneyFormat(p, m);
    const amountYearly = p.amountYearly ?? p.amount;
    const current = period === "yearly" ? amountYearly : p.amount;
    // With a switch and two amounts, the two static prices are what a page
    // without the script shows (pricing.css), the rolling one what it hides.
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
      <div${renderAttrs({
        class: cx("pricing__plan", p.featured && "pricing__plan--featured"),
        "data-pricing-plan": "",
        // Under effectAttrs({ spotlight }) only the plans glow, not the toggle beside them.
        "data-spotlight-item": "",
        "data-amount-monthly": String(p.amount),
        "data-amount-yearly": p.amountYearly === undefined ? undefined : String(p.amountYearly),
      })}>${p.badge && html`<span class="pricing__badge">${p.badge}</span>`}<div class="pricing__head"><h3
          class="pricing__name">${p.name}</h3>${p.description &&
            html`<p class="pricing__description">${p.description}</p>`}</div><div class="pricing__amount"><span
          class="pricing__price pricing__price--live" data-pricing-price>${RollingNumber({
            value: current,
            format,
            locale: m.locale,
          })}</span>${statics}${p.period && html`<span class="pricing__period">${p.period}</span>`}</div>${p.seats
            ? seatsBlock(p.seats, current, format, m, l, numberLabels)
            : ""}<ul class="pricing__features">${p.features.map(feature)}</ul><div class="pricing__action">${p
            .action}</div></div>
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
  return html`
    <div
      class="${cx("pricing__plan", p.featured && "pricing__plan--featured")}"
      data-spotlight-item>${p.badge &&
        html`<span class="pricing__badge">${p.badge}</span>`}<div class="pricing__head"><h3 class="pricing__name">${p
        .name}</h3>${p.description && html`<p class="pricing__description">${p.description}</p>`}</div><div
        class="pricing__amount">${prices}${p.period && html`<span class="pricing__period">${p.period}</span>`}</div><ul
        class="pricing__features">${p.features.map(feature)}</ul><div class="pricing__action">${p.action}</div></div>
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
  const m: Money = { currency: props.currency ?? "USD", locale: props.locale ?? "en" };
  const attrs = mergeAttrs(props.attrs, {
    "data-pricing": "",
    "data-billing": period,
  });
  const option = (value: PricingPeriod, label: string) =>
    html`<label class="pricing__toggle-option"><input${
      renderAttrs({
        class: "pricing__toggle-input",
        type: "radio",
        name,
        value,
        checked: period === value ? "" : undefined,
        "data-pricing-period": "",
      })
    }><span class="pricing__toggle-label">${label}</span></label>`;
  const percent = props.toggle?.save === true ? savingPercent(props.plans) : undefined;
  const saveText = typeof props.toggle?.save === "string"
    ? props.toggle.save
    : percent === undefined
    ? undefined
    : l.save.replace("{percent}", () => String(percent));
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
    }>${Badge({ label: saveText, variant: "success" })}</span>`;
  const toggle = props.toggle &&
    html`
      <div class="pricing__toggle" role="radiogroup"
        aria-label="${l.billingPeriod}">${option("monthly", props.toggle.monthly)}${option(
          "yearly",
          props.toggle.yearly,
        )}${props.toggle.note &&
          html`<span class="pricing__toggle-note">${props.toggle.note}</span>`}${save}</div>
    `;
  return html`
    <div${classAttrs(cx("pricing", `pricing--${props.columns ?? "3"}`), attrs)}>${toggle}<div
        class="pricing__plans">${props.plans.map((p) => plan(p, period, l, m, props.numberLabels))}</div></div>
  `;
}
