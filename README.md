# ABP, Agent Basket Protocol

**A lightweight, open protocol for agentic commerce by message.** An AI assistant prepares an order for a person, using a text page and a message.

An order is anything a person picks from a list: products, services or appointments. The business publishes a plain page with that list and its codes. The assistant reads it, agrees the order with the person and builds a messaging link with the order already written. The person opens the link, sends the message and confirms the summary they get back.

The business needs a page and a messaging number. The person installs nothing.

> **Version 1.1, draft**, December 2026: shorter codes, and a name and a total that catch mistakes. It may change until businesses have used it with real orders. [1.0](spec/spec-1.0.en.md) stays valid, and 1.1 readers accept its messages. [What changed](spec/spec-1.1.en.md#8-versions).

## Where it fits in agentic commerce

In agentic commerce, AI assistants help people find, choose and buy. Many businesses cannot take part: they sell by message and have no API, no online checkout and no developer.

ABP is for them. It covers one step, from the conversation to an order:

- **The assistant** reads the list, picks with the person and writes the order.
- **The person** sends it and confirms. The assistant never buys on its own.
- **The business** checks prices and availability, and takes the payment its usual way.

## Low friction by design

No API, no online checkout, no integration with each assistant. To start, a business needs a text page and a messaging number.

1. Copy [the example page](spec/example.html) and put in your number, your list and an example link. Give each product and each choice its own code: `node reader/cli.mjs codes 20` makes 20. Do not change them afterwards, and do not reuse them.
2. Publish it and check it: `node reader/cli.mjs page https://your-site.example/llm/`.
3. Give the address to an assistant that can open web pages, and ask for something on the list.

The message is readable, so a person at the business can answer the first orders. A program that reads the codes can come later.

### Compared with other agentic commerce protocols

[ACP](https://github.com/agentic-commerce-protocol/agentic-commerce-protocol) and [UCP](https://ucp.dev/) do more: they bring the checkout and the payment into the flow. They also ask for more to begin with.

| | ABP | ACP | UCP |
|---|---|---|---|
| What the business builds | A text page | Checkout endpoints and signed order webhooks | Catalog, cart, checkout or order services, over REST, MCP or A2A |
| Where the order is closed | In the chat with the business | In the checkout the assistant drives | In the checkout the assistant drives, or on the store's site |
| Payment | Outside, the usual way of the business | In the flow, with the payment provider of the business | In the flow, through payment handlers |
| Stock and prices | Checked when the message arrives | Checked during the checkout | Checked during the checkout |
| After the order | In the chat | Order webhooks | Order updates |
| Good fit | Businesses that sell by message | Online stores with their own systems | Online stores with their own systems |

If you already run an online checkout, look at those two first. If you sell by message, ABP lets you take part with what you have. Based on their public documentation, December 2026.

## What it looks like

The assistant writes this message:

```
ABP
2 x Cuaderno rayado [TJMC], Tapa dura [NBKW]
1 x Caja de lápices [XRBG], 6 x Rojo [ZBTG], 6 x Azul [CMHC]
/ABP
Total: 16600
Entrega: retiro
Pago: efectivo
Nombre: Ana
```

A person can read it, and a program can check it:

- **The code** says which product it is. Its last letter catches copying mistakes.
- **The name** has to agree with the code. If they differ, nothing is ordered.
- **The total** only warns: the business always applies its current prices.

If one line cannot be read, nothing is ordered.

## Appointments and services

The same format covers anything with a list of options. In [this example](examples/appointments.html), an invented clinic publishes its services, open slots and coverage. The person asks an assistant for a slot that suits them, and the assistant writes:

```
ABP
1 x Consulta clínica con la Dra. Ejemplo Norte [SHZT], Martes 5 de enero de 2027 11.00 [RGXJ], Particular [XVBR]
/ABP
Nombre: Ana Ejemplo
```

The clinic checks that the slot is still free and replies. No booking system has to be opened to the assistant.

- A slot belongs to one professional: its code does not work with another.
- The slot is not held until the person confirms by message.
- The link carries no symptoms or diagnosis, and this is not a channel for emergencies.

Property viewings, repairs, classes or table bookings can use the same format.

## Read it

- [Specification in English](spec/spec-1.1.en.md)
- [Especificación en castellano](spec/spec-1.1.es.md)
- [Example page](spec/example.html), with an invented business

## Check your page, read a message

`reader/` has a small reference reader and a page checker. They were tested with Node 24 and install nothing.

```
node reader/cli.mjs page spec/example.html
node reader/cli.mjs message message.txt --page spec/example.html
node reader/cli.mjs codes 20
node --test tests/reader.test.mjs
```

`page` takes a file or a URL and lists what breaks the specification. `message` takes a file with the message or the link, and shows which products it resolves to. It checks codes, names, units and the total; the page text is not enough to check stock or how many choices are allowed. `codes` makes new codes with their check letter.

To build your own reader, start from `reader/abp.mjs`: `readMessage` reads the text and `resolveOrder` applies your current catalog. `tests/messages.json` lists messages with the expected result, for readers in other languages.

## What it does not do

ABP does not take payments, reserve stock or identify anyone. It is not for emergencies. It covers the step from a conversation to an order that a person confirms.

## Known limits

- An assistant can ignore the instructions on the page. The reader has to reject what it cannot resolve.
- An assistant can misunderstand the person and write the wrong order without a mistake. No code can tell: that is what the summary and the confirmation are for.
- Assistants do not always notice that an order goes over a limit. The reader has to check it.
- Some apps do not open links written by the assistant. That is why the message is also shown as text to copy.
- Labels such as `Entrega` and `Pago` exist only in Spanish in this version.

## Feedback

Open an issue. The most useful reports include the assistant you used, what you asked for and the message it wrote. Remove names, addresses and phone numbers first.

## Contributing

Pull requests are welcome. By sending one, you agree to publish it under the license of the part it changes: see the table below. For a change to the format, open an issue first with a real message that the current version cannot express.

## Name and versions

ArgentoBot publishes the official versions of ABP, in this repository. You can say that your page, assistant or reader supports ABP if it follows one of them. If you publish a modified version of the specification, give it another name and say what you changed. The licenses below do not grant rights over the names ABP, Agent Basket Protocol or ArgentoBot.

## License

| Part | License |
|---|---|
| Specification and this README | [CC BY 4.0](spec/LICENSE) |
| `reader/` and `tests/` | [Apache 2.0](LICENSE) |
| The example pages in `spec/` and `examples/` | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): copy it without attribution |

You do not need to credit anyone to implement ABP. If you share or adapt the specification, credit ArgentoBot, link to the license and say what you changed.

Created by [ArgentoBot](https://argentobot.com). WhatsApp is a trademark of its owner. ABP is not affiliated with WhatsApp or with any AI company.
