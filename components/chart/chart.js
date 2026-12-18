/* Chart: draws every [data-chart] with ApexCharts once the (deferred,
 * pinned — see chart.ts) engine is present; a silent no-op without it.
 * Colours come from the library's tokens: chart.css maps ApexCharts'
 * `--apx-*` design tokens onto ours, the engine reads them on every
 * render, and this script re-renders on a light/dark switch (the
 * `data-theme` attribute or the OS preference) so charts follow the page.
 * Idempotent per element (data-chart-initialized); re-runs after a
 * rAPId swap; destroys the instance when its element leaves the DOM. */
(() => {
  const SELECTOR = "[data-chart]";
  const live = new Set();
  const media = globalThis.matchMedia?.("(prefers-color-scheme: dark)");

  function mode() {
    const { theme, themeDefault } = document.documentElement.dataset;
    if (theme === "dark" || theme === "light") return theme;
    if (themeDefault === "dark" || themeDefault === "light") return themeDefault;
    return media?.matches ? "dark" : "light";
  }

  /* ---------------------------------------------------------- formats
   * Options cross from the server as JSON, which has no functions, so a
   * number format arrives as a spec (`data-chart-format`, see chart.ts
   * `ChartFormat`) and becomes an ApexCharts formatter here. */
  const CIRCULAR = new Set(["pie", "donut", "radialBar", "polarArea", "gauge"]);
  // Category axes whose ticks sit ON the points — tickAmount thins them.
  const THINNABLE = new Set(["line", "area", "rangeArea"]);

  function intlOptions(spec) {
    if (spec && typeof spec === "object") return spec.intl ?? { maximumFractionDigits: 2 };
    const [kind, arg] = String(spec).split(":");
    switch (kind) {
      case "integer":
        return { maximumFractionDigits: 0 };
      case "compact":
        return { notation: "compact", maximumFractionDigits: 1 };
      case "percent":
        return { style: "percent", maximumFractionDigits: 1 };
      case "currency":
        return { style: "currency", currency: arg || "USD" };
      case "unit":
        return { style: "unit", unit: arg, maximumFractionDigits: 2 };
      case "number":
        return { maximumFractionDigits: 2 };
      default:
        console.warn(`chart: unknown format "${spec}", using "number"`);
        return { maximumFractionDigits: 2 };
    }
  }

  /** A formatter for a spec: numbers formatted, anything else (a category
   * name on a horizontal bar's axis, a series name) passed through. */
  function formatter(spec) {
    const lang = document.documentElement.lang || undefined;
    let nf;
    try {
      nf = new Intl.NumberFormat(lang, intlOptions(spec));
    } catch (error) {
      console.warn(`chart: format ${JSON.stringify(spec)} is not valid (${error.message}), using "number"`);
      nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
    }
    const prefix = (spec && typeof spec === "object" && spec.prefix) || "";
    const suffix = (spec && typeof spec === "object" && spec.suffix) || "";
    return (value) =>
      typeof value === "number" && Number.isFinite(value) ? `${prefix}${nf.format(value)}${suffix}` : value;
  }

  const assign = (obj, path, value) => {
    let at = obj;
    for (const key of path.slice(0, -1)) at = at[key] = at[key] && typeof at[key] === "object" ? at[key] : {};
    at[path[path.length - 1]] = value;
  };
  const eachAxis = (config, key, fn) => {
    if (Array.isArray(config[key])) config[key].forEach(fn);
    else fn(config[key] = config[key] ?? {});
  };

  // Charts whose value axis is a plain linear scale of the series' numbers.
  const INTEGER_AXES = new Set(["line", "area", "bar", "scatter", "histogram"]);
  const BARS = new Set(["bar", "histogram"]);

  /** 1, 2, 5, 10, 20, 50… — the smallest at least `x`. */
  function niceStep(x) {
    if (!(x > 1)) return 1;
    const mag = Math.pow(10, Math.floor(Math.log10(x)));
    const r = x / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
  }

  /**
   * Whole-number ticks on the value axis: `decimalsInFloat: 0`, and — unless
   * the options set them — a whole `stepSize` with `min`/`max` on it: from
   * 0 for bars, and for a line or area whose values come near it (stacks
   * summed).
   */
  function integerScale(config, horizontal, type) {
    const key = horizontal ? "xaxis" : "yaxis";
    const axis = config[key];
    if (Array.isArray(axis) && axis.length > 1) {
      axis.forEach((a) => a.decimalsInFloat ??= 0);
      return;
    }
    const target = Array.isArray(axis) ? axis[0] ?? (axis[0] = {}) : (config[key] = axis ?? {});
    target.decimalsInFloat ??= 0;
    const columns = [];
    for (const series of Array.isArray(config.series) ? config.series : []) {
      (Array.isArray(series?.data) ? series.data : []).forEach((d, i) => {
        const v = typeof d === "number" ? d : Array.isArray(d) ? d[1] : d?.y;
        if (typeof v !== "number" || !Number.isFinite(v)) return;
        const col = columns[i] ??= [];
        col.push(v);
      });
    }
    const values = columns.flat();
    if (!values.length) return;
    let max = Math.max(...values);
    let min = Math.min(...values);
    if (config.chart?.stacked) {
      max = Math.max(0, ...columns.map((c) => c.reduce((n, v) => n + Math.max(0, v), 0)));
      min = Math.min(0, ...columns.map((c) => c.reduce((n, v) => n + Math.min(0, v), 0)));
    }
    if (target.min !== undefined || target.max !== undefined || target.stepSize !== undefined) return;
    if (target.tickAmount !== undefined) return;
    // Bars stand on 0; a line or area does too while its values are near
    // it (or below), and otherwise keeps its own range on whole steps.
    const zero = min <= 0 || BARS.has(type) || min < max - min;
    const lo = zero ? Math.floor(Math.min(0, min)) : Math.floor(min);
    const hi = Math.max(Math.ceil(max), lo + 1);
    const step = niceStep((hi - lo) / 5);
    target.min = Math.floor(lo / step) * step;
    target.max = Math.ceil(hi / step) * step;
    target.stepSize = step;
    target.tickAmount = Math.round((target.max - target.min) / step);
    target.forceNiceScale = false;
  }

  /* ----------------------------------------------------- legend names
   * Every legend toggle is named by its series: "Mobile — visible. Press
   * Enter or Space to toggle." The engine writes its own label on render
   * and on every toggle, and has been seen without the name; the kit
   * rewrites it to this form, and an observer keeps it so after the engine
   * writes it again. The wording is the chart's `data-label-legend-visible`
   * / `data-label-legend-hidden` (Chart({ text })), `{name}` the series;
   * the English here is for hand-written markup. */
  function nameLegend(el) {
    const visible = el.getAttribute("data-label-legend-visible") ||
      "{name} — visible. Press Enter or Space to toggle.";
    const gone = el.getAttribute("data-label-legend-hidden") || "{name} — hidden. Press Enter or Space to toggle.";
    el.querySelectorAll(".apexcharts-legend-series").forEach((item) => {
      const label = item.getAttribute("aria-label");
      if (label === null) return;
      const rel = Number(item.getAttribute("rel")) - 1;
      const names = el.chart?.w?.seriesData?.seriesNames ?? [];
      const name = (item.querySelector(".apexcharts-legend-text")?.textContent || names[rel] || "").trim();
      if (!name) return;
      const hidden = item.getAttribute("aria-pressed") === "true" ||
        item.getAttribute("data:collapsed") === "true";
      const text = (hidden ? gone : visible).replace("{name}", () => name);
      // Already ours (the observer hears its own write): nothing to do.
      if (label !== text) item.setAttribute("aria-label", text);
    });
  }

  function watchLegend(el) {
    nameLegend(el);
    if (el.legendObserver) return;
    el.legendObserver = new MutationObserver(() => nameLegend(el));
    el.legendObserver.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-label"],
    });
  }

  /** Formatters and readable-axis defaults, written into the config. */
  function format(el, config) {
    let spec = {};
    try {
      spec = JSON.parse(el.dataset.chartFormat || "{}");
    } catch {
      // A malformed attribute is the server's bug; draw with the defaults.
    }
    const type = config.chart?.type;
    const horizontal = !!config.plotOptions?.bar?.horizontal;
    // Values: the y axis (x on a horizontal bar). Always formatted, so a
    // float never prints as 12000.000001; an explicit spec also reaches
    // the tooltip and the data labels.
    const value = formatter(spec.value ?? "number");
    if (CIRCULAR.has(type)) {
      if (spec.value) {
        assign(config, ["tooltip", "y", "formatter"], value);
        assign(config, ["plotOptions", "pie", "donut", "labels", "value", "formatter"], (v) => value(Number(v)));
      }
    } else {
      if (horizontal) eachAxis(config, "xaxis", (axis) => assign(axis, ["labels", "formatter"], value));
      else eachAxis(config, "yaxis", (axis) => assign(axis, ["labels", "formatter"], value));
      if (spec.value) {
        assign(config, ["tooltip", "y", "formatter"], value);
        assign(config, ["dataLabels", "formatter"], value);
      }
    }
    if (spec.x && !CIRCULAR.has(type)) {
      const x = formatter(spec.x);
      if (horizontal) eachAxis(config, "yaxis", (axis) => assign(axis, ["labels", "formatter"], x));
      else assign(config, ["xaxis", "labels", "formatter"], x);
      assign(config, ["tooltip", "x", "formatter"], x);
    }
    // Counts: an "integer" value axis gets whole-number ticks — rounded
    // labels on fractional ticks put "1" on the gridline of 0.8 and a bar
    // seemed to start below zero.
    if (spec.value === "integer" && INTEGER_AXES.has(type)) integerScale(config, horizontal, type);
    // A long category axis on a line/area chart: level labels, thinned to
    // what fits the box, instead of a fan of -45° labels. Only when the
    // options did not set tickAmount themselves.
    const categories = config.xaxis?.categories;
    if (THINNABLE.has(type) && !horizontal && Array.isArray(categories) && config.xaxis.tickAmount === undefined) {
      const longest = categories.reduce((n, c) => Math.max(n, String(c).length), 1);
      const fits = Math.max(2, Math.floor((el.clientWidth || 600) / (longest * 7 + 24)));
      if (categories.length > fits) {
        config.xaxis.tickAmount = fits;
        config.xaxis.labels = { rotate: 0, hideOverlappingLabels: true, ...config.xaxis.labels };
      }
    }
    return config;
  }

  function themeOptions() {
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-family-base").trim();
    return {
      theme: { mode: mode(), tokens: true },
      chart: font ? { fontFamily: font, background: "transparent" } : { background: "transparent" },
    };
  }

  function init(el) {
    if (el.dataset.chartInitialized) return;
    if (typeof globalThis.ApexCharts === "undefined") return;
    let config;
    try {
      config = format(el, JSON.parse(el.dataset.chart || "{}"));
    } catch (error) {
      // One bad config must not stop the charts after it.
      console.error("@tundralibs/ui: a chart's data-chart is not valid JSON", el, error);
      el.dataset.chartInitialized = "error";
      return;
    }
    const theme = themeOptions();
    const options = {
      ...config,
      theme: { ...theme.theme, ...(config.theme || {}) },
      chart: { ...theme.chart, ...(config.chart || {}) },
    };
    const chart = new globalThis.ApexCharts(el, options);
    el.dataset.chartInitialized = "true";
    el.chart = chart;
    live.add(el);
    Promise.resolve(chart.render()).then(() => watchLegend(el), () => {});
  }

  function destroy(el) {
    if (!el.chart) return;
    el.legendObserver?.disconnect();
    delete el.legendObserver;
    el.chart.destroy();
    delete el.chart;
    delete el.dataset.chartInitialized;
    live.delete(el);
  }

  function retheme() {
    for (const el of live) {
      if (!el.isConnected) {
        destroy(el);
        continue;
      }
      el.chart.refreshTokens?.();
      el.chart.updateOptions(themeOptions(), false, true);
    }
  }

  const initAll = () => document.querySelectorAll(SELECTOR).forEach(init);
  // Not through uiInit: a chart that leaves the document is destroyed and
  // one that comes back (moved) is drawn again, which a once-per-element
  // setup would not do; the observer below sees both.
  globalThis.uiInit.ready(initAll);
  // The engine is a `defer`red script that runs after this bundle but
  // before `load` — try again then. init is idempotent. If it is still not
  // there (a CSP, offline, a blocked CDN), show each chart's data table.
  addEventListener("load", () => {
    initAll();
    if (typeof globalThis.ApexCharts !== "undefined") return;
    document.querySelectorAll(SELECTOR).forEach((el) => {
      if (el.querySelector(".chart__data")) el.classList.add("chart--fallback");
    });
  });

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches?.(SELECTOR)) init(node);
        node.querySelectorAll?.(SELECTOR).forEach(init);
      }
      for (const node of mutation.removedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches?.(SELECTOR)) destroy(node);
        node.querySelectorAll?.(SELECTOR).forEach(destroy);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  new MutationObserver(retheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-theme-default"],
  });
  media?.addEventListener?.("change", retheme);
})();
