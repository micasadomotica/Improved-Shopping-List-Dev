# PDF y creación de productos desde tickets

Cambios locales pendientes de publicar, preparados sobre 0.90.6.

## PDF originales

Al subir un PDF compatible o recuperar un ticket digital de Mercadona, se conserva su contenido original en `.storage`, dentro del dominio privado de Dev. No se publica en `/local`, en el catálogo comunitario ni en GitHub. Se deduplica por identidad del ticket y se mantiene el primer original. Los archivos forman parte de la copia de seguridad de la configuración de Home Assistant.

En la cabecera de la revisión y del detalle de compra aparece **Ver ticket PDF**. Solo un administrador puede solicitar el documento mediante la conexión autenticada de Home Assistant. El navegador lo abre en una pestaña local; si bloquea la pestaña, hay que permitirla. Los tickets de otras fuentes que solo proporcionan datos estructurados no tienen un PDF original.

Para compras antiguas de Mercadona, abre **Ajustes → Mercadona → Cuenta → Ticket digital → Recuperar PDF antiguos del correo**. Se buscan las compras guardadas que aún no tienen PDF, también en correos ya procesados y desde la fecha de la compra más antigua pendiente. El buzón se abre en solo lectura. Se exige coincidencia de identidad, fecha e importe; los mensajes ausentes o que no coinciden quedan sin enlazar. Puedes repetir la operación: los originales ya guardados se conservan. No se importan compras nuevas ni se vuelven a aplicar Stock, Lista, precios o confirmaciones automáticas.

Cada PDF admite hasta 2 MB; el archivo privado admite 2000 originales. Si un documento ya no está en el buzón configurado, este proceso no puede recuperarlo.

## Crear un producto desde una línea

**Crear producto** abre directamente Alternativas e inicia la búsqueda con la descripción de la línea y su tienda. Mercadona usa el almacén del código postal configurado. Se compara el precio de una unidad o envase, en céntimos, con los resultados de búsqueda. No se usa el total de varias unidades ni se compara con un precio por kilo.

Solo se recupera una ficha automáticamente si hay una única coincidencia de precio, los términos de la descripción son compatibles y la búsqueda no está truncada. Se reconocen algunas equivalencias habituales entre catalán y castellano, como «salmó/salmón» y «gossos/perro». Si hay varios precios iguales, una descripción abreviada que no se puede validar, una compra al peso o un precio distinto, las opciones quedan visibles para elegir **Usar**. Las tiendas que solo permiten buscar en su web conservan ese enlace manual.

La recuperación rellena una alternativa en el borrador. Puedes cambiarla antes de **Guardar producto**. No confirma el ticket ni actualiza Stock o Lista por sí sola.

## Panel cargado antes de actualizar

El panel comprueba la versión del servidor al abrirse, al volver a la pestaña, al reconectar y cada minuto mientras está visible. Si difieren, muestra **Recargar panel**. La recarga pide confirmación; guarda primero las ediciones que quieras conservar. Esta comprobación estará disponible después de cargar por primera vez la versión que incorpora el aviso.
