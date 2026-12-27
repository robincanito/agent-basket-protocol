// Copyright 2026 ArgentoBot
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LETTERS, amount, isSound, newCode, plain, readLink, readMessage, resolveOrder } from "../reader/abp.mjs";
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
  ["units left out", "1 x Caja 91f3d2b8, Rojo c40a17", "units_missing"],
  ["units where they do not apply", "1 x Cuaderno rayado 7c19e0a4, 2 x Tapa dura 5b20d1", "units_not_allowed"],
]) {
  test("all or nothing: " + name, () => {
    const { lines, total, errors } = order("1 x Cuaderno rayado 7c19e0a4, Tapa dura 5b20d1\n" + text);
    assert.deepEqual([lines, total, codes(errors)], [[], null, [code]]);
  });
}

const list = { products: [
  { code: "TJMC", name: "Cuaderno rayado", price: 450000, groups: [{ name: "Tapa", min: 1, max: 1, choices: [{ code: "NBKW", name: "Tapa dura", price: 80000 }, { code: "VRKG", name: "Tapa blanda" }] }] },
  { code: "XRBG", name: "Caja de lápices", price: 600000, groups: [{ name: "Colores", units: true, min: 12, max: 12, choices: [{ code: "ZBTG", name: "Rojo" }, { code: "CMHC", name: "Azul" }] }] },
  { code: "LXVD", name: "Anotador", price: 210000 },
] };
const basket = (text, after = "") => resolveOrder(readMessage(`ABP\n${text}\n/ABP\n${after}`), list);

test("1.1: the example of the spec adds up to its total", () => {
  const { lines, total, errors, issues, notices } = basket("2 x Cuaderno rayado [TJMC], Tapa dura [NBKW]\n1 x Caja de lápices [XRBG], 6 x Rojo [ZBTG], 6 x Azul [CMHC]", "Total: 16600");
  assert.deepEqual([errors, issues, notices, total, lines.map((l) => l.price)], [[], [], [], 1660000, [1060000, 600000]]);
});

test("1.1: the name vetoes the code, it never chooses", () => {
  for (const same of ["Cuaderno rayado", "CUADERNO  RAYADO", "Cuadérno-rayado", "cuaderno rayado."]) assert.deepEqual(basket(`1 x ${same} [TJMC], 1 x Tapa dura [NBKW]`).errors, []);
  // The right name with the code of its neighbour, for a product and for a choice.
  assert.deepEqual(basket("1 x Cuaderno rayado [LXVD]").errors, [{ code: "name_mismatch", product: 1, ref: "LXVD", written: "Cuaderno rayado" }]);
  assert.deepEqual(codes(basket("1 x Cuaderno rayado [TJMC], Tapa dura [VRKG]").errors), ["name_mismatch"]);
  assert.deepEqual(codes(basket("1 x Cuaderno [TJMC], Tapa dura [NBKW]").errors), ["name_mismatch"]);
  assert.deepEqual([plain("Ñandú 2 l"), plain("Мёд 1"), plain("★ !")], ["nandu2l", "мед1", ""]);
  for (const [a, b] of [["½ docena", "1/2 docena"], ["ﬁltro", "filtro"], ["１２ sobres", "12 sobres"], ["2x1 en lápices", "2 x 1 en lápices"], ["2-x", "2x"]]) assert.equal(plain(a), plain(b), a);
});

test("1.1: a miscopied code is told apart from one that is gone", () => {
  assert.deepEqual(basket("1 x Anotador [LXVB]").errors, [{ code: "unknown_product", product: 1, ref: "LXVB", miscopied: true }]);
  assert.deepEqual(basket("1 x Anotador [SPRJ]").errors, [{ code: "unknown_product", product: 1, ref: "SPRJ" }]);
});

test("1.1: units", () => {
  assert.deepEqual(basket("1 x Caja de lápices [XRBG], Rojo [ZBTG], 11 x Azul [CMHC]").lines[0].choices.map((c) => c.units), [1, 11]);
  assert.deepEqual(codes(basket("1 x Cuaderno rayado [TJMC], 2 x Tapa dura [NBKW]").errors), ["units_not_allowed"]);
});

test("too many or too few choices: the order is shown, and cannot be confirmed yet", () => {
  const over = basket("1 x Caja de lápices [XRBG], 7 x Rojo [ZBTG], 6 x Azul [CMHC]");
  assert.deepEqual([over.errors, over.lines.length, over.issues], [[], 1, [{ code: "too_many_choices", product: 1, group: "Colores", limit: 12, came: 13 }]]);
  assert.deepEqual(basket("1 x Cuaderno rayado [TJMC]").issues, [{ code: "too_few_choices", product: 1, group: "Tapa", limit: 1, came: 0 }]);
  assert.deepEqual(codes(order("1 x Caja 91f3d2b8, 6 x Rojo c40a17").issues), ["too_few_choices"]);
});

test("something that ran out: the order is shown, and cannot be confirmed yet", () => {
  const { lines, errors, issues } = order("1 x Cuaderno rayado 7c19e0a4, Tapa dura 5b20d1\n1 x Anotador 3da85f16");
  assert.deepEqual([lines.length, errors, issues], [2, [], [{ code: "unavailable", product: 2, ref: "3da85f16" }]]);
});

test("a limit for each choice", () => {
  const limited = { products: [{ ...list.products.find((p) => p.code === "XRBG") }] };
  limited.products[0].groups = limited.products[0].groups.map((g) => ({ ...g, choices: g.choices.map((c) => ({ ...c, max: 8 })) }));
  const ask = (red, blue) => resolveOrder(readMessage(`ABP\n1 x Caja de lápices [XRBG], ${red} x Rojo [ZBTG], ${blue} x Azul [CMHC]\n/ABP`), limited);
  assert.deepEqual(ask(6, 6).issues, []);
  assert.deepEqual(ask(9, 3).issues, [{ code: "too_many_of_a_choice", product: 1, group: "Colores", ref: "ZBTG", limit: 8, came: 9 }]);
});

test("a payment the page publishes is accepted", () => {
  const text = "ABP\n1 x Anotador [LXVD]\n/ABP\nPago: Tarjeta en el local";
  assert.deepEqual(codes(readMessage(text).issues), ["unknown_value"]);
  assert.deepEqual(readMessage(text, { payments: ["tarjeta en el local"] }).details, { payment: "tarjeta en el local" });
});

test("the total only warns", () => {
  const { lines, total, errors, issues, notices } = basket("2 x Anotador [LXVD]", "Total: 2.100");
  assert.deepEqual([lines.length, total, errors, issues, notices], [1, 420000, [], [], [{ code: "total_differs", stated: 210000, total: 420000 }]]);
  assert.deepEqual(basket("2 x Anotador [LXVD]").notices, []);
  const read = { "63000": "63000", "$ 63.000": "63000", "63,000.50": "63000.50", "63.000,5": "63000.50", "ARS 1.234.567": "1234567", "4,50": "4.50", "-5": null, "1.2.3": null, "": null, "12 x 3": null };
  for (const [text, value] of Object.entries(read)) assert.equal(amount(text), value, text);
});

test("codes: one changed letter or two neighbours swapped never give a sound code", () => {
  const taken = new Set();
  for (let i = 0; i < 300; i += 1) taken.add(newCode(taken));
  assert.equal(taken.size, 300);
  for (const code of taken) {
    assert.ok(isSound(code), code);
    for (let i = 0; i < code.length; i += 1) {
      for (const letter of LETTERS) if (letter !== code[i]) assert.ok(!isSound(code.slice(0, i) + letter + code.slice(i + 1)));
      if (i && code[i] !== code[i - 1]) assert.ok(!isSound(code.slice(0, i - 1) + code[i] + code[i - 1] + code.slice(i + 1)));
    }
  }
});

test("links", () => {
  assert.deepEqual(readLink("https://wa.me/5491100000000?text=ABP%201%20x%20L%C3%A1piz%203da85f16"), { number: "5491100000000", message: "ABP 1 x Lápiz 3da85f16" });
  for (const bad of ["https://example.com/5491100000000?text=ABP", "https://wa.me/+549110?text=ABP", "https://wa.me/5491100000000?text=%E0%A4%A"]) assert.equal(readLink(bad), null);
});

test("the example page follows the spec", () => {
  const { catalog: listed, errors, warnings, number } = checkPage(file("spec/example.html"));
  assert.deepEqual([errors, warnings, number], [[], [], "5491100000000"]);
  assert.deepEqual(listed.products.map((p) => [p.name, p.price, p.groups.map((g) => [g.units, g.choices.length])]), [["Cuaderno rayado", 450000, [[false, 2]]], ["Anotador", 210000, []], ["Caja de lápices", 600000, [[true, 3]]]]);
});

test("the appointments page follows the spec, and what cannot be requested has no code", () => {
  const page = file("examples/appointments.html");
  const { catalog: listed, errors, warnings } = checkPage(page);
  assert.deepEqual([errors, warnings, listed.products.length], [[], [], 4]);
  const ask = (text) => codes(resolveOrder(readMessage(`ABP\n${text}\n/ABP`), listed).errors);
  assert.deepEqual(ask("1 x Consulta clínica con el Dr. Ejemplo Sur [ZSNN], Viernes 8 de enero de 2027 16.00 [KFNS], Particular [MCFT]"), []);
  // A slot of another doctor never turns into an appointment.
  assert.deepEqual(ask("1 x Consulta clínica con el Dr. Ejemplo Sur [ZSNN], Martes 5 de enero de 2027 11.00 [RGXJ], Particular [MCFT]"), ["choice_of_another_product"]);
});

test("a 1.0 page is still checked", () => {
  const page = `<p>Pedidos: +5491100000000. Lista de diciembre de 2026.</p><p>https://wa.me/5491100000000?text=ABP%201%20x%20Anotador%203da85f16</p><p>Anotador 3da85f16 · $ 2.100</p>`;
  assert.deepEqual([checkPage(page).errors, checkPage(page).warnings], [[], []]);
  assert.match(checkPage(page.replace("<p>Anotador", "<p>Anotador facade")).errors.join(" "), /looks like a code/);
  assert.match(checkPage(page.replace("<p>Anotador", "<p>Anotador, chico")).errors.join(" "), /a sign that breaks/);
});

test("a page with problems says which", () => {
  const page = file("spec/example.html");
  const found = (from, to) => checkPage(page.replaceAll(from, to)).errors.join(" ");
  assert.match(found("<p>Anotador [LXVD]", "<p>Anotador [TJMC]"), /Repeated product code/);
  assert.match(found("<p>Anotador [LXVD]", "<p>Anotador & más [LXVD]"), /a sign that breaks/);
  assert.match(found("<p>Anotador [LXVD]", "<p>2 x 1 en anotadores [LXVD]"), /starts like a quantity/);
  assert.match(found("<p>Anotador [LXVD]", "<p>2x [LXVD]"), /is or starts like a quantity/);
  assert.doesNotMatch(found("<p>Anotador [LXVD]", "<p>2x1 en anotadores [LXVD]"), /quantity/);
  assert.match(found("<li>Verde [SPRJ]", "<li>Verde 973175"), /mixes 1\.0 and 1\.1 codes: Verde 973175/);
  assert.match(found("<p>Anotador [LXVD] · $ 2.100", "<p>Anotador [LXVD]"), /No price/);
  assert.match(found("<li>Tapa dura [NBKW]", "<li>Tapa dura [KVSB]"), /example link does not work: choice_of_another_product/);
  assert.match(found("<li>Tapa dura [NBKW]", "<li>Tapa rígida [NBKW]"), /example link does not work: name_mismatch/);
  assert.match(found("Total%3A%2016600", "Total%3A%2016000"), /example link does not work: total_differs/);
  assert.match(found("%20Azul", "%Azul"), /cannot be decoded/);
  assert.match(checkPage(page.replaceAll("[LXVD]", "[LXVB]")).warnings.join(" "), /check letter/);
  assert.match(checkPage("<p>Hola</p>").errors.join(" "), /no wa\.me link.*No products/);
});
