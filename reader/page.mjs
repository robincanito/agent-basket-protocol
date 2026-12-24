// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
// Checks a page for assistants against section 4 of the spec. It reads the HTML as it is served, without JavaScript.
import { readLink, readMessage, resolveOrder } from "./abp.mjs";

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function textLines(html) {
  return html
    .replace(/<!--[\s\S]*?-->|<(script|style|head)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?(?:p|li|ul|ol|h[1-6]|div|section|article|tr|dt|dd|dl|br|pre|main|header|footer|body|details|summary)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, name) =>
      dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name.toLowerCase()] ?? all)
    .split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** Products and choices as listed: "Name code · price", with each choice below its product. */
export function readList(lines) {
  const products = [];
  let group = null;
  for (const line of lines) {
    const entry = /^(.+?) ([0-9a-f]{8}|[0-9a-f]{6})(?: · (.+))?$/.exec(line);
    if (!entry) {
      if (products.length && /·|:/.test(line)) group = { name: line, units: /por unidades|by units/i.test(line), choices: [] };
      continue;
    }
    const [, name, code, price] = entry;
    if (code.length === 8) {
      products.push({ code, name, price: null, listed: price || "", groups: [] });
      group = null;
    } else if (products.length) {
      const product = products.at(-1);
      group ??= { name: "", units: false, choices: [] };
      if (!product.groups.includes(group)) product.groups.push(group);
      group.choices.push({ code, name, price: null, listed: price || "" });
    }
  }
  return { products };
}

/** Returns { catalog, number, errors, warnings }. An error breaks a MUST; a warning, a SHOULD. */
export function checkPage(html) {
  const lines = textLines(html);
  const text = lines.join("\n");
  const catalog = readList(lines);
  const errors = [];
  const warnings = [];
  const links = [...text.matchAll(/https:\/\/wa\.me\/[0-9]{6,15}\?text=\S*/g)].map((m) => m[0]);
  const numbers = new Set(links.map((l) => readLink(l)?.number).filter(Boolean));
  const number = numbers.size === 1 ? [...numbers][0] : null;
  if (!links.length) errors.push("The page has no wa.me link to start from.");
  else if (!number) errors.push("The links on the page do not share one number.");
  else if (!lines.some((l) => !l.includes("wa.me/" + number) && l.replace(/[\s().-]/g, "").includes(number))) errors.push("The number is only inside the links: it has to be written too.");
  if (!catalog.products.length) errors.push("No products with an 8-digit code in the HTML.");
  const codes = new Set();
  for (const product of catalog.products) {
    if (codes.has(product.code)) errors.push(`Repeated product code: ${product.code}.`);
    codes.add(product.code);
    if (!product.listed) errors.push(`No price next to the code: ${product.name}.`);
    const choices = product.groups.flatMap((g) => g.choices);
    if (new Set(choices.map((c) => c.code)).size !== choices.length) errors.push(`Repeated choice code in ${product.name}.`);
    for (const { name } of [product, ...choices]) {
      if (/[,&#+%?]/.test(name)) errors.push(`The name has a comma or a sign that breaks a link: ${name}.`);
      if (name.split(" ").some((w) => /^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(w))) errors.push(`A word in the name looks like a code: ${name}.`);
    }
  }
  for (const link of links) if (!readLink(link)) errors.push(`A link on the page cannot be decoded: ${link.slice(0, 80)}…`);
  const examples = links.map(readLink).filter((l) => l && l.message.trim() !== "ABP");
  if (links.length && !examples.length) errors.push("There is no complete example link.");
  for (const { message } of examples) {
    const { errors: found } = resolveOrder(readMessage(message), catalog);
    for (const e of found) errors.push(`The example link does not work: ${e.code}${e.ref ? " " + e.ref : ""}.`);
  }
  if (!/\b20[0-9]{2}\b/.test(text)) warnings.push("The page does not say when the list was generated.");
  return { catalog, number, errors, warnings };
}
