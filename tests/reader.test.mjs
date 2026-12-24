// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readLink, readMessage, resolveOrder } from "../reader/abp.mjs";
import { checkPage } from "../reader/page.mjs";

const file = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const short = (p) => [p.quantity, p.code, ...p.choices.map((c) => (c.units ? c.units + "*" : "") + c.code)].join(" ");
const codes = (list) => list.map((x) => x.code);

for (const c of JSON.parse(file("tests/messages.json"))) {
  test("message: " + c.name, () => {
    const read = readMessage(c.text);
    assert.deepEqual(read.products.map(short), c.products || []);
    assert.deepEqual(read.details, c.details || {});
    assert.deepEqual(codes(read.errors), c.errors || []);
    assert.deepEqual(codes(read.issues), c.issues || []);
  });
}

test("limits: 30 lines and 1,500 characters", () => {
  const lines = (n, name = "A") => "ABP " + Array(n).fill(`1 x ${name} 3da85f16`).join("\n");
  assert.equal(readMessage(lines(30)).products.length, 30);
  assert.deepEqual(codes(readMessage(lines(31)).errors), ["too_many_lines"]);
  const exact = "ABP 1 x " + "A".repeat(1500 - 17) + " 3da85f16";
  assert.equal(exact.length, 1500);
  assert.deepEqual(readMessage(exact).errors, []);
  assert.deepEqual(codes(readMessage(exact.replace(" A", " AA")).errors), ["too_long"]);
});

const catalog = { products: [
  { code: "7c19e0a4", name: "Cuaderno rayado", price: 450000, groups: [{ name: "Tapa", min: 1, max: 1, choices: [{ code: "5b20d1", name: "Tapa dura", price: 80000 }, { code: "e6071c", name: "Tapa blanda", price: 0 }] }] },
  { code: "91f3d2b8", name: "Caja de lápices", price: 600000, groups: [{ name: "Colores", units: true, min: 12, max: 12, choices: [{ code: "c40a17", name: "Rojo" }, { code: "0e8d52", name: "Azul" }] }] },
  { code: "3da85f16", name: "Anotador", price: 210000, available: false },
] };
const order = (text) => resolveOrder(readMessage("ABP " + text), catalog);

test("names and prices come from the catalog, never from the message", () => {
  const { lines, total, errors } = order("2 x Otra cosa 7c19e0a4, Regalo 5b20d1\n1 x Caja 91f3d2b8, 6 x Rojo c40a17, 6 x Azul 0e8d52");
  assert.deepEqual(errors, []);
  assert.deepEqual(lines.map((l) => [l.name, l.price]), [["Cuaderno rayado", 1060000], ["Caja de lápices", 600000]]);
  assert.equal(lines[0].choices[0].name, "Tapa dura");
  assert.equal(total, 1660000);
});

for (const [name, text, code] of [
  ["a code that does not exist", "1 x Cuaderno rayado 00000000", "unknown_product"],
  ["a choice of another product", "1 x Cuaderno rayado 7c19e0a4, Rojo c40a17", "choice_of_another_product"],
  ["a required choice is missing", "1 x Cuaderno rayado 7c19e0a4", "wrong_number_of_choices"],
  ["fewer units than required", "1 x Caja 91f3d2b8, 6 x Rojo c40a17", "wrong_number_of_choices"],
  ["units left out", "1 x Caja 91f3d2b8, Rojo c40a17", "units_missing"],
  ["units where they do not apply", "1 x Cuaderno rayado 7c19e0a4, 2 x Tapa dura 5b20d1", "units_not_allowed"],
  ["a product that ran out", "1 x Anotador 3da85f16", "unavailable"],
]) {
  test("all or nothing: " + name, () => {
    const { lines, total, errors } = order("1 x Cuaderno rayado 7c19e0a4, Tapa dura 5b20d1\n" + text);
    assert.deepEqual([lines, total, codes(errors)], [[], null, [code]]);
  });
}

test("links", () => {
  assert.deepEqual(readLink("https://wa.me/5491100000000?text=ABP%201%20x%20L%C3%A1piz%203da85f16"), { number: "5491100000000", message: "ABP 1 x Lápiz 3da85f16" });
  for (const bad of ["https://example.com/5491100000000?text=ABP", "https://wa.me/+549110?text=ABP", "https://wa.me/5491100000000?text=%E0%A4%A"]) assert.equal(readLink(bad), null);
});

test("the example page follows the spec", () => {
  const { catalog: list, errors, warnings, number } = checkPage(file("spec/example.html"));
  assert.deepEqual([errors, warnings, number, list.products.length], [[], [], "5491100000000", 3]);
  assert.equal(list.products[2].groups[0].units, true);
});

test("the appointments page follows the spec, and what cannot be requested has no code", () => {
  const page = file("examples/appointments.html");
  const { catalog: list, errors, warnings } = checkPage(page);
  assert.deepEqual([errors, warnings, list.products.length], [[], [], 4]);
  const ask = (text) => codes(resolveOrder(readMessage("ABP " + text), list).errors);
  assert.deepEqual(ask("1 x Consulta 7f273a55, Viernes 8 de enero de 2027 16.00 919b0c, Particular ccbc68\nNombre: Ana"), []);
  // A slot of another doctor never turns into an appointment.
  assert.deepEqual(ask("1 x Consulta 7f273a55, Martes 5 de enero de 2027 11.00 cca501, Particular ccbc68"), ["choice_of_another_product"]);
});

test("a page with problems says which", () => {
  const page = file("spec/example.html");
  const found = (from, to) => checkPage(page.replaceAll(from, to)).errors.join(" ");
  assert.match(found("<p>Anotador 3da85f16", "<p>Anotador 7c19e0a4"), /Repeated product code/);
  assert.match(found("<p>Anotador 3da85f16", "<p>Anotador, chico 3da85f16"), /comma/);
  assert.match(found("<p>Anotador 3da85f16 · $ 2.100", "<p>Anotador 3da85f16"), /No price/);
  assert.match(found("<p>Anotador 3da85f16", "<p>Anotador facade 3da85f16"), /looks like a code/);
  assert.match(found("<li>Tapa dura 5b20d1", "<li>Tapa dura 5b20d2"), /example link does not work: choice_of_another_product/);
  assert.match(found("%20Azul", "%Azul"), /cannot be decoded/);
  assert.match(checkPage("<p>Hola</p>").errors.join(" "), /no wa\.me link.*No products/);
});
