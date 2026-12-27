// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
// Checks a page for assistants against section 4 of the spec. It reads the HTML as it is served, without JavaScript.
import { LETTERS, amount, isSound, readLink, readMessage, resolveOrder } from "./abp.mjs";

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** With `marks`, a list item starts with "• " and a heading with "# ". */
export function textLines(html, marks = false) {
  return (marks ? html.replace(/<li\b[^>]*>/gi, "$&• ").replace(/<h[1-6]\b[^>]*>/gi, "$&# ") : html)
    .replace(/<!--[\s\S]*?-->|<(script|style|head)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?(?:p|li|ul|ol|h[1-6]|div|section|article|tr|dt|dd|dl|br|pre|main|header|footer|body|details|summary)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, name) =>
      dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name.toLowerCase()] ?? all)
    .split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

// An amount next to a code, in minor units. A choice adds to the price only with a "+"; anything else is unknown.
const cents = (listed) => (amount(listed) === null || !/^[+\s]*[^\d\s]{0,4}\s*[\d.,]+$/.test(listed) ? null : Math.round(Number(amount(listed)) * 100));
const extra = (listed) => (!listed ? 0 : /^\s*\+/.test(listed) ? cents(listed) : null);
const ENTRY = new RegExp(`^(.+?) (?:\\[([${LETTERS}]{4,8})\\]|([0-9a-f]{8}|[0-9a-f]{6}))(?: · (.+))?$`);

/**
 * Products and choices as listed: "Name [CODE] · price", with each choice below its product.
 * In 1.1 all codes look alike: a choice is a list item below a rule such as "Cover: pick 1".
 */
export function readList(lines) {
  const products = [];
  let group = null;
  let example = -1; // Last line of an example message shown as text: those are not products of the list.
  for (const [index, marked] of lines.entries()) {
    const line = marked.replace(/^[•#] /, "");
    if (/^ABP(\s|$)/.test(line)) example = lines.findIndex((l, i) => i > index && /^\/ABP\b/.test(l));
    if (index <= example) continue;
    const entry = ENTRY.exec(line);
    if (marked.startsWith("# ")) group = null;
    if (!entry) {
      if (products.length && !marked.startsWith("# ") && /·|:/.test(line)) group = { name: line, units: /por unidades|by units/i.test(line), choices: [] };
      continue;
    }
    const [, name, letters, hex, listed = ""] = entry;
    const code = letters || hex;
    if (letters ? !(group && marked.startsWith("• ")) : hex.length === 8) {
      products.push({ code, name, price: cents(listed), listed, groups: [] });
      group = null;
    } else if (products.length) {
      const product = products.at(-1);
      group ??= { name: "", units: false, choices: [] };
      if (!product.groups.includes(group)) product.groups.push(group);
      group.choices.push({ code, name, price: extra(listed), listed });
    }
  }
  return { products };
}

/** Returns { catalog, number, errors, warnings }. An error breaks a MUST; a warning, a SHOULD. */
export function checkPage(html) {
  const lines = textLines(html);
  const text = lines.join("\n");
  const catalog = readList(textLines(html, true));
  const errors = [];
  const warnings = [];
  const links = [...text.matchAll(/https:\/\/wa\.me\/[0-9]{6,15}\?text=\S*/g)].map((m) => m[0]);
  const numbers = new Set(links.map((l) => readLink(l)?.number).filter(Boolean));
  const number = numbers.size === 1 ? [...numbers][0] : null;
  if (!links.length) errors.push("The page has no wa.me link to start from.");
  else if (!number) errors.push("The links on the page do not share one number.");
  else if (!lines.some((l) => !l.includes("wa.me/" + number) && l.replace(/[\s().-]/g, "").includes(number))) errors.push("The number is only inside the links: it has to be written too.");
  if (!catalog.products.length) errors.push("No products with a code in the HTML.");
  const codes = new Set();
  for (const product of catalog.products) {
    if (codes.has(product.code)) errors.push(`Repeated product code: ${product.code}.`);
    codes.add(product.code);
    if (!product.listed) errors.push(`No price next to the code: ${product.name}.`);
    const choices = product.groups.flatMap((g) => g.choices);
    if (new Set(choices.map((c) => c.code)).size !== choices.length) errors.push(`Repeated choice code in ${product.name}.`);
    for (const { name, code } of [product, ...choices]) {
      const letters = /^[A-Z]/.test(code);
      if (letters && !isSound(code)) warnings.push(`The check letter of a code does not match: ${name} [${code}].`);
      if (/^[+-]?\d+\s*[x×](\s|$)/i.test(name)) errors.push(`The name is or starts like a quantity: ${name}.`);
      if (letters ? /[[\]&#+%?]/.test(name) : /[,&#+%?]/.test(name)) errors.push(`The name has a sign that breaks the message or the link: ${name}.`);
      if (!letters && name.split(" ").some((w) => /^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(w))) errors.push(`A word in the name looks like a code: ${name}.`);
    }
  }
  const all = catalog.products.flatMap((p) => [p, ...p.groups.flatMap((g) => g.choices)]);
  if (new Set(all.map((x) => /^[A-Z]/.test(x.code))).size > 1) errors.push(`The page mixes 1.0 and 1.1 codes: ${all.filter((x) => !/^[A-Z]/.test(x.code)).map((x) => `${x.name} ${x.code}`).join(", ")}.`);
  for (const link of links) if (!readLink(link)) errors.push(`A link on the page cannot be decoded: ${link.slice(0, 80)}…`);
  const examples = links.map(readLink).filter((l) => l && l.message.trim() !== "ABP");
  if (links.length && !examples.length) errors.push("There is no complete example link.");
  for (const { message } of examples) {
    const { errors: found, notices } = resolveOrder(readMessage(message), catalog);
    for (const e of [...found, ...notices]) errors.push(`The example link does not work: ${e.code}${e.ref ? " " + e.ref : ""}.`);
  }
  if (!/\b20[0-9]{2}\b/.test(text)) warnings.push("The page does not say when the list was generated.");
  return { catalog, number, errors, warnings };
}
