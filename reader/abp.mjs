// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
// ABP 1.0 reference reader. No dependencies. It follows spec/spec-1.0.en.md.
// Names in the message are for people: nothing here uses them to decide.

const LABELS = { entrega: "mode", pago: "payment", nombre: "name", direccion: "address", nota: "note" };
const VALUES = { mode: ["retiro", "envio"], payment: ["efectivo", "transferencia", "link"] };
export const LIMITS = { lines: 30, characters: 1500 };

const fold = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isQuantity = (text) => /^[1-9][0-9]{0,2}$/.test(text);
const hasCode = (text) => text.split(/\s+/).some((word) => /^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(word));
const BULLET = /^[-•*]\s+/;
const AMOUNT = /^([+-]?[0-9]+)\s*[x×](?:\s+|$)/i;

/** "2 x Name 7c19e0a4": the code is the last word, and no other word may look like one. */
function item(text, width) {
  const amount = AMOUNT.exec(text);
  const words = (amount ? text.slice(amount[0].length) : text).trim().split(/\s+/);
  const code = words.pop().toLowerCase();
  if (!new RegExp(`^[0-9a-f]{${width}}$`).test(code) || hasCode(words.join(" "))) return null;
  if (amount && !isQuantity(amount[1])) return null;
  return { code, name: words.join(" "), quantity: amount ? Number(amount[1]) : null };
}

function productLine(text) {
  const [first, ...rest] = text.replace(BULLET, "").replace(/\s*\.$/, "").split(",").map((part) => part.trim());
  const product = item(first, 8);
  if (!product || product.quantity === null) return null;
  const choices = rest.map((part) => item(part, 6));
  if (choices.includes(null) || new Set(choices.map((c) => c.code)).size !== choices.length) return null;
  return { ...product, choices: choices.map(({ code, name, quantity }) => ({ code, name, units: quantity })) };
}

/**
 * Reads the text of a message. All or nothing: with any error there are no products.
 * `errors` void the order. `issues` are details the business has to ask for again.
 */
export function readMessage(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").trim().split("\n").map((line) => line.trim());
  const result = { products: [], details: {}, errors: [], issues: [] };
  if (!/^ABP\s/.test(lines[0])) return { ...result, errors: [{ code: "not_abp", line: 1 }] };
  lines[0] = lines[0].slice(3).trim();
  const seen = new Set();
  let count = 0;
  let characters = 4;
  lines.forEach((line, index) => {
    const at = { line: index + 1 };
    if (!line) return;
    if (index === 0 || AMOUNT.test(line.replace(BULLET, ""))) {
      count += 1;
      characters += line.length + (count > 1 ? 1 : 0);
      const product = productLine(line);
      if (product) result.products.push(product);
      else result.errors.push({ code: "unreadable_product", ...at });
      return;
    }
    const [, label, value] = /^([^:]*):\s*(.*)$/.exec(line) || [];
    const field = label === undefined ? undefined : LABELS[fold(label.trim())];
    if (!field) {
      // A code outside a product line may be a product that lost its quantity.
      if (hasCode(line.replace(/[.,;]/g, " "))) result.errors.push({ code: "unreadable_product", ...at });
      else result.issues.push({ code: "unknown_line", ...at });
      return;
    }
    if (seen.has(field)) {
      delete result.details[field];
      result.issues.push({ code: "repeated_detail", field, ...at });
      return;
    }
    seen.add(field);
    if (!value) return;
    const known = VALUES[field];
    if (known && !known.includes(fold(value))) result.issues.push({ code: "unknown_value", field, ...at });
    else if (field === "note" && /https?:\/\/|www\./i.test(value)) result.issues.push({ code: "link_in_note", field, ...at });
    else result.details[field] = known ? fold(value) : value;
  });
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
 * catalog: { products: [{ code, name, price, available, groups: [{ name, units, min, max, choices: [{ code, name, price, available }] }] }] }
 * Call it when the message arrives and again when the person confirms.
 */
export function resolveOrder(message, catalog) {
  if (message.errors.length) return { lines: [], total: null, errors: message.errors };
  const errors = [];
  const lines = message.products.map((wanted, index) => {
    const fail = (code, extra) => { errors.push({ code, product: index + 1, ...extra }); return null; };
    const product = catalog.products.find((p) => p.code === wanted.code);
    if (!product) return fail("unknown_product", { ref: wanted.code });
    if (product.available === false) return fail("unavailable", { ref: product.code });
    const groups = product.groups || [];
    let price = product.price ?? null;
    const chosen = [];
    const taken = new Map();
    for (const { code, units } of wanted.choices) {
      const group = groups.find((g) => g.choices.some((c) => c.code === code));
      if (!group) return fail("choice_of_another_product", { ref: code });
      const choice = group.choices.find((c) => c.code === code);
      if (choice.available === false) return fail("unavailable", { ref: code });
      if (Boolean(group.units) !== (units !== null)) return fail(group.units ? "units_missing" : "units_not_allowed", { ref: code });
      taken.set(group, (taken.get(group) || 0) + (units ?? 1));
      if (price !== null) price += (choice.price ?? 0) * (units ?? 1);
      chosen.push({ code, name: choice.name, units });
    }
    for (const group of groups) {
      const amount = taken.get(group) || 0;
      if (amount < (group.min ?? 0) || amount > (group.max ?? Infinity)) return fail("wrong_number_of_choices", { group: group.name });
    }
    return { code: product.code, name: product.name, quantity: wanted.quantity, choices: chosen, price: price === null ? null : price * wanted.quantity };
  });
  if (errors.length) return { lines: [], total: null, errors };
  return { lines, total: lines.some((l) => l.price === null) ? null : lines.reduce((sum, l) => sum + l.price, 0), errors };
}
