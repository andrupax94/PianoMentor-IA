# Ficha de Play Store (M-001.8)

Material de preparación para publicar PianoMentor AI en Google Play. **No se ha subido nada a Play Console todavía.**

## Activos generados

| Archivo | Especificación | Estado |
|---|---|---|
| `icon-512.png` | 512×512 PNG 32 bits, `Logo.svg` sobre navy `#0c1829` | listo |
| `feature-graphic-1024x500.png` | 1024×500 PNG, logo + «PianoMentor AI» + claim | listo (revisar texto/estilo antes de subir) |
| Capturas landscape | Mínimo 2, recomendado 4–8, 16:9/9:16 landscape, sin marcos | **pendiente**: sacarlas del móvil real con `adb exec-out screencap -p` (M-001.7) |

Generación de icono y feature graphic: `cd frontend && npm run store:assets` (script `frontend/scripts/build-store-assets.mjs`). Las capturas deben mostrar, como mínimo: portada con piano y cascada, Library, práctica con partitura Verovio y menú lateral/ajustes.

## Ficha (es-ES)

- **Nombre (≤30):** `PianoMentor AI` (13)
- **Descripción corta (≤80):** `Aprende piano con un mentor con IA: piano virtual, partitura y práctica guiada.` (79)
- **Categoría:** Educación (alternativa: Música y audio)
- **Idioma principal:** español (España)
- **Clasificación de contenido:** cuestionario de Play Console; previsiblemente PEGI 3 / «Para todos» (sin anuncios, sin compras, sin violencia ni apuestas). Revisar la política de contenido generado por IA de Play por el chat del mentor y declararlo si aplica.
- **Política de privacidad:** `https://pianomentoria.com/legal/privacidad`
- **Términos:** `https://pianomentoria.com/legal/terminos`
- **Aviso legal:** `https://pianomentoria.com/legal/aviso-legal`

### Descripción larga (borrador)

> PianoMentor AI es un profesor de piano virtual que escucha cómo tocas y te ayuda a mejorar compás a compás.
>
> **Practica con un piano real en pantalla:** teclado de 88 teclas con multi-touch, cascada de notas, sonido de piano muestreado y modo de espera para estudiar a tu ritmo. Conecta un teclado MIDI USB compatible para tocar con tus propias teclas.
>
> **Sigue la partitura:** la pieza se renderiza en partitura (MusicXML/Verovio) y se resalta mientras suena, con gestos para moverte por la obra y modo inmersivo.
>
> **Un mentor que te acompaña:** el chat pedagógico analiza tus notas, detecta pasajes difíciles y te propone pistas, demostraciones y acompañamientos concretos. Puedes practicar piezas del catálogo o subir tus propios archivos MIDI.
>
> **Tu progreso:** sesiones de práctica, evaluación de notas y tiempos, informes descargables y ajustes de perfil para adaptar la práctica a tu nivel y gustos musicales.
>
> La app necesita conexión a internet para la práctica, el catálogo, la evaluación y el chat. La cuenta puede crearse con correo y contraseña o con Google. Consulta la política de privacidad para saber qué datos tratamos.
>
> PianoMentor AI · Aprende piano, nota a nota.

## Data Safety (borrador para Play Console)

Datos que la app recoge o envía al backend (`https://api.pianomentoria.com`), según la política de privacidad y el código real:

| Dato | Recogido | Compartido | Finalidad | Obligatorio | Cifrado en tránsito | Borrado |
|---|---|---|---|---|---|---|
| Correo electrónico | sí | no | Cuenta, autenticación | sí (salvo modo invitado) | sí (HTTPS/WSS) | pendiente de flujo de baja (ver bloqueantes) |
| Nombre y foto de perfil (Google) | sí (si login Google) | no | Cuenta, personalización | no | sí | pendiente |
| Datos de práctica (sesiones, notas/eventos de teclado, métricas, informes) | sí | no | Funcionalidad de práctica y evaluación | sí al practicar | sí | pendiente |
| Mensajes de chat con el mentor | sí | sí, con proveedores de LLM (Groq/Google Gemini, según privacidad) | Funcionalidad del mentor | sí al usar el chat | sí | pendiente |
| MIDI subido | sí, efímero para análisis | no | Funcionalidad de carga de piezas | no | sí | borrado con la pieza/sesión |
| Perfil de práctica (nivel, géneros) | sí, opcional | no | Personalización | no | sí | pendiente |
| Diagnósticos/registros del servidor (IP, user-agent) | sí | no | Seguridad y funcionamiento | sí | sí | según política |

- No se declaran ubicación, contactos, cámara, micrófono, anuncios ni analytics de terceros.
- La app no vende datos ni usa SDK de publicidad.
- **Bloqueante antes de enviar a Play:** Play exige un flujo de eliminación de cuenta dentro de la app y una URL web de solicitud de borrado si la app permite crear cuenta; hoy no existe endpoint ni pantalla de borrado de cuenta (fuera del alcance de M-001, que no modifica backend). Debe implementarse en una vertical posterior o antes de publicar.

## Permisos y declaraciones

- `android.permission.INTERNET` — API REST/WSS de producción.
- `android.hardware.usb.host` como `uses-feature required="false"` — teclados MIDI USB class-compliant; la app funciona sin él.
- `USE_BIOMETRIC` / `USE_FINGERPRINT` y `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` — transitivos de AndroidX Credential Manager / Google Identity; no se usa huella para funciones propias ni se recogen datos biométricos.
- Sin permisos de almacenamiento: las descargas usan MediaStore/Descargas (`FileSaverPlugin`) y la subida de MIDI usa el selector del sistema (SAF).
- Sin `BLUETOOTH_*`: BLE MIDI no está implementado (solo se abre si el sistema ya expone un dispositivo MIDI Bluetooth).
- Manifest release: `usesCleartextTraffic="false"`, `screenOrientation="sensorLandscape"`.

## WebView y contenido

- La app es Capacitor con contenido propio empaquetado en `assets/public` (export estático de Next.js); no es un navegador genérico.
- El servidor es local (`https://localhost`); las únicas salidas son `https://api.pianomentoria.com` / `wss://api.pianomentoria.com` y enlaces externos que se abren en el navegador del sistema.
- No hay contenido de terceros navegable ni publicidad; el chat del mentor es contenido generado por IA y debe revisarse la declaración de contenido de IA de Play.

## Pendientes antes de publicar (no bloquean el sideload)

1. Rellenar los `[completar]` del Aviso Legal (NIF, domicilio, correo de contacto) y revisar que la Política de Privacidad refleje los proveedores reales de despliegue; publicar las páginas legales en producción.
2. Crear el flujo de eliminación de cuenta (app + web) requerido por Play.
3. Registrar la SHA-1 de release en Google Cloud (`EB:DF:4E:4A:66:A1:92:FB:6B:78:DB:E7:A9:3F:7D:EF:6E:09:1B:FC`) y, si se usa Play App Signing, la SHA-1 de firma de app de Play Console.
4. Sacar capturas landscape del dispositivo real y subir el AAB a Play Console (paso manual del usuario).
