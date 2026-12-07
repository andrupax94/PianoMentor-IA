---
name: piano-mentor-chat-burbuja
description: La voz y el rol del chat del mentor en PianoMentor AI — el chat como cara del profesor y como informante de la práctica. Usar al añadir cualquier mensaje dirigido al alumno (feed informativo, oferta de demostración, resultado de una evaluación, bocadillo señalizado), al cablear eventos de página hacia la burbuja, o al decidir qué comunica el chat frente a lo que muestra el panel de estado.
license: Complete terms in LICENSE.txt
---
<!-- description: Skill de la burbuja del mentor: voz, qué se informa y qué no, y cómo se cablea. -->
<!-- context: Cargar al tocar MentorChat, chat-feed, agent_hint, ofertas (B-032.7), señalización (ChatSpotlight, spotlight-*) o cualquier mensaje dirigido al alumno. -->

# PianoMentor AI — la voz del chat

## Objetivo

El chat del mentor es la cara del profesor. No es un panel de diagnóstico ni un log del sistema. Su trabajo pedagógico es doble: **contestar lo que el alumno pregunta** y **contar lo que pasa en la práctica** — en el lenguaje de un profesor, no en el de un sistema.

## Principios obligatorios

1. **Doble canal con dos voces distintas:**
   - la **conversación** (pregunta → respuesta del agente, con LLM);
   - el **feed informativo** (lo que hace la página → línea determinista, sin LLM).
   El feed nunca borra una respuesta de conversación, no entra en la memoria que viaja al LLM y no activa la animación de escritura.
2. **Primera persona del mentor, segunda del alumno.** El feed habla como el profesor: «Reproduciendo Pieza de práctica», «Te espero en la primera nota». Nunca en tercera impersonal ni en modo telemático.
3. **El estado del sistema no se canta en el chat.** Compás en curso, latencia, conexión o proveedor viajan por el panel de estado (`SessionStatus`); en el chat no hay `PATCH`, `WS`, UUID, códigos HTTP ni «Estatus de sesión: conectado». Lo equivalente bien dicho es «Listo para practicar».
4. **Determinista ante todo.** La misma señal produce siempre la misma frase. El feed no compone frases libres ni acepta variaciones del LLM: el LLM solo contesta conversación, el feed es texto listo.
5. **Buffer corto y anti-ruido:** el feed tiene un tope (3–5 líneas) para que no se vuelva un log de sistema. Sobre-informar es un defecto, no una riqueza: si una página dispara diez eventos, el feed se agota en su umbral.
6. **El LLM narra, el feed no decide.** Las acciones que el backend propone (p. ej. `offer_demo` de B-032.7) se cuentan como pregunta con opciones; la decisión es siempre del alumno, no del feed ni del tick del WebSocket.

## Qué se informa y qué no

| Se informa en el chat | No se informa en el chat |
|---|---|
| Entrar o salir de una sesión de práctica | Cambio de `status` (`idle → playing`) por sí solo |
| Reproducir, pausar, detener | Compás en curso, latencia, conexión |
| Cambio de modo (Observar / Una mano / Dos manos) | Cada nota, cada gate, cada strike individual |
| Oferta del agente («¿Te lo muestro?») | Códigos de error HTTP o del WS (van al error del chat o del panel) |
| Resultado de una evaluación (B-014 si llega) | Consultas y respuestas normales de conversación |

## Redacción (guía)

- Tono de aula, empático, en español. Sin siglas técnicas.
- Corto: una frase por línea informativa. Si hace falta más, se parte en dos entradas o queda en el panel.
- Referirse a lo que **hace el alumno**, no a lo que hace el backend: «Reproduciendo» (no «El backend activó el transporte»).
- Nada de preguntar por gusto: la única pregunta con opciones que hace el chat es la de la intervención del agente (B-032.7).

## Integración técnica

- Módulo puro `frontend/src/lib/chat-feed.ts` (o *informant-store*):
  - `subscribeChatFeed` + snapshot para `useSyncExternalStore`;
  - API `inform(text)`;
  - buffer corto sin persistir en `chat_messages` ni en `localStorage`.
- Emisores: `PlaybackArea`, `PracticeBridge`, `SongDetailPanel`. El feed se consume desde `MentorChat` con un estilo propio (`.informantLine`), separado del estilo de la burbuja de conversación.
- Las señales del feed salen de lo que el front ya recibe (`session-store`, `piece-store` y el transporte); el backend nunca envía texto para el feed.

## Señalización: el bocadillo junto al elemento

La tercera vista del mismo mensaje (2026-12-07): un bocadillo anclado a un elemento de la página, para cuando el alumno pregunta **dónde está algo**. La voz es la misma del chat; el mensaje se **congela** al abrirse.

- **Dos modos:** `signal` (solo señalizar: la página sigue usable, no roba el foco) y `focus` (señalar y enfocar: el resto se atenúa con una máscara SVG y el elemento recibe un aro dorado). En `focus` el bocadillo es `role="dialog"`, atrapa Tab y al cerrarse devuelve el foco a quien lo abrió.
- **Cierre:** «Cerrar» y Escape siempre; por defecto doble clic fuera y clic simple sobre el foco. `SpotlightDismissRule` admite más políticas (p. ej. esperar un `note-on` del propio foco) sin tocar el componente. El clic en el bocadillo no hace nada.
- **Texto congelado:** `point_at` guarda el mensaje en `spotlight-store`. Un «Pausado» o cualquier mensaje posterior del chat **no lo reescribe**; solo otro `point_at` o `updateSpotlightText` lo cambian. Si un mensaje debe cambiar, se pide un `point_at` en modo update: no se deja que el feed lo pise.
- **Destinos cerrados:** `data-mentor-target` + `SPOTLIGHT_TARGETS` (hoy `logo` y `partitura`). El LLM elige un nombre del catálogo, nunca un selector CSS (ADR-0004); un destino inventado se ignora en silencio. Para añadir uno: dos listas (front y `POINT_AT_TARGETS` del backend) más el atributo en el componente.
- **Un destino, varios estados:** `partitura` apunta a lo que la representa en cada momento — el icono flotante si la franja está plegada, el viewport desplegado si está abierta. Regla general: el atributo debe existir siempre y solo una vez; `resolveSpotlightTarget` devuelve el primero que encuentra.
- **Cableado:** el chat manda `client_action` `point_at` (target, modo, texto opcional). Si no hay texto propio, se usa la respuesta del turno — lo que el alumno lee en el chat y junto al elemento es lo mismo. La geometría (lado, clamp al viewport, flecha) vive en `lib/spotlight-placement.ts`; el anclaje vivo (scroll, resize, visualViewport) en `lib/use-spotlight-anchor.ts`.
- **No meter aquí señales de diagnóstico:** el bocadillo cuenta lo mismo que contaría el chat, no latencia ni códigos.

## Checklist antes de entregar

- [ ] Todo mensaje al alumno tiene voz asignada: conversación (LLM) o feed (determinista).
- [ ] La línea informativa no borra ni interrumpe la conversación.
- [ ] Sin `status`/códigos/siglas saliendo por el chat; lo técnico queda en el panel correspondiente.
- [ ] El feed es determinista (misma señal → misma frase), con buffer corto.
- [ ] Lo que se señala en pantalla viaja por `point_at` con destino del catálogo cerrado, y su texto se congela al abrirse.
- [ ] Tests: el `inform` del feed, el tope del buffer y que no contamina la conversación (ni el historial del LLM).
- [ ] Verificación visual pendiente del usuario, según la normal del proyecto.
