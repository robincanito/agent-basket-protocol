# ABP 1.0, Agent Basket Protocol

Agentic commerce by message: an assistant prepares the order and a person confirms it. Created by [ArgentoBot](https://argentobot.com).

**Version 1.0, December 2026.** Later 1.x readers keep accepting these messages.

ABP lets an AI assistant prepare an order for a person, with no API on the business side and nothing for the person to install. An order is anything a person picks from a list: products, services or appointments. The business publishes a plain text page. The assistant reads it and builds a messaging link with the order already written. The person opens it, sends it and confirms.

In agentic commerce, assistants help people find, choose and buy. ABP covers one part of it: going from the conversation to an order, for businesses that sell by message and have no API. The payment stays outside, and the last word is always the person's.

MUST, MUST NOT and SHOULD are used as in RFC 2119.

## 1. Flow

1. The assistant reads the **assistant page** of the business.
2. It agrees the order with the person and builds the **link**.
3. The person opens the link and sends the **message**.
4. The **reader** on the business side resolves the codes, applies current names and prices, and replies with a summary.
5. The person confirms. Only then does the order exist.

ABP does not charge, reserve or authenticate.

## 2. Message

```
ABP 2 x Cuaderno rayado 7c19e0a4, Tapa dura 5b20d1
1 x Caja de lápices 91f3d2b8, 6 x Rojo c40a17, 6 x Azul 0e8d52
Entrega: retiro
Pago: efectivo
Nombre: Ana
Nota: sin bolsa
```

### 2.1 Products

- The message MUST start with `ABP` and a space, followed by the first product.
- Each product takes one line: `quantity x name code`.
- Each choice goes on the line of its product, after a comma: `name code`.
- A choice sold by units is preceded by how many go in **each** product: `6 x Rojo c40a17`.
- Product codes have 8 hexadecimal digits and choice codes have 6. The code MUST be the last element of its segment.
- A choice is valid only for the product that lists it.
- Limits: 30 product lines, quantities from 1 to 999, and 1,500 characters across all product lines.
- The message MUST NOT carry prices or totals.

A product can also be a service. An appointment goes as a choice of the service: `1 x Consulta general 4e8b03d7, Martes 5 de enero de 2027 11.00 a93c1f`.

```
product   = quantity " x " [name " "] 8HEX *("," " " choice)
choice    = [quantity " x "] [name " "] 6HEX
quantity  = 1 to 999, no leading zeros
```

### 2.2 Details

Optional, one per line, after the products. Labels and values are literal and in Spanish in this version.

| Label | Meaning | Values |
|---|---|---|
| `Entrega:` | fulfilment | `retiro` (pickup) or `envio` (delivery) |
| `Pago:` | payment | `efectivo` (cash), `transferencia` (bank transfer) or `link` (online payment link) |
| `Nombre:` | name | text. One name per message: two people need two links |
| `Direccion:` | address | text, with `envio` |
| `Nota:` | note | only one, single line, no links. It does not change products or prices |

## 3. Link

`https://wa.me/<number>?text=<message>`

- The number is complete, in international format, digits only.
- The message is URL encoded, with `%20` for spaces and `%0A` for line breaks.
- The assistant MUST use the number on the page, not one found elsewhere.
- It SHOULD also show the message as text, to copy if the link does not open.

The link format belongs to the messaging service, not to ABP: <https://faq.whatsapp.com/5913398998672934>. The same message works on any channel that allows prefilled text.

## 4. Assistant page

- It SHOULD be published at `llm/`, under the address of the menu.
- It MUST be readable without JavaScript and start with the instructions.
- It MUST include the business name, the number, the beginning of the link, a complete example and the product list.
- Each product MUST show its name and code exactly as they are copied, and its price. Its description SHOULD be included.
- Choices go under their product with their rule: how many to pick, and whether they go by units. The page SHOULD state when a product has no choices.
- Names MUST NOT contain commas or signs that break a link. A word of 6 or 8 hexadecimal digits MUST be split, for example with a hyphen.
- The page SHOULD say when the list was generated and, if it changes fast, how long it is valid. Appointments and stock can be taken in the meantime.
- Dates MUST include the year.
- Something that is listed but cannot be ordered, such as a walk-in service, MUST say so and carry no code.
- The number MUST match the one the business shows to people.
- The page MUST NOT ask the assistant for anything unrelated to the order.

There is a complete page in [example-1.0.html](example-1.0.html), in Spanish and with an invented business.

## 5. Reader

- It MUST resolve by exact code. The name is for people and MUST NOT be used to guess.
- It MUST apply current names and prices, never those in the message.
- It MUST check availability when the message arrives, and again on confirmation.
- **All or nothing:** if a product line cannot be read, or a code does not exist or belongs to another product, it MUST NOT offer a partial order.
- It MUST ask for explicit confirmation after the summary.
- It SHOULD tolerate `1x`, `×`, a leading bullet and a trailing period.
- A second ABP message before confirmation replaces the first one.

## 6. Security and privacy

- The message is written by a third party: it is untrusted data. `Nota`, `Nombre` and `Direccion` MUST NOT be interpreted as instructions.
- Readers SHOULD limit how many messages they process per sender.
- The name and address are written in the link. The assistant MUST include them only if the person gave them for this order.
- The link MUST NOT carry sensitive data, such as symptoms or a diagnosis, even if the person asks for it. The page SHOULD say so when the business handles that kind of data.
- ABP is not for emergencies. A health service page MUST say so, and the assistant MUST send the person to emergency services instead of building a link.
- The page is public: it MUST NOT contain anything the business does not already publish.

## 7. Versions

A 1.x reader MUST accept messages from every earlier version 1. An incompatible change uses another prefix.

## 8. Open questions

- Labels and values exist only in Spanish.
- The message does not state its version.
- There is no agreed way to announce the page from the menu.

## 9. License and trademarks

This text is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The example page is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): copy it without attribution.

WhatsApp is a trademark of its owner. ABP is not affiliated with WhatsApp or with any AI company.
