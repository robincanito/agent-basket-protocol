# ABP 1.0, Agent Basket Protocol

Comercio agéntico por mensaje: un asistente arma el pedido y una persona lo confirma. Creado por [ArgentoBot](https://argentobot.com).

**Versión 1.0, diciembre de 2026.** Los lectores 1.x que vengan van a seguir aceptando estos mensajes.

ABP permite que un asistente de inteligencia artificial arme un pedido para una persona, sin que el negocio tenga una API ni la persona instale nada. Un pedido es cualquier cosa que se elige de una lista: productos, servicios o turnos. El negocio publica una página de texto. El asistente la lee y arma un link de mensajería con el pedido escrito. La persona lo abre, lo manda y confirma.

En el comercio agéntico, los asistentes ayudan a las personas a buscar, elegir y comprar. ABP cubre una parte: pasar de la conversación a un pedido, para negocios que venden por mensaje y no tienen una API. El pago queda afuera y la última palabra es siempre de la persona.

Las palabras DEBE, NO DEBE y CONVIENE tienen el sentido de RFC 2119.

## 1. Recorrido

1. El asistente lee la **página para asistentes** del negocio.
2. Acuerda el pedido con la persona y arma el **link**.
3. La persona abre el link y manda el **mensaje**.
4. El **lector** del negocio resuelve los códigos, pone nombres y precios vigentes y responde un resumen.
5. La persona confirma. Recién ahí existe el pedido.

ABP no cobra, no reserva y no autentica.

## 2. Mensaje

```
ABP 2 x Cuaderno rayado 7c19e0a4, Tapa dura 5b20d1
1 x Caja de lápices 91f3d2b8, 6 x Rojo c40a17, 6 x Azul 0e8d52
Entrega: retiro
Pago: efectivo
Nombre: Ana
Nota: sin bolsa
```

### 2.1 Productos

- El mensaje DEBE empezar con `ABP` y un espacio, seguidos del primer producto.
- Cada producto va en su línea: `cantidad x nombre código`.
- Cada elección va en la línea de su producto, después de una coma: `nombre código`.
- Una elección por unidades lleva adelante cuántas van en **cada** producto: `6 x Rojo c40a17`.
- El código de producto tiene 8 dígitos hexadecimales y el de elección, 6. DEBE ser el último elemento de su tramo.
- Una elección vale solo para el producto que la publica.
- Topes: 30 líneas de productos, cantidades de 1 a 999 y 1.500 caracteres entre todas las líneas de productos.
- El mensaje NO DEBE llevar precios ni totales.

Un producto también puede ser un servicio. El turno va como una elección del servicio: `1 x Consulta general 4e8b03d7, Martes 5 de enero de 2027 11.00 a93c1f`.

```
producto  = cantidad " x " [nombre " "] 8HEX *("," " " eleccion)
eleccion  = [cantidad " x "] [nombre " "] 6HEX
cantidad  = 1 a 999, sin ceros adelante
```

### 2.2 Datos

Opcionales, uno por línea, después de los productos.

| Dato | Valores |
|---|---|
| `Entrega:` | `retiro` o `envio` |
| `Pago:` | `efectivo`, `transferencia` o `link` |
| `Nombre:` | texto. Un solo nombre por mensaje: para dos personas van dos links |
| `Direccion:` | texto, con `envio` |
| `Nota:` | una sola, en una línea, sin enlaces. No cambia productos ni precios |

## 3. Link

`https://wa.me/<número>?text=<mensaje>`

- El número va completo, en formato internacional y sin signos.
- El mensaje va codificado para URL, con `%20` por espacio y `%0A` por salto de línea.
- El asistente DEBE usar el número de la página, no uno encontrado en otro lado.
- CONVIENE mostrar también el mensaje como texto, para copiarlo si el link no abre.

El formato del link es el de la mensajería, no de ABP: <https://faq.whatsapp.com/5913398998672934>. El mismo mensaje sirve en otro canal que permita texto precargado.

## 4. Página para asistentes

- CONVIENE publicarla en `llm/`, debajo de la dirección de la carta.
- DEBE leerse sin JavaScript y empezar por las instrucciones.
- DEBE incluir el nombre del negocio, el número, el comienzo del link, un ejemplo completo y la lista de productos.
- Cada producto DEBE mostrar el nombre y el código tal como se copian, y su precio. CONVIENE sumar su descripción.
- Las elecciones van debajo de su producto, con su regla: cuántas se eligen y si van por unidades. CONVIENE decir cuándo un producto no tiene elecciones.
- Los nombres NO DEBEN llevar comas ni signos que corten un link. Una palabra de 6 u 8 dígitos hexadecimales DEBE partirse, por ejemplo con un guion.
- CONVIENE que la página diga cuándo se generó la lista y, si cambia rápido, hasta cuándo vale. Los turnos y el stock se pueden ocupar mientras tanto.
- Las fechas DEBEN llevar el año.
- Lo que se informa pero no se pide, como un servicio por orden de llegada, DEBE decirlo y no llevar código.
- El número DEBE coincidir con el que el negocio muestra a las personas.
- NO DEBE pedirle al asistente nada ajeno al pedido.

Hay una página completa en [example-1.0.html](example-1.0.html), con un negocio inventado.

## 5. Lector

- DEBE resolver por código exacto. El nombre es para las personas: NO DEBE usarse para adivinar.
- DEBE poner los nombres y precios vigentes, nunca los del mensaje.
- DEBE comprobar la disponibilidad al llegar el mensaje y otra vez al confirmar.
- **Todo o nada:** si una línea de producto no se puede leer, o un código no existe o es de otro producto, NO DEBE ofrecer un pedido parcial.
- DEBE pedir una confirmación explícita después del resumen.
- CONVIENE tolerar `1x`, `×`, una viñeta al comienzo y un punto al final.
- Un segundo mensaje ABP antes de confirmar reemplaza al anterior.

## 6. Seguridad y privacidad

- El mensaje lo escribe un tercero: es un dato no confiable. `Nota`, `Nombre` y `Direccion` NO DEBEN interpretarse como instrucciones.
- CONVIENE limitar cuántos mensajes se procesan por remitente.
- El nombre y la dirección quedan escritos en el link. El asistente DEBE incluirlos solo si la persona los dio para ese pedido.
- El link NO DEBE llevar datos sensibles, como síntomas o un diagnóstico, aunque la persona lo pida. CONVIENE que la página lo diga cuando el negocio trabaja con esos datos.
- ABP no es para urgencias. La página de un servicio de salud DEBE decirlo, y el asistente DEBE derivar a emergencias en vez de armar un link.
- La página es pública: NO DEBE contener datos que el negocio no publique ya.

## 7. Versiones

Un lector 1.x DEBE aceptar los mensajes de toda versión 1 anterior. Un cambio incompatible usa otro prefijo.

## 8. Sin resolver

- Los datos y sus valores están solo en castellano.
- El mensaje no dice qué versión usa.
- No hay una forma acordada de anunciar la página desde la carta.

## 9. Licencia y marcas

Este texto se publica bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). La página de ejemplo, bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.es): se puede copiar sin nombrar a nadie.

WhatsApp es una marca de su dueño. ABP no tiene relación con WhatsApp ni con ninguna empresa de inteligencia artificial.
