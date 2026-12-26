#!/usr/bin/env node
// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
// node reader/cli.mjs page <file or URL>
// node reader/cli.mjs message <file, or - for standard input> [--page <file or URL>]
// node reader/cli.mjs codes <how many>
import { readFileSync } from "node:fs";
import { newCode, readLink, readMessage, resolveOrder } from "./abp.mjs";
import { checkPage } from "./page.mjs";

const load = async (source) => {
  if (!/^https?:\/\//.test(source)) return readFileSync(source === "-" ? 0 : source, "utf8");
  const response = await fetch(source);
  if (!response.ok) throw new Error(`${source} answered ${response.status}`);
  return response.text();
};
const [command, source, flag, page] = process.argv.slice(2);
if (command === "page" && source) {
  const { catalog, errors, warnings } = checkPage(await load(source));
  errors.forEach((e) => console.log("ERROR   " + e));
  warnings.forEach((w) => console.log("WARNING " + w));
  console.log(`${catalog.products.length} products, ${errors.length} errors, ${warnings.length} warnings`);
  process.exitCode = errors.length ? 1 : 0;
} else if (command === "message" && source) {
  const text = await load(source);
  const link = readLink(text);
  const message = readMessage(link ? link.message : text);
  const checked = flag === "--page" && page ? checkPage(await load(page)) : null;
  const order = checked ? resolveOrder(message, checked.catalog) : message;
  const errors = [...order.errors, ...(checked && link && link.number !== checked.number ? [{ code: "wrong_number" }] : [])];
  console.log(JSON.stringify({ products: errors.length ? [] : order.lines || message.products, details: message.details, issues: [...message.issues, ...(checked ? order.issues : [])], notices: order.notices || [], errors }, null, 2));
  process.exitCode = errors.length ? 1 : 0;
} else if (command === "codes" && /^[1-9][0-9]{0,3}$/.test(source)) {
  const taken = new Set();
  while (taken.size < Number(source)) taken.add(newCode(taken));
  console.log([...taken].join("\n"));
} else {
  console.log("Usage:\n  node reader/cli.mjs page <file or URL>\n  node reader/cli.mjs message <file or -> [--page <file or URL>]\n  node reader/cli.mjs codes <how many>");
  process.exitCode = 2;
}
