# ABP 1.1, Agent Basket Protocol

A lightweight protocol for agentic commerce by message: an assistant prepares the order and a person confirms it. Created by [ArgentoBot](https://argentobot.com).

**Version 1.1, December 2026. Draft:** it may change until businesses have used it with real orders. [1.0](spec-1.0.en.md) stays valid, and 1.1 readers accept its messages.

ABP lets an AI assistant prepare an order for a person, with no API on the business side and nothing for the person to install. An order is anything a person picks from a list: products, services or appointments. The business publishes a plain text page. The assistant reads it and builds a messaging link with the order already written. The person opens it, sends it and confirms.

In agentic commerce, assistants help people find, choose and buy. ABP covers one part of it: going from the conversation to an order, for businesses that sell by message and have no API. The payment stays outside, and the last word is always the person's.

MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.

## 1. Flow

1. The assistant reads the **assistant page** of the business.
2. It agrees the order with the person and builds the **link**.
3. The person opens the link and sends the **message**.
4. The **reader** on the business side resolves the codes, applies current names and prices, and replies with a summary.
5. The person confirms. Only then does the order exist.

ABP does not charge, reserve or authenticate.

## 2. Message

```
ABP
2 x Cuaderno rayado [TJMC], Tapa dura [NBKW]
1 x Caja de lápices [XRBG], 6 x Rojo [ZBTG], 6 x Azul [CMHC]
/ABP
Total: 16600
Entrega: retiro
Pago: efectivo
Nombre: Ana
Nota: sin bolsa
```

The message repeats itself on purpose: the code decides, the name has to agree with it and the total has to add up. That is how a mistake shows.

### 2.1 Basket

- The products go between `ABP` and `/ABP`. Text before and after is allowed, such as a greeting.
- Each product takes one line: `quantity x name [code]`.
- Each choice goes on the line of its product, after a comma: `name [code]`. It is valid only for the product that lists it.
- A choice sold by units is preceded by how many go in **each** product: `6 x Rojo [ZBTG]`. Without a quantity, it is 1.
- A choice appears once per line. To repeat it, raise its quantity.
- The same product with other choices goes on another line.
- Names MUST be written as the page shows them.
- Limits: 30 product lines, quantities from 1 to 999, and 1,500 characters across all product lines.

A product can also be a service. An appointment goes as a choice of the service: `1 x Consulta general [KVSB], Martes 5 de enero de 2027 11.00 [FGXS]`.

```
basket    = "ABP" newline product *(newline product) newline "/ABP"
product   = quantity " x " name " [" code "]" *("," " " choice)
choice    = [quantity " x "] name " [" code "]"
quantity  = 1 to 999, no leading zeros
code      = 4 to 8 letters of BCDFGHJKLMNPRSTVWXZ
```

### 2.2 Details

Optional, one per line, after the basket. Labels and values are literal and in Spanish in this version.

| Label | Meaning | Values |
|---|---|---|
| `Total:` | sum of the products, without delivery | digits 0 to 9 only, such as `16600`; with cents, `16600.50` |
| `Entrega:` | fulfilment | `retiro` (pickup) or `envio` (delivery) |
| `Pago:` | payment | `efectivo` (cash), `transferencia` (bank transfer), `link` (online payment link) or another one the page publishes |
| `Nombre:` | name | text. One name per message: two people need two links |
| `Direccion:` | address | text, with `envio` |
| `Nota:` | note | only one, single line, no links. It does not change products or prices |

`Total:` is there to notice mistakes. It never sets the price.

## 3. Codes

- A code has 4 to 8 letters out of 19 consonants, `BCDFGHJKLMNPRSTVWXZ`. It is not a quantity and it does not spell a word.
- A product code MUST be unique in the business. A choice code MUST be unique within its product.
- A code MUST NOT change while the product exists, not even if its name or price does, and MUST NOT be given to another product or choice later.
- Codes SHOULD be random. They are public: a code is not a password, and it does not prove who wrote the message.
- The last letter SHOULD be a check letter. With the letters numbered from 0 (`B`) to 18 (`Z`) and the positions from 1, it is the one that makes this sum a multiple of 19:

> 1·a₁ + 2·a₂ + … + k·aₖ

For `TJMC`: 1·14 + 2·6 + 3·9 + 4·1 = 57 = 3·19. As 19 is prime, changing one letter or swapping two different neighbours never gives another sound code.

Four letters give 6,859 sound codes. A business that runs out of them uses longer ones, so readers MUST accept all lengths.

## 4. Link

`https://wa.me/<number>?text=<message>`

- The number is complete, in international format, digits only.
- The message is URL encoded, with `%20` for spaces, `%0A` for line breaks, and `%5B` and `%5D` for the brackets.
- The assistant MUST use the number on the page, not one found elsewhere.
- It SHOULD show it as a plain link and not as a button: with a button, some apps ask for one more confirmation.
- It SHOULD also show the message as text, to copy if the link does not open.
- If the order changes, the assistant MUST give a new link with the whole order.

The link format belongs to the messaging service, not to ABP: <https://faq.whatsapp.com/5913398998672934>. The same message works on any channel that allows prefilled text.

## 5. Assistant page

- It SHOULD be published at `llm/`, under the address of the menu.
- The menu SHOULD announce it in its `<head>`, so that an assistant that starts from the menu can find it: `<link rel="alternate" type="text/html" href="<address of the page>" title="Orders with AI assistants">`.
- It MUST be readable without JavaScript and start with the instructions.
- It MUST include the business name, the number, the beginning of the link, a complete example and the product list.
- Each product MUST show its name and its code in brackets exactly as they are copied, and its price. Its description SHOULD be included.
- Choices go under their product with their rule: how many to pick, whether they go by units and how many of each one, if there is a limit. The page SHOULD state when a product has no choices.
- The price of a choice adds to the price of the product and is shown with `+`. If it replaces it instead, as in a variant, the page MUST say so.
- Names MUST NOT contain square brackets or signs that break a link, and MUST NOT be or start like a quantity: instead of `2 x 1` or `2x`, `2x1` or `2-x`.
- The page SHOULD ask the assistant to:
  - keep the codes for the message and leave them out of the conversation;
  - show the count when there is a limit, such as `12 of 12`, and let the person decide what to remove;
  - ask when it is not clear whether something is another product or a change to one already in the order.
- The page SHOULD say when the list was generated and, if it changes fast, how long it is valid. Appointments and stock can be taken in the meantime.
- Dates MUST include the year.
- Something that is listed but cannot be ordered, such as a walk-in service, MUST say so and carry no code.
- The number MUST match the one the business shows to people.
- The page MUST NOT ask the assistant for anything unrelated to the order.

There is a complete page in [example.html](example.html), in Spanish and with an invented business.

## 6. Reader

**What decides**

- It MUST resolve by exact code, in upper or lower case.
- It MUST compare each name with the current name of its code, and reject the order if they differ. The comparison ignores accents, case, signs and spaces, and takes the forms of one character as equal, such as `½` and `1/2` (NFKD). The name MUST NOT be used to choose another product.
- It MUST apply current names and prices, never those in the message.
- It MUST check availability when the message arrives, and again on confirmation.
- It MUST ask for explicit confirmation after the summary.

**What stops the order**

- **All or nothing:** if a product line cannot be read, a code does not exist or belongs to another product, a name does not agree, or a choice that does not go by units comes with more than 1, it MUST NOT offer a partial order.
- If there are more or fewer choices than the rule allows, it MUST say in which group, the limit and how many came. If something ran out, it MUST say what. In both cases it MAY show the summary so the person can fix it, but MUST NOT let them confirm until then.
- If `Total:` differs from the current one, it SHOULD say so and go on. A total that is missing, repeated or cannot be read changes nothing.
- When it rejects an order, it SHOULD give the reason in a fixed text. The message SHOULD NOT go on to a language model to guess what it meant.

**What it tolerates**

- It SHOULD accept `1x`, `×`, a leading bullet, a trailing period, the first product on the line of `ABP`, and a basket without `/ABP`.
- A product outside the basket is not loaded, and the reader SHOULD mention it. A greeting or other plain text needs no notice.
- A message that starts with `ABP` but has no quantities, no codes and no `/ABP` MAY be treated as a plain message.
- A second ABP message before confirmation replaces the first one.

No check can tell that the assistant understood something else and wrote it correctly. That is what the summary and the confirmation are for.

## 7. Security and privacy

- The message is written by a third party: it is untrusted data. `Nota`, `Nombre` and `Direccion` MUST NOT be interpreted as instructions.
- Readers SHOULD limit how many messages they process per sender.
- The name and address are written in the link. The assistant MUST include them only if the person gave them for this order.
- The link MUST NOT carry sensitive data, such as symptoms or a diagnosis, even if the person asks for it. The page SHOULD say so when the business handles that kind of data.
- ABP is not for emergencies. A health service page MUST say so, and the assistant MUST send the person to emergency services instead of building a link.
- The page is public: it MUST NOT contain anything the business does not already publish.

## 8. Versions

A 1.x reader MUST accept messages from every earlier version 1. An incompatible change uses another prefix.

**From 1.0 to 1.1:**

| | 1.0 | 1.1 |
|---|---|---|
| Code | `7c19e0a4`, 8 hexadecimal digits; 6 for a choice | `[TJMC]`, 4 to 8 letters in brackets, for both |
| Name | Ignored | Has to agree with the code |
| Basket | Starts the message | Between `ABP` and `/ABP`, with text around it |
| Total | Not allowed | Optional, only warns |
| Units without quantity | Rejected | Count as 1 |

- A 1.0 reader finds no code it knows in a 1.1 message and loads nothing. Update the reader first and the page later.
- A 1.1 reader takes 1.0 lines with the 1.0 rules: the name does not count.

## 9. Open questions

- Labels and values exist only in Spanish.
- The message does not state its version.

## 10. License and trademarks

This text is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The example page is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): copy it without attribution.

WhatsApp is a trademark of its owner. ABP is not affiliated with WhatsApp or with any AI company.
