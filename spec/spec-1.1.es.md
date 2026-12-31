# ABP 1.1, Agent Basket Protocol

Un protocolo liviano de comercio agéntico por mensaje: un asistente arma el pedido y una persona lo confirma. Creado por [ArgentoBot](https://argentobot.com).

**Versión 1.1, diciembre de 2026. Borrador:** puede cambiar hasta que se haya usado con pedidos reales. La [1.0](spec-1.0.es.md) sigue valiendo, y los lectores 1.1 aceptan sus mensajes.

ABP permite que un asistente de inteligencia artificial arme un pedido para una persona, sin que el negocio tenga una API ni la persona instale nada. Un pedido es cualquier cosa que se elige de una lista: productos, servicios o turnos. El negocio publica una página de texto. El asistente la lee y arma un link de mensajería con el pedido escrito. La persona lo abre, lo manda y confirma.

En el comercio agéntico, los asistentes ayudan a las personas a buscar, elegir y comprar. ABP cubre una parte: pasar de la conversación a un pedido, para negocios que venden por mensaje y no tienen una API. El pago queda afuera y la última palabra es siempre de la persona.

Las palabras DEBE, NO DEBE, CONVIENE y PUEDE tienen el sentido de RFC 2119.

## 1. Recorrido

1. El asistente lee la **página para asistentes** del negocio.
2. Acuerda el pedido con la persona y arma el **link**.
3. La persona abre el link y manda el **mensaje**.
4. El **lector** del negocio resuelve los códigos, pone nombres y precios vigentes y responde un resumen.
5. La persona confirma. Recién ahí existe el pedido.

ABP no cobra, no reserva y no autentica.

## 2. Mensaje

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

El mensaje se repite a propósito: el código decide, el nombre tiene que coincidir con él y el total tiene que cerrar. Así se nota un error.

### 2.1 Pedido

- Los productos van entre `ABP` y `/ABP`. Antes y después puede haber texto, como un saludo.
- Cada producto va en su línea: `cantidad x nombre [código]`.
- Cada elección va en la línea de su producto, después de una coma: `nombre [código]`. Vale solo para el producto que la publica.
- Una elección por unidades lleva adelante cuántas van en **cada** producto: `6 x Rojo [ZBTG]`. Sin cantidad, es 1.
- Una elección aparece una sola vez por línea. Para repetirla, se sube su cantidad.
- El mismo producto con otras elecciones va en otra línea.
- Los nombres DEBEN escribirse como los muestra la página.
- Topes: 30 líneas de productos, cantidades de 1 a 999 y 1.500 caracteres entre todas las líneas de productos.

Un producto también puede ser un servicio. El turno va como una elección del servicio: `1 x Consulta general [KVSB], Martes 5 de enero de 2027 11.00 [FGXS]`.

```
pedido    = "ABP" salto producto *(salto producto) salto "/ABP"
producto  = cantidad " x " nombre " [" codigo "]" *("," " " eleccion)
eleccion  = [cantidad " x "] nombre " [" codigo "]"
cantidad  = 1 a 999, sin ceros adelante
codigo    = 4 a 8 letras de BCDFGHJKLMNPRSTVWXZ
```

### 2.2 Datos

Opcionales, uno por línea, después del pedido.

| Dato | Valores |
|---|---|
| `Total:` | la suma de los productos, sin el envío. Solo dígitos del 0 al 9, como `16600`; con centavos, `16600.50` |
| `Entrega:` | `retiro` o `envio` |
| `Pago:` | `efectivo`, `transferencia`, `link` u otro que la página publique |
| `Nombre:` | texto. Un solo nombre por mensaje: para dos personas van dos links |
| `Direccion:` | texto, con `envio` |
| `Nota:` | una sola, en una línea, sin enlaces. No cambia productos ni precios |

`Total:` sirve para notar errores. Nunca fija el precio.

## 3. Códigos

- Un código tiene de 4 a 8 letras, entre 19 consonantes: `BCDFGHJKLMNPRSTVWXZ`. No se confunde con una cantidad ni forma una palabra.
- El código de un producto NO DEBE repetirse en el negocio. El de una elección NO DEBE repetirse dentro de su producto.
- Un código NO DEBE cambiar mientras el producto exista, aunque cambien su nombre o su precio, y NO DEBE darse después a otro producto o elección.
- CONVIENE que sean al azar. Son públicos: un código no es una contraseña ni prueba quién escribió el mensaje.
- CONVIENE que la última letra sea de control. Con las letras numeradas de 0 (`B`) a 18 (`Z`) y las posiciones desde 1, es la que hace que esta suma sea múltiplo de 19:

> 1·a₁ + 2·a₂ + … + k·aₖ

Para `TJMC`: 1·14 + 2·6 + 3·9 + 4·1 = 57 = 3·19. Como 19 es primo, cambiar una letra o dar vuelta dos vecinas distintas nunca da otro código bien formado.

Con cuatro letras hay 6.859 códigos bien formados. Un negocio que los agota usa otros más largos, así que los lectores DEBEN aceptar todos los largos.

## 4. Link

`https://wa.me/<número>?text=<mensaje>`

- El número va completo, en formato internacional y sin signos.
- El mensaje va codificado para URL, con `%20` por espacio, `%0A` por salto de línea y `%5B` y `%5D` por los corchetes.
- El asistente DEBE usar el número de la página, no uno encontrado en otro lado.
- CONVIENE mostrarlo como un enlace común y no como un botón: con un botón, algunas aplicaciones piden una confirmación de más.
- CONVIENE mostrar también el mensaje como texto, para copiarlo si el link no abre.
- Si el pedido cambia, el asistente DEBE dar un link nuevo con el pedido completo.

El formato del link es el de la mensajería, no de ABP: <https://faq.whatsapp.com/5913398998672934>. El mismo mensaje sirve en otro canal que permita texto precargado.

## 5. Página para asistentes

- CONVIENE publicarla en `llm/`, debajo de la dirección de la carta.
- CONVIENE que la carta la anuncie en su `<head>`, para que un asistente que entra por la carta la encuentre: `<link rel="alternate" type="text/html" href="<dirección de la página>" title="Pedidos con asistentes de IA">`.
- DEBE leerse sin JavaScript y empezar por las instrucciones.
- DEBE incluir el nombre del negocio, el número, el comienzo del link, un ejemplo completo y la lista de productos.
- Cada producto DEBE mostrar el nombre y el código entre corchetes tal como se copian, y su precio. CONVIENE sumar su descripción.
- Las elecciones van debajo de su producto, con su regla: cuántas se eligen, si van por unidades y cuántas entran de cada una, si hay un tope. CONVIENE decir cuándo un producto no tiene elecciones.
- El precio de una elección se suma al del producto y se muestra con `+`. Si en cambio lo reemplaza, como en una variante, la página DEBE decirlo.
- Los nombres NO DEBEN llevar corchetes ni signos que corten un link, y NO DEBEN ser ni empezar como una cantidad: en vez de `2 x 1` o `2x`, `2x1` o `2-x`.
- CONVIENE que la página le pida al asistente:
  - dejar los códigos para el mensaje, sin mostrarlos en la charla;
  - mostrar la cuenta cuando hay un tope, como `12 de 12`, y que la persona decida qué sacar;
  - preguntar cuando no queda claro si algo es otro producto o un cambio en uno que ya estaba.
- CONVIENE que la página diga cuándo se generó la lista y, si cambia rápido, hasta cuándo vale. Los turnos y el stock se pueden ocupar mientras tanto.
- Las fechas DEBEN llevar el año.
- Lo que se informa pero no se pide, como un servicio por orden de llegada, DEBE decirlo y no llevar código.
- El número DEBE coincidir con el que el negocio muestra a las personas.
- NO DEBE pedirle al asistente nada ajeno al pedido.

Hay una página completa en [example.html](example.html), con un negocio inventado.

## 6. Lector

**Qué decide**

- DEBE resolver por código exacto, en mayúsculas o minúsculas.
- DEBE comparar cada nombre con el nombre vigente de su código, y rechazar el pedido si no coinciden. La comparación no tiene en cuenta tildes, mayúsculas, signos ni espacios, y toma por iguales las formas de un mismo carácter, como `½` y `1/2` (NFKD). El nombre NO DEBE usarse para elegir otro producto.
- DEBE poner los nombres y precios vigentes, nunca los del mensaje.
- DEBE comprobar la disponibilidad al llegar el mensaje y otra vez al confirmar.
- DEBE pedir una confirmación explícita después del resumen.

**Qué frena el pedido**

- **Todo o nada:** si una línea de producto no se puede leer, un código no existe o es de otro producto, un nombre no coincide, o una elección que no va por unidades trae más de 1, NO DEBE ofrecer un pedido parcial.
- Si hay más o menos elecciones de las que admite la regla, DEBE decir en qué grupo, el límite y cuántas vinieron. Si algo está agotado, DEBE decir qué. En los dos casos PUEDE mostrar el resumen para que la persona lo corrija, pero NO DEBE dejar que confirme hasta entonces.
- Si `Total:` no coincide con el vigente, CONVIENE decirlo y seguir. Un total que falta, está repetido o no se puede leer no cambia nada.
- Cuando rechaza un pedido, CONVIENE dar el motivo con un texto fijo. NO CONVIENE pasarle el mensaje a un modelo de lenguaje para que adivine qué quiso decir.

**Qué tolera**

- CONVIENE aceptar `1x`, `×`, una viñeta al comienzo, un punto al final, el primer producto en la línea de `ABP` y un pedido sin `/ABP`.
- Un producto fuera del pedido no se carga, y CONVIENE avisarlo. Un saludo u otro texto común no necesita aviso.
- Un mensaje que empieza con `ABP` pero no tiene cantidades, códigos ni `/ABP` PUEDE tratarse como un mensaje común.
- Un segundo mensaje ABP antes de confirmar reemplaza al anterior.

Ningún control puede notar que el asistente entendió otra cosa y la escribió bien. Para eso están el resumen y la confirmación.

## 7. Seguridad y privacidad

- El mensaje lo escribe un tercero: es un dato no confiable. `Nota`, `Nombre` y `Direccion` NO DEBEN interpretarse como instrucciones.
- CONVIENE limitar cuántos mensajes se procesan por remitente.
- El nombre y la dirección quedan escritos en el link. El asistente DEBE incluirlos solo si la persona los dio para ese pedido.
- El link NO DEBE llevar datos sensibles, como síntomas o un diagnóstico, aunque la persona lo pida. CONVIENE que la página lo diga cuando el negocio trabaja con esos datos.
- ABP no es para urgencias. La página de un servicio de salud DEBE decirlo, y el asistente DEBE derivar a emergencias en vez de armar un link.
- La página es pública: NO DEBE contener datos que el negocio no publique ya.

## 8. Versiones

Un lector 1.x DEBE aceptar los mensajes de toda versión 1 anterior. Un cambio incompatible usa otro prefijo.

**De la 1.0 a la 1.1:**

| | 1.0 | 1.1 |
|---|---|---|
| Código | `7c19e0a4`, 8 dígitos hexadecimales; 6 en una elección | `[TJMC]`, de 4 a 8 letras entre corchetes, en los dos |
| Nombre | No se mira | Tiene que coincidir con el código |
| Pedido | Al comienzo del mensaje | Entre `ABP` y `/ABP`, con texto alrededor |
| Total | No se admite | Optativo, solo avisa |
| Unidades sin cantidad | Se rechazan | Cuentan como 1 |

- Un lector 1.0 no encuentra en un mensaje 1.1 ningún código que conozca y no carga nada. Primero se actualiza el lector y después la página.
- Un lector 1.1 lee las líneas 1.0 con las reglas de la 1.0: el nombre no cuenta.

## 9. Sin resolver

- Los datos y sus valores están solo en castellano.
- El mensaje no dice qué versión usa.

## 10. Licencia y marcas

Este texto se publica bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). La página de ejemplo, bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.es): se puede copiar sin nombrar a nadie.

WhatsApp es una marca de su dueño. ABP no tiene relación con WhatsApp ni con ninguna empresa de inteligencia artificial.
