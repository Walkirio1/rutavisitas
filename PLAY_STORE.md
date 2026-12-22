# LogiMap en Google Play

La app de Play abre `https://app.logimap.app/app/` a pantalla completa con Chrome (formato TWA). Los cambios de la web
llegan solos; se sube un paquete nuevo a Play solo si cambian el ícono, el nombre o las exigencias de Android.
`mobile/` (Capacitor) queda para más adelante: ahí Google bloquea el inicio de sesión.

## Pasos
1. Crear la cuenta en https://play.google.com/console (USD 25, pago único) y verificar identidad.
2. Google Cloud → Google Auth Platform → Público: pasar de Prueba a **En producción** (`GOOGLE_OAUTH_CHECKLIST.md`).
3. Crear la firma, cargar en GitHub los secretos `PLAY_KEYSTORE_B64` y `PLAY_KEYSTORE_CLAVE`, y correr *Armar app para Google Play*.
4. Play Console → Crear app → subir el `.aab` a **Prueba interna**.
5. Copiar la huella SHA-256 de la **clave de firma de la app** (la de Google, no la de subida) a `servidor/assetlinks.json`.
   Sin eso la app abre con la barra de direcciones arriba.
6. Probar en un Android: entrar con Google, cámara, firma, Drive, ubicación, sin señal, dupla, eliminar cuenta.
7. **Prueba cerrada:** 12 personas anotadas durante 14 días seguidos (cuentas personales nuevas). Conviene invitar a 20.
8. Pedir acceso a producción y publicar.

`servidor/assetlinks.json` queda así:

    [{"relation":["delegate_permission/common.handle_all_urls"],
      "target":{"namespace":"android_app","package_name":"app.logimap.mobile",
                "sha256_cert_fingerprints":["AA:BB:..."]}}]

## Ficha
- **Nombre:** LogiMap: ruta de visitas
- **Descripción corta:** Organizá tus visitas, completá planillas con foto y firma, y guardalas en Drive.
- **Categoría:** Empresa · **Correo:** logimap.soporte@gmail.com
- **Privacidad:** https://app.logimap.app/app/privacidad.html
- **Eliminar cuenta:** https://app.logimap.app/app/eliminar-cuenta.html

**Descripción larga**

LogiMap ordena el día de quienes trabajan en la calle visitando comercios y domicilios.

• Cargá tus direcciones desde un Excel, pegando una lista o con la foto de una lista.
• Miralas en el mapa y ordená el recorrido.
• Recibí un aviso al acercarte a cada punto, con la app abierta.
• Completá la planilla con fotos, observaciones y firma.
• Usá la planilla PDF de tu empresa o la general.
• Guardá los PDF y las fotos en tu celular o en tu Google Drive, en la carpeta del día.
• Seguí registrando visitas sin señal y subilas cuando vuelva.

El plan Gratis incluye hasta 10 puntos por día y una planilla propia con marca de agua.
LogiMap solo accede a los archivos de Drive que ella misma crea.

## Seguridad de los datos (borrador; revisarlo al completar el formulario)
| Dato | Se recopila | Para qué |
|---|---|---|
| Correo y nombre | Sí | Cuenta y plan |
| Ubicación precisa | Sí, opcional | Calcular la ruta por calles; no se guarda |
| Direcciones y estado de visitas | Sí, solo en Dupla | Compartir la jornada |
| Foto de perfil | Sí, solo en Dupla | Mostrarla al compañero |
| Uso de la app (contador anónimo) | Sí, se puede apagar | Estadística |
| Fotos de visitas y PDF | No llegan al servidor | Van al Drive de la persona |

Se transmite cifrado: sí. Se puede pedir el borrado: sí. Publicidad: no. Público: mayores de 18.
Para la revisión, Google necesita una cuenta de prueba con la que pueda entrar.

## Cobro
Google exige su propio sistema de cobro para vender Pro dentro de la app, así que la versión de Play no ofrece pagar.
Cada cuenta nueva recibe 30 días de Pro gratis, una sola vez y sin tarjeta (`DIAS_PRUEBA` en el servidor lo cambia; 0 lo apaga).
