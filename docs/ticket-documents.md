# PDF y creación de productos desde tickets

Disponible desde la versión 0.91.0.

## PDF originales

Al subir un PDF compatible o recuperar un ticket digital de Mercadona, se conserva su contenido original en `.storage`, dentro del dominio privado de Dev. No se publica en `/local`, en el catálogo comunitario ni en GitHub. Se deduplica por identidad del ticket y se mantiene el primer original. Los archivos forman parte de la copia de seguridad de la configuración de Home Assistant.

En la cabecera de la revisión y del detalle de compra aparece **Ver ticket PDF**. Solo un administrador puede solicitar el documento mediante la conexión autenticada de Home Assistant. El navegador lo abre en una pestaña local; si bloquea la pestaña, hay que permitirla. Los tickets de otras fuentes que solo proporcionan datos estructurados no tienen un PDF original.

Para compras antiguas de Mercadona, abre **Ajustes → Mercadona → Cuenta → Ticket digital → Recuperar PDF antiguos del correo**. Se buscan las compras guardadas que aún no tienen PDF, también en correos ya procesados y desde la fecha de la compra más antigua pendiente. El buzón se abre en solo lectura. Se exige coincidencia de identidad, fecha e importe; los mensajes ausentes o que no coinciden quedan sin enlazar. Puedes repetir la operación: los originales ya guardados se conservan. No se importan compras nuevas ni se vuelven a aplicar Stock, Lista, precios o confirmaciones automáticas.

Cada PDF admite hasta 2 MB; el archivo privado admite 2000 originales. Si un documento ya no está en el buzón configurado, este proceso no puede recuperarlo.

### Reconexión y precios del ticket (desde 0.91.1)

**Cambiar conexión → Probar y conectar** comprueba el acceso, consulta el historial si está activado y busca los originales pendientes de compras guardadas. Si falla la búsqueda o el guardado después de conectar, se conserva la conexión y se muestra qué operación quedó pendiente. El botón **Recuperar PDF antiguos del correo** permite repetir solo la recuperación de documentos.

Las excepciones al abrir la carpeta se reintentan una vez con una sesión nueva en solo lectura. El log indica si fue una desconexión de sesión, una espera agotada, un fallo de red o una excepción de protocolo, junto al número de intentos. No incluye la respuesta privada del servidor. Una contraseña rechazada o una carpeta inexistente no provocan reintentos de acceso.

En **Vinculación**, cada línea muestra el precio del ticket. Para varias unidades se indican el precio unitario y el total; cuando el ticket aporta una cantidad al peso y su tarifa, se muestran con sus unidades. Un importe desconocido se indica como no disponible, nunca como cero. Esta información procede del ticket y se mantiene al vincular el producto.

## Crear un producto desde una línea

### Idioma y formatos de Mercadona (desde 0.91.2)

En **Ajustes → Mercadona → Cuenta → Idioma del ticket y del catálogo**, elige **Catalán** o **Castellano**. El valor inicial es catalán, también al actualizar desde una versión sin este ajuste. Según la localidad, las descripciones del ticket pueden venir en cualquiera de los dos idiomas; la selección determina el catálogo consultado y el idioma de las fichas recuperadas. No modifica el PDF ni traduce las descripciones. Se puede guardar sin conectar el correo ni la tienda online. Cambiarlo no renombra productos existentes ni elimina vinculaciones.

En tickets de Mercadona, `LLET SEMI P6` busca `LLET semidesnatada` en el catálogo elegido y conserva `P6` como requisito de seis unidades por pack. `LECHE SEMI P6` sigue el mismo proceso en castellano. El número de packs comprados procede de la columna de cantidad del ticket: dos packs no se convierten en doce packs. Se comparan descripción, unidades incluidas, contenido cuando consta y precio por unidad de compra. El dato de unidades procede del catálogo oficial, no del importe ni de suponer que seis litros siempre equivalen a seis envases.

Una única coincidencia comprobada permite recuperar la ficha; los empates, formatos desconocidos, precios aproximados o búsquedas truncadas mantienen la elección **Usar**. Se consultan hasta 50 candidatos de Mercadona para no reducir la comparación a los diez primeros. El producto requiere **Guardar producto** y la vinculación del ticket se conserva al guardar las vinculaciones o continuar la revisión, igual que antes. Se guarda localmente por tienda y descripción original, por lo que cambiar el idioma de búsqueda no obliga a asociar otra vez los mismos tickets.

**Crear producto** abre directamente Alternativas e inicia la búsqueda con la descripción de la línea y su tienda. Mercadona usa el almacén del código postal configurado. Se compara el precio de una unidad o envase, en céntimos, con los resultados de búsqueda. No se usa el total de varias unidades ni se compara con un precio por kilo.

Solo se recupera una ficha automáticamente si hay una única coincidencia de precio, los términos de la descripción son compatibles y la búsqueda no está truncada. Se reconocen algunas equivalencias habituales entre catalán y castellano, como «salmó/salmón» y «gossos/perro». Si hay varios precios iguales, una descripción abreviada que no se puede validar, una compra al peso o un precio distinto, las opciones quedan visibles para elegir **Usar**. Las tiendas que solo permiten buscar en su web conservan ese enlace manual.

La recuperación rellena una alternativa en el borrador. Puedes cambiarla antes de **Guardar producto**. No confirma el ticket ni actualiza Stock o Lista por sí sola.

## Panel cargado antes de actualizar

El panel comprueba la versión del servidor al abrirse, al volver a la pestaña, al reconectar y cada minuto mientras está visible. Si difieren, muestra **Recargar panel**. La recarga pide confirmación; guarda primero las ediciones que quieras conservar. Esta comprobación estará disponible después de cargar por primera vez la versión que incorpora el aviso.
