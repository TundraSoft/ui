/*
 * Card numbers, written once (`uiCard`): the brand a number's prefix
 * names, the grouping (4-4-4-4, then fours up to 19 digits; Amex 4-6-5,
 * 15 digits) and the Luhn checksum. `Input({ mask: "card" })` (input.js)
 * and `CardFields` (card-fields.js) both format through it, so a typed
 * card number reads the same in either.
 */
(() => {
  // id and prefix; the first match wins (Amex before Diners and JCB).
  const BRANDS = [
    ["amex", /^3[47]/],
    ["visa", /^4/],
    ["mastercard", /^(5[1-5]|2[2-7])/],
    ["discover", /^6(011|5)/],
    ["diners", /^3(0[0-5]|[68])/],
    ["jcb", /^35/],
  ];

  /** The brand id of a digit string ("amex", "visa", …), or "" when the prefix names none. */
  const brand = (digits) => BRANDS.find(([, re]) => re.test(digits))?.[0] ?? "";

  /** The digits grouped as the card prints them, cut to the brand's length. */
  function group(digits) {
    const d = String(digits).replace(/\D/g, "");
    if (brand(d) === "amex") return [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(" ");
    return d.slice(0, 19).match(/.{1,4}/g)?.join(" ") ?? "";
  }

  /** The Luhn checksum: catches a mistyped digit, says nothing about whether the card exists. */
  function luhn(digits) {
    let sum = 0;
    let double = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = Number(digits[i]);
      if (double) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      double = !double;
    }
    return sum % 10 === 0;
  }

  globalThis.uiCard = { brand, group, luhn };
})();
