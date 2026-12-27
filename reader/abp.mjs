// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
// ABP reference reader. No dependencies. It reads 1.1 and 1.0 messages.
// The code decides the product. In 1.1 the name can only veto it: it never chooses another one.

const LABELS = { total: "total", entrega: "mode", pago: "payment", nombre: "name", direccion: "address", nota: "note" };
const VALUES = { mode: ["retiro", "envio"], payment: ["efectivo", "transferencia", "link"] };
export const LIMITS = { lines: 30, characters: 1500 };

/** The letters of a 1.1 code: 19 consonants, so a code never spells a word. Their position is their value, from 0 to 18. */
export const LETTERS = "BCDFGHJKLMNPRSTVWXZ";
const checksum = (code) => [...code].reduce((sum, letter, i) => sum + (i + 1) * LETTERS.indexOf(letter), 0) % 19;
/** True when the last letter agrees with the others. One changed letter, or two neighbours swapped, always fails. */
export const isSound = (code) => new RegExp(`^[${LETTERS}]{4,8}$`).test(code) && checksum(code) === 0;

/** A new random code that is not in `taken`. Keep every code ever used there: codes are never given to something else. */
export function newCode(taken = new Set()) {
  for (let tries = 0; ; tries += 1) {
    const length = Math.min(8, 4 + Math.floor(tries / 20));
    let body = "";
    while (body.length < length - 1) {
      const [byte] = crypto.getRandomValues(new Uint8Array(1));
      if (byte < 247) body += LETTERS[byte % 19];
    }
    const code = body + [...LETTERS].find((letter) => checksum(body + letter) === 0);
    if (!taken.has(code)) return code;
  }
}

/** How names are compared: letters and digits of any script, without accents, case, signs or spaces. "½" is "1/2". */
export const plain = (name) => fold(String(name)).replace(/[^\p{L}\p{N}]+/gu, "");
const sameName = (a, b) => plain(a) !== "" && plain(a) === plain(b);

/** "$ 63.000", "63000" or "63.000,50" as "63000" or "63000.50". Null when it is not an amount. */
export function amount(text) {
  const digits = /^[^\d-]*(\d[\d.,]*)\D*$/.exec(String(text).trim())?.[1].replace(/[.,]$/, "");
  const parts = digits && /^(\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+)(?:[.,](\d{1,2}))?$/.exec(digits);
  return parts ? parts[1].replace(/[.,]/g, "") + (parts[2] ? "." + parts[2].padEnd(2, "0") : "") : null;
}

const fold = (text) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isQuantity = (text) => /^[1-9][0-9]{0,2}$/.test(text);
const hasCode = (text) => /\[\s*[a-z]{3,12}\s*\]/i.test(text) || text.split(/\s+/).some((word) => /^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(word));
const BULLET = /^[-•*]\s+/;
const AMOUNT = /^([+-]?[0-9]+)\s*[x×](?:\s+|$)/i;

/** 1.1, "2 x Name [DFXM], Name [LXNC]": each part ends in its brackets, so a name can have commas. */
function bracketLine(text) {
  const parts = [];
  const part = /\s*(?:([+-]?[0-9]+)\s*[x×]\s+)?([^[\]]*?)\s*\[\s*([a-z]{3,12})\s*\]\s*(?:,|$)/iy;
  while (part.lastIndex < text.length) {
    const found = part.exec(text);
    if (!found || !plain(found[2]) || (found[1] && !isQuantity(found[1]))) return null;
    parts.push({ code: found[3].toUpperCase(), name: found[2], quantity: found[1] ? Number(found[1]) : null });
  }
  const [product, ...choices] = parts;
  if (!product || product.quantity === null || new Set(choices.map((c) => c.code)).size !== choices.length) return null;
  return { ...product, choices: choices.map(({ code, name, quantity }) => ({ code, name, units: quantity })), named: true };
}

/** 1.0, "2 x Name 7c19e0a4": the code is the last word, and no other word may look like one. */
function item(text, width) {
  const amount = AMOUNT.exec(text);
  const words = (amount ? text.slice(amount[0].length) : text).trim().split(/\s+/);
  const code = words.pop().toLowerCase();
  if (!new RegExp(`^[0-9a-f]{${width}}$`).test(code) || hasCode(words.join(" "))) return null;
  if (amount && !isQuantity(amount[1])) return null;
  return { code, name: words.join(" "), quantity: amount ? Number(amount[1]) : null };
}

function productLine(line) {
  const text = line.replace(BULLET, "").replace(/\s*\.$/, "");
  if (/[[\]]/.test(text)) return bracketLine(text);
  const [first, ...rest] = text.split(",").map((part) => part.trim());
  const product = item(first, 8);
  if (!product || product.quantity === null) return null;
  const choices = rest.map((part) => item(part, 6));
  if (choices.includes(null) || new Set(choices.map((c) => c.code)).size !== choices.length) return null;
  return { ...product, choices: choices.map(({ code, name, quantity }) => ({ code, name, units: quantity })) };
}

// The basket opens with ABP and closes with /ABP. In the middle of a message, ABP counts only before a quantity.
const FIRST = /^\s*ABP(?=\s)/i;
const OPEN = /(?<![\p{L}\p{N}/])ABP(?=\s+(?:[-•*]\s+)?[+-]?[0-9]+\s*[x×])/iu;
// A closing mark stuck to the last code also counts.
const CLOSE = /(?:(?<!\S)|(?<=\]|\b(?:[0-9a-f]{6}|[0-9a-f]{8})))\/ABP(?![\p{L}\p{N}])\.?/iu;

/** Splits a message in what comes before the basket, the basket and what comes after it. */
function frame(text) {
  const open = FIRST.exec(text) || OPEN.exec(text);
  if (!open) return null;
  const start = open.index + open[0].length;
  const body = text.slice(start);
  const close = CLOSE.exec(body);
  return {
    before: text.slice(0, start - 3),
    basket: close ? body.slice(0, close.index) : body,
    after: close ? body.slice(close.index + close[0].length) : "",
    closed: Boolean(close),
  };
}

/**
 * Reads the text of a message. The basket is all or nothing: with any error there are no products.
 * `errors` void the order. `issues` are details the business has to ask for again.
 * What is outside the basket never voids it: `outside` has the text that was not used.
 * `payments`: other values of `Pago:` that the page of the business publishes, in lower case and without accents.
 */
export function readMessage(text, { payments = [] } = {}) {
  const result = { products: [], details: {}, errors: [], issues: [], outside: [] };
  const parts = frame(String(text).replace(/\r\n?/g, "\n"));
  if (!parts) return { ...result, errors: [{ code: "not_abp", line: 1 }] };
  const seen = new Set();
  let count = 0;
  let characters = 4;
  let number = 1;

  const detail = (line, at) => {
    const [, label, value] = /^([^:]*):\s*(.*)$/.exec(line) || [];
    const field = label === undefined ? undefined : LABELS[fold(label.trim())];
    if (!field) return false;
    if (field === "total") {
      // It only helps to notice a mistake. A total that cannot be read, or two of them, count as none.
      const stated = seen.has(field) ? null : amount(value);
      seen.add(field);
      if (stated === null) delete result.details.total;
      else result.details.total = stated;
      return true;
    }
    if (seen.has(field)) {
      delete result.details[field];
      result.issues.push({ code: "repeated_detail", field, ...at });
      return true;
    }
    seen.add(field);
    if (!value) return true;
    const known = VALUES[field];
    if (known && !known.includes(fold(value)) && !(field === "payment" && payments.includes(fold(value)))) result.issues.push({ code: "unknown_value", field, ...at });
    else if (field === "note" && /https?:\/\/|www\./i.test(value)) result.issues.push({ code: "link_in_note", field, ...at });
    else result.details[field] = known ? fold(value) : value;
    return true;
  };
  const looksLikeProduct = (line) => AMOUNT.test(line.replace(BULLET, "")) || hasCode(line.replace(/[.,;]/g, " "));
  const each = (part, read) => {
    part.split("\n").forEach((raw, index) => {
      if (index) number += 1;
      const line = raw.trim();
      if (line) read(line, { line: number });
    });
  };
  const outside = (line, at) => {
    if (detail(line, at)) return;
    result.outside.push(line);
    if (looksLikeProduct(line)) result.issues.push({ code: "product_outside", ...at });
  };

  each(parts.before, outside);
  let first = true;
  each(parts.basket, (line, at) => {
    if (first || AMOUNT.test(line.replace(BULLET, ""))) {
      first = false;
      count += 1;
      characters += line.length + (count > 1 ? 1 : 0);
      const product = productLine(line);
      if (product) result.products.push(product);
      else result.errors.push({ code: "unreadable_product", ...at });
    } else if (!detail(line, at)) {
      // A code outside a product line may be a product that lost its quantity.
      if (looksLikeProduct(line)) result.errors.push({ code: "unreadable_product", ...at });
      else result.issues.push({ code: "unknown_line", ...at });
    }
  });
  each(parts.after, outside);
  if (!count) result.errors.push({ code: "unreadable_product", line: 1 });
  if (OPEN.test(parts.after)) result.errors.push({ code: "two_baskets" });
  if (count > LIMITS.lines) result.errors.push({ code: "too_many_lines" });
  if (characters > LIMITS.characters) result.errors.push({ code: "too_long" });
  if (result.errors.length) result.products = [];
  return result;
}

/** The message inside a wa.me link, and the number it goes to. Null when it is not one. */
export function readLink(link) {
  const match = /^https:\/\/wa\.me\/([0-9]{6,15})\?text=([^&#\s]*)$/.exec(String(link).trim());
  if (!match) return null;
  try {
    return { number: match[1], message: decodeURIComponent(match[2].replace(/\+/g, "%20")) };
  } catch {
    return null;
  }
}

/**
 * Resolves a message against the current catalog of the business. Prices are integers in minor units.
 * catalog: { decimals = 2, products: [{ code, name, price, available, groups: [{ name, units, min, max, choices: [{ code, name, price, available, max }] }] }] }
 * `errors` void the order. `issues` have to be fixed before the person can confirm. `notices` only warn.
 * Call it when the message arrives and again when the person confirms.
 */
export function resolveOrder(message, catalog) {
  const nothing = (errors) => ({ lines: [], total: null, errors, issues: [], notices: [] });
  if (message.errors.length) return nothing(message.errors);
  const errors = [];
  const issues = [];
  const notices = [];
  const lines = message.products.map((wanted, index) => {
    const at = { product: index + 1 };
    const fail = (code, extra) => { errors.push({ code, ...at, ...extra }); return null; };
    // `miscopied`: the check letter says the code was altered on the way, not that the product is gone.
    const ref = (code) => (wanted.named && !isSound(code) ? { ref: code, miscopied: true } : { ref: code });
    const renamed = (part, current) => wanted.named && !sameName(part.name, current.name);
    const product = catalog.products.find((p) => p.code === wanted.code);
    if (!product) return fail("unknown_product", ref(wanted.code));
    if (renamed(wanted, product)) return fail("name_mismatch", { ref: product.code, written: wanted.name });
    if (product.available === false) issues.push({ code: "unavailable", ...at, ref: product.code });
    const groups = product.groups || [];
    let price = product.price ?? null;
    const chosen = [];
    const taken = new Map();
    for (const part of wanted.choices) {
      const { code } = part;
      const group = groups.find((g) => g.choices.some((c) => c.code === code));
      if (!group) return fail("choice_of_another_product", ref(code));
      const choice = group.choices.find((c) => c.code === code);
      if (renamed(part, choice)) return fail("name_mismatch", { ref: code, written: part.name });
      if (choice.available === false) issues.push({ code: "unavailable", ...at, ref: code });
      // In 1.1 a missing quantity is 1, and "1 x" before a choice that does not go by units says nothing new.
      const units = !wanted.named ? part.units : group.units ? part.units ?? 1 : part.units === 1 ? null : part.units;
      if (Boolean(group.units) !== (units !== null)) return fail(group.units ? "units_missing" : "units_not_allowed", { ref: code });
      if ((units ?? 1) > (choice.max ?? Infinity)) issues.push({ code: "too_many_of_a_choice", ...at, group: group.name, ref: code, limit: choice.max, came: units });
      taken.set(group, (taken.get(group) || 0) + (units ?? 1));
      if (price !== null) price = choice.price === null ? null : price + (choice.price ?? 0) * (units ?? 1);
      chosen.push({ code, name: choice.name, units });
    }
    for (const group of groups) {
      const came = taken.get(group) || 0;
      const min = group.min ?? 0;
      const max = group.max ?? Infinity;
      if (came < min || came > max) issues.push({ code: came > max ? "too_many_choices" : "too_few_choices", ...at, group: group.name, limit: came > max ? max : min, came });
    }
    return { code: product.code, name: product.name, quantity: wanted.quantity, choices: chosen, price: price === null ? null : price * wanted.quantity };
  });
  if (errors.length) return nothing(errors);
  const total = lines.some((l) => l.price === null) ? null : lines.reduce((sum, l) => sum + l.price, 0);
  const stated = message.details.total === undefined ? null : Math.round(Number(message.details.total) * 10 ** (catalog.decimals ?? 2));
  if (stated !== null && total !== null && stated !== total) notices.push({ code: "total_differs", stated, total });
  return { lines, total, errors, issues, notices };
}
