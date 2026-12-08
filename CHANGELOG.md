# 0.92.0 — Vinculación automática de tickets y revisión del catálogo

- Nuevo interruptor «Buscar y vincular productos automáticamente» en la cuenta de Mercadona, desactivado por defecto y disponible también para PDF subidos sin conectar una cuenta. Al importar un ticket, busca las líneas desconocidas y guarda únicamente coincidencias únicas de descripción, precio y formato. Reutiliza referencias existentes y recuerda las vinculaciones. Los casos dudosos quedan para revisión manual.
- «Buscar productos pendientes» permite aplicar esa búsqueda a un ticket abierto, incluidos los antiguos, conservando las selecciones manuales. Buscar no confirma compras ni repite movimientos de Stock o Lista; la confirmación sigue el ajuste independiente de cada tienda.
- Los productos creados automáticamente aparecen en Catálogo → Pendiente con la tienda, descripción y fecha del ticket, alternativa y precio. «Revisar ficha» permite corregirlos y «Marcar como revisado» retira el aviso sin modificar Stock ni Lista. El origen del ticket queda en el almacenamiento local y se excluye de las exportaciones comunitarias.
- La revisión del ticket identifica las vinculaciones automáticas y permite corregir las nuevas antes de confirmar. La corrección no transfiere la referencia comercial del candidato descartado al producto elegido a mano.
- Al crear manualmente un producto desde un ticket, una coincidencia única de precio por unidad o envase y formato compatible prepara su ficha para guardar. Oculta las demás opciones hasta pulsar «Buscar en tiendas». Si hay varios candidatos al mismo precio, se elige con «Usar».
- Si la búsqueda completa no encuentra resultados y el ticket tiene un precio comparable, se reintenta una vez con la primera palabra. Esta segunda búsqueda solo muestra coincidencias de precio. La creación autónoma exige además una descripción compatible; un precio coincidente por sí solo no guarda una vinculación permanente.
- La búsqueda separa «SOBRE» como formato de paquete y mantiene las restricciones de packs como P6. Admite peso aproximado con precio explícito fijo por pieza, como el fuet; los importes estimados por peso no se tratan como precios exactos de envase. Los resultados incompletos no se seleccionan automáticamente.

# 0.91.2 — Idioma de Mercadona y búsqueda por formato y precio

- Selector de catalán o castellano en la cuenta de Mercadona, con catalán por defecto y aviso sobre el idioma de los tickets según la localidad. Se aplica al catálogo de búsqueda y a las fichas recuperadas, incluso sin conectar la cuenta; la caché distingue ambos idiomas.
- Al crear productos desde tickets de Mercadona, la búsqueda separa marcas de formato como P6 y desarrolla «SEMI» como «semidesnatada» cuando la descripción indica leche. Compara el número de unidades del pack, el contenido declarado y el precio por envase. Mantiene «Usar» si hay empate, formato sin comprobar o resultados incompletos.
- Las vinculaciones por descripción se conservan al cambiar de idioma y al reiniciar. La descripción original del ticket y las cantidades compradas se mantienen.

# 0.91.1 — Recuperación de PDF al reconectar y precios del ticket

- «Probar y conectar» del ticket digital de Mercadona recupera también los PDF que faltan de compras guardadas, aunque sus correos ya se hayan procesado. Si la recuperación falla después de validar el acceso, mantiene la conexión y muestra el aviso por separado.
- Un fallo de conexión o una excepción al abrir la carpeta del correo se reintenta una vez con una sesión nueva y en solo lectura. El diagnóstico distingue el tipo de fallo y el número de intentos sin registrar respuestas privadas del servidor.
- Vinculación muestra el precio de cada línea del ticket, con cantidad y total cuando corresponde, también antes de asociarla a un producto.

# 0.91.0 — PDF privados y creación de productos desde tickets

- Aviso cuando la versión del panel cargado difiere de la instalada en Home Assistant, con «Recargar panel» y confirmación para evitar perder una edición.
- Los PDF subidos y los tickets digitales de Mercadona se conservan en el almacenamiento privado de Home Assistant. «Ver ticket PDF» permite abrir el original desde la revisión y el detalle de la compra, mediante una conexión autenticada de administrador.
- «Recuperar PDF antiguos del correo», en la cuenta de Ticket digital de Mercadona, busca también en mensajes ya procesados. Enlaza los originales con compras existentes comprobando identidad, fecha e importe, sin modificar Stock, Lista ni confirmaciones. Informa de los recuperados, existentes y no encontrados.
- Crear un producto desde un ticket abre Alternativas y busca su descripción en la tienda del ticket. Una coincidencia única de descripción y precio por unidad/envase recupera la ficha automáticamente. Precios empatados, pesos, descripciones ambiguas o resultados incompletos mantienen la elección «Usar». El producto sigue requiriendo «Guardar producto».

# 0.90.6 — Modos del lector y colores del resultado

- Nueva acción de lector «Añadir al catálogo»: un código nuevo con nombre en Open Food Facts o en el diccionario comunitario se crea como producto con ese código; si no hay datos o ya existe un producto con ese nombre, queda en Productos escaneados. Los productos ya conocidos se indican como «Ya está en el catálogo».
- Nuevo campo «Entidad de modo» en cada lector: un `select` del dispositivo (por ejemplo, el escáner ESPHome) se sincroniza en los dos sentidos con la acción por defecto. Cambiar el modo con el botón del aparato cambia la acción del lector, y guardarla en el panel actualiza el aparato.
- Nuevo sensor «Resultado *lector*» por lector con el resultado de cada lectura: `ok`, `known`, `unknown`, `created`, `repeat` o `error`. Su atributo `scan` cambia en cada lectura, para que el dispositivo muestre el resultado con colores aunque se repita.
- Las tarjetas de Lectores muestran la acción o el modo actual del dispositivo.

# 0.90.5 — Buscar en tiendas

- Nuevo botón «Buscar en tiendas» en Alternativas del producto: busca su nombre en las tiendas activadas y propone hasta 5 fichas por tienda, con foto, formato, precio y precio por kilo o litro. Al pulsar «Usar» se rellena la URL y se recuperan sus datos como si la hubieras pegado. Nada se vincula sin elegirlo.
- Busca en Mercadona (con el almacén de tu código postal, mediante el mismo buscador público que usa su web) y en Consum (API pública). Para Carrefour, Lidl, Eroski y La Sirena muestra un enlace que abre la búsqueda de la tienda en el navegador, porque sus buscadores no admiten consultas automáticas.
- Al abrir a mano un ticket de una cuenta con confirmación automática, si quedan líneas pendientes, la revisión se abre en el mismo clic en lugar de pedir un segundo.

# 0.90.4 — Descuentos en tickets de Lidl

- Los tickets de Lidl con descuentos (Lidl Plus, cupones, ofertas) impresos debajo de un artículo ya se pueden abrir y revisar. El descuento se aplica a ese artículo, que guarda el importe neto, el bruto y el descuento. El ticket solo se acepta si los artículos con sus descuentos cuadran con el total de Lidl.
- Si un ticket de Lidl sigue sin cuadrar, el registro de actividad guarda un diagnóstico con su estructura: número de artículos, suma, totales impresos y líneas con importes. Las secuencias largas de números (tarjeta, identificadores) aparecen ocultas. Sirve para adaptar el lector a otros formatos.

# 0.90.3 — Tickets de Mercadona listos y compradores

- Al incorporar el historial de Mercadona (Ticket digital), cada ticket se guarda con todas sus líneas y queda pendiente de revisión. Al abrirlo, la revisión aparece al instante, sin volver a descargarlo del buzón. Stock y precios siguen sin cambiar hasta que confirmes la compra. Los tickets que ya tenías solo como resumen se completan en la siguiente consulta del historial.
- La revisión de un ticket incluye en el paso «Resumen» un selector de compradores. También se puede cambiar en tickets ya revisados. Los compradores elegidos son los que usa el filtro Usuario de Analítica.
- DIA ya se puede elegir como «Cuenta vinculada» en el editor de tiendas (Ajustes → Tiendas), igual que Carrefour, Lidl y Mercadona.

# 0.90.2 — DIA en Cuentas y líneas sin vincular

- La cuenta de DIA aparece en Ajustes → Cuentas con su propio diálogo: inicio de sesión, historial, ticket automático y la opción de confirmar compras automáticamente. Hasta ahora existía en el servidor pero no se podía abrir desde el panel.
- Sin el modo de Cuentas, el diálogo de DIA incluye un botón «Cuenta de DIA» para abrirla.
- Las líneas de un ticket sin producto vinculado cuentan como pendientes, también en los tickets confirmados a mano: el botón del ticket se marca en ámbar con su número y el ticket indica cuántas quedan sin vincular. Al pulsarlo se abre directamente la vinculación de esas líneas.
- Nueva opción «Descartar línea» en la revisión para las líneas que no son productos (bolsas, envases…): dejan de contar como pendientes y se pueden recuperar después.

# 0.90.1 — Mercadona en Cuentas y tickets pendientes

- La cuenta de Mercadona (Ticket digital y Tienda online) aparece en Ajustes → Cuentas, junto a Carrefour y Lidl, con su propio diálogo y la revisión de tickets.
- El diálogo de Mercadona de Catálogos queda solo para el código postal de entrega.
- En Analítica → Compras, el botón del ticket indica su estado: gris si solo hay resumen de la cuenta, verde si está revisado y ámbar con el número de líneas pendientes si falta revisarlo o vincular productos.

# 0.90.0 — Cuenta de Mercadona

- Añade la cuenta de Mercadona en Ajustes → Cuentas → Mercadona, con dos opciones independientes: **Ticket digital** (compras en tienda) y **Tienda online**. Se puede conectar una, la otra o ambas.
- Ticket digital: lee en solo lectura el buzón que recibe los tickets en PDF de Mercadona (Gmail por defecto u otro proveedor IMAP con servidor, puerto y carpeta). No marca, mueve ni borra correos y solo descarga los PDF de Mercadona. Recupera los tickets de los últimos 12 meses, descarga automáticamente el último tras una compra y permite la recuperación manual por día, como las demás cuentas.
- Asistente por pasos para el ticket digital: aviso de usar un correo dedicado en lugar del personal, enlaces para crear una cuenta de Gmail y su contraseña de aplicación, enlace al WhatsApp de Mercadona para cambiar el correo del Ticket Digital y a sus condiciones.
- Tienda online: inicio de sesión con la API privada de tienda.mercadona.es. La contraseña no se guarda; solo se conserva la sesión renovable. Muestra cuántos pedidos online tiene la cuenta y avisa cuando todavía no hay ninguno. La importación del detalle de los pedidos se activará cuando se verifique su formato; incluye un comando de diagnóstico que solo devuelve la estructura de los datos, sin valores personales.
- Mercadona se puede vincular a las tiendas físicas para la detección de compras y aparece en la recuperación de tickets de Analítica → Compras.
- Los tickets del correo reutilizan el lector de tickets electrónicos de Mercadona: comprueban número, fecha y total, y no se duplican con los subidos a mano.

# 0.89.4 — Catálogo para asistentes

- Añade el comando `catalog/summary`: resumen compacto del Catálogo con id, revisión, categoría, precio y referencias de tienda de cada producto. Permite filtrar por categoría (vacía para los productos sin categoría) o por nombre, y omitir las referencias.
- Añade el comando `catalog/product/set_category`: cambia la categoría de un producto por su id o nombre, sin distinguir acentos ni mayúsculas. Conserva el resto de campos guardados, no guarda si la categoría no cambia y una categoría vacía la retira.
- Los asistentes conectados por MCP pueden usar ambos comandos sin enviar el producto completo ni conocer su revisión.

# 0.89.3 — Lista al reprocesar tickets

- Añade revisión de la Lista al reprocesar un ticket: descuenta las líneas recién vinculadas o pendientes de aplicar y conserva las ya gestionadas.
- Registra por línea los descuentos y las exclusiones; una nueva línea del mismo producto no repite los descuentos anteriores. Las compras antiguas no descuentan artículos añadidos para otra compra posterior.
- Conserva la reposición de Stock y el registro de acciones pendientes junto al ticket. Si falla la Lista, permite reintentar sin duplicar Stock ni descuentos.

# 0.89.2 — Reposición pendiente de tickets

- La revisión manual selecciona los productos vinculados para añadirlos a Stock, también cuando todavía no tienen existencias registradas. Permite revisar las cantidades o desmarcarlos.
- «Reprocesar datos» permite vincular líneas y guardar su reposición pendiente. Conserva las líneas ya repuestas y no vuelve a descontar la Lista.
- Guarda las cantidades y las marcas de reposición juntas, valida unidades y detecta cambios de Stock o del ticket antes de aplicar.

# 0.89.1 — Tickets de Mercadona y ajustes por tienda

- Lee tickets electrónicos de Mercadona en catalán y castellano con cantidades e importes verificables. Comprueba el total y reutiliza la vinculación privada entre descripción y producto del catálogo, sin inventar EAN. Los formatos de línea no reconocidos se rechazan antes de importar.
- Mueve la confirmación automática al diálogo de ajustes de cada cuenta o catálogo, con un interruptor junto a sus opciones. Apagado corresponde a confirmación manual.
- Conserva el modo guardado de cada tienda y retira el bloque general con desplegables. Un fallo al guardar devuelve el interruptor al estado confirmado.

# 0.89.0 — Cantidades y confirmación de compras

- Añade botones −/+ junto a la cantidad de cada artículo pendiente, en filas y cuadrícula. Ajustan solo el total de la lista y actualizan su precio estimado.
- Los controles son independientes del botón que marca el artículo como comprado y conservan la cantidad por escaneo del Catálogo. La resta se desactiva antes de llegar a cero.

- La confirmación de tickets permite revisar qué unidades se descontarán de la Lista, corregirlas o excluir productos. Si se cubre todo lo pendiente, marca el artículo como comprado; si falta cantidad, mantiene el resto pendiente.
- Añade confirmación manual o automática por tienda, manual por defecto. La automática aplica solo líneas reconocidas con cantidades fiables; las demás quedan pendientes en el mismo ticket.
- Registra por separado las líneas confirmadas y las actualizaciones de la Lista. Los reintentos conservan lo ya aplicado, sin duplicar Stock ni descuentos, y permiten conservar la cantidad actual cuando la Lista haya cambiado.
- El ajuste no añade nuevos lectores de PDF: la subida manual sigue admitiendo documentos de Carrefour, y las cuentas compatibles recuperan sus propios tickets.

# 0.88.9 — Cantidad configurada y total de compra

- El control −/+ del Catálogo configura la cantidad por escaneo de código de barras o NFC. Conserva ese valor aunque aumente la cantidad en la Lista y permite configurarlo antes de añadir el producto.
- La Lista mantiene el total acumulado y calcula su precio sin cambiar la base del precio por unidad. Editar la cantidad por escaneo no altera artículos ya añadidos.
- El primer escaneo y la recuperación de un artículo comprado usan la cantidad configurada. Confirma el identificador del proveedor antes de guardarla, sin repetir el envío si tarda en aparecer.

# 0.88.8 — Cantidades por escaneo

- Cada lectura aceptada de un producto pendiente suma una unidad de compra en la misma fila, tanto por código de barras como por NFC. Conserva las cantidades por lista y las guarda aunque el panel esté cerrado.
- Los nuevos lectores usan 1 segundo de antirrepetición para códigos de barras y 0 para NFC. Se admite 0 para desactivar el filtro; los lectores existentes conservan su configuración hasta editarla.

# 0.88.7 — Fichas de pan, guardado y precios de alternativas

- Admite las referencias de Mercadona con punto, como `83202.1` y `83203.1`, conservando la identidad completa de la ficha y su EAN independiente.
- Limita la espera al guardar o refrescar el catálogo. Si no llega la confirmación, el editor vuelve a responder y avisa de que el cambio puede haberse guardado; no lo reenvía automáticamente.
- Muestra el precio por unidad, envase o kilo en el desplegable de alternativa preferida. Conserva el indicador aproximado, muestra «Sin precio» cuando falta y actualiza el texto al editar la alternativa. La selección Automática sigue disponible.

# 0.88.6 — Tienda favorita y alternativa preferida

- Añade corazones a los catálogos, incluido Mercadona. La tienda favorita para precios se guarda independientemente de las cuentas y catálogos activados.
- Permite elegir una alternativa concreta en cada producto o mantener Automática. La elección explícita tiene prioridad sobre la tienda favorita.
- Conserva la preferencia al recargar y vuelve a Automática al desvincular la alternativa. Una alternativa elegida sin precio no se sustituye por otra silenciosamente.
- Muestra el formato junto al precio del catálogo, con el indicador aproximado para piezas y envases de peso variable.
- Mantiene separados los cálculos por pieza, por envase y por kilo; las comparativas por tienda conservan sus propias alternativas.

# 0.88.5 — Guardado de zona y unidad de las bandejas

- Guarda la zona de Mercadona aunque el formulario se abra con una sesión de ajustes creada antes de actualizar, sin depender de un método ausente en esa instancia.
- Las bandejas de peso aproximado quedan Por envase / Sin especificar cuando no hay contenido fijo confirmado. El precio por kilo se conserva como dato separado.
- Recuperar una bandeja corrige la unidad antigua también al volver a vincularla o completar datos desde Pendiente, respetando los contenidos confirmados manualmente.
- Las piezas al peso mantienen kg como unidad de medida.

# 0.88.4 — Acceso a la zona desde el catálogo de Mercadona

- Añade **Código postal de entrega** al engranaje del catálogo de Mercadona, accesible en la vista actual de Ajustes.
- Mantiene abierto el selector mientras se guarda la zona, aunque los controles antiguos de tiendas estén ocultos.
- Comprueba el recorrido completo tanto en la vista actual de cuentas y establecimientos como en la anterior.
- Incluye las correcciones de zona y alternativas recuperadas de 0.88.3.

# 0.88.3 — Zona de Mercadona y alternativas recuperadas

- Permite guardar el código postal de entrega desde Ajustes → Tiendas → Mercadona para consultar los precios de esa zona sin iniciar sesión.
- Conserva la zona al recargar la integración y mantiene la anterior si falla su validación.
- Separa la caché de consultas por almacén y descarta respuestas si la zona cambia mientras se consulta una ficha.
- Reutiliza las alternativas desvinculadas al recuperar su URL y evita el error de referencia repetida al guardar, conservando su identidad histórica.
- Tras cambiar la zona, recupera de nuevo los datos de las alternativas y guarda el producto para actualizar sus precios.

# 0.88.2 — Formatos y precios de Mercadona

- Distingue la pieza al peso de la bandeja vendida por envase, incluso si su peso es variable.
- Conserva el precio estimado por unidad/envase y el precio por kilo como datos separados.
- Recuperar la ficha corrige el tipo de venta de una bandeja guardada anteriormente como Al peso.
- Cambiar el tipo de venta muestra su precio correspondiente sin reinterpretar un precio por kilo como precio por envase.

# 0.88.1 — Improved Shopping List Dev

- Integración independiente instalable junto al original desde Marketplace.
- Dominio, panel, rutas, almacenamiento, componentes y preferencias del navegador separados.
- La configuración inicial solo incorpora la lista elegida para las pruebas.
- Conserva las correcciones de URL y recuperación de Mercadona de 0.88.1-beta.1.
- No copia datos del original. Las entidades todo seleccionadas siguen siendo compartidas con su proveedor.

# Historial de cambios

## 0.88.1-beta.1 — 2026-11-13 — fork micasadomotica

- Guarda la URL escrita en una nueva alternativa aunque la consulta falle o se omita. Evita duplicar la alternativa al guardar la misma URL otra vez.
- Recupera productos frescos de Mercadona con códigos internos de circulación restringida mediante su referencia de tienda. Mantiene vacíos los EAN compartidos y conserva la validación estricta de las asociaciones automáticas, incluida la caché.
- Separa la pieza y la bandeja de aguacates de las alternativas con EAN de otras tiendas. Conserva el precio por kilo y evita convertir pesos aproximados en contenido fijo.
- Añade pruebas del formulario, de persistencia y de recuperación de información pendiente para estos casos.

## 0.88.0 — 2026-11-05

- Los lectores procesan nuevos informes del mismo código mediante su fecha y hora (`last_reported`), sin exigir escanear antes otro producto. Se mantiene la protección antirrepetición y la comprobación de productos ya pendientes.
- Migra una sola vez las antiguas acciones de producto «Sin acción» para que hereden la acción predeterminada del lector. Conserva las acciones específicas de lista o Stock y respeta las excepciones que se configuren después de la migración.
- Equilibra el espacio superior e inferior del nombre de las alternativas comprimidas en la ficha del producto.
- Actualiza los datos comunes por EAN y los enlaces verificados de Carrefour del diccionario comunitario.

## 0.87.0 — 2026-11-04

- Añade un transporte HTTP alternativo, compatible con Home Assistant Core, para recuperar fichas públicas de Carrefour y Alcampo cuando la consulta habitual es rechazada o no contiene datos estructurados reconocibles.
- Recupera la consulta por URL de fichas de El Corte Inglés, con alternativa HTTP para respuestas bloqueadas o no reconocidas.
- Conserva la caché, la verificación del EAN y la referencia del producto, el límite de descarga y las pausas entre consultas. Respeta Retry-After tanto en segundos como en formato de fecha.
- Documenta la dependencia curl_cffi 0.16.1, instalada automáticamente sin navegadores ni complementos adicionales. Las conexiones de cuentas y los tickets conservan sus conectores existentes.

## 0.86.0 — 2026-11-03

- Al confirmar un ticket, el refresco de Stock y precios se solicita inmediatamente después de guardar, sin esperar a la recarga del historial de compras.

- Los popups de Carrefour y Lidl muestran «Cuenta conectada» en lugar del correo de la cuenta.

- Lista responde de inmediato al completar productos y revierte la vista si el proveedor rechaza el cambio. Evita una lectura adicional cuando la actualización ya ha llegado del proveedor. El catálogo agrupa repintados y construye las tarjetas de los grupos al desplegarlos.

- En las fichas de Stock, las rutinas de consumo se muestran comprimidas por defecto y se despliegan al pulsar su cabecera.

- Añade metros (m) como unidad de medida en alternativas y Stock, con reposición compatible y comparación de precios por metro.

- Lista elimina el badge de Nutri-Score de la vista por filas y las consultas que solo se utilizaban para mostrarlo.

## 0.85.0 — 2026-11-02

- Ajustes → Tiendas muestra las personas en tarjetas seleccionables con avatar y borde verde, igual que el selector de Rutinas, en lugar de un desplegable.

- Ajustes → General elimina el texto de ayuda de las plantillas y los umbrales de notificación.

## 0.84.0 — 2026-11-02

- Ajustes adopta tarjetas compactas plegables, cabeceras con iconos, bordes suaves y espacios uniformes. Las cuentas, catálogos, tiendas, usuarios y detección de compras se presentan en bloques separados, conservando todos sus controles.

- Ajustes reúne Comunidad y Logs en Información, con el bloque comunitario al principio y sin pestaña independiente de Comunidad.

- Ajustes reúne listas, personalización y los avisos de lista y stock en General; compacta los destinos de notificación y retira el bloque de productos nuevos y su vista independiente.

- Ajustes → Tiendas incorpora avatares en el selector de usuarios y elimina el texto de ayuda sobre la permanencia mínima.

- Ajustes → Listas elimina la explicación de las listas pasarela y el selector de color del indicador de cantidad.

## 0.83.1 — 2026-11-02

- Los intentos fallidos de actualización conservan la fecha original de los datos, también al exportarlos, y mantienen la pausa de reintento.

- El diccionario comunitario por EAN incorpora Nutri-Score, versión del cálculo, NOVA, fuente, fecha y licencia, manteniendo la compatibilidad del bloque de formatos. Nutrición prioriza la caché y el diccionario y consulta Open Food Facts solo cuando falta información vigente.
- La exportación manual incluye las clasificaciones públicas guardadas. El proceso de mantenimiento incorpora una carga inicial y lotes limitados de actualización, conservando las pausas y los resultados anteriores.

- Los gráficos de gasto por categoría y productos con más gasto utilizan filas de la misma altura y separación, alineadas entre ambos bloques aunque solo uno muestre imágenes.

## 0.82.0 — 2026-11-02

- En móvil, Gasto total, Compras e Importe medio se mantienen en una única fila con tipografía y espaciado adaptados.

- En móvil, las pestañas de Analítica se alinean a la derecha, manteniendo el desplazamiento horizontal cuando no caben.

- Comparativa elimina el buscador de productos y el filtro de categoría; analiza el catálogo completo. Las oportunidades de ahorro llevan a su fila en la tabla.

- Gastos retira la variación del periodo anterior y la nota de compras compartidas. Los gráficos de categorías y productos reservan más ancho a nombres de una sola línea, con truncado, tipografía e imágenes menores y barras compactas; sus filas dejan de ser clicables.

- Se elimina el borde individual de los productos del catálogo cuando están agrupados por categoría o tienda.

## 0.81.0 — 2026-11-02

- Nutrición coloca Nutri-Score y procesamiento en filas independientes. Los grupos NOVA muestran nombres sin numeración, colores de verde a rojo y productos desplegables, sin filtrar la vista. Se retira el texto de disponibilidad y se oculta la tabla nutricional.

- Nutrición elimina los tres indicadores superiores y el contador total bajo el gráfico Nutri-Score.

- Nutrición utiliza siempre el catálogo completo y elimina los selectores de datos y características y el buscador de alimentos.

- Comparativa elimina los textos explicativos bajo las oportunidades de ahorro y la cesta de referencia.

- Se elimina el bloque «Compras del periodo» del final de Analítica → Gastos.

- «Compras por persona» sustituye a «Participación en compras» y comparte fila con «Gasto por tienda» en pantallas grandes.

- Gastos elimina el selector de moneda y el indicador de gasto clasificado. Categorías muestra el top 9 con sus colores y agrupa el resto en «Otros», junto al top 10 de productos por gasto acumulado, sin selector de orden.

- El 100 % de Stock se fija al total disponible tras cada reposición, usando la cantidad del ticket cuando existe. La referencia se conserva al consumir, editar la cantidad predeterminada y reiniciar; los mínimos porcentuales y las barras utilizan la misma base.

- Las tarjetas de Analítica → Compras reducen su separación a 8 px, eliminando el margen adicional que se acumulaba entre ellas.

- La vinculación de productos al revisar tickets utiliza una lista de resultados propia, compatible con selección táctil y teclado, en lugar del desplegable nativo que no mostraba los productos en algunos navegadores móviles.

## 0.80.0 — 2026-11-01

- Analítica incorpora Gastos: totales, categorías, tiendas, productos más comprados y participación de personas, con filtros por periodo y navegación a compras y fichas.
- Comparativa permite priorizar o filtrar los mínimos de una tienda, ordenar diferencias y consultar oportunidades de ahorro. Compras conserva la vista inicial y mejora su presentación.
- Nutri-Score pasa a Nutrición: datos por EAN, nutrientes, NOVA y filtros alimentarios del catálogo o las compras, con caché persistente de Open Food Facts y consulta progresiva.
- Se documentan las cuatro vistas de Analítica y se comprueba su adaptación a escritorio y móvil.

- Se elimina la franja de color de las categorías del catálogo en todas las pantallas. Las filas agrupadas aprovechan el ancho del bloque y mantienen el precio y el control de unidades en una sola línea.

## 0.79.0 — 2026-11-01

- El README incorpora la documentación de Stock, sus métodos de control, reposición por mínimos, rutinas y lectores.

- En móvil aumenta el espacio entre botones de navegación y vistas; las pestañas admiten desplazamiento horizontal y los controles de Stock se distribuyen sin comprimirse. Se ocultan los botones de ajuste de Stock en filas y la franja de color de las categorías del catálogo, ampliando el espacio de su contenido.

- El toggle de cada lector se ancla a la esquina superior derecha respetando el margen y separándose de los botones de acción.

- Los contadores de Catálogo → Pendiente se integran al final del título como texto entre paréntesis, sin badge ni margen adicional.

- Se reduce a la mitad el margen entre los productos pendientes de la lista y el bloque de Compras recientes.

## 0.78.0 — 2026-11-01

- Lectores adopta tarjetas horizontales compactas con último uso y controles a la derecha. El popup agrupa los campos en Conexión y Comportamiento, manteniendo las fuentes de entidad/NFC, acciones, destino y antirrepetición.

- Las rutinas se ordenan cronológicamente por su hora de inicio; si tienen varias franjas, se toma la más temprana.

- Se reducen el triángulo de cantidad y su número en la lista, y se elimina el borde visible de la tarjeta bajo sus márgenes superior e izquierdo.

## 0.77.0 — 2026-11-01

- Las tarjetas de Rutinas se compactan en una fila en escritorio y dos líneas en móvil, con avatares sin nombres visibles y Todos los días cuando corresponde. El popup y el funcionamiento de las rutinas se conservan.

- Los tres bloques de Catálogo → Pendiente usan iconos representativos y márgenes uniformes en lugar de flechas. Se retira el botón Recuperar datos de Productos pendientes de información.

- El triángulo de cantidad de la lista es más pequeño y muestra solo el número, reduciendo su tamaño con cada cifra adicional. Las unidades se conservan en la vista de filas y en el texto accesible.

## 0.76.1 — 2026-11-01

- El indicador triangular de cantidad de la lista usa el mismo fondo oscuro al 50 % que la categoría, con número blanco destacado y las unidades pequeñas debajo.

- Se eliminan los textos secundarios sobre unidades comparables y recuento de mínimos de los dos indicadores de Analítica → Comparativa.

- La franja de color de las categorías del catálogo recorre todo el lateral del bloque, tanto comprimido como desplegado.

- Desvincular la última alternativa de una tienda elimina su bloque vacío y evita que el historial de tickets lo vuelva a crear, también al guardar y reabrir la ficha.

- Rutinas adopta tarjetas compactas con horario, días y avatares, y un popup con selección visual de personas, franjas horarias y días. Usa las imágenes de Home Assistant e iniciales como alternativa, conservando activación, edición y borrado.

- El popup de Stock muestra y valida números enteros en cantidades, consumo, reposición y umbrales, incluidas las cantidades por rutina. El consumo interno sigue conservando su precisión.

- Los tres bloques de Catálogo → Pendiente muestran el contador entre paréntesis junto al título, incluido Productos pendientes de información.

- El selector de tiendas del ticket incluye cualquier tienda con precios guardados para productos pendientes, sin depender de que su cuenta esté activada. Mantiene el máximo de cuatro y prioriza la cobertura de la lista.

- El fondo oscuro de los badges de categoría de la lista usa un 50 % de opacidad; el texto y los iconos conservan su opacidad.

## 0.75.0 — 2026-11-01

- Los badges de categoría de la lista usan un fondo oscuro uniforme e iconos blancos, tanto en cuadrícula como en filas y compras recientes.

- La ficha de Stock oculta Lista para reponer cuando solo hay una lista de compra configurada; las listas pasarela no cuentan.

- La ficha de Stock adopta el diseño compacto con imagen del producto, cantidad destacada, unidades, porcentaje y barra de stock. Los ajustes de control y reposición se alinean y los botones Eliminar/Guardar mantienen el mismo ancho. Se conservan los métodos de control y todos sus campos.

- Recuperar datos detecta la venta a granel/al peso cuando la ficha la indica explícitamente, selecciona Al peso y conserva el precio por kg sin guardar el peso aproximado como contenido fijo. Los envases expresados en kg siguen siendo Por envase.

- Se elimina el botón y el filtro Formatos pendientes de revisar de Catálogo → Productos.

- Al agrupar productos del catálogo por categoría, cada cabecera muestra una franja izquierda con el color configurado para esa categoría.

- El modo ticket de la lista adopta estética de recibo: fondo claro, texto oscuro, cabecera con la tienda, separadores suaves y total destacado al pie. Conserva el selector de tiendas y el bloque desplegable de productos sin precio.

- Las flechas de todos los desplegables de la ficha de producto se separan del borde derecho, sin interrumpir el contorno del campo.

## 0.74.3 — 2026-10-31

- En las tiendas de cada alternativa se oculta el ID interno y los textos de precios repetidos. Un botón junto a Recuperar datos abre la ficha en otra pestaña y conserva los enlaces de afiliado. Los desplegables de tipo de venta y unidad de medida usan el borde uniforme.

- Se centra el icono de Eliminar producto con su texto y se corrige el borde derecho de todos los desplegables de la ficha, incluidos Reposición automática, acciones del lector y selección de escáner.

## 0.74.0 — 2026-10-31

- En la ficha de Stock, Consumo por comidas se renombra a Consumo por rutinas.

- Las alternativas muestran Marca y Tipo de venta en una fila, recuperan bordes claros y separan los datos comunes de las filas de supermercados con precio e icono de edición desplegable.

- Recuperar datos usa el botón verde compacto sin borde. El EAN se muestra debajo del título de cada alternativa o grupo de tiendas, sin repetirlo entre los datos comunes.

- Alternativas elimina el título redundante y el botón + de vinculación. Se mantienen la URL, Recuperar datos y la vinculación manual mediante Enter.

- Las rutinas se editan al pulsar su bloque y solo conservan el toggle en la tarjeta. El botón Eliminar rutina se traslada al popup de edición y sigue solicitando confirmación.

- El botón Eliminar producto de la ficha adopta el estilo de la propuesta compacta: papelera y texto rojos sin fondo, conservando la confirmación antes del borrado.

## 0.73.2 — 2026-10-31

- La ficha de producto adopta el diseño compacto: cabecera con su imagen o icono actual, pestañas integradas, campos más limpios, alternativas con resumen de precio y reposición en bloques desplegables. Se conservan los controles y procesos existentes.

- Nueva rutina se simplifica a nombre, personas, franja horaria y días de la semana, sin bloques de comidas ni casilla de activación. La activación se controla desde el toggle de la tarjeta.

## 0.72.0 — 2026-10-31

- Se retira el texto introductorio de la ficha de productos.

- Se reduce de 24 a 12 px la separación entre los grupos de productos del catálogo, tanto por categoría como por tienda.

- Las comidas y sus franjas se configuran directamente en Stock → Rutinas, debajo de cada rutina. El popup de nueva/editar rutina queda reservado al nombre, las personas y su activación.

## 0.71.0 — 2026-10-31

- El bloque de rutinas se llama «Rutinas», sin introducción, y permite activar o desactivar cada rutina desde su tarjeta. El botón + abre únicamente la ficha de una nueva rutina.

- Las rutinas de comidas usan franjas de inicio y fin en lugar de una hora y una permanencia mínima. Basta con presencia en casa en cualquier momento de la franja, con un único descuento por persona y comida. Se admiten franjas nocturnas y se conservan las asociaciones de las rutinas existentes.

- Rutinas se traslada de Ajustes a una vista de Stock, junto a la despensa y Lectores. Se carga al abrir su vista y conserva las rutinas configuradas.

## 0.70.0 — 2026-10-31

- La reposición automática ordena primero los campos específicos y después los comunes, con etiquetas a la izquierda, unidades de Stock dentro de las cantidades y mínimo porcentual junto a su casilla. La lista de reposición se oculta cuando solo hay una configurada.
- Crear rutinas y añadir comidas funciona también desde HTTP local, sin depender de randomUUID. Las comidas se muestran desplegadas en la ficha del producto, con cantidades por persona y unidades visibles, sin los textos explicativos retirados.

## 0.69.0 — 2026-10-31

- Nuevo control de Stock «Consumo por comidas». Ajustes → Rutinas permite asignar varias personas, comidas, horarios, días de la semana y permanencia mínima en casa. Cada producto puede descontar cantidades distintas por comida y persona. El registro se guarda junto al stock para evitar duplicados; no se recuperan consumos pasados al reiniciar y se ignora la presencia desconocida. Disponible también en Reposición de la ficha del producto.
- La ficha del producto sustituye Automatización por Reposición, con bloques plegados para reposición automática, códigos de barras/QR y NFC. Perecedero y Consumo registrado comparten su configuración con Stock, sin reponer existencias al guardar. Las acciones por lector mantienen por defecto la acción configurada en el dispositivo.
- En las alternativas de producto, «Unidades» pasa a «Unidad de medida» y «Unidades por pack» a «Unidades incluidas», con una unidad por defecto cuando no se informa (no aplicable a venta al peso).
- Todos los precios de la interfaz, incluidas tarifas por unidad de medida y campos de edición, se muestran con un máximo de dos decimales.
- La revisión de tickets elimina el selector para relacionar una reposición anterior. El stock seleccionado se repone directamente con la cantidad confirmada, manteniendo la protección contra tickets duplicados.

## 0.68.0 — 2026-10-31

- Reabrir un ticket reutiliza los formatos recuperados sin repetir las consultas a tiendas. La caché de formatos se conserva entre revisiones y la búsqueda comprueba primero su copia persistente, también tras reiniciar Home Assistant.
- El diccionario de datos comunes por EAN se amplía a todas las tiendas, incorporando las referencias confirmadas del catálogo exportado facilitado y el índice público de Mercadona. Completa solo campos vacíos por EAN exacto, preservando precios, correcciones y productos al peso. Se mantiene una copia local, actualización diaria y prioridad antes de buscar en las webs.

## 0.67.0 — 2026-10-31

- Cerrar un ticket y abrir otro inmediatamente conserva la nueva revisión, sin que un evento de cierre anterior la descarte.
- Varias líneas de un ticket pueden vincularse al mismo producto genérico, conservando sus EAN, formatos y precios independientes. Stock suma las cantidades compatibles en una sola reposición y rechaza mezclar magnitudes distintas.
- Las cantidades estimadas de tickets de Carrefour se guardan localmente durante 30 días y se reutilizan al reabrir la revisión, incluso tras reiniciar Home Assistant. Cambiar la vinculación, alternativa, importe o tarifa invalida la propuesta; la caché no confirma compras ni modifica Stock.
- Completar productos en la lista solo detecta la compra: no repone Stock ni reinicia la caducidad. La reposición se confirma desde el ticket o se registra manualmente; ya no se exige completar la lista para importar otra compra. Se conserva la protección contra tickets duplicados y la conciliación de reposiciones registradas por versiones anteriores.
- En la revisión del ticket, los productos sin tarifa por kg explícita muestran la guardada en su alternativa y permiten editarla. El precio manual se guarda al confirmar o reprocesar, separado del importe pagado y del peso comprado.
- Los logs reconocen una alternativa completada por su tienda y EAN aunque cambie su identificador interno. Se muestra «Alternativa actualizada» con los campos realmente añadidos, modificados o eliminados, sin simular una retirada y un alta.
- Si Carrefour bloquea una consulta o entra en pausa al completar cantidades de un ticket, se finaliza esa búsqueda y se avanza con los datos recuperados, sin consultar los productos restantes ni repetirla al volver atrás.
- Revisar tickets muestra progreso desde que se guardan las vinculaciones y se completan formatos o cantidades. Permite continuar con los datos disponibles, detiene las consultas pendientes de la revisión e ignora respuestas tardías. Volver a pasos anteriores no repite búsquedas de formatos ya realizadas durante esa revisión.

## 0.66.0 — 2026-10-31

- En las alternativas individuales, el tipo de venta y el precio se muestran en la misma fila, debajo de Marca.
- Las alternativas incorporan el selector persistente «Por envase / Al peso». Unidades aparece primero; Al peso mantiene visibles y deshabilitados contenido y pack, sin utilizarlos, y muestra el precio por kg. Elegir g/kg en Por envase conserva el formato de envase.
- En Analítica → Compras, el botón Subir ticket se coloca a la derecha de los filtros de tienda y usuario, en la misma fila, también en móvil.

## 0.65.0 — 2026-10-31

- La cabecera móvil aumenta a 6 px la separación entre los botones de los apartados.
- El popup «Agrupar productos por» reduce a la mitad la separación vertical entre sus opciones, de 12 a 6 px.
- Se elimina Sugerencias como criterio para agrupar productos del catálogo. Quedan Categoría y Tienda; las preferencias antiguas de Sugerencias vuelven a Categoría.
- Agrupar el catálogo por tienda incluye alternativas incompletas, aunque solo tengan nombre comercial. Las alternativas desvinculadas siguen excluidas y no se inventan precios para los productos sin ellos.
- Una unidad de peso sin contenido fijo confirma la venta al peso y permite estimar la cantidad con el precio por kg guardado. Los importes cobrados se conservan en la compra y no sustituyen esa tarifa; solo un precio por peso explícito del ticket puede actualizarla. La ficha permite editar el precio por kg y los precios comparables se normalizan a esa unidad.
- Los enlaces «Ver ficha de la tienda» de El Corte Inglés utilizan el programa de afiliación Awin indicado por Aguacatec, conservando la URL original para recuperar y guardar datos del producto.
- En las alternativas de producto, contenido por envase, unidades y unidades por pack comparten una fila. Se permite guardar unidades y pack vacíos y conservar los datos parciales.
- El selector de tienda de las compras detectadas solo ofrece cuentas conectadas y habilitadas, y tiendas vinculadas a ellas. Se excluyen también las propuestas por zona que no cumplen estas condiciones.

## 0.64.0 — 2026-10-30

- Cruce del feed completo de Carrefour (15.764 EAN) con fichas públicas verificadas de Alcampo: 263 enlaces nuevos, para un total de 277 enlaces de Alcampo en el diccionario. Se exige coincidencia exacta de EAN y referencia presente en los mapas actuales de la tienda. Se conserva el informe del cruce y se actualizan también los diccionarios compatibles v5/v6/v7.
- Diccionario EAN v8 actualizado con un catálogo exportado: siete EAN nuevos, cinco enlaces de Carrefour, uno de La Sirena y tres coincidencias nuevas de Alcampo verificadas por EAN. Se actualizan 68 enlaces directos de Carrefour y se incorpora la columna DIA. Las nuevas coincidencias se añaden también a los archivos compatibles v5/v6/v7, sin publicar precios de compras ni referencias inactivas.
- Personalización se integra al final de Ajustes → Listas y deja de tener pestaña independiente. Se eliminan los controles de colores de recetas y se alinean Pendientes, Comprados y Stock en tres columnas con sus colores y vistas previas.
- Catálogo opcional de Eroski, desactivado por defecto, con sesión anónima, búsqueda por EAN exacto y un único resultado. Incluye progreso, caché, pausas ante bloqueos y veinte segundos entre peticiones; permite completar datos o mostrar alternativas de compra.
- Diccionario EAN v7 con columna Eroski y la referencia verificada de Lay’s Gourmet 170 g, conservando los enlaces anteriores.
- Los EAN nuevos se buscan en todos los catálogos activados con «Mostrar tienda en el catálogo», aunque otra tienda ya aporte los datos completos. Las fuentes que solo completan datos siguen limitadas a EAN incompletos; se conservan caché, exclusiones y esperas.
- Al recuperar una URL nueva en la ficha del producto, la alternativa se muestra después de recibir los datos y agruparla por EAN. Si la consulta falla, se conserva la URL para reintentar sin crear un bloque provisional.
- «Dónde están los precios más bajos» solo muestra tiendas con al menos un producto al precio mínimo, incluidos los empates.
- Catálogo opcional de La Sirena con búsqueda directa por EAN, prioridad del diccionario, caché, esperas de veinte segundos y progreso. Desactivado por defecto; permite completar los datos sin mostrar la tienda o añadirla como alternativa.
- Diccionario EAN v6 con columna La Sirena y el enlace del salmón verificado desde Home Assistant. Se conservan las columnas y enlaces anteriores.

## 0.63.0 — 2026-10-30

- Los catálogos opcionales solo consultan EAN con información incompleta: precio, contenido por envase o unidades. Una alternativa completa del mismo EAN evita nuevas búsquedas; los distintos EAN de un producto se comprueban por separado.

## 0.62.0 — 2026-10-30

- «Recuperar datos» admite fichas de La Sirena mediante su API pública: EAN verificado, marca, precio, contenido total del envase y número de unidades del pack. Se evita el EAN incorrecto de los datos estructurados HTML y se respetan las esperas y pausas ante bloqueos.
- Se elimina el contador del bloque «Productos pendientes de información», conservando el botón «Recuperar datos».

## 0.61.0 — 2026-10-30

- Se elimina el texto introductorio de Catálogo → Pendiente.

- Catálogo → Pendiente incorpora «Recuperar datos»: consulta forzada de las URL de los productos pendientes, guarda sus fichas y muestra progreso. Se esperan veinte segundos entre peticiones; el trabajo continúa al cerrar la interfaz y se recupera tras reiniciar Home Assistant.

- Catálogos opcionales de Masymas, BM y Consum, desactivados por defecto; completan datos vacíos por EAN exacto, conservan resultados y permiten mostrar u ocultar las alternativas de cada tienda.
- Diccionario EAN v5 con columnas Masymas, BM y Consum y las tres referencias verificadas del producto de prueba. Se conservan los diccionarios anteriores.
- Prioridad de búsqueda de códigos: diccionario, proveedores con búsqueda directa por EAN y búsquedas comerciales con confirmación de EAN, antes de la fuente general de Open Food Facts. Caché persistente y control de resultados negativos, veinte segundos entre peticiones, pausas ante bloqueos y progreso en tiempo real.

## 0.60.0 — 2026-10-30

- En Catálogo → Pendiente, un producto solo se considera pendiente de información cuando todas sus alternativas activas están incompletas. Una alternativa con precio, contenido por envase y unidades completos es suficiente para excluirlo.
- El progreso del catálogo de Mercadona distingue entre EAN sin coincidencia exacta y coincidencias ya procesadas. Muestra cuántos EAN se han considerado y un estado claro cuando la revisión falla.

## 0.59.0 — 2026-10-30

- El diccionario por EAN incorpora datos comunes explícitos del envase: marca, contenido total, unidades y número de unidades por pack cuando esté informado. Conserva la revisión y fecha del origen; los campos contradictorios quedan pendientes.
- La integración completa los campos vacíos en las alternativas activas de cualquier tienda con el mismo EAN, conservando datos locales, precios, URLs y exclusiones. El modo de Mercadona sin mostrar tienda utiliza esos datos sin consultar fichas; precios y nuevas alternativas de Mercadona siguen verificándose en su API.
- Las unidades por pack se pueden editar en los datos comunes de la ficha. Se conserva la procedencia de los campos importados y se retira al editarlos manualmente. Sin nuevas dependencias.
- Mercadona utiliza un índice público completo de EAN y referencias, sin limitarse a las 195 coincidencias con Carrefour. Caché persistente, descarga condicional cada 24 horas y conservación del índice anterior si la fuente falla.
- Un workflow diario prepara el índice compacto desde el catálogo público de Datania y lo publica en la rama de datos. No requiere actualizar la integración para recibir nuevas referencias ni añade productos ajenos al catálogo local.
- Las alternativas de Mercadona solo se crean después de confirmar el EAN en la API. Se mantienen la activación opcional, la visibilidad de la tienda, las esperas de veinte segundos y los datos manuales.

## 0.58.0 — 2026-10-30

- Mercadona disponible en Ajustes → Tiendas → Catálogos, con activación independiente, progreso y «Mostrar tienda en el catálogo». Consulta la API de producto del almacén fijo mad1 por las referencias del diccionario y exige coincidencia exacta de EAN antes de completar datos o precios.
- Nuevo diccionario v4 con la columna Mercadona y 195 equivalencias por EAN entre los enlaces públicos existentes y las respuestas de producto del índice público de Datania. Se conservan los índices anteriores. La integración no descarga conjuntos externos ni busca por nombre.
- Recuperación de precio por envase, precio por kg/l/ud, marca y contenido disponibles; respeta envases variables, datos manuales, alternativas desactivadas y la visibilidad de cada fuente. Las peticiones automáticas se separan veinte segundos y los bloqueos conservan la pausa y permiten reintentar la referencia al terminarla.
- El Corte Inglés retirado de los catálogos y de la recuperación de fichas por los bloqueos 403. Se conservan el código y los datos guardados. Los logs distinguen las revisiones pausadas.
- La vista Pendiente del catálogo vuelve a estar visible e incorpora los productos con precio, contenido por envase o unidades pendientes, además de los productos nuevos y los códigos escaneados.
- Documentación de la procedencia del diccionario y prueba manual con la imagen oficial de Home Assistant Core 2026.10.2. Sin nuevas dependencias ni tarjetas adicionales de HACS.

## 0.57.2 — 2026-10-30

- Los nuevos logs de productos detallan los campos añadidos, actualizados y eliminados en sus alternativas, indicando EAN y tienda cuando corresponda. Los cambios de fecha de consulta y de orden no generan falsas modificaciones; los detalles se pueden buscar en español.
- El popup de progreso de catálogos combina los avisos en directo con una lectura de respaldo cada dos segundos mientras está abierto, sin reiniciar la revisión ni aumentar las consultas a la tienda. Las respuestas antiguas no sustituyen avances más recientes; se identifican la preparación y las pausas.
- Las coincidencias verificadas se conservan aunque la tienda no se muestre como alternativa o falte el precio. Al activar «Mostrar tienda en el catálogo» y al arrancar Home Assistant se recuperan desde caché. Se respeta el valor más reciente si la casilla cambia durante el barrido.
- Actualizado el logo de Lidl en la interfaz con la imagen indicada.
- Sin nuevas dependencias.

## 0.57.0 — 2026-10-30

- Cada bloque de Ajustes → Tiendas → Catálogos incorpora un engranaje con «Mostrar tienda en el catálogo», desactivado por defecto. La fuente puede completar los datos comunes del EAN sin añadir la tienda ni su precio como alternativa de compra.
- Al activar esa opción se reutilizan los datos guardados; al desactivarla se archivan las alternativas automáticas y se conservan marca, contenido y unidades. Las vinculaciones manuales y de tickets se mantienen. El ajuste se guarda por tienda y se respeta también en consultas que ya estaban en curso.
- El Corte Inglés utiliza HTTP/2 con una sesión pública propia y cookies en memoria. Se ha verificado el recorrido de búsqueda y ficha en Linux, conservando la validación exacta del EAN, las esperas entre peticiones y el respeto de los reintentos indicados por el servidor.
- Dependencia declarada `h2>=4.4.1`, instalada automáticamente por Home Assistant para HTTP/2; no requiere cuentas ni tarjetas adicionales de HACS. Documentado en `docs/eci-catalog.md`.
- Eliminado el texto «Última actualización» de Ajustes → Tiendas → Cuentas.
- El buscador de Catálogo → Productos recupera el espacio que reservaba el control de formatos pendientes. Ese control solo aparece cuando hay pendientes o su filtro está activo, con un icono válido y el mismo fondo que los demás botones. La fila queda alineada al margen derecho en escritorio y móvil.
- Estabilizada la prueba de revisión de tickets para mantener coherente su catálogo simulado durante las actualizaciones asíncronas.

## 0.56.1 — 2026-10-30

- Corregido el cliente HTTP de El Corte Inglés tras reproducir el bloqueo 403 en la búsqueda por EAN. Las consultas se ejecutan fuera del bucle principal de Home Assistant y conservan las esperas entre peticiones y la validación exacta del EAN.
- Corregido el reintento después de una pausa por bloqueo, evitando que el EAN afectado se omita durante un día. El diagnóstico incluye fase, cliente HTTP, servidor, tipo de respuesta, duración y referencia del bloqueo cuando está disponible.
- Los catálogos de Alcampo y El Corte Inglés comparten un grid de dos columnas en pantallas grandes y una en móviles. Eliminados sus textos descriptivos.
- Sin nuevas dependencias.

## 0.56.0 — 2026-10-30

- El Corte Inglés disponible en Ajustes → Tiendas → Catálogos, con el logo indicado y activación independiente.
- Busca productos por EAN y comprueba la coincidencia exacta en la ficha antes de añadir la alternativa, su enlace, referencia y precio. Completa marca y contenido del envase cuando faltan, conservando los datos manuales y los precios más recientes.
- Reutiliza resultados guardados, procesa los nuevos EAN automáticamente y espera al menos 20 segundos entre peticiones, con pausa ante bloqueos y progreso en pantalla.
- Sin nuevas dependencias ni necesidad de conectar una cuenta de El Corte Inglés.

## 0.55.1 — 2026-10-30

- Corregida la carga de precios guardados de Lidl: la interfaz consulta ahora la relación común de tiendas, que incluye Lidl. Sus precios se muestran en los bloques de productos agrupados por tienda y en los demás componentes que utilizan esta carga compartida.
- Cada bloque agrupado por tienda conserva el precio de esa tienda, sin sustituirlo por el de otra.
- La tabla de Analítica → Comparativa oculta las columnas de tiendas que no tienen ningún precio comparable para los productos filtrados.
- Eliminado el texto «Importes de las compras registradas, por tienda» de la gráfica de Analítica → Compras.
- Sin nuevas dependencias.

## 0.55.0 — 2026-10-30

- Lectores pasa de Ajustes a una vista de Stock. Conserva configuración, acciones y lecturas en directo; el panel se carga al entrar y cierra sus ventanas al salir.
- Catálogo conserva las vistas Productos, Categorías y Nuevos. Se retiran las vistas Recetas y Sugerencias sin borrar sus datos guardados ni renderizar su contenido oculto.
- Nuevos solo aparece mientras existan productos o códigos escaneados pendientes de revisar; al revisar el último se regresa a Productos.
- El buscador de productos ocupa el espacio disponible de la fila y los controles quedan ajustados al margen derecho.
- Analítica → Comparativa elimina los filtros de tienda, antigüedad y moneda, el resumen de precio más antiguo y los textos explicativos indicados. Los dos resúmenes restantes quedan centrados.
- La comparación incluye únicamente precios con unidades compatibles en al menos dos tiendas. La tabla muestra €/kg, €/l o €/ud junto al importe y centra las columnas de precios, manteniendo el producto alineado a la izquierda.
- Al reprocesar tickets se muestran también las líneas no vinculadas, permitiendo asociarlas o crear su producto. Las vinculaciones existentes se conservan y no se repiten la compra ni la reposición de Stock.
- Lidl conserva el peso comprado y el precio explícito por unidad de medida del ticket, sin confundirlos con el contenido fijo de un envase. Al reprocesar tickets antiguos, si la cuenta está conectada, se intenta recuperar el detalle original y se conserva la revisión local si falla.
- Retirado el icono de acceso al progreso de los bloques de Ajustes → Tiendas → Catálogos.
- Sin nuevas dependencias.

## 0.54.2 — 2026-10-29

- Comparativa vuelve a mostrar todos los productos con precios guardados en al menos dos tiendas, aunque alguna alternativa no tenga contenido suficiente para calcular su precio por kg, litro o unidad.
- Los precios sin contenido comparable se indican por envase y no participan en los mínimos ni en los totales de la cesta equivalente. Las tiendas con precios guardados permanecen visibles.
- Se aprovechan también los precios por unidad de medida guardados en las alternativas, conservando su fecha propia y sin requerir un precio por envase o un contenido fijo.
- Una observación reciente sin contenido no oculta un precio unitario conocido de la misma alternativa; se respetan los filtros de antigüedad y moneda.
- Sin nuevas dependencias.

## 0.54.1 — 2026-10-29

- Al reprocesar un ticket revisado, «Guardar datos» conserva también el precio pagado en las alternativas de los productos vinculados, aunque no se hubiera seleccionado en la revisión original. Respeta la desactivación global de precios.
- Los precios mantienen la fecha de compra y no reemplazan precios guardados más recientes.
- Se registra la alternativa aunque no se encuentre una URL o el contenido del envase. Los datos de marca, cantidad y unidades disponibles o confirmados se conservan sin duplicar la compra ni volver a reponer Stock.
- Verificados el guardado y la reapertura, las correcciones de contenido, los precios más recientes y el reprocesado sin ficha web.
- Sin nuevas dependencias.

## 0.54.0 — 2026-10-29

- Lidl puede completar las alternativas al revisar o reprocesar tickets: busca primero en la caché local, después en el diccionario por EAN cuando existe y finalmente en listados públicos con coincidencia exacta de la referencia del ticket (IAN). No se inventan EAN ni se asocian productos por parecido del nombre.
- Las propuestas de URL, marca y contenido del envase se muestran con progreso y se guardan al confirmar la revisión. Se conserva el precio pagado en el ticket y se respetan las correcciones manuales. Consultas limitadas, espaciadas y con pausas ante bloqueos.
- Diccionario de enlaces ampliado con una columna Lidl, preparada para incorporar equivalencias verificadas y compatible con las versiones anteriores.
- Analítica → Comparativa incorpora todas las tiendas con precios guardados, incluido Alcampo, sin depender de tener una cuenta o un catálogo conectado. Incluye los precios editados manualmente en las alternativas.
- La comparativa muestra solo productos con precios comparables en al menos dos tiendas y utiliza €/kg, €/l o €/ud independientemente de la marca y del EAN. En cada tienda elige la alternativa más barata por la misma unidad; no compara envases de contenido desconocido ni mezcla peso, volumen y unidades.
- Eliminada la vista «Compras pasadas» de Comparativa; se mantiene la vista independiente Compras de Analítica.
- Sin nuevas dependencias.

## 0.53.4 — 2026-10-29

- Al agrupar los productos del catálogo por tienda, cada bloque muestra únicamente un precio guardado de esa tienda. Si no existe, se oculta el badge sin utilizar precios de otras tiendas ni el precio genérico del producto.
- Fuera de esa agrupación se mantiene el criterio habitual, con prioridad de la tienda favorita.
- Sin nuevas dependencias.

## 0.53.3 — 2026-10-29

- La vista Opciones de la ficha del producto pasa a llamarse Alternativas, incluido su título y la documentación.
- Al recuperar manualmente una URL que devuelve otro EAN válido, sus datos se incorporan a una alternativa independiente, sin copiar el precio o el formato del envase original.
- Si el enlace incorrecto ya estaba guardado, se desvincula del envase original y se asigna a la alternativa recuperada. Repetir la consulta reutiliza la alternativa sin duplicarla.
- Los cambios se conservan al guardar el producto. Las consultas automáticas mantienen la comprobación estricta de EAN.
- Sin nuevas dependencias.

## 0.53.2 — 2026-10-29

- La ficha de productos deja de mostrar el Nutri-Score en las opciones de compra.
- Nuevo campo editable «Precio por envase (€)» en cada opción de tienda. Permite introducir o corregir el precio y conservarlo al guardar el producto, sin modificar el de las otras opciones.
- Las opciones con el mismo EAN comparten un único bloque superior para marca, contenido por envase y unidades. Sus cambios se aplican a las opciones de ese EAN; cada tienda conserva su nombre comercial, URL, referencia y precio propios.
- Verificados el guardado, la reapertura y el descarte de cambios sin guardar, manteniendo separados los formatos con EAN diferente.
- Sin nuevas dependencias.

## 0.53.1 — 2026-10-29

- Alcampo espera al menos veinte segundos entre peticiones, incluidas redirecciones y consultas complementarias.
- El popup de progreso ya no muestra el aviso de siguiente petición ni el texto sobre continuar al cerrarlo.
- El resumen de Logs conserva los detalles de los fallos de la ficha y de la API: referencia, URL, código HTTP y motivo. Los bloqueos confirmados pausan el lote; una respuesta alternativa con precio no activa una pausa innecesaria.
- La agrupación del catálogo por tienda incluye las opciones de compra activas guardadas, también las de Alcampo, sin depender del antiguo interruptor de tienda ni de una cuenta conectada. Las opciones desvinculadas no generan grupos.
- Sin nuevas dependencias.

## 0.53.0 — 2026-10-29

- Nuevo bloque Catálogos en Ajustes → Tiendas, con Alcampo desactivado por defecto. Al activarlo, incorpora opciones por coincidencia exacta de EAN en el diccionario y recupera precios y datos faltantes de las fichas oficiales.
- Consultas secuenciales separadas al menos cinco segundos, con caché, pausas ante bloqueos y progreso en un popup que puede cerrarse y reabrirse sin reiniciar el proceso. Se conservan los datos manuales y las opciones existentes al desactivarlo.
- Las opciones de compra con el mismo EAN se agrupan en la ficha del producto, mostrando dentro las distintas tiendas. Las opciones sin EAN o con otro EAN permanecen separadas.
- Diccionario ampliado con once enlaces de Alcampo verificados y formato compatible para las versiones anteriores.
- Ajustes → Comunidad simplificado: exportación del catálogo a la derecha del texto y retirada del control de envío automático. Los logos de tienda del catálogo quedan recortados dentro de su círculo.
- Sin nuevas dependencias.

## 0.52.1 — 2026-10-29

- La reposición de Stock prioriza la cantidad recuperada o estimada del ticket, convirtiendo unidades compatibles. Si falta, utiliza la cantidad predeterminada de Stock; las correcciones manuales se conservan aunque lleguen datos adicionales durante la revisión.
- Se aprovecha el contenido confirmado de la opción identificada y los formatos recuperados por EAN antes de proponer una cantidad. Los productos perecederos conservan su plazo de caducidad, independientemente de la cantidad repuesta.
- Nuevo botón «Exportar mi catálogo» al principio de Ajustes → Comunidad, con una explicación a su derecha. Descarga un JSON con todos los productos, EAN y opciones comerciales, incluidos formatos y precios guardados, sin cuentas, credenciales, tickets, listas, Stock ni automatizaciones. La descarga no activa el envío comunitario.
- Exportación disponible para administradores sin conectar GitHub, con tratamiento de errores y documentación de los datos incluidos. La participación automática para sugerencias de iconos sigue siendo independiente.
- Sin nuevas dependencias.

## 0.52.0 — 2026-10-29

- La revisión de tickets de Carrefour prioriza las cantidades explícitas del documento y propone «Cantidad estimada» cuando puede calcularlas usando el precio por unidad de medida de su opción de compra.
- Reutiliza precios guardados y, cuando faltan, consulta la URL de una única opción identificada. Guarda el precio por kg, litro o unidad en la opción, con fecha y fuente; el peso calculado queda asociado únicamente a la compra y puede corregirse antes de reponer Stock.
- Popup de progreso con líneas procesadas y producto actual. Consultas secuenciales, pausas de al menos cinco segundos, caché y espera ante bloqueos o límites de la tienda. Los fallos permiten continuar manualmente.
- Lectura de líneas con peso y precio por medida explícitos en tickets Carrefour, separando el peso comprado del contenido fijo del producto y conservando las comprobaciones de importes.
- Sin nuevas dependencias.

## 0.51.1 — 2026-10-29

- Corregido el arranque automático de la asociación de URL por EAN: los temporizadores se ejecutan en el bucle de eventos de Home Assistant, permitiendo iniciar y continuar las resoluciones en segundo plano.
- Añadida una prueba que activa el temporizador real de Home Assistant y comprueba la descarga del diccionario y la incorporación de la URL a la opción correspondiente.
- Sin nuevas dependencias.

## 0.51.0 — 2026-10-29

- Índice público de enlaces por EAN con columnas EAN y Carrefour: carga inicial de 15.764 códigos válidos procedentes del feed de Awin conservado. Sin actualización programada del feed ni precios en el diccionario.
- La integración descarga y conserva el índice localmente, comprobando cambios como máximo una vez cada 24 horas mediante ETag. Completa las URL por coincidencia exacta de EAN en opciones nuevas, existentes y vinculadas durante la revisión de tickets, conservando enlaces manuales y opciones desactivadas.
- Los enlaces de Awin se resuelven solo para EAN del catálogo mediante HEAD, sin seguir redirecciones publicitarias. Guarda las URL oficiales de Carrefour, espacia las consultas y conserva su caché si no hay conexión. No recupera precios ni modifica stock como parte de este proceso.
- Sin nuevas dependencias ni necesidad de claves de Awin o autorización de GitHub.

## 0.50.6 — 2026-10-29

- El aviso que impide importar otra reposición de un producto todavía pendiente en la lista identifica ahora su nombre e indica qué producto debe marcarse como comprado.
- Sin nuevas dependencias.

## 0.50.5 — 2026-10-29

- Corregido «Unknown command» al guardar los datos de un ticket reprocesado: el comando se registra al iniciar Home Assistant. Verificado mediante una prueba del WebSocket real, conservando una sola compra y sin alterar el stock ni los precios guardados.
- Los puntos rojos de Analítica y Compras solo consideran compras pendientes de revisión de los últimos 30 días. El historial anterior permanece disponible.
- El índice del README incluye enlaces a los subapartados de Lista de la compra. Sin nuevas dependencias.

## 0.50.4 — 2026-10-29

- Botón «Reprocesar datos» en el detalle de las compras revisadas para completar y corregir el contenido por envase de sus opciones. Reutiliza el ticket guardado y la consulta por EAN cuando falta información, conservando la compra, los precios y las reposiciones de stock originales.
- El reprocesamiento conserva una sola compra, comprueba los permisos y la propiedad de la revisión, detecta cambios simultáneos y respeta las opciones desvinculadas.
- Las cabeceras de las opciones muestran únicamente el logo de la tienda a la izquierda y el nombre del producto a su derecha. Retirados de la cabecera la marca, el contenido y el nombre de la tienda.
- El cuadrado de Nutri-Score pasa al final de la información desplegable de cada opción. Sin nuevas dependencias.

## 0.50.3 — 2026-10-29

- Corregida la recuperación de productos de Carrefour cuya referencia interna numérica no coincide con su identificador de analítica, manteniendo las comprobaciones de identidad y de respuestas ambiguas.
- Las opciones de compra se vinculan únicamente mediante URL, con detección automática de la tienda y sin selector ni entrada manual de IDs.
- Los errores de recuperación aparecen en rojo debajo de la URL. Retirado el bloque duplicado «Precios de tiendas» de la ficha.
- El Nutri-Score se muestra como un cuadrado con la letra y su color dentro de cada opción, visible también con el bloque comprimido. Eliminado el apartado inferior de Nutri-Score; los datos se asignan por coincidencia exacta de EAN.
- La revisión de tickets completa el contenido que falta mediante el EAN en Open Food Facts, sin sobrescribir formatos confirmados. El contenido y el precio corresponden a un envase; los packs incluyen su contenido total y no se multiplican por el número de envases comprados.
- El aviso de afiliación de la documentación identifica a Aguacatec. Sin nuevas dependencias.

## 0.50.2 — 2026-10-29

- Recuperar datos detecta la tienda a partir del enlace oficial, aunque la opción estuviera clasificada en otra tienda. Al recuperar correctamente los datos, corrige su clasificación sin trasladar el último precio de la tienda anterior y mantiene la comprobación del EAN.
- Los errores de recuperación se muestran junto al botón de la opción correspondiente.
- «Ver ficha de la tienda» utiliza enlaces de afiliado de Awin para Carrefour. Las consultas de datos siguen usando la URL original.
- Retiradas las miniaturas del producto original en los bloques de opciones de compra.
- README con índice enlazado y nuevo apartado Marketing de afiliados. Sin nuevas dependencias.

## 0.50.1 — 2026-10-29

- El selector de tienda y la recuperación de datos por enlace aparecen antes de las opciones de compra guardadas.
- Cada opción conserva y muestra una miniatura del producto original cuando se ha podido recuperar su imagen; se mantiene al guardar y en posteriores revisiones de tickets.
- El contenido del envase se acepta al guardar la ficha o confirmar la revisión del ticket, sin casilla adicional ni necesidad de volver a introducir los datos recuperados. Se mantienen las comprobaciones de cantidad y unidades válidas.
- Las marcas recuperadas empiezan por mayúscula, respetando el resto del nombre. Los EAN se muestran únicamente dentro de su opción correspondiente.
- README reorganizado por apartados, con la documentación de Lista de la compra y el resto de secciones pendientes de completar. Dependencias documentadas por separado. Sin nuevas dependencias.

## 0.50.0 — 2026-10-29

- La ficha sustituye Tiendas por Opciones, con el título «Opciones para comprar [producto]» y bloques independientes, comprimidos por defecto, para cada referencia comercial. Muestra marca y contenido cuando están disponibles.
- URL y botón Recuperar datos en las opciones, incluidas las que solo tienen EAN. Consulta manual de fichas oficiales compatibles y sus endpoints, con apoyo de Open Food Facts para completar datos por EAN: nombre comercial, marca, contenido, imagen, precio y Nutri-Score según disponibilidad. Los cambios se conservan al guardar el producto; se comprueba el EAN y se respetan formatos ya confirmados.
- Los precios recuperados manualmente se conservan por opción, con fecha, y se incorporan al historial, las estimaciones y las comparativas según sus reglas de formato y configuración. No se cambia Stock ni se reactivan consultas periódicas de tiendas archivadas.
- Puntos rojos en Catálogo y Nuevos, Stock, y Analítica y Compras cuando hay productos por incorporar, stock bajo o compras pendientes de revisión. Se actualizan con un resumen local ligero, sin cargar historiales ni consultar tiendas.
- Retirados los campos Etiquetas, Unidades, Cantidad unitaria y Tamaño del paso de la ficha general. Se conservan los datos anteriores para mantener las listas y cantidades existentes. La vista seleccionada del popup tiene un fondo más oscuro.
- Los grupos de productos por tienda usan su logo dentro de un círculo blanco. El fondo de los bloques de stock acompaña el tono de la barra al disminuir el stock.
- Consultas manuales acotadas a dominios reconocidos, separadas por cinco segundos y con reutilización breve de resultados. Una web puede omitir datos o rechazar la consulta; se conserva el enlace para completar la opción manualmente. Sin nuevas dependencias.

## 0.49.1 — 2026-10-29

- Los grupos de Catálogo → Productos aparecen cerrados por defecto al agrupar por categoría, tienda o sugerencias. Su cabecera permite desplegarlos con ratón o teclado, y los grupos abiertos se mantienen al actualizar los datos.
- En Ajustes → Tiendas → Detección automática de compra, cada activación comparte fila con su umbral: productos completados y permanencia mínima en zona. La disposición se adapta también a móvil.
- Sin nuevas dependencias.

## 0.49.0 — 2026-10-29

- Referencias comerciales por producto, con EAN o ID, tienda, nombre, enlace y contenido por envase independiente de la compra y de Stock. Admite varios formatos de una misma tienda y conserva sus últimos precios por separado.
- Confirmación del contenido al revisar tickets y edición desde la ficha → Tiendas. Migración conservadora de referencias existentes, filtro de formatos pendientes y desvinculación sin eliminar compras históricas ni modificar stock.
- Comparaciones por unidad, kg o litro; las estimaciones de compra cuentan envases completos y eligen el formato más económico para la cantidad solicitada. Los formatos sin confirmar no generan equivalencias entre EAN diferentes.
- Carga de interfaces bajo demanda y catálogo compartido: Lista inicia primero y las vistas ocultas dejan de reconstruirse.
- Crear un producto desde un ticket toma siempre el nombre original de su línea, sin reutilizar el de una coincidencia sugerida.
- Historial de cuentas de los últimos doce meses exactos, con texto aclarado en la interfaz y consulta de compras no favoritas de Lidl.
- Sin nuevas dependencias.

## 0.48.1 — 2026-10-29

- Corregida la lectura de promociones por artículo y vales posteriores al subtotal en tickets de Carrefour. Los descuentos no se suman dos veces y el precio unitario conserva el valor anterior a la promoción.
- La recuperación desde el detalle de la web comprueba el texto impreso y conserva los EAN solo cuando la correspondencia del artículo es inequívoca, incluso si Carrefour reparte una promoción entre varias líneas.
- Verificado con un ticket real que combina una promoción de segunda unidad y un vale de descuento.
- El stock restante se muestra redondeado sin decimales; el cálculo y los ajustes internos conservan su precisión. Sin nuevas dependencias.

## 0.48.0 — 2026-10-29

- Los productos completados solo disparan la detección de compra: el ticket determina los artículos, cantidades e importe, sin exigir coincidencias con la lista o el catálogo. Se conservan las comprobaciones de fecha, cuenta y ambigüedad entre varias compras.
- Carrefour puede recuperar descuentos omitidos en totalDiscount cuando el texto impreso confirma el descuento y coincide con artículos, cantidades, fecha y totales. Conserva los EAN y evita depender del PDF en ese caso.
- Los perecederos reducen proporcionalmente cantidad estimada, porcentaje y barra hasta la caducidad. La reposición mínima usa el mismo cálculo, con persistencia entre reinicios y ajustes que no descuentan dos veces el stock.
- Botón de eliminación de Stock simplificado a «Eliminar». Debajo del icono sugerido seleccionado solo aparece «Fuente» con enlace a la página del icono.
- Sin nuevas dependencias.

## 0.47.1 — 2026-10-29

- Recuperar una compra guarda el ticket pendiente de revisión, cierra el popup y sustituye inmediatamente el registro de tienda desconocida. Se conserva la tienda física y los compradores, sin modificar stock ni precios hasta la revisión.
- Protección frente a cambios simultáneos y errores de guardado durante la recuperación; la compra original se conserva si la operación falla.
- Carrefour intenta el PDF alternativo cuando los artículos y descuentos del detalle no cuadran. El PDF debe superar su propia lectura y coincidir con la fecha y el importe de la compra seleccionada.
- Diagnóstico numérico del subtotal, descuento, total y diferencia si falla el detalle de Carrefour, sin datos personales. Sin nuevas dependencias.

## 0.47.0 — 2026-10-28

- Recuperación manual de compras detectadas: selecciona una tienda con cuenta conectada en Analítica → Compras y busca sus tickets de ese día sin esperar a la consulta automática.
- Selección del ticket cuando hay varias compras disponibles y apertura del asistente habitual de revisión.
- La compra detectada se sustituye al confirmar el ticket, conservando la tienda física y los compradores. Buscar o previsualizar no modifica stock ni precios.
- Protección frente a búsquedas caducadas, tickets de otra tienda o fecha y cambios simultáneos en la compra detectada. Sin nuevas dependencias.

## 0.46.0 — 2026-10-28

- Corregida la fecha de los tickets de Lidl cuando su detalle omite la zona horaria; mantiene la comprobación de identidad, fecha e importe.
- Cuenta vinculada al principio de la ficha de tiendas, con nombre, imagen y color sugeridos al seleccionarla. Selector de zonas mediante casillas.
- Creación de zonas de Home Assistant desde la ficha de la tienda, selección automática y reintento de vinculación sin duplicar la zona.
- Mapa de las zonas seleccionadas con su radio y selección de coordenadas con un clic. Leaflet 1.9.4 incluido localmente y teselas de OpenStreetMap; sin tarjetas ni complementos adicionales.
- Contadores de cuentas simplificados a «XX productos» y eliminado «Últimos seis meses» del popup de periodo de compras.

## 0.45.0 — 2026-10-28

- Conexión de Lidl guiada mediante archivo HAR: rutas de los menús del navegador, instrucciones de exportación y selección directa del archivo, sin copiar direcciones.
- Lidl se representa en amarillo en la gráfica de compras; sus compras importadas muestran el botón para recuperar y revisar el ticket.
- Calendario de inicio y fin en Analítica → Compras, aplicado a la gráfica y al listado con ambos días incluidos y acceso al periodo de seis meses.
- Las comprobaciones automáticas de Carrefour y Lidl incorporan al histórico las compras disponibles que falten, recorriendo las páginas sin descargar sus tickets antiguos ni modificar stock o precios.
- Mecanismo común de sincronización para futuras cuentas, con control de páginas repetidas, pausas y cancelación. Sin nuevas dependencias.

## 0.44.1 — 2026-10-28

- Asistente de conexión de Lidl en tres pasos: preparar el registro de red, acceder en la página oficial y completar la conexión en Home Assistant.
- Instrucciones para recuperar el retorno móvil desde Network o Location, alternativa HAR desplegable y reinicio del intento sin cerrar el popup.
- Navegación atrás, estados de progreso y limpieza del intento al cerrar; sin nuevas dependencias.

## 0.44.0 — 2026-10-28

- El primer acceso de Lidl se completa con su dirección nativa de retorno o un HAR leído en el navegador; no requiere complementos adicionales.
- Cuenta Lidl en Ajustes → Tiendas: conexión oficial OAuth/PKCE, sesión renovable privada y sin contraseña guardada.
- Historial del último año disponible, revisión de tickets HTML y descarga automática pendiente de revisión, coordinada con las compras detectadas y sus tiendas físicas.
- Validación de productos al peso y total impreso; referencias internas separadas de EAN. Sin nuevas dependencias ni tarjetas externas.

## 0.43.0 — 2026-10-28

- Bring! identifica los productos con su nombre y segunda línea, conservando los campos nativos y el identificador. Opción por lista para otros proveedores y listas pasarela.
- La misma identidad se aplica al catálogo, sugerencias, lectores, recetas, stock, detección de compras, notificaciones y controles de duplicados.
- Corregido el botón cuadrado para añadir tiendas físicas, también desde Home Assistant por HTTP.
- Selector de Usuarios unificado en Tiendas mediante desplegable con casillas; conserva las selecciones al actualizar la interfaz.
- Toggles desactivados con el mismo color azul grisáceo en toda la interfaz.

## 0.42.0 — 2026-10-28

- Compras universales: Cuentas, Tiendas físicas y Usuarios en Ajustes → Tiendas; nombre, imagen, color, zonas y cuenta vinculada por establecimiento.
- Permanencia mínima configurable (5 minutos inicialmente) y varios registros diarios cuando distintas tiendas cumplen el criterio. Compradores asociados, reparto de productos sin duplicarlos y filtros por tienda y usuario en Compras.
- Un intento de descarga por nueva compra detectada en una tienda vinculada, persistido antes de consultar Carrefour. Los tickets conservan la tienda física y compradores al sustituir la detección.

- Alcampo se retira también de Ajustes → Tiendas y sus consultas automáticas quedan detenidas. Se conservan su código, opciones, vinculaciones, precios y planificación para una posible reactivación.
- Alcampo y DIA no cuentan como tiendas activas ni favoritas; las demás tiendas permanecen disponibles.

## 0.41.0 — 2026-10-23

- DIA se retira de Ajustes → Tiendas y sus revisiones públicas no arrancan, aunque tuviera una actualización periódica activada. Se conservan el código, las opciones, las vinculaciones y los precios guardados.
- Alcampo mantiene su configuración, búsqueda de coincidencias y actualización periódica, como antes. Las demás tiendas permanecen disponibles.
- DIA no cuenta como tienda activa ni favorita; su conector queda conservado para poder recuperarlo más adelante.

## 0.40.0 — 2026-10-23

- DIA utiliza vinculaciones manuales por URL o ID y actualizaciones públicas repartidas durante un periodo configurable (30 días por defecto), sin búsqueda automática por EAN ni acceso a la cuenta.
- El popup de DIA adopta las opciones de actualización de Alcampo; los precios, planificación y pausas se conservan tras reiniciar y sus observaciones se incorporan a la analítica.
- Se retira DIA de la búsqueda automática de tickets, manteniendo las compras guardadas. Los errores de precios conservan el último dato y registran diagnóstico con espera de reintento.


## 0.39.0 — 2026-10-23

- Cuenta DIA con el mismo panel de conexión e historial que Carrefour: credenciales recordadas de forma opcional, sesión privada persistente y compras del último año.
- Tickets DIA estructurados sin PDF: validación de referencias, cantidades, productos al peso, descuentos por artículo y total. Sus códigos internos se conservan como referencias, sin tratarlos como EAN.
- Descarga automática DIA pendiente de revisión, con coordinación común de tiendas por zonas/favorita y parada al identificar la compra. Un HTTP 403 conserva sesión e historial; el acceso real desde la red de desarrollo ha sido rechazado por DIA y necesita comprobarse desde la instancia del usuario.

- La búsqueda automática de tickets consulta primero las tiendas coincidentes por zona y después la tienda favorita, antes de continuar por las demás fuentes disponibles.

- Compras sitúa Subir ticket dentro de la gráfica, a la derecha del selector de periodos; también permite subir el primer ticket sin compras previas.

- Analítica muestra las vistas en el orden Compras, Comparativa y Nutri-score.

- Pulsar un producto del catálogo que ya está pendiente lo marca como comprado en la lista seleccionada; si no está pendiente, lo añade, sin borrar la entrada ni duplicarla.

- El botón Limpiar productos utiliza el mismo fondo que los badges y conserva su opacidad del 50 %.

## 0.38.0 — 2026-10-23

- Detección de compras con asignación provisional por zonas: selección de personas y varias zonas por tienda, visitas locales por día y elección entre tiendas candidatas. La descarga de tickets prioriza tiendas visitadas y se detiene al confirmar una compra coincidente.

- Comparativa sustituida por Catálogo y Compras pasadas: gráficos de mínimos, filtros, comparación de formatos equivalentes y análisis de tickets con cobertura visible.
- Historial local y limitado de observaciones de Alcampo, unido a precios guardados en tickets revisados. El modo histórico excluye precios futuros y separa las estimaciones actuales; las comparaciones parciales con descuentos no se anuncian como ahorro neto.

- Analítica abre inicialmente la vista Compras.

- Tiendas de la ficha de producto con cabecera de logo/nombre y distintivos del origen; el enlace ocupa una fila completa junto al botón de eliminar, adaptable a móvil.

- La ficha de producto deja nombre y categoría en la misma fila y muestra Etiquetas en una fila completa debajo, sin texto de ayuda.

- Las pestañas de la ficha de producto conservan todos sus textos: solo la vista seleccionada tiene fondo sombreado; el resto permanece transparente. En pantallas estrechas pueden repartirse en varias filas.

## 0.37.0 — 2026-10-23

- Ajustes → Tiendas indica cuántos productos del catálogo están vinculados mediante referencia web o ticket, sin duplicarlos por tienda.
- Alcampo incorpora temporalmente una prueba manual por producto: muestra nombre comercial, EAN, candidatos y diagnóstico en popup y Logs → Tiendas, con los mismos límites de peticiones y pausas ante errores.

- Ficha de producto con pestañas del estilo de Ajustes, subtítulos uniformes y campos reorganizados en Características: nombre/categoría/etiquetas, unidades/cantidad/paso y URL antes de los iconos sugeridos.
- Información adicional pasa a llamarse Tiendas y reúne asociaciones web y de tickets, incluidos los EAN del producto y los precios guardados sin enlace web.

## 0.36.0 — 2026-10-22

- Catálogo → Productos, al agrupar por Tienda, incluye también vinculaciones confirmadas en tickets y facturas, aunque no tengan URL ni precio guardado. Recupera las asociaciones existentes y se actualiza al confirmar vínculos, manteniendo solo tiendas activas y sin duplicar productos dentro de cada tienda.

- Analítica → Compras muestra las diez compras más recientes del periodo seleccionado y permite cargar otras diez con «Mostrar más», sin limitar los datos de la gráfica.

- La revisión de precios del ticket oculta el precio anterior cuando coincide con el nuevo, y el resumen final muestra «Precios actualizados».

- La revisión del ticket propone como cantidad de reposición la configurada en Stock para cada producto, manteniendo la edición manual. Para productos sin stock usa la cantidad unitaria y las unidades del catálogo.

## 0.35.0 — 2026-10-22

- Al confirmar las vinculaciones de tickets y facturas se incorporan los EAN válidos al producto del catálogo, conservando sus códigos anteriores. Se comprueban equivalencias GTIN y conflictos entre productos, sin guardar códigos al descargar o previsualizar.

- Detección automática de compra configurable en Ajustes → Listas: suma transiciones nuevas de todas las listas, umbral estricto de más de X y una compra por día, con contador persistente y protección ante marcar/desmarcar.
- Analítica → Compras permite completar tienda e importe de las compras detectadas o descartarlas. La asociación automática exige un ticket del mismo día con productos reconocidos coincidentes; no duplica gastos ni repone stock o actualiza precios por segunda vez.

- Los tickets de la cuenta de Carrefour se leen desde sus artículos estructurados, sin depender del formato del texto impreso ni del PDF. Se validan cantidades, descuentos, total y referencia; se aprovechan EAN válidos y se mantienen la revisión y los controles de duplicados. El texto anterior queda como alternativa para esquemas desconocidos.

- Carrefour muestra la contraseña recordada enmascarada y confirma que se reutilizará al conectar, sin enviarla al navegador. Permite cambiarla o volver a usar la guardada; cambiar de correo o desmarcar Recordar credenciales exige introducir una contraseña.

- Carrefour solicita sesiones persistentes tanto al conectar como al finalizar la verificación por código. El modo anterior caducaba a los 60 segundos sin cookie dinámica y podía fallar al renovar el JWT unos 30 minutos después. Las sesiones ya invalidadas requieren volver a conectar tras instalar la corrección.

## 0.34.0 — 2026-10-22

- Nuevo apartado Analítica con Comparativa, Compras y Nutri-score; las dos últimas vistas se trasladan desde Stock y Ajustes sin perder datos.
- Comparación local de precios por producto y tienda, cobertura, cesta completa, productos comunes y compra repartida. Respeta cantidades y monedas; los precios desconocidos no cuentan como gratis.

- Catálogo → Productos permite agrupar por Tienda: solo tiendas activas con referencias vinculadas, contador por grupo y productos repetidos en las tiendas correspondientes. La agrupación se conserva al recargar y responde a búsquedas y cambios de tiendas activas.

- Carrefour prioriza el detalle de la cuenta para revisar tickets. Solo descarga el PDF como alternativa ante HTTP 5xx o una estructura no reconocida; las discrepancias de importe, referencia, duplicados y errores de autorización siguen deteniendo la operación.

- Compras filtra sus bloques por los mismos seis meses seleccionados en la gráfica; las flechas actualizan ambos elementos y los periodos sin compras muestran un mensaje específico.

- Carrefour conserva las cookies de dispositivo renovadas junto a la sesión, para restaurarlas tras reiniciar. Las invalidaciones explícitas del proveedor registran el código técnico y si la sesión se había recuperado de disco. Pruebas de renovación del JWT y de conservación ante errores temporales.

## 0.33.0 — 2026-10-22

- Alcampo incorpora búsqueda optativa por nombres comerciales de otras tiendas y confirmación por EAN exacto, con dos búsquedas y tres candidatos por búsqueda. Vinculaciones manuales conservadas, cola persistente de cinco minutos y pausas crecientes ante bloqueos.
- Alcampo permite distribuir la actualización de todas las referencias vinculadas durante un periodo configurable de 30 días por defecto. Opciones con el estilo de Carrefour; los precios comunitarios siguen deshabilitados.

- Compras muestra seis meses naturales de gasto por defecto, incluido el actual, con columnas repartidas por todo el ancho y flechas para navegar entre periodos de seis meses.

- Los tickets de compras de Carrefour se recuperan desde el icono junto al importe en Stock → Compras; se retira Consultar compras de los ajustes. Las referencias privadas se conservan al reiniciar y los resúmenes antiguos se resuelven contra el historial de la cuenta.

- Carrefour: conexión al pie del popup, toggles desactivados con el color predeterminado y descripciones de cada opción. La ventana de conexión usa Correo y permite recordar las credenciales localmente de forma voluntaria.

## 0.32.0 — 2026-10-22

- Las tiendas desactivadas muestran el toggle con el color azul grisáceo predeterminado.

- El diccionario comunitario queda reservado a propuestas de iconos por nombres y traducciones; se retiran precios, EAN, referencias y Nutri-Score de envíos, cachés y publicaciones. Se elimina la opción de precios públicos de Carrefour.
- Los precios de la integración proceden exclusivamente de tickets y facturas confirmados por el usuario; se cancelan las antiguas colas de proveedores públicos y se retiran sus precios de las vistas.

- Ajustes de tiendas mediante engranajes sin contador ni listados; Carrefour incorpora cabecera de cuenta y opciones independientes de historial anual y tickets automáticos pendientes de revisión.
- Los tickets automáticos solo se consultan tras completar productos en las listas, como máximo una vez por día; se conservan pendientes sin aplicar stock o precios. Los tickets revisados se muestran en verde y el gráfico mensual es más compacto.
- Iconos comunitarios con términos alternativos y propuestas de varias imágenes por producto.

## 0.31.0 — 2026-10-22

- Conectar o consultar la cuenta de Carrefour incorpora las compras disponibles del último año a Compras y al gráfico, sin descargar tickets ni modificar stock o precios. Los recuentos de artículos desconocidos se omiten; revisar posteriormente un ticket sustituye su resumen sin duplicar el gasto.

- Cuenta Carrefour: si la descarga del PDF devuelve HTTP 5xx, se consulta el detalle del ticket como alternativa. Se verifican la referencia, las líneas, los artículos y los importes; se conserva la detección de duplicados frente al PDF y la confirmación previa de stock/precios.

- Compras muestra el logo de cada tienda y abre el detalle mediante un botón de ticket junto al total. Un gráfico de barras apiladas resume el gasto mensual por tienda a partir de las compras registradas.

- El asistente de tickets muestra un resumen final después de Precios, con totales y las operaciones seleccionadas, antes de confirmar la compra. Precios permite también «Actualizar precios y cerrar».

- Revisión de tickets, paso Stock: cantidad y unidades alineadas a la derecha del nombre en la misma fila, también en móvil.

- Revisión de tickets: las líneas sin vincular a un producto del catálogo se ignoran al continuar o guardar; se elimina el botón de ignorar y se simplifica el texto de ayuda.

## 0.30.0 — 2026-10-22

- Prueba manual de cuenta de Carrefour: conexión y verificación por código, listado paginado de compras y descarga de tickets al asistente de revisión. Sin consultas periódicas ni cambios de stock/precios sin confirmación. Sesiones locales privadas, contraseña no persistida y comandos restringidos a administradores. Las facturas online continúan admitiéndose mediante subida manual de PDF.

- Revisión de tickets: dos productos por fila en Vinculación, Stock y Precios. El nombre del catálogo aparece debajo del nombre del ticket; Stock muestra imágenes y sitúa primero los productos registrados, con el resto plegado en «Productos sin stock registrado». Precios se selecciona pulsando el bloque, con fondo verde y el precio anterior tachado cuando existe.

- Las recetas esperan la confirmación del proveedor de listas y solicitan refrescos acotados si todavía falta el ingrediente o su identificador, sin repetir la llamada de alta. El diagnóstico identifica el ingrediente, la fase y las comprobaciones realizadas si la receta queda incompleta.

- Lista muestra los nombres de Compras recientes sin tachado, tanto en cuadrícula como en filas.

- El mismo asistente PDF admite facturas online de Carrefour: EAN, cantidades, PVP unitario antes de promociones, descuentos por línea y envío separado. Vinculación por EAN ya registrado en el catálogo, revisión manual del resto y comprobación de totales. El PDF original y los datos de cliente o pago no se conservan.

## 0.29.0 — 2026-10-22

- Revisión de tickets con nuevos textos de ayuda y productos delimitados en bloques. Stock se selecciona pulsando el bloque, sin botón lateral; Precios muestra la imagen y el nombre del catálogo y solo admite productos vinculados. Las coincidencias sugeridas por similitud requieren confirmación en Vinculación.

- Revisión de tickets: Vinculación muestra la imagen del producto del catálogo a la izquierda del nombre original del ticket en las líneas vinculadas, con su icono como alternativa.

- Personalización sitúa los selectores de productos por fila al final del bloque, después de todos los colores y sus vistas previas.

- Stock reúne orden y agrupación en un único botón: menor stock → alfabético → categorías → menor stock. La selección se conserva al recargar y la ordenación de Lista sigue siendo independiente.

- Catálogo → Sugerencias muestra únicamente los bloques de tipos de sugerencias. En el calendario de temporada, los badges llevan la imagen a la izquierda del nombre y al 50 % del tamaño anterior.

- Las recetas permiten asignar una imagen mediante URL http/https o ruta local, conservándola al editar. Sus cantidades de ingredientes aparecen centradas horizontalmente.

- Los controles de cantidad con restar y sumar se trasladan de Lista a Catálogo → Productos en filas. Ajustan la cantidad en la lista seleccionada, conservan el paso del producto y se desactivan cuando no está en esa lista. Lista mantiene la cantidad como badge informativo.

- Lista en filas unifica la altura y el radio de los badges; cantidad utiliza el mismo fondo blanco semitransparente que el precio. Las agrupaciones por categoría muestran iconos blancos en Lista y Catálogo.

## 0.28.0 — 2026-10-22

- Ajustes → Nutri-Score permite desplegar cada calificación para consultar sus productos ordenados alfabéticamente, utilizando únicamente los datos guardados.

- Personalización permite guardar los colores inicial y final de Stock, a la izquierda de Recetas, con selectores y vistas previas en paralelo. Los colores también se aplican al progreso del stock, que conserva el aviso rojizo al agotarse.

- Los bloques de recetas y su vista previa en Personalización muestran el texto blanco con cualquier degradado.

- Ajustes muestra solo el texto de la vista activa; el resto de vistas mantiene únicamente su icono en todos los tamaños de pantalla.

- Catálogo elimina el criterio de agrupación «Vinculados» y oculta los productos sin sugerencias al agrupar por Sugerencias.

- Calendario de temporada con botones solo de icono y badges verdes o rojos con el nombre a la izquierda y la imagen a la derecha.

- Catálogo elimina los avisos de éxito en todas sus vistas y en categorías. Se conservan errores, indicadores de carga y mensajes de los lectores al escanear.

- Revisión de tickets con paso actual azul, pasos completados verdes y navegación a pasos anteriores pulsando su cabecera, sin perder la revisión.

- Asistente de tickets: pendientes primero y bloques plegados para productos vinculados o ya incluidos en Stock. Filas de stock compactas con cantidad, unidades e icono de selección naranja, sin precios ni textos de ayuda. Nuevos botones verdes para guardar vinculaciones o stock y cerrar; Continuar en azul.

- Stock y Compras dejan de mostrar confirmaciones de éxito al guardar vinculaciones de tickets; conservan errores e indicadores de carga.

- Catálogo → Sugerencias: retirados el encabezado del mes y el texto de ausencia de productos de temporada al final de la vista.

- Espaciado superior unificado: Catálogo y Ajustes dejan de sumar un margen adicional al relleno común de los apartados. Sus cabeceras usan la misma separación inferior que Stock.

- Lista en filas: cantidad, unidades y botones de restar/sumar reunidos en un badge horizontal, con iconos thick. Se mantienen los pasos configurados, permisos y el color personalizable.

- Recuperado el campo Etiquetas en Características del producto para marcas, tiendas y otros términos. Búsqueda por etiquetas en catálogo y buscador predictivo de Lista, sin distinguir tildes o mayúsculas.

- Nuevo aviso configurable de productos pendientes de incorporar al catálogo: nombres únicos de las listas y códigos de lectores sin vincular, excluyendo descartes y datos ya incorporados. Seguimiento en segundo plano y protección persistente contra repeticiones.

- Lista y Stock permiten agrupar por categorías del catálogo o mostrar todos los productos. Preferencias independientes, soporte para filas y cuadrícula, grupo final sin categoría y conservación del orden por porcentaje o nombre en Stock. Lista ordena alfabéticamente sus productos.

- Lista y Stock ocultan el selector cuando solo hay una lista de compra configurada, sin contar listas pasarela. El botón reaparece al añadir otra lista.

## 0.27.0 — 2026-10-22

- Revisión de tickets: vinculación en filas compactas con selector de catálogo en popup, creación en verde e ignorado reversible en rojo. Se retiran la ayuda inicial y las cantidades y precios del paso de vinculación.

- Stock: «Últimas compras» pasa a llamarse «Compras». Los botones de añadir producto y subir ticket usan el mismo fondo verde que el botón de añadir de Lista.

- Nutri-Score pasa de criterio de agrupación del catálogo a una vista de Ajustes con gráfica A–E, recuentos y porcentajes. Solo incluye productos con datos guardados, cuenta cada ficha una vez y no genera consultas externas al abrirse.

- Nueva vista Ajustes → Notificaciones: destinos múltiples, título y mensaje personalizables para listas que superen un número de productos pendientes y para productos con stock bajo.
- Seguimiento por lista, activación opcional, protección contra avisos repetidos y estado persistente tras reinicios.

- Nueva vista Recetas: ingredientes del catálogo con cantidades y unidades; creación, edición y borrado. Al añadir una receta se suman cantidades en las entradas existentes sin duplicarlas.
- Degradado verde de recetas personalizable y asociaciones con sugerencias manuales y de temporada.

- Categorías de sugerencias personalizadas con nombre, icono MDI, color y selección de productos del catálogo. Admiten varias asociaciones por producto y aparecen al agrupar por Sugerencias.

- Ficha de producto simplificada: hasta seis iconos automáticos con prioridad comunitaria; retirados el buscador, el botón + y los textos de ayuda genéricos.

- Nueva vista Sugerencias en el catálogo: calendario de productos de temporada, asignación a varios meses y eliminación por mes.
- Sugerencias del mes actual listas para añadir a la compra y nuevo criterio de agrupación Sugerencias.

- Cantidades de compra por entrada y lista: valor predeterminado de 1, unidades, cantidad unitaria y paso configurables en la ficha del catálogo. Triángulo verde personalizable en cuadrícula y badge de cantidad con controles +/− en filas. Las cantidades se guardan localmente sin modificar el nombre ni las notas del proveedor todo, se incluyen en los importes estimados y reponen únicamente los productos ya presentes en Stock cuando coinciden las unidades.

- Quince entidades nativas de Home Assistant: datos de la lista principal y estimación de compra por cobertura de tienda, catálogo, categorías, stock bajo, último ticket, lectores y tiendas. Incluye interruptor, frecuencia y hora para la actualización de precios, y sensor binario del consentimiento comunitario. Se actualizan con datos locales y comparten los mismos ajustes que el panel.

- Listas pasarela en Ajustes → Listas: cada entidad todo envía las nuevas incorporaciones pendientes a una lista de compra vinculada, sin duplicados por acentos o mayúsculas. Permite conservarlas o eliminarlas del origen tras transferirlas, con reintentos, estado persistente y registro en Logs. Los productos anteriores a su configuración no se importan.

- Lectores pasa de la navegación principal a una vista de Ajustes, con el mismo icono y controles de configuración, activación y lectura en directo. La gestión de lectores en segundo plano se mantiene activa.

## 0.26.0

- Asistente de revisión de tickets en tres pasos: vinculación con el catálogo, reposición de stock y selección individual de precios. Permite crear productos con su ficha completa, ignorar líneas y guardar solo vinculaciones locales, independientes del stock y excluidas del diccionario comunitario.
- Un producto del catálogo solo puede vincularse a una línea del mismo ticket. El buscador excluye los ya asignados y Home Assistant valida la restricción antes de guardar.
- Los productos identificados que ya están en Stock vienen marcados para reponer; se pueden incorporar otros con cantidades y unidades confirmadas, sin sumar una unidad adicional al crearlos. Se conserva la corrección de reposiciones anteriores y el control de duplicados.
- Stock recupera el botón de añadir manualmente mediante un popup con nombres del catálogo y entrada libre. Retirado el título adicional; las vistas se alinean a la izquierda y sus controles a la derecha en una fila compacta. Subir ticket aparece solo en Últimas compras.

## 0.25.0

- Stock incluye las vistas Stock y Últimas compras, con subida local de tickets PDF electrónicos de Carrefour y revisión antes de confirmar. El historial conserva fecha, tienda, importe, descuentos generales y detalle de los productos; los escaneos y otros formatos todavía no están disponibles.
- Reposición con cantidades reales del ticket, conversión de unidades confirmada por el usuario, correspondencias aprendidas y detección de tickets duplicados. Permite corregir una reposición anterior sin volver a sumarla ni perder consumos posteriores, y evita duplicaciones si la compra se marca después de importar el ticket o durante la confirmación.
- Precios de tickets opcionales como último precio conocido por tienda, sin sobrescribir observaciones más recientes ni repartir cupones generales. Los tickets se procesan localmente y sus precios no se comparten con la comunidad; no se conserva el PDF original ni los datos de pago o fidelización.
- Retirados el buscador y su botón de añadir en Stock. Se conservan los controles de ordenación, lista, vista y subida de tickets; el buscador de Lista mantiene su funcionamiento.

- Popup Actualización de precios con interruptor global, frecuencia desde un día y hora inicial aleatoria persistente. Tiendas y diccionario respetan el periodo; desactivarlo detiene consultas de precios y oculta importes sin borrar el historial. Campos en filas con etiqueta izquierda y control derecho, y botón Guardar.
- Vistas de Ajustes en la misma fila del título, alineadas a la derecha, con navegación compacta y desplazamiento horizontal en pantallas pequeñas.
- Autorización comunitaria en un popup con código e instrucciones. Activar la casilla abre GitHub automáticamente desde la pulsación, conserva un enlace alternativo y cierra el popup al completar la autorización; puede reabrirse sin reiniciar el código.
- Lectores oculta la entidad o Device ID en sus tarjetas y muestra el último uso con formato dd/mm hh:mm. Si no existe una lectura registrada, muestra Último uso: —.
- Stock muestra cantidad y unidades en negrita seguidas del porcentaje entre paréntesis, en texto normal al 50 % de opacidad, en todos los modos de control.
- Stock se ordena de menor a mayor porcentaje por defecto. El criterio numérico compara todos los modos respecto a su cantidad de reposición, sin mezclar porcentajes con cantidades absolutas; los empates se resuelven alfabéticamente y se conserva la elección del usuario.
- En Lista, contador de productos en negrita al mostrar el ticket e importe aproximado en negrita en la vista normal.

## 0.24.0

- Activar Compartir mis datos solicita el envío inmediato del catálogo tras autorizar GitHub, aunque haya una revisión de precios en curso. Conserva el límite de un lote cada 24 horas y las pausas de reintento; las activaciones simultáneas se agrupan sin perder la solicitud.
- Consumo registrado muestra la barra de progreso en sus tarjetas, con la cantidad de reposición como 100 %, y simplifica su nombre en el selector de la ficha.
- Los botones Eliminar producto del stock y Guardar comparten el ancho del pie de su ficha a partes iguales, también en móvil.
- Porcentaje de Stock perecedero calculado como cantidad actual / cantidad de reposición (20 g de 250 g = 8 %), también para el mínimo de compra y la ordenación. La caducidad conserva su plazo independiente y pone el stock a cero al vencer. Caducidad y reposición comparten fila; la casilla y su mínimo también, incluido en móvil.
- En el ticket, cada tienda muestra el importe en negrita y el contador de productos entre paréntesis con un 60 % de opacidad.

## 0.23.0

- Comunidad explica el diccionario automático y sustituye el botón de exportación por la casilla de compartir datos, integrada en el mismo espacio e iniciando la autorización de GitHub al activarla.
- Stock perecedero con fondo de progreso descendente del tiempo restante y color de naranja a rojizo. Mínimo de reposición en porcentaje para perecederos y en unidades para el resto; orden alternativo por menor stock, controles de cantidad y unidad centrados y retirados los contadores generales y la ayuda de recurrencia.
- Ticket de compra con las cuatro tiendas de mayor cobertura en una fila, selección inicial por número de productos con precio y productos sin precio plegados. Badges de importe blanco y contador rojo al seleccionar el ticket; retirado el texto explicativo final.
- Protección de precios comunitarios: variaciones superiores al 50 % respecto al último precio aceptado quedan pendientes hasta recibir tres coincidencias independientes. Recuperación de un commit de datos mediante GitHub Actions, con revocación de precios sustituidos y restauración de la observación local anterior cuando exista.
- Votos compactados por elección y registro comunitario dividido en 16 archivos; límites de 8 MiB por archivo de registro y 16 MiB para el diccionario publicado. Las instalaciones no descargan el registro de votos ni el historial Git.
- Preferencias explícitas de iconos separadas de las confirmaciones independientes, para ordenar recomendaciones sin convertir datos copiados de la comunidad en nuevas verificaciones.
- Sincronización comunitaria con la GitHub App Improved Shopping List Community: consentimiento explícito en Ajustes → Comunidad, autorización mediante código, renovación de tokens y almacenamiento privado sin reutilizar credenciales de HACS.
- Diccionario único de productos en la rama `data`, con consulta diaria anónima, envío diario del catálogo permitido y recuperación de lotes fragmentados sin duplicarlos. Se excluyen listas, stock, NFC, lectores, categorías personales, notas y automatizaciones.
- Validación automática en GitHub Actions con identidad del autor comprobada, límite de un lote por cuenta cada 24 horas, consenso de tres cuentas, exclusión de datos copiados del diccionario, licencias de Iconify contrastadas y lista de bloqueo administrada desde el repositorio.
- Los precios comunitarios se utilizan por referencia exacta durante 24 horas, conservan su fecha original y evitan consultar de nuevo la tienda. El primer precio válido permanece hasta caducar. Se completan traducciones y vinculaciones confirmadas que falten sin sobrescribir elecciones locales; los iconos comunitarios aparecen primero.
- Centros fijos de referencia para todas las tiendas. Retirado el botón y popup del código postal; las instalaciones anteriores migran conservando tiendas activas, favorita, listas y preferencias, sin reutilizar los errores de cobertura de la ubicación anterior.
- Habilitar tiendas ya no consulta la cobertura. Consum utiliza el centro 301 de 46409; las consultas de productos siguen respetando las pausas y los bloqueos del servidor. Los precios de otros centros permanecen guardados con su ámbito original y no se mezclan con los de referencia.

## 0.22.0

- Actualizar ahora vuelve a abrir la revisión activa sin reiniciar ni ampliar la cola, incluso después de una recarga, durante la preparación o mientras hay una petición en curso. La protección se aplica también en Home Assistant si el navegador todavía no ha recibido el estado inicial.
- Guardado confirmado e idempotente del resumen final de precios en Logs, con recuperación tras fallo de almacenamiento o reinicio y protección frente a iniciar otro lote antes de guardarlo. Las referencias bloqueadas por una tienda se descartan sin esperar otros cinco minutos.
- El progreso conserva el estado de revisión finalizada después de recargar, diferencia el resumen pendiente del ya guardado y permite volver a abrir una revisión en curso sin solicitar otra.
- Recurrencia del catálogo y modo Perecedero de Stock coordinados en ambos sentidos, con los mismos días y un único temporizador. Al vencer se pone el stock a cero y se solicita compra sin duplicados; al comprar se suma la reposición configurada y se reinicia el plazo. Se conservan cantidades, preferencias y vencimientos anteriores, y las ediciones pendientes se recuperan tras fallos de almacenamiento o reinicios.
- Los cuatro colores de Personalización comparten una fila: los de pendientes a la izquierda y los de comprados a la derecha, encima de la vista previa correspondiente.
- Retirado el mensaje final «No hay sugerencias nuevas en esta lista» de Catálogo → Nuevos.
- Vistas Productos, Categorías y Nuevos alineadas a la derecha del título Catálogo en la misma fila, también en móvil.
- Buscador del catálogo sin rótulo visible y controles compactos a su derecha en una sola fila también en móvil, conservando el nombre accesible del campo.
- Nuevo criterio «Vinculados» para agrupar el catálogo por tienda. Los productos con varias vinculaciones aparecen en cada tienda correspondiente; los que no tienen ninguna se reúnen en «No vinculados». Compatible con búsqueda, cuadrícula, filas y preferencia guardada, incluso con tiendas desactivadas.
- Vista de ticket al pulsar el importe estimado de la lista: tiendas activas con precios guardados, ordenadas por total conocido, selección de tienda, productos en orden alfabético y separación de productos sin precio. El badge muestra el logo de la tienda seleccionada; el número de productos permite volver a la vista habitual sin cambiar su formato.
- Totales calculados con los últimos precios guardados, sin actualizar tiendas, indicando la cobertura de precios de cada tienda y conservando el importe 0 para los productos sin precio.

## 0.21.0

- Actualizaciones de precios agrupadas en una única entrada final de Logs, con totales, resultados por tienda, referencias, incidencias y diagnóstico técnico. La información del proceso se conserva entre reinicios; la barra de progreso sigue actualizándose en directo.
- Las tiendas sin referencias pendientes no comprueban cobertura. Los nuevos intentos revisan los errores de ubicación guardados en lugar de quedar bloqueados; se conserva el diagnóstico HTTP y se distingue falta de cobertura de un rechazo de red. Avisos sin nombres de tienda repetidos.
- Unificado el fondo rojo de los botones de eliminar en toda la interfaz, incluidos códigos, vinculaciones, listas, lectores, sugerencias, limpieza de compras recientes y confirmaciones.
- Stock pasa a situarse entre Catálogo y Lectores. Cada tarjeta abre una ficha con cantidades decimales, unidades estándar o personalizadas y eliminación con confirmación; retirados los botones de carrito y eliminar de las tarjetas. Los controles rápidos de cantidad solo aparecen en filas.
- Control manual/con lectores, caducidad de perecederos y consumo registrado mediante entidad y estado de Home Assistant. La caducidad pone el stock a cero y solicita reposición; cada uso descuenta la cantidad configurada sin contar arranques ni recuperaciones de disponibilidad.
- Cantidad de reposición configurable al marcar la compra, umbral de stock y lista de destino por producto. Se conservan las cantidades y preferencias existentes, se evitan duplicados en las listas y se registran los movimientos automáticos en Logs.

## 0.20.0

- Nuevo apartado Stock, con inventario común persistente, búsqueda predictiva, cantidades por producto, vistas de cuadrícula y filas, degradado naranja y envío a la lista de compra seleccionada sin duplicados.
- Las acciones de lectores para sumar y restar stock ya modifican el inventario, con protección antirrepetición y registro de movimientos.
- Códigos de barras/QR y NFC en líneas capturadas desde lectores, sin campos manuales. La captura temporal no ejecuta acciones habituales y se libera al cerrar o desconectarse.
- Las acciones de cada producto heredan las del lector salvo excepción elegida por el usuario. Eliminados los badges de categoría de las tarjetas del catálogo.

- Tiendas muestra un badge con el número de productos vinculados y el icono de carrito; al pulsarlo se abre directamente su listado de precios guardados, incluso si la tienda está desactivada. Retiradas las pestañas Productos y Configuración de los siete popups.
- Reparación automática de ubicaciones incompletas antes de actualizar precios manualmente o en la revisión diaria. Si no se indica código postal común se resuelven las ubicaciones predeterminadas, incluidas Consum 46409 y Eroski 48001; los códigos indicados por el usuario se respetan.
- Carrefour admite referencias `R-prod…` cuyo identificador numérico de analítica es diferente de la referencia interna. Se mantiene la comprobación de identidad única y se amplía el diagnóstico de respuestas no coincidentes.
- Fichas sin campos de precio orientativo ni moneda. Las vinculaciones se añaden con + o Enter, muestran logo y nombre de la tienda junto al enlace y usan un botón rojo para eliminar. Se conservan los precios manuales anteriores al editar.
- Personalización sitúa los selectores de productos por fila debajo de las vistas previas. Ajustes → Listas elimina el texto explicativo y la etiqueta Principal redundante; el botón amarillo identifica la lista principal.
- Código postal con texto simplificado y cierre automático tras guardar, sin aviso de confirmación. Retirado el contador de productos del catálogo.
- Pruebas ampliadas de Stock, lectores, captura de códigos, ubicaciones predeterminadas, referencias de Carrefour, vinculaciones con Enter y presentación móvil y de escritorio.

## 0.19.0

- Código postal común para todas las tiendas desde un nuevo botón de ubicación junto al reloj de Ajustes → Tiendas. Se comprueban las tiendas activas al guardar; las desactivadas lo usan al habilitarlas. Eliminados los campos de ubicación independientes de los popups.
- Resolución automática del almacén de Mercadona, centro de Carrefour y región de Alcampo. Alcampo utiliza una sesión anónima temporal y el token CSRF que proporciona su web; verificado con el código postal 28024, sin guardar cookies ni tokens ni usar cuentas de usuario.
- Sin código postal se usan ubicaciones de referencia indicadas en el popup. Si se indica uno y falla una tienda, se muestra el error, se conservan los precios anteriores y no se consulta una ubicación diferente. Cambiar la ubicación no actualiza los precios.
- Ajustes → Listas con botón rojo de eliminar y estrella para seleccionar una única lista principal, resaltada en amarillo. Vistas previas de productos pendientes y comprados en la misma fila en Personalización.
- Más espacio bajo el título del popup de agrupación del catálogo.
- Pruebas de ubicación común, sesiones anónimas, persistencia, permisos, errores de cobertura, conservación de caché e interfaz móvil y de escritorio.

## 0.18.0

- Nuevas tiendas Consum, La Sirena, Eroski y DIA, con configuración por código postal, logos y precios separados por ubicación. Se integran en la revisión diaria y manual de los productos pendientes, conservando el último precio conocido ante errores.
- Consum y La Sirena admiten enlaces o ID; La Sirena comprueba la variante y el precio de entrega del centro elegido. Eroski utiliza una sesión anónima propia y selección de centro de recogida; necesita el enlace completo de la ficha. DIA admite enlaces o ID y utiliza urllib estándar en el executor de Home Assistant para realizar las consultas que recibían 403 con aiohttp. No requieren cuentas ni claves; todas las peticiones de precios respetan cinco minutos de separación.
- Retirado Lidl de las tiendas y las consultas. La migración conserva los productos, códigos de lectores, listas y datos de las demás tiendas.
- Catálogo con orden alfabético o agrupación por categoría o Nutri-Score. El selector de categorías se sustituye por los controles de agrupación.
- Lectores con acción por defecto y posibilidad de sobrescribirla en cada producto. El estado activo se maneja desde el toggle de la tarjeta; retirado el acceso directo a sugerencias. Las acciones de stock siguen reservadas para un desarrollo posterior.
- Logs pasa a ser una vista de Ajustes. Popups de tiendas con navegación uniforme de Productos y Configuración; retirados los contadores de las tarjetas. Se evita preparar una revisión nocturna cuando todas las tiendas están desactivadas.
- Pruebas ampliadas de interfaz, permisos, selección regional, sesiones anónimas, ejecución sin bloquear Home Assistant, caché, migraciones y pausas de actualización.

## 0.17.0

- Lidl en Ajustes → Tiendas, con selección de región, tienda favorita y vinculaciones por enlace o ID en las fichas de productos. Consulta su API pública sin cuenta, cookies ni claves y utiliza el precio general vigente de la región elegida, excluyendo ofertas futuras y precios exclusivos de Lidl Plus. Respeta la cola de productos pendientes y los cinco minutos entre peticiones; conserva el último precio conocido y señala las ofertas finalizadas. Verificado desde desarrollo con la referencia 11107037 para Madrid: 2,89 EUR.
- Importe aproximado junto al contador de la lista de la compra, calculado con los últimos precios guardados, sin consultas externas. Los productos sin precio cuentan como cero.
- Filas de Lista con nombres alineados a la izquierda, logo de la tienda en el precio y badge de Nutri-Score. En móvil, la categoría muestra solo su icono. Catálogo adopta la misma alineación y limita el botón de editar a la vista de filas.
- Fichas de productos y categorías sin botón Cancelar; Eliminar aparece junto a Guardar y sigue solicitando confirmación. Texto de recurrencia simplificado.
- Popups de tiendas con precios guardados accesibles aunque estén deshabilitadas, contador en el pie y sin botones individuales de actualización ni Cerrar. Tiendas ordenadas alfabéticamente, menos opacidad al deshabilitarlas y fondo verdoso al activarlas. Ajustado el espaciado del horario de revisión.
- Logo local de Mercadona aportado por el usuario y logo local de Lidl. Botones de Comunidad con iconos más pequeños y contenido alineado a la izquierda.
- Pruebas ampliadas de Lidl, selección regional, vigencia, identidad de productos, consultas anónimas, permisos, caché, pausas y presentación de la interfaz.

## 0.16.0

- Nueva vista de filas en Lista y Catálogo → Productos, alternable con la cuadrícula y recordada en el navegador. Muestra imagen o icono, nombre, categoría y último precio guardado; prioriza la tienda favorita, después el precio más reciente de otras tiendas y finalmente el precio manual. No provoca consultas a los supermercados. Se mantienen las acciones de compra y edición.
- En el catálogo, los botones de añadir producto y cambiar vista se sitúan a la derecha del selector de categorías. Retirado el botón de actualizar catálogo y renombrada la vista Sugerencias como Nuevos.
- Alcampo utiliza las cabeceras anónimas verificadas de su API pública para corregir el rechazo HTTP 403 observado. Comprobado desde desarrollo con el producto 10739: precio, disponibilidad y EAN. Conserva la región configurada, los intervalos y el último precio ante errores; el acceso desde Home Assistant debe verificarse en cada instalación.
- La eliminación de productos y categorías se realiza desde el final de sus fichas, con confirmación. Retirados los botones de eliminar de las tarjetas; borrar un producto del catálogo conserva los elementos de las listas.
- Tiendas abre el progreso de actualización en un popup y permite configurar la hora diaria desde un botón de reloj. Dos tiendas por fila en pantallas grandes, nuevos logos y última actualización en el pie.
- Comunidad incorpora los textos revisados, botón negro de Patreon y botones de igual ancho con iconos Font Awesome del mismo tamaño.
- Pruebas ampliadas de consultas de Alcampo, precios guardados, cambio de vistas, controles del catálogo, edición, eliminación y presentación en móvil y ordenador.

## 0.15.0

- Carrefour consulta precios mediante el endpoint JSON de su web, con referencia y centro `sale_point`, sin cookies ni identificadores de sesión. Sustituye la descarga de HTML que devolvía 403. Verificado desde desarrollo con HTTP 200 y 2,69 EUR para la referencia 491998, tanto con enlace como con ID; el acceso desde cada Home Assistant sigue dependiendo de la tienda.
- Nueva vista Configuración en el popup de Carrefour para guardar un centro de seis dígitos, inicialmente `005290`. Se conservan los ceros iniciales y la selección al activar o desactivar la tienda. Las cachés quedan separadas por centro y se descartan respuestas tardías de una configuración anterior.
- Validación de referencia y precio en EUR antes de guardar. Los EAN recibidos son metadatos y no cambian los códigos del lector. Las respuestas vacías, ambiguas o inválidas y los errores conservan los precios anteriores. Logs → Tiendas registra cuándo comienza una consulta, diferenciándola de la cola.
- Un único botón Actualizar ahora en la cabecera de Tiendas revisa las tiendas activas, solo para productos vinculados pendientes en las listas. Retirados los botones individuales y las confirmaciones de referencias en cola. Se mantienen las pausas de cinco minutos y los errores visibles.
- Fecha de la última actualización correcta a la izquierda del botón, en formato dd/mm hh:mm y zona horaria de Home Assistant, actualizada en directo. Icono de actualizar dentro del botón.
- Comunidad añade el icono de descarga a Exportar mis iconos y un botón azul de Telegram para unirse a la comunidad en una nueva pestaña.
- Pruebas ampliadas de consulta JSON sin credenciales, coincidencias de producto, centros, persistencia, caché, permisos e interfaz.

## 0.14.0

- Botón Actualizar ahora en cada tienda para revisar los precios de sus referencias vinculadas pendientes en las listas, incluso si ya se consultaron hoy. Respeta los cinco minutos entre peticiones y las pausas indicadas por la tienda, evita duplicar una cola activa y conserva los precios anteriores ante errores.
- Contador de productos del catálogo vinculados a cada tienda junto a su interruptor. Nombres centrados verticalmente y nuevo logo de Alcampo.
- Selección de una única tienda favorita mediante corazones a la derecha del engranaje: corazón rojo relleno para la favorita y contorno para las demás. Retirados el desplegable y el texto Favorita.
- Selector de tienda, enlace o ID y botón de añadir en una sola fila de la ficha del producto, con alturas iguales, icono centrado y flecha del desplegable separada del borde. Retirados los textos explicativos indicados de la ficha y de Ajustes → Tiendas.
- Pruebas ampliadas de actualización manual, permisos, deduplicación, pausas, recuperación tras reinicio, conservación de precios, selección de favorita e interfaz móvil.

## 0.13.0

- Vinculaciones por enlace o ID con Mercadona, Carrefour y Alcampo en Información adicional del producto, sin exigir EAN. Los códigos de los lectores se conservan de forma independiente.
- Actualización diaria desde Home Assistant a las 01:00 por defecto, con horario configurable y un mínimo de cinco minutos entre peticiones. Solo se consultan productos pendientes en las listas configuradas; las referencias compartidas se consultan una sola vez.
- Cola y pausas persistentes tras reiniciar, comprobación de productos todavía pendientes y recuperación de listas temporalmente no disponibles. Se conserva el último precio conocido para todo el catálogo ante compras, retiradas de la lista o errores.
- Retirados el feed de Carrefour en GitHub y su dependencia de Aguacatec. Las referencias anteriores y sus precios guardados se recuperan cuando están disponibles. Abrir las fichas o actualizar su vista solo consulta datos guardados.
- Alcampo permite configurar una región opcional. Progreso de la revisión nocturna en directo y diagnóstico en Logs; los errores 403/429 pausan la tienda sin borrar precios. Los 403 observados en Alcampo y Carrefour durante las pruebas siguen siendo una limitación del acceso externo.
- Logo de Carrefour y separación entre los bloques de tiendas. Botón de cierre en los popups y ajustes de textos, vistas y presentación de precios.
- Pruebas ampliadas de vinculaciones, conservación de precios, horario, permisos, recuperación tras reinicio, respuestas tardías e interfaz móvil.

## 0.12.0

- Carrefour en Ajustes → Tiendas, con activación independiente y selección de tienda favorita cuando hay varias habilitadas. Su popup muestra los productos del catálogo con coincidencia exacta de EAN, precio, moneda y enlace original de afiliado.
- Precios de Carrefour en Información adicional de la ficha del producto, con fecha de publicación y aviso cuando se conserva una descarga anterior. No sustituyen el precio manual ni el Nutri-Score de Open Food Facts. El feed no tiene precios por código postal.
- Consulta diaria de un catálogo de cinco campos alojado en la rama de datos de GitHub, sin credenciales de Awin o GitHub en Home Assistant. Utiliza ETag, deltas y descarga completa de recuperación, valida la integridad y conserva la última copia válida ante errores. Actualizar los precios no requiere nuevas versiones de HACS.
- Exportador validado, publicador atómico y enlace de referencia con Aguacatec para preparar la descarga periódica del feed. La disponibilidad de precios requiere configurar y publicar ese catálogo desde Aguacatec; esta versión no activa el servidor ni publica datos reales por sí sola.
- Mercadona continúa automáticamente todos los códigos del lote tanto en revisiones manuales como automáticas, manteniendo las pausas entre peticiones. Los puntos internos de continuación ya no requieren volver a pulsar el botón. Barra de progreso más gruesa y visible durante ambas revisiones.
- Pruebas ampliadas de exportación limitada a los cinco campos, validación de códigos, deltas, integridad, conservación de precios, permisos, selección de favorita y precios en la ficha del producto.

## 0.11.1

- Sustituida la búsqueda de Mercadona que devolvía HTTP 403 por Algolia, la alternativa incluida en su cliente web público. No requiere cuenta, claves del usuario ni asociaciones manuales. Se buscan candidatos por el nombre del catálogo y, cuando ya está guardado, por el nombre comercial de Open Food Facts; cada referencia se comprueba en la API directa y solo se incorpora si coincide exactamente el EAN.
- Las consultas correctas sin coincidencias se muestran como resultados sin coincidencia, sin errores ni penalización. Un código sin revisar o con una búsqueda incompleta no se considera no encontrado. La comprobación se limita a los candidatos obtenidos; no prueba la ausencia del producto en toda la tienda.
- Búsquedas paginadas con avance persistente, caché de fichas por almacén y continuación de lotes sin reiniciar los códigos ya revisados. Las referencias identificadas actualizan su precio directamente y vuelven a verificar su EAN. Se mantienen cinco segundos entre peticiones y el progreso en directo incluye las referencias comprobadas.
- Una pausa guardada del antiguo buscador no bloquea al proveedor nuevo. Los errores de las consultas actuales conservan los precios previos y sus pausas de reintento; después de un 403, abrir el popup no vuelve a consultar automáticamente ni alarga la espera.
- Verificado con consultas reales desde el entorno de desarrollo: coincidencia exacta para 8430543025611 y resultado sin coincidencia para 8721201901058. El acceso sigue dependiendo de los servicios externos y debe comprobarse desde cada Home Assistant.
- Pruebas ampliadas de coincidencias exactas, ausencia de candidatos, referencias ambiguas, paginación, continuación tras reinicio, migración de pausas, cambios de configuración y errores HTTP.

## 0.11.0

- Recurrencia en Automatización de la ficha del producto: permite comprar cada X días en la lista principal. Funciona con el panel cerrado, conserva el calendario tras reiniciar, evita duplicados pendientes y recupera entradas completadas cuando el proveedor lo permite. Registra los resultados y los errores en Logs.
- Mercadona respeta un mínimo de cinco segundos entre todas las peticiones, incluidas las búsquedas alternativas por nombre, igualando la pausa del flujo original de n8n.
- Ante errores de Mercadona se conserva el precio anterior y se pausa progresivamente la consulta: inicialmente 15 minutos para HTTP 403, cinco minutos para HTTP 429 y un minuto para otros errores, respetando esperas mayores indicadas por el servidor. La pausa persiste tras reiniciar y bloquea el botón manual hasta la hora indicada.
- Barra de progreso en directo al forzar la actualización: códigos revisados, estado de búsqueda y tiempo estimado del lote. Se mantienen los lotes de hasta 20 códigos y unos 35 segundos; un error o un lote parcial no se presenta como revisión completa.
- Nuevo filtro Tiendas en Logs e información técnica desplegable de consultas, errores y reintentos: estado HTTP, almacén, EAN, tiempos y referencias de bloqueo disponibles, sin conservar cuerpos de respuesta, cookies ni credenciales. Un HTTP 403 sigue siendo un rechazo de acceso del servicio externo; las pausas no garantizan que Mercadona permita consultar su buscador.
- Sugerencias de iconos en una sola fila adaptable e iconos representativos en las vistas de la ficha del producto.
- Comunidad incluye el enlace al repositorio para aportar diccionarios mediante Issues y los enlaces de Telegram y Patreon de Aguacatec. Texto de exportación y botón alineados en una fila.
- Engranaje de tiendas sin contenedor visible y logos con mayor padding sobre fondo blanco, adaptado a móvil.
- Pruebas ampliadas de recurrencia, antirrepetición, pausas persistentes, diagnóstico seguro, progreso WebSocket en directo, permisos y presentación móvil.

## 0.10.0

- Tiendas se presenta en bloques horizontales con logo, nombre, interruptor y engranaje. Mercadona utiliza el logo indicado y abre un popup con las vistas Productos y Configuración.
- Consulta de productos del catálogo con EAN/GTIN válido coincidente exactamente con Mercadona, mostrando precio, referencia, disponibilidad y fecha de consulta por almacén. Caché de seis horas, lotes de hasta 20 códigos y actualización manual para administradores. No sustituye el precio manual de las fichas ni ejecuta consultas periódicas en segundo plano.
- Los errores de consulta conservan los precios anteriores y aplican una espera antes de reintentar. La prueba real desde el entorno de desarrollo devuelve HTTP 403 de Mercadona; la conectividad debe comprobarse desde Home Assistant. No se garantiza el acceso al buscador externo.
- Configuración de código postal en el popup, también con la tienda deshabilitada, conservando los ajustes ante errores.
- Botón azul para vincular códigos escaneados. Abre un popup con buscador predictivo sin diferencias de tildes o mayúsculas y botones Asignar y Cancelar. Solo Asignar guarda el código; conserva los demás datos y acciones del producto y no ejecuta lecturas pasadas.
- Icono de papelera delante de Limpiar productos en Compras recientes.
- Eliminado el espacio reservado por sugerencias de iconos vacías. Actualizado el texto de procedencia y retirado el botón Buscar en Flaticon.
- Pruebas ampliadas de interfaz móvil, configuración, selección predictiva, persistencia de precios, coincidencias de EAN, permisos y errores externos.

## 0.9.1

- Botón azul con `mdi:eye-outline` a la izquierda de Editar en cada lector. Abre la información de su entidad en el popup nativo de Home Assistant, con el estado actualizado en directo.
- Los lectores NFC basados en eventos, sin entidad propia, muestran un popup con código, producto identificado, resultado y hora de la última lectura, actualizado en directo.
- La consulta está disponible también para usuarios sin permisos de administración. Pruebas de apertura desde el panel, actualizaciones de lecturas y presentación segura de los códigos.

## 0.9.0

- Nueva vista Ajustes → Tiendas con Mercadona. Permite habilitarla, consultar por código postal el almacén asignado y conservarlo tras reiniciar. La tienda habilitada queda como favorita. Los errores conservan la configuración anterior; no se asignan almacenes por defecto. Solo los administradores pueden cambiarla. Esta versión prepara la configuración; todavía no consulta precios ni vincula referencias de Mercadona con productos del catálogo.
- Nutri-Score de Open Food Facts en Información adicional cuando existe para un código de barras válido, con caché, procedencia y resultados separados si hay varios códigos.
- Ficha de producto dividida en Características principales, Información adicional y Automatización. Retirados los campos Etiquetas, Icono y Notas del formulario, conservando sus datos antiguos.
- Ajustes → Comunidad permite exportar un ZIP con el diccionario de iconos local para revisión del mantenedor. Las sugerencias del diccionario comunitario de GitHub se muestran antes de Iconify, por aportaciones revisadas; no hay envíos automáticos ni recuento de usos globales.
- Hasta cinco sugerencias automáticas de iconos a color y un botón + para recorrer alternativas, junto con búsqueda manual en Flaticon por nombre. Cuando no hay resultados se oculta + y se indica que puede escribirse otro término o una URL.
- Botón Limpiar productos junto a Compras recientes para eliminar los completados de la lista seleccionada, si el proveedor lo permite.
- Corregido el centrado de las acciones de categorías y unificado su estilo con las tarjetas de productos. Iconos representativos en las vistas de Ajustes. Ocultadas las confirmaciones de éxito en Catálogo → Productos.
- Pruebas ampliadas de interfaz, permisos, persistencia, exportación, consultas externas y respuestas tardías.

## 0.8.1

- Iconos y círculos de categoría más grandes en los productos de Lista, conservando el formato circular, la sombra y el escalado adaptable.
- El botón «+» de las sugerencias de iconos muestra otras tres propuestas en los mismos contenedores, sin abrir páginas externas. Reutiliza los resultados disponibles y carga más cuando hace falta, sin saltarse opciones entre lotes.
- Campo «URL Imagen/Icono» junto a las sugerencias para indicar una imagen propia. La URL escrita manualmente se respeta aunque termine después una descarga de icono pendiente.
- Pruebas ampliadas de navegación entre iconos, recuperación tras errores y guardado de imágenes manuales.

## 0.8.0

- Nuevo apartado Logs (`mdi:format-list-group`), con historial persistente de las últimas 1.000 entradas, búsqueda y filtros por actividad y origen. Registra cambios reales de listas, compras y recuperaciones, catálogo, categorías, configuración y uso de lectores; identifica automatizaciones cuando Home Assistant conserva el contexto y muestra los orígenes desconocidos como tales.
- Sugerencias de iconos directamente en la ficha, debajo del nombre del producto, sin botón ni popup adicional. Se actualizan automáticamente al escribir, agrupan las pulsaciones y muestran tres propuestas a color sin nombres visibles y un cuarto bloque `+` que abre la búsqueda completa en Iconify en otra pestaña o ventana.
- Corregida la búsqueda de productos antiguos sin traducción: se obtiene y guarda el nombre inglés al mostrar sus sugerencias, sin exigir guardar otra vez ni provocar conflictos con la ficha abierta. Las búsquedas escritas manualmente se respetan.
- Selección de imágenes con protección frente a respuestas tardías y bloqueo de Guardar mientras se descarga el icono. Las imágenes y su atribución siguen guardándose en Home Assistant.
- Añadir desde Catálogo no muestra mensajes de confirmación y bloquea las tarjetas de productos ya pendientes. Antes de añadir se comprueba el contenido actual, se agrupan pulsaciones equivalentes y se recupera por identificador una entrada comprada para evitar duplicados.
- Texto «Por comprar» sustituido por «Lista de la compra» y «Comprados» por «Compras recientes» en la vista Lista.
- Productos del catálogo con el botón de editar siempre naranja/amarillo y el contenido centrado verticalmente sin reservar espacio para las acciones. Botones de editar y eliminar categorías juntos en la esquina superior derecha.
- Pruebas ampliadas del historial, persistencia y orígenes, traducción y selección automática de iconos, duplicados y disposición móvil.

## 0.7.0

- Traducción automática del nombre del producto del español al inglés mediante MyMemory al guardar la ficha. La traducción se conserva en Home Assistant y se reutiliza para buscar iconos; se actualiza al cambiar el nombre. Los fallos o límites del servicio no impiden guardar el producto.
- Al corregir el nombre de un producto desde Sugerencias, se actualiza también en la lista original, conservando su estado y demás datos. Los errores del proveedor permiten reintentar sin duplicar la ficha del catálogo.
- Coincidencias de productos y descartes sin distinguir tildes, mayúsculas, caracteres equivalentes ni espacios sobrantes.
- Tarjetas cuadradas en Catálogo → Productos: pulsar el bloque añade a la lista; los controles circulares permiten editar con el color de la categoría o eliminar con fondo negro y confirmación.
- Tarjetas y botones de categorías cuadrados, con un máximo de cinco columnas en ordenador y dos en móvil.
- Nombres de productos más grandes y con el mismo tamaño en Lista y Catálogo. Distintivos de categoría de Lista circulares, sin borde, con sombra e icono centrado.
- Pestañas del catálogo compactas en móvil: solo la vista activa muestra texto, conservando los iconos de las demás vistas.
- Pruebas ampliadas de persistencia de traducciones, errores y cuotas, corrección de nombres, eliminación de productos y disposición de tarjetas y pestañas.

## 0.6.0

- Buscador gratuito de iconos de Iconify desde la ficha del producto, sin clave API: cinco alternativas por página, búsqueda editable y navegación entre resultados. Los términos no se traducen automáticamente.
- Guardado local del icono seleccionado, con autor, colección, procedencia y licencia. Los archivos elegidos siguen disponibles sin Internet y tras reiniciar Home Assistant.
- Cabecera móvil compacta: logo de la integración y nombre del apartado activo; los demás apartados muestran solo su icono.
- Vistas del catálogo con los iconos mdi:view-grid para Productos y mdi:label para Categorías.
- Imágenes, iconos y nombres del catálogo adaptados al número de columnas, siguiendo el escalado de la lista.
- Distintivos de categoría del catálogo circulares, sin borde, con sombra e icono centrado.
- Botones de editar en amarillo/naranja y de eliminar o descartar en rojo, sin bordes. Las acciones de cada categoría permanecen en una sola fila incluso en tarjetas estrechas.
- Interruptores de lectores con fondo rojo cuando están apagados y verde cuando están encendidos.
- Corregido el contraste automático que mostraba en negro los productos comprados: el degradado predeterminado mantiene texto e iconos blancos, también en la vista previa de Ajustes.
- Nuevas pruebas de búsqueda y descarga de iconos, almacenamiento, permisos de acceso, respuestas tardías y disposición de tarjetas en móvil y ordenador.

## 0.5.0

- Consulta de códigos de barras desconocidos en Open Food Facts para sugerir un nombre y posibles coincidencias con productos del catálogo, con caché y límites de consultas. La incorporación o asociación requiere confirmación.
- Sugerencias agrupadas en productos de la lista y productos escaneados, con secciones plegadas inicialmente y acciones mediante iconos.
- Tarjetas cuadradas de la lista con tamaño de imagen, icono y nombre adaptado al número de columnas. Catálogo y categorías comparten la configuración de columnas de Ajustes.
- Productos del catálogo incluidos en la lista con el mismo degradado configurado para los pendientes y texto e iconos blancos.
- Icono de categoría como alternativa para los productos sin imagen ni icono propio; distintivos del catálogo con sombra y de la lista con borde blanco.
- Botones de productos y categorías solo con iconos, navegación con iconos y barra de acciones alineada a la derecha. Eliminado el filtro de etiquetas.
- Creación de categorías desde la ficha de un producto, conservando los datos introducidos.
- Eliminados los campos Marca y Formato de los productos, con migración de los datos anteriores.
- Lectores con icono de tipo, nombre y entidad centrados, interruptor de activación y tiempo desde el último uso. Acceso directo a Sugerencias y acciones solo con iconos.
- Ampliadas las pruebas de interfaz, permisos, consultas externas y migración del catálogo.

## 0.4.1

- Corregido un error de compatibilidad con Home Assistant que interrumpía el arranque del panel, dejaba Ajustes cargando e impedía mostrar las listas y sus productos.
- Pruebas de interfaz con la misma capa de compatibilidad de elementos personalizados utilizada por Home Assistant, incluyendo carga de listas, personalización y operaciones de compra.

## 0.4.0

- Nuevo apartado Lectores para configurar lectores de códigos de barras, QR y NFC mediante entidades de Home Assistant o eventos de etiquetas NFC.
- Asociación de varios códigos a cada producto y selección de una acción por producto y lector, con lista de destino configurable y la principal por defecto.
- Protección contra lecturas repetidas, sin duplicar productos pendientes y recuperando los comprados cuando el proveedor lo permite.
- Códigos desconocidos como sugerencias para crear un producto o asociarlos a uno existente, con descartes persistentes.
- Acciones de añadir o quitar stock disponibles para configurar; su ejecución queda pendiente de implementar el inventario.
- Personalización de los degradados de productos pendientes y comprados y del número de columnas en móvil y ordenador.
- Tarjetas de la lista que cambian entre pendiente y comprado al pulsarlas, sin botones interiores.
- Alta desde sugerencias mediante la ficha completa del producto y botones Añadir y Editar del catálogo con texto más pequeño y el mismo ancho.
- Filtro de categoría al pulsar su icono en las tarjetas del catálogo.
- Eliminado el texto introductorio de la vista Lista.

## 0.3.0

- Nuevo apartado Ajustes (`mdi:cog`) para añadir entidades `todo`, quitar listas de la interfaz y elegir una principal, con configuración compartida y persistente en Home Assistant.
- Barra compacta en Lista con buscador predictivo, botón de añadir (`mdi:plus-thick`) y popup de selección de listas (`mdi:format-list-checks`).
- Búsqueda predictiva en el catálogo por nombre, marca, código de barras o etiquetas, con selección mediante teclado o toque.
- Productos de Lista y Catálogo en cuadrícula, con imagen o icono y nombre centrados, icono `mdi:shopping` por defecto y distintivo de categoría con su color.
- Gestión de categorías: crear, editar y eliminar, asignando icono MDI y color. Se conservan los productos al quitar una categoría.
- Vista Sugerencias (`mdi:creation`) para incorporar rápidamente al catálogo productos de la lista seleccionada, con descartes persistentes y sin repetir nombres.
- Degradado rojo para productos pendientes en la lista seleccionada y precio oculto en las tarjetas, manteniendo los datos guardados.
- Catálogo compartido sin selector de listas, botones Añadir y Editar con sus iconos y eliminación de los textos auxiliares solicitados.
- Migración de categorías y listas de instalaciones anteriores, sincronización entre sesiones y comprobaciones de permisos en Ajustes.

## 0.2.0

- Cabecera con logo, título y versión juntos, sin un fondo diferente al del panel.
- Navegación a la derecha entre Lista y Catálogo, con el icono `mdi:view-grid`.
- Catálogo local compartido, guardado en el almacenamiento de Home Assistant.
- Alta y edición de productos con categoría, etiquetas, marca, formato, código de barras, precio orientativo, moneda, imagen mediante URL y notas.
- Búsqueda y filtros por categoría y etiqueta.
- Añadir productos del catálogo a la entidad `todo.*` seleccionada.
- Actualizaciones del catálogo entre sesiones y detección de ediciones simultáneas.

## 0.1.2

- Icono `mdi:shopping` para el acceso al panel desde el menú lateral.

## 0.1.1

- Logo propio de la integración, incluido localmente para Home Assistant.
- Logo en la cabecera del panel y en la documentación del repositorio.
- Se conserva el archivo original facilitado por TitoTB.

## 0.1.0

- Primera versión de la integración Improved Shopping List.
- Configuración visual para seleccionar una entidad `todo.*` existente.
- Panel propio en español, adaptado a móvil y accesible desde la barra lateral.
- Selección de lista, consulta de productos pendientes y comprados, alta de productos y cambio de estado.
- Actualización del panel mediante las suscripciones nativas de Home Assistant.
- Controles adaptados a las operaciones que admite cada proveedor.
- Estructura de instalación para HACS y publicación de versiones mediante etiquetas Git.

Esta versión todavía no incluye lector de códigos, catálogo propio, precios ni procesamiento de PDF.
