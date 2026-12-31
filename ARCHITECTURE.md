<!-- description: Fuente manual de ARCHITECTURE.md: principios, capas, contratos y evolución. Sin filetree. -->
<!-- context: Editar aquí la arquitectura; el script añade los anexos generados. -->

# Arquitectura de PianoMentor AI

## 1. Propósito

Este documento define la estructura de carpetas y archivos recomendada para PianoMentor AI en dos niveles:

1. **Estructura simple del MVP:** mínima, funcional y orientada a validar el flujo principal.
2. **Estructura completa escalable:** separación estricta entre dominio musical, casos de uso, API, infraestructura, agente y frontend.

La aplicación se desarrollará como un **monorepo** con:

- **Backend:** Python, FastAPI, Pydantic y SQLite + sqlite-vec durante el MVP.
- **Frontend:** Next.js y TypeScript.
- **Comunicación:** HTTP para operaciones normales y WebSocket para sesiones en tiempo real.
- **MIDI:** procesamiento determinista, separado del LLM y de la interfaz.
- **Agente:** reglas deterministas primero; LangGraph y LLM posteriormente.
- **Ejecución:** Docker y Docker Compose desde el inicio.

> La interfaz inicial será web. La antigua idea de una consola retro queda descartada como interfaz principal.

## 2. Principios arquitectónicos

1. **El motor musical determinista controla MIDI, reproducción, timing y evaluación.**
2. **FastAPI expone casos de uso, pero no contiene la lógica musical principal.**
3. **Next.js muestra el estado y captura la interacción del usuario.**
4. **El agente propone acciones estructuradas; nunca envía MIDI directamente.**
5. **Toda acción del agente se valida antes de ejecutarse.**
6. **El control del piano debe ser visible, limitado, pausible, detenible y reversible.**
7. **El sistema debe funcionar sin LLM mediante reglas deterministas.**
8. **El dominio musical debe poder probarse sin levantar FastAPI, Next.js ni Docker.**
9. **La primera versión debe priorizar el flujo vertical:** cargar MIDI → mostrar pieza → practicar → evaluar.

## 3. Flujo principal del MVP

```text
Usuario
  ↓
Next.js: elegir una pieza del catálogo (Library) o cargar un archivo MIDI
  ↓ HTTP
FastAPI: validar la pieza (el corpus ya está registrado; la subida efímera solo se valida y no se registra)
  ↓
Dominio MIDI: normalizar notas, tempo, tracks y duración
  ↓ HTTP/WebSocket
Next.js: mostrar pieza y piano virtual
  ↓
Crear sesión de práctica
  ↓ WebSocket
Capturar teclado del ordenador y actualizar estado
  ↓
Evaluador determinista: notas, omisiones, extras y timing
  ↓
Estado pedagógico y acciones validadas
```

## 4. Estructura simple del MVP

Esta estructura es la recomendada para comenzar. Evita crear demasiadas abstracciones antes de validar la funcionalidad, pero mantiene separadas las responsabilidades principales.

### 4.1 Árbol del MVP

El árbol siguiente describe la estructura objetivo del MVP de forma acumulativa. La creación de la estructura base de B-001.1 no exige que todos los módulos funcionales ya existan: los archivos de aplicación se incorporan progresivamente junto con sus Issues. En particular, `database.py` (SQLite + sqlite-vec) se incorporó con B-003, los componentes y clientes HTTP iniciales con B-004, y el cliente WebSocket y la vista de práctica con B-012.1. Las tablas de sesiones (`sessions`) y su log de eventos (`session_events`) llegan en la migración 0005.

```text
piano-mentor-ai/
├── README.md
├── PLAN.md
├── GLOSSARY.md
├── ARCHITECTURE.md
├── docs/
│   ├── GETTING_STARTED.md
│   ├── TROUBLESHOOTING.md
│   ├── architecture/
│   │   ├── architecture_base.md
│   │   ├── files.csv
│   │   └── generate_architecture.py
│   ├── design/
│   │   ├── main_page.ai
│   │   ├── main_page_box.jpg
│   │   └── main_page_desing.jpg
│   └── issues/
│       └── B-001/
│           ├── B-001.md
│           └── B-001.N.md
├── .env.example
├── .gitignore
├── docker-compose.yml
│
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── src/
│   │   └── piano_mentor/
│   │       ├── __init__.py
│   │       ├── main.py
│   │       ├── config.py
│   │       ├── api.py
│   │       ├── schemas.py
│   │       ├── database.py
│   │       ├── midi.py
│   │       ├── evaluation.py
│   │       ├── practice.py
│   │       └── agent.py
│   └── tests/
│       ├── test_health.py
│       ├── test_midi.py
│       ├── test_evaluation.py
│       └── test_agent.py
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── globals.css
│       │   └── practice/
│       │       └── [sessionId]/
│       │           └── page.tsx
│       ├── components/
│       │   ├── MidiUploader.tsx
│       │   ├── PianoStage/
│       │   │   ├── NoteFallGrid/
│       │   │   └── Keyboard/
│       │   ├── PracticeSession.tsx
│       │   └── SessionStatus.tsx
│       └── lib/
│           ├── api-client.ts
│           └── websocket-client.ts
│
├── data/
│   ├── midi/.gitkeep
│   ├── uploads/.gitkeep
│   └── sessions/.gitkeep
│
└── shared/
    └── schemas/
        └── action.schema.json
```

### 4.2 Tabla de archivos y carpetas del MVP

| Archivo o carpeta | Descripción |
|---|---|
| `/README.md` | Contexto del producto, objetivos, alcance y reglas principales. |
| `/PLAN.md` | Plan operativo del MVP y entregables por fase o semana. |
| `/GLOSSARY.md` | Definiciones de términos musicales, técnicos y pedagógicos. |
| `/ARCHITECTURE.md` | Este documento; describe la evolución arquitectónica del proyecto. |
| `/docs/issues/` | Documentación operativa agrupada por Issue principal. Cada carpeta contiene el resumen y sus Sub-issues. |
| `/docs/issues/B-001/` | Documentación agrupada de la Issue B-001 y sus Sub-issues. |
| `/docs/issues/B-001/B-001.md` | Resumen, alcance, Sub-issues y criterios de aceptación de la Issue principal B-001. |
| `/docs/issues/B-001/B-001.N.md` | Documento detallado de una Sub-issue de B-001; `N` representa su número secuencial. |
| `/docs/` | Documentación operativa para instalar, arrancar y diagnosticar el proyecto. |
| `/docs/GETTING_STARTED.md` | Guía reproducible de instalación, configuración, arranque, validaciones y detención local. |
| `/docs/TROUBLESHOOTING.md` | Bitácora viva de problemas frecuentes, diagnóstico, workarounds y soluciones. |
| `/docs/architecture/` | Fuente de `ARCHITECTURE.md`: base manual, CSV de contexto por archivo y script generador. |
| `/docs/design/` | Referencias visuales de la interfaz (Illustrator y renders) usadas para derivar componentes. |
| `/.env.example` | Plantilla de variables de entorno sin secretos. |
| `/.gitignore` | Archivos y carpetas que no deben versionarse. |
| `/docker-compose.yml` | Orquestación local del backend y frontend. |
| `/backend/` | Aplicación Python/FastAPI y lógica inicial del producto. |
| `/backend/Dockerfile` | Imagen reproducible para ejecutar el backend. |
| `/backend/pyproject.toml` | Dependencias, configuración de herramientas y metadatos Python. |
| `/backend/src/piano_mentor/` | Paquete principal del backend. |
| `/backend/src/piano_mentor/__init__.py` | Marca el paquete Python y puede contener la versión del proyecto. |
| `/backend/src/piano_mentor/main.py` | Punto de entrada de FastAPI y creación de la aplicación. |
| `/backend/src/piano_mentor/config.py` | Configuración tipada desde variables de entorno. |
| `/backend/src/piano_mentor/api.py` | Rutas HTTP y WebSocket del MVP, incluidas las de sesión de práctica y el registro en memoria de conexiones WS. Debe mantenerse delgado. |
| `/backend/src/piano_mentor/schemas.py` | Modelos Pydantic para peticiones y respuestas de la API, con el estado de sesión (`SessionStateResponse`) como contrato. |
| `/backend/src/piano_mentor/database.py` | Conexión y operaciones con SQLite + sqlite-vec (metadatos de piezas, sesiones y su log de eventos, y migraciones SQL versionadas) en modo WAL con `busy_timeout`; los vectores quedan pendientes de B-005/B-013. Los bytes MIDI siguen en filesystem (`MIDI_STORAGE_PATH`). |
| `/backend/src/piano_mentor/midi.py` | Lectura, validación y normalización de archivos MIDI. |
| `/backend/src/piano_mentor/evaluation.py` | Comparación de notas, omisiones, extras, precisión y timing. |
| `/backend/src/piano_mentor/practice.py` | Creación de sesiones, lectura del estado vivo y registro de los eventos MIDI de la interpretación. |
| `/backend/src/piano_mentor/agent.py` | Reglas deterministas y acciones iniciales del agente. |
| `/backend/tests/` | Pruebas automáticas del backend. |
| `/backend/tests/test_health.py` | Comprueba que la API arranca y responde correctamente. |
| `/backend/tests/test_midi.py` | Pruebas de MIDI válido, inválido y normalización básica. |
| `/backend/tests/test_evaluation.py` | Pruebas de notas correctas, omitidas, adicionales y timing. |
| `/backend/tests/test_agent.py` | Pruebas de reglas, validación y devolución del control. |
| `/backend/tests/test_sessions.py` | Pruebas de sesión de práctica: creación, estado, eventos por WebSocket y broadcast. |
| `/frontend/` | Aplicación web Next.js/TypeScript. |
| `/frontend/Dockerfile` | Imagen reproducible para ejecutar el frontend. |
| `/frontend/package.json` | Dependencias y scripts del frontend. |
| `/frontend/next.config.ts` | Configuración de Next.js. |
| `/frontend/tsconfig.json` | Configuración del compilador TypeScript. |
| `/frontend/src/app/layout.tsx` | Layout global de la aplicación web. |
| `/frontend/src/app/page.tsx` | Página inicial: carga de MIDI y acceso al flujo de práctica. |
| `/frontend/src/app/globals.css` | Estilos globales de la aplicación. |
| `/frontend/src/app/practice/[sessionId]/page.tsx` | Página de una sesión de práctica concreta. |
| `/frontend/src/components/MidiUploader.tsx` | Selector y carga de archivos MIDI. |
| `/frontend/src/components/PianoStage/` | Escenario del piano: cuadrícula de notas cayendo y teclado SVG real (B-007). |
| `/frontend/src/components/PracticeSession.tsx` | Vista de una sesión de práctica: teclado del PC, WebSocket y estado en vivo (B-012.1). |
| `/frontend/src/components/SessionStatus.tsx` | Estado de la sesión: modo, compás, control del piano, conexión y último error. |
| `/frontend/src/lib/api-client.ts` | Cliente HTTP tipado para comunicarse con FastAPI, incluida la creación y consulta de sesiones (B-012.1). |
| `/frontend/src/lib/websocket-client.ts` | Cliente WebSocket con reconexión para el estado de la sesión de práctica (B-012.1). |
| `/data/midi/` | MIDI de prueba o archivos preparados para demostraciones. |
| `/data/uploads/` | Archivos MIDI cargados localmente durante el desarrollo. |
| `/data/sessions/` | Datos temporales o exportaciones de sesiones. |
| `/shared/schemas/action.schema.json` | Esquema compartido para validar acciones del agente. |

### 4.3 Responsabilidades de los módulos simples

| Módulo | Responsabilidad | No debe hacer |
|---|---|---|
| `midi.py` | Leer, normalizar y analizar MIDI (acordes, pistas y manos). | Decidir acciones pedagógicas o responder HTTP directamente. |
| `evaluation.py` | Comparar interpretación y calcular métricas. | Renderizar UI o llamar al LLM. |
| `practice.py` | Gestionar sesiones y estado de práctica. | Implementar componentes web. |
| `agent.py` | Seleccionar y validar acciones estructuradas. | Enviar eventos MIDI directamente desde un LLM. |
| `api.py` | Traducir HTTP/WebSocket a casos de uso. | Contener algoritmos musicales complejos. |
| `PianoStage/Keyboard/Keyboard.tsx` | Mostrar el teclado virtual y su estado visual. | Parsear MIDI o calcular timing. |

## 5. Estructura completa escalable

Cuando el MVP esté validado, se recomienda evolucionar a una separación por capas y módulos de dominio. La estructura completa permite añadir LangGraph, un proveedor LLM, persistencia más avanzada, MIDI físico y funcionalidades de progreso sin mezclar responsabilidades.

### 5.1 Árbol completo

```text
piano-mentor-ai/
├── README.md
├── PLAN.md
├── GLOSSARY.md
├── ARCHITECTURE.md
├── LICENSE
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Makefile
│
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── alembic.ini
│   ├── migrations/
│   │   ├── env.py
│   │   └── versions/
│   │
│   ├── src/
│   │   └── piano_mentor/
│   │       ├── __init__.py
│   │       ├── main.py
│   │       │
│   │       ├── api/
│   │       │   ├── __init__.py
│   │       │   ├── deps.py
│   │       │   ├── router.py
│   │       │   └── v1/
│   │       │       ├── __init__.py
│   │       │       ├── pieces.py
│   │       │       ├── sessions.py
│   │       │       ├── events.py
│   │       │       ├── actions.py
│   │       │       └── websocket.py
│   │       │
│   │       ├── application/
│   │       │   ├── __init__.py
│   │       │   ├── pieces/
│   │       │   │   ├── commands.py
│   │       │   │   ├── queries.py
│   │       │   │   └── services.py
│   │       │   ├── practice/
│   │       │   │   ├── commands.py
│   │       │   │   ├── queries.py
│   │       │   │   └── services.py
│   │       │   └── agent/
│   │       │       └── services.py
│   │       │
│   │       ├── domain/
│   │       │   ├── __init__.py
│   │       │   ├── midi/
│   │       │   │   ├── entities.py
│   │       │   │   ├── value_objects.py
│   │       │   │   ├── services.py
│   │       │   │   └── exceptions.py
│   │       │   ├── performance/
│   │       │   │   ├── entities.py
│   │       │   │   ├── evaluator.py
│   │       │   │   ├── metrics.py
│   │       │   │   └── timing.py
│   │       │   ├── practice/
│   │       │   │   ├── entities.py
│   │       │   │   ├── states.py
│   │       │   │   └── events.py
│   │       │   └── agent/
│   │       │       ├── entities.py
│   │       │       ├── actions.py
│   │       │       ├── policies.py
│   │       │       ├── state_machine.py
│   │       │       └── validators.py
│   │       │
│   │       ├── infrastructure/
│   │       │   ├── config/
│   │       │   │   ├── settings.py
│   │       │   │   └── logging.py
│   │       │   ├── database/
│   │       │   │   ├── connection.py
│   │       │   │   ├── models.py
│   │       │   │   └── repositories.py
│   │       │   ├── midi/
│   │       │   │   ├── mido_reader.py
│   │       │   │   ├── midi_player.py
│   │       │   │   └── filesystem.py
│   │       │   ├── agent/
│   │       │   │   ├── deterministic_provider.py
│   │       │   │   ├── groq_provider.py
│   │       │   │   └── langgraph_graph.py
│   │       │   └── observability/
│   │       │       └── langsmith.py
│   │       │
│   │       └── schemas/
│   │           ├── pieces.py
│   │           ├── sessions.py
│   │           ├── events.py
│   │           ├── evaluations.py
│   │           └── actions.py
│   │
│   ├── tests/
│   │   ├── unit/
│   │   │   ├── domain/
│   │   │   │   ├── test_midi.py
│   │   │   │   ├── test_evaluator.py
│   │   │   │   ├── test_timing.py
│   │   │   │   └── test_agent_actions.py
│   │   │   └── application/
│   │   │       └── test_practice_services.py
│   │   ├── integration/
│   │   │   ├── test_piece_upload.py
│   │   │   ├── test_sessions.py
│   │   │   └── test_agent_flow.py
│   │   └── fixtures/
│   │       ├── midi/
│   │       └── performances/
│   │
│   └── scripts/
│       ├── seed_demo_data.py
│       └── validate_midi_corpus.py
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.mjs
│   ├── public/
│   │   ├── icons/
│   │   └── audio/
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── globals.css
│       │   ├── pieces/
│       │   │   ├── page.tsx
│       │   │   └── [pieceId]/
│       │   │       └── page.tsx
│       │   └── practice/
│       │       └── [sessionId]/
│       │           └── page.tsx
│       ├── components/
│       │   ├── piano/
│       │   │   ├── PianoKeyboard.tsx
│       │   │   ├── PianoKey.tsx
│       │   │   └── NoteHighlight.tsx
│       │   ├── pieces/
│       │   │   ├── MidiUploader.tsx
│       │   │   └── PieceSummary.tsx
│       │   ├── practice/
│       │   │   ├── PracticeSession.tsx
│       │   │   ├── ExpectedNotes.tsx
│       │   │   ├── PerformanceScore.tsx
│       │   │   └── SessionControls.tsx
│       │   └── agent/
│       │       ├── AgentStatus.tsx
│       │       ├── CurrentAction.tsx
│       │       └── ControlIndicator.tsx
│       ├── features/
│       │   ├── pieces/
│       │   │   ├── api.ts
│       │   │   ├── hooks.ts
│       │   │   └── types.ts
│       │   ├── practice/
│       │   │   ├── api.ts
│       │   │   ├── hooks.ts
│       │   │   ├── websocket.ts
│       │   │   └── types.ts
│       │   └── agent/
│       │       ├── api.ts
│       │       └── types.ts
│       ├── lib/
│       │   ├── api-client.ts
│       │   ├── websocket-client.ts
│       │   ├── keyboard-mapping.ts
│       │   └── validation.ts
│       ├── hooks/
│       │   ├── useComputerKeyboard.ts
│       │   ├── usePracticeSession.ts
│       │   └── usePlayback.ts
│       ├── store/
│       │   └── practice-store.ts
│       └── types/
│           ├── midi.ts
│           ├── practice.ts
│           └── agent.ts
│
├── shared/
│   ├── README.md
│   └── schemas/
│       ├── action.schema.json
│       ├── piece.schema.json
│       └── session.schema.json
│
├── data/
│   ├── midi/.gitkeep
│   ├── uploads/.gitkeep
│   └── sessions/.gitkeep
│
├── scripts/
│   ├── seed_demo_data.py
│   ├── validate_midi_corpus.py
│   └── export_openapi.py
│
└── docs/
    ├── architecture/
    │   ├── architecture_base.md
    │   ├── files.csv
    │   └── generate_architecture.py
    ├── issues/
    │   └── B-001/
    │       ├── B-001.md
    │       └── B-001.N.md
    ├── design/
    │   ├── main_page.ai
    │   ├── main_page_box.jpg
    │   └── main_page_desing.jpg
    ├── api.md
    ├── decisions/
    │   ├── 0001-monorepo.md
    │   ├── 0002-deterministic-music-engine.md
    │   ├── 0003-web-first-interface.md
    │   ├── 0004-structured-agent-actions.md
    │   └── 0005-sqlite-vector-storage.md
    └── demos/
        └── first-mvp-flow.md
```

### 5.2 Tabla de archivos y carpetas de la estructura completa

| Archivo o carpeta | Descripción |
|---|---|
| `/LICENSE` | Licencia del código, si el proyecto adopta una licencia explícita. |
| `/docs/issues/` | Documentación operativa versionada agrupada por Issue principal; no sustituye a `PLAN.md`. |
| `/docs/issues/B-001/` | Carpeta de la Issue B-001, con su resumen y Sub-issues. |
| `/docs/issues/B-001/B-001.md` | Resumen, alcance y aceptación de la Issue principal B-001. |
| `/docs/issues/B-001/B-001.N.md` | Descripción, dependencias, validación y criterios de una Sub-issue. |
| `/Makefile` | Comandos abreviados para instalar, probar, levantar Docker y ejecutar tareas comunes. |
| `/backend/migrations/` | Migraciones de base de datos gestionadas por Alembic. |
| `/backend/migrations/env.py` | Configuración del entorno de Alembic. |
| `/backend/migrations/versions/` | Versiones incrementales del esquema de base de datos. |
| `/backend/src/piano_mentor/api/` | Capa HTTP y WebSocket. No contiene reglas musicales complejas. |
| `/backend/src/piano_mentor/api/deps.py` | Dependencias de FastAPI, como sesiones de base de datos y servicios. |
| `/backend/src/piano_mentor/api/router.py` | Registro central de routers y versionado de la API. |
| `/backend/src/piano_mentor/api/v1/pieces.py` | Endpoints para cargar y consultar piezas MIDI. |
| `/backend/src/piano_mentor/api/v1/sessions.py` | Endpoints para crear y consultar sesiones de práctica. |
| `/backend/src/piano_mentor/api/v1/events.py` | Endpoint para recibir eventos del teclado o MIDI. |
| `/backend/src/piano_mentor/api/v1/actions.py` | Endpoint para solicitar o ejecutar acciones validadas. |
| `/backend/src/piano_mentor/api/v1/websocket.py` | Canal de tiempo real para el estado de una sesión. |
| `/backend/src/piano_mentor/application/` | Casos de uso que coordinan dominio e infraestructura. |
| `/backend/src/piano_mentor/application/pieces/commands.py` | Operaciones que modifican piezas, como cargar un MIDI. |
| `/backend/src/piano_mentor/application/pieces/queries.py` | Consultas de piezas y sus metadatos. |
| `/backend/src/piano_mentor/application/pieces/services.py` | Servicios de aplicación relacionados con piezas. |
| `/backend/src/piano_mentor/application/practice/commands.py` | Operaciones que modifican sesiones de práctica. |
| `/backend/src/piano_mentor/application/practice/queries.py` | Consultas del estado y el historial de práctica. |
| `/backend/src/piano_mentor/application/practice/services.py` | Coordinación de creación, evaluación y actualización de sesiones. |
| `/backend/src/piano_mentor/application/agent/services.py` | Coordinación de decisiones y ejecución de acciones validadas. |
| `/backend/src/piano_mentor/domain/` | Núcleo del negocio musical y pedagógico, independiente de frameworks. |
| `/backend/src/piano_mentor/domain/midi/` | Entidades y reglas para piezas, tracks, eventos y notas normalizadas. |
| `/backend/src/piano_mentor/domain/midi/entities.py` | Entidades como pieza MIDI, track y nota. |
| `/backend/src/piano_mentor/domain/midi/value_objects.py` | Valores inmutables como pitch, tempo, compás y rango de medidas. |
| `/backend/src/piano_mentor/domain/midi/services.py` | Servicios deterministas de normalización y análisis MIDI. |
| `/backend/src/piano_mentor/domain/midi/exceptions.py` | Errores específicos de validación y procesamiento MIDI. |
| `/backend/src/piano_mentor/domain/performance/` | Reglas para evaluar la interpretación del estudiante. |
| `/backend/src/piano_mentor/domain/performance/entities.py` | Entidades de eventos recibidos, intentos y evaluaciones. |
| `/backend/src/piano_mentor/domain/performance/evaluator.py` | Comparación entre notas esperadas y notas recibidas. |
| `/backend/src/piano_mentor/domain/performance/metrics.py` | Cálculo de precisión, notas correctas, omitidas y adicionales. |
| `/backend/src/piano_mentor/domain/performance/timing.py` | Cálculo determinista de errores temporales y puntuación de timing. |
| `/backend/src/piano_mentor/domain/practice/` | Entidades y transiciones de las sesiones de práctica. |
| `/backend/src/piano_mentor/domain/practice/entities.py` | Entidades de sesión, intento, sección y control del piano. |
| `/backend/src/piano_mentor/domain/practice/states.py` | Estados explícitos de una sesión de práctica. |
| `/backend/src/piano_mentor/domain/practice/events.py` | Eventos de dominio, como nota recibida, pausa o control devuelto. |
| `/backend/src/piano_mentor/domain/agent/` | Estado, políticas y acciones del agente pedagógico. |
| `/backend/src/piano_mentor/domain/agent/entities.py` | Entidades del estado pedagógico y decisiones del agente. |
| `/backend/src/piano_mentor/domain/agent/actions.py` | Modelos de acciones estructuradas permitidas. |
| `/backend/src/piano_mentor/domain/agent/policies.py` | Reglas deterministas para elegir una intervención. |
| `/backend/src/piano_mentor/domain/agent/state_machine.py` | Máquina de estados observable y testeable. |
| `/backend/src/piano_mentor/domain/agent/validators.py` | Lista blanca y límites de acciones, tempo, compases y repeticiones. |
| `/backend/src/piano_mentor/infrastructure/` | Implementaciones concretas de almacenamiento, MIDI, LLM y observabilidad. |
| `/backend/src/piano_mentor/infrastructure/config/settings.py` | Configuración de la aplicación desde variables de entorno. |
| `/backend/src/piano_mentor/infrastructure/config/logging.py` | Configuración de logs y niveles de observabilidad. |
| `/backend/src/piano_mentor/infrastructure/database/connection.py` | Conexión y ciclo de vida de SQLite (+ sqlite-vec) o PostgreSQL (+ pgvector). |
| `/backend/src/piano_mentor/infrastructure/database/models.py` | Modelos ORM de persistencia. |
| `/backend/src/piano_mentor/infrastructure/database/repositories.py` | Implementaciones de repositorios del dominio. |
| `/backend/src/piano_mentor/infrastructure/midi/mido_reader.py` | Adaptador de Mido para leer archivos MIDI. |
| `/backend/src/piano_mentor/infrastructure/midi/midi_player.py` | Adaptador de reproducción y control de eventos MIDI. |
| `/backend/src/piano_mentor/infrastructure/midi/filesystem.py` | Guardado y lectura segura de archivos MIDI locales. |
| `/backend/src/piano_mentor/infrastructure/agent/deterministic_provider.py` | Proveedor de decisiones sin LLM para el fallback del sistema. |
| `/backend/src/piano_mentor/infrastructure/agent/groq_provider.py` | Cliente desacoplado para el proveedor LLM Groq. |
| `/backend/src/piano_mentor/infrastructure/agent/langgraph_graph.py` | Grafo de orquestación de alto nivel con LangGraph. |
| `/backend/src/piano_mentor/infrastructure/observability/langsmith.py` | Trazas de decisiones de alto nivel, sin registrar cada evento MIDI. |
| `/backend/src/piano_mentor/schemas/` | DTOs y contratos externos del backend. |
| `/backend/src/piano_mentor/schemas/pieces.py` | Esquemas de entrada y salida para piezas. |
| `/backend/src/piano_mentor/schemas/sessions.py` | Esquemas de sesiones y estados. |
| `/backend/src/piano_mentor/schemas/events.py` | Esquemas de eventos de teclado y MIDI. |
| `/backend/src/piano_mentor/schemas/evaluations.py` | Esquemas de puntuaciones y resultados de evaluación. |
| `/backend/src/piano_mentor/schemas/actions.py` | Esquemas de acciones del agente para la API. |
| `/backend/tests/unit/` | Tests de unidades aisladas y rápidos. |
| `/backend/tests/unit/domain/` | Tests del dominio sin infraestructura ni red. |
| `/backend/tests/unit/application/` | Tests de casos de uso con dependencias simuladas. |
| `/backend/tests/integration/` | Tests de API, base de datos, flujo MIDI y agente. |
| `/backend/tests/fixtures/midi/` | Archivos MIDI de prueba y corpus reducido. |
| `/backend/tests/fixtures/performances/` | Interpretaciones correctas e incorrectas para evaluación. |
| `/backend/scripts/seed_demo_data.py` | Carga piezas y datos mínimos para una demostración local. |
| `/backend/scripts/validate_midi_corpus.py` | Comprueba el corpus de piezas del MVP. |
| `/frontend/public/` | Recursos estáticos servidos directamente por Next.js. |
| `/frontend/public/icons/` | Iconos de la interfaz. |
| `/frontend/public/audio/piano/` | Banco de muestras de piano versionado (120 MP3 + `manifest.json`, 4,7 MB); se regenera con `npm run samples` y su licencia está en `THIRD_PARTY_NOTICES.md`. |
| `/frontend/scripts/` | Scripts de desarrollo del frontend; hoy el de descarga y trascodificación de las muestras de piano. |
| `/frontend/src/app/pieces/` | Rutas para listar y consultar piezas. |
| `/frontend/src/app/pieces/page.tsx` | Página de listado o selección de piezas. |
| `/frontend/src/app/pieces/[pieceId]/page.tsx` | Página de detalle de una pieza. |
| `/frontend/src/components/piano/` | Componentes visuales del piano virtual. |
| `/frontend/src/components/piano/PianoKeyboard.tsx` | Teclado completo y distribución de teclas. |
| `/frontend/src/components/piano/PianoKey.tsx` | Tecla individual y sus estados visuales. |
| `/frontend/src/components/piano/NoteHighlight.tsx` | Resaltado de notas esperadas o recibidas. |
| `/frontend/src/components/pieces/` | Componentes de carga y resumen de piezas. |
| `/frontend/src/components/pieces/MidiUploader.tsx` | Carga y validación inicial del archivo desde el navegador. |
| `/frontend/src/components/pieces/PieceSummary.tsx` | Metadatos, duración, tempo y tracks de una pieza. |
| `/frontend/src/components/practice/` | Componentes de la sesión de práctica. |
| `/frontend/src/components/practice/PracticeSession.tsx` | Composición principal de la experiencia de práctica. |
| `/frontend/src/components/practice/ExpectedNotes.tsx` | Representación de las notas que deben tocarse. |
| `/frontend/src/components/practice/PerformanceScore.tsx` | Puntuaciones y resultados de la interpretación. |
| `/frontend/src/components/practice/SessionControls.tsx` | Reproducción, pausa, detención y repetición. |
| `/frontend/src/components/agent/` | Componentes que hacen visible el agente pedagógico. |
| `/frontend/src/components/agent/AgentStatus.tsx` | Estado actual del agente. |
| `/frontend/src/components/agent/CurrentAction.tsx` | Acción activa y motivo. |
| `/frontend/src/components/agent/ControlIndicator.tsx` | Indicador de quién controla el piano. |
| `/frontend/src/features/pieces/` | Lógica de datos y tipos de la funcionalidad de piezas. |
| `/frontend/src/features/practice/` | Lógica de datos, hooks y WebSocket de práctica. |
| `/frontend/src/features/agent/` | Lógica y tipos de las acciones del agente. |
| `/frontend/src/lib/api-client.ts` | Cliente HTTP común y configuración de API. |
| `/frontend/src/lib/websocket-client.ts` | Cliente WebSocket común. |
| `/frontend/src/lib/keyboard-mapping.ts` | Mapeo del teclado del ordenador a notas musicales. |
| `/frontend/src/lib/validation.ts` | Validaciones de entrada en el cliente. |
| `/frontend/src/hooks/useComputerKeyboard.ts` | Hook para capturar el teclado del ordenador. |
| `/frontend/src/hooks/usePracticeSession.ts` | Hook para consultar y actualizar una sesión. |
| `/frontend/src/hooks/usePlayback.ts` | Hook para controlar el estado visual de reproducción. |
| `/frontend/src/store/practice-store.ts` | Estado global de la sesión si la complejidad lo requiere. |
| `/frontend/src/types/` | Tipos compartidos dentro del frontend. |
| `/frontend/src/types/midi.ts` | Tipos de piezas, notas, tracks y tempo. |
| `/frontend/src/types/practice.ts` | Tipos de sesiones, eventos y evaluación. |
| `/frontend/src/types/agent.ts` | Tipos de estados y acciones del agente. |
| `/shared/README.md` | Explicación de los contratos compartidos entre frontend y backend. |
| `/shared/schemas/piece.schema.json` | Contrato JSON de una pieza normalizada. |
| `/shared/schemas/session.schema.json` | Contrato JSON de una sesión y su estado. |
| `/shared/schemas/action.schema.json` | Contrato JSON de las acciones permitidas del agente. |
| `/scripts/seed_demo_data.py` | Preparación de datos de demo desde la raíz del monorepo. |
| `/scripts/validate_midi_corpus.py` | Validación del corpus completo de piezas MIDI. |
| `/scripts/export_openapi.py` | Exportación del contrato OpenAPI para documentación o clientes. |
| `/docs/architecture/` | Fuente de este documento: base manual, CSV de contexto por archivo y generador. |
| `/docs/design/` | Referencias visuales de la interfaz (Illustrator y renders) usadas para derivar componentes. |
| `/docs/api.md` | Referencia de endpoints, payloads y códigos de respuesta. |
| `/docs/decisions/` | Registros de decisión de arquitectura (ADR): contexto, opciones, decisión y consecuencias. |
| `/docs/decisions/0001-monorepo.md` | Justificación de usar un monorepo. |
| `/docs/decisions/0002-deterministic-music-engine.md` | Justificación de separar el motor musical del LLM. |
| `/docs/decisions/0003-web-first-interface.md` | Decisión de comenzar con una interfaz web y no con consola retro. |
| `/docs/decisions/0004-structured-agent-actions.md` | Justificación del enum cerrado de acciones del agente y su validación. |
| `/docs/decisions/0005-sqlite-vector-storage.md` | Justificación de SQLite + sqlite-vec y de su modelo de un solo escritor. |
| `/docs/demos/first-mvp-flow.md` | Guion reproducible de la primera demostración de extremo a extremo. |

## 6. Límites entre capas

### 6.1 Dependencias permitidas

```text
API
  → Application
      → Domain
      → Infrastructure

Frontend
  → API pública mediante HTTP/WebSocket

Infrastructure
  → Librerías externas, base de datos, filesystem, Mido, Groq, LangGraph
```

La capa `domain` debe mantenerse independiente de FastAPI, Next.js, Mido, SQLAlchemy, LangGraph y proveedores LLM.

### 6.2 Dependencias que se deben evitar

- `domain` importando módulos de `api`.
- Componentes React ejecutando SQL o leyendo archivos del backend.
- FastAPI calculando timing nota por nota directamente en los endpoints.
- El LLM enviando `note_on` o `note_off`.
- LangGraph controlando el reloj de reproducción.
- El frontend duplicando las reglas oficiales de evaluación.
- La interfaz llamando directamente a Mido.

## 7. Contratos principales de API

La API debe versionarse desde el comienzo:

```text
POST /api/v1/pieces
GET  /api/v1/pieces
GET  /api/v1/pieces/{piece_id}
POST /api/v1/pieces/preview
POST /api/v1/sessions
GET  /api/v1/sessions/{session_id}/state
POST /api/v1/sessions/{session_id}/actions
POST /api/v1/sessions/{session_id}/agent-step
POST /api/v1/sessions/{session_id}/evaluation
WS   /api/v1/ws/sessions/{session_id}
```

Los eventos MIDI de la interpretación no tienen endpoint propio: entran por el WebSocket de la sesión y se persisten en `session_events`. Los mensajes del canal van envueltos en un campo `type` (`state` con el estado vivo y `error` con un `code` estable; B-012.5 añadirá `agent_action`), para que el contrato pueda crecer sin romperse. Un payload inválido se responde con `invalid_event_payload` sin cerrar la sesión, y una sesión inexistente se cierra con el código 4404 después de avisar. El registro de conexiones que sostiene el broadcast vive en la memoria del proceso, así que el MVP se despliega con un solo worker.

El frontend debe consumir estos contratos a través de `api-client.ts` y `websocket-client.ts`, no mediante URLs dispersas dentro de los componentes.

`POST /api/v1/pieces` deduplica por SHA-256 del contenido: si la pieza ya existe (incluido el corpus) devuelve la fila existente con `deduplicated: true` en lugar de crear un archivo o una fila nueva. La procedencia se marca en `source` (`corpus` o `upload`) y `owner_id` (reservado para autenticación; `NULL` = anónimo). Corpus y subidas comparten la tabla `pieces` y se separan por columnas, no por tablas, para no fragmentar las consultas de sesiones y evaluación.

`GET /api/v1/pieces` alimenta el selector de piezas (la Library): devuelve el catálogo ordenado con el corpus primero y admite `?source=corpus|upload` para separar el repertorio incluido de las piezas subidas. El catálogo mezcla las 63 piezas de terceros (Mutopia y Pianovera) con una **pieza propia de práctica** (`p16`, CC0, 4 compases, sin fuente externa ni portada) que aporta material determinista a los tests de sesión y evaluación. Desde la política revisada de 2026-10 todo el corpus `.mid` viaja en git (licencias redistribuibles con atribución), no solo p16, para que el despliegue sirva la Library completa. Como la base no está versionada, antes de listar siembra el corpus del repositorio cuando no hay ninguna pieza suya (`ensure_catalog_loaded`, B-027.4): un arranque limpio ya sirve la Library en la primera petición y las siguientes no vuelven a leer el catálogo. Si el catálogo o los MIDI del corpus faltan en el host, se avisa por el log y el listado responde vacío en vez de fallar.

`POST /api/v1/pieces/preview` es la **única ruta de carga que no persiste**: valida el MIDI igual que `POST /api/v1/pieces`, lo lee en un directorio temporal y devuelve la partitura para poder escucharla, pero no escribe en el almacén ni en la tabla `pieces`. Así, subir un archivo a mano para probarlo no ensucia el catálogo; lo persistente sigue siendo el corpus del repositorio. La subida persistente (`POST /api/v1/pieces` y `uploadPiece` en el cliente) se conserva en el código aunque hoy la interfaz use la efímera.

`GET /api/v1/pieces/{piece_id}/notes` sirve la partitura ordenada con ventana opcional (`from_s`/`to_s` o `from_measure`/`to_measure` junto con `measures`) y admite dos añadidos de **B-009.3**: `?with_hands=true` pone `hand` (`left`/`right`/`unknown`) en cada nota y añade el resumen `tracks` de la pieza, y `?with_chords=true` añade `chords` con las notas que suenan a la vez. Sin pedirlos, la respuesta es exactamente la anterior: los campos nuevos son opcionales y se excluyen cuando no se piden. La mano se decide sobre **toda la pieza** (una ventana con una sola mano no la vuelve `unknown`) y los acordes sobre **las notas devueltas**, para que ninguno se salga de la ventana. `POST /api/v1/pieces/preview` acepta los mismos dos parámetros.

## 8. Destino de despliegue inicial

La estrategia de despliegue separa frontend y backend, manteniendo el monorepo como unidad de desarrollo:

| Componente | Plataforma inicial | Responsabilidad | Requisitos principales |
|---|---|---|---|
| Frontend Next.js | [Vercel](https://vercel.com/) | Servir la interfaz web y sus rutas de Next.js. | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` y configuración de CORS en el backend. |
| Backend FastAPI | [Render](https://render.com/) (o equivalente con soporte Docker gratis) | Ejecutar la API, sesiones, evaluación y motor MIDI del MVP. | Servicio web Docker construido desde `backend/Dockerfile` con contexto en la raíz del repo (para hornear el corpus `data/midi` versionado en la imagen), variables secretas y almacenamiento adecuado para archivos temporales. |
| Persistencia MVP | SQLite + sqlite-vec local (metadatos y vectores) en filesystem efímero | Guardar estado básico durante la validación. | No asumir que el filesystem efímero es persistente: el plan gratuito se limita a demos; para persistencia real haría falta PostgreSQL (+ pgvector) o un disco persistente de pago. |
| Archivos MIDI MVP | Filesystem del backend | Recibir y procesar archivos cargados. | Limitar tamaño, validar extensión/contenido y tratar los archivos como privados. |

**Justificación del cambio de Hugging Face Spaces a Render:** Hugging Face retiró los Spaces con SDK Docker y Gradio del plan gratuito a finales de 2025; crear cualquiera de los dos exige ahora un plan de pago (PRO para cuentas personales), y solo los Spaces estáticos siguen siendo gratuitos. Como el backend necesita un contenedor Docker con FastAPI y WebSocket, se eligió Render, que sí despliega desde `backend/Dockerfile` en su capa gratuita.

### Flujo entre despliegues

```text
Navegador
   ↓
Vercel / Next.js
   ├── HTTPS → Render / FastAPI
   └── WSS  → Render / WebSocket de sesión
```

La URL pública de Vercel debe configurarse en `CORS_ORIGINS` del backend. El frontend no debe depender de `localhost` en producción; las URLs públicas deben entrar mediante variables de entorno de Vercel.

### Condiciones antes de producción

- [ ] Confirmar que el servicio en Render construye el contenedor y expone FastAPI correctamente.
- [ ] Configurar secretos en Vercel y Render, nunca en el repositorio.
- [ ] Usar HTTPS y WSS en las URLs públicas.
- [ ] Verificar que el WebSocket de sesión mantiene la conexión con las reglas de inactividad de Render (el plan gratuito duerme tras 15 minutos sin tráfico).
- [ ] Documentar que SQLite y los archivos cargados se pierden al reiniciar el servicio gratuito; aceptarlo solo para la demo o migrar a persistencia real.
- [ ] Sustituir SQLite (+ sqlite-vec)/filesystem por PostgreSQL (+ pgvector) y almacenamiento de objetos si se requiere persistencia real.
- [ ] Añadir límites de tamaño, timeout y limpieza de archivos MIDI cargados.
- [ ] Ejecutar una prueba end-to-end desde la URL pública de Vercel.

Este destino es adecuado para el **primer despliegue demostrable**, no constituye todavía una arquitectura de alta disponibilidad. La decisión de migrar a otra plataforma debe conservar los contratos de la API y la separación de capas descritos en este documento.

## 9. Evolución recomendada

### Etapa 1 — MVP simple

- Crear backend y frontend independientes dentro del monorepo.
- Implementar carga y validación de MIDI.
- Mostrar metadatos en Next.js.
- Crear piano virtual básico.
- Crear sesión de práctica.
- Capturar teclado del ordenador.
- Implementar evaluación determinista básica.
- Ejecutar todo con Docker Compose.

### Etapa 2 — Separación del dominio

- Extraer MIDI, evaluación, práctica y agente a `domain/`.
- Convertir `api.py` en routers versionados.
- Introducir servicios de aplicación y repositorios.
- Añadir tests unitarios e integración.

### Etapa 3 — Agente validado

- Implementar máquina de estados explícita.
- Añadir acciones `wait`, `give_hint`, `slow_down`, `demonstrate`, `accompany` y `return_control`.
- Garantizar timeout, pausa, detención y devolución automática del control.
- Añadir proveedor determinista como fallback permanente.

### Etapa 4 — LangGraph y LLM

- Integrar LangGraph solo para orquestación de alto nivel.
- Añadir Groq detrás de una interfaz de proveedor.
- Validar toda salida estructurada antes de ejecutar acciones.
- Registrar únicamente trazas de decisiones de alto nivel.

### Etapa 5 — Producción y expansión

- Migrar SQLite (+ sqlite-vec) a PostgreSQL (+ pgvector) cuando sea necesario.
- Separar almacenamiento de archivos si el volumen lo exige.
- Añadir Web MIDI como capacidad opcional.
- Incorporar autenticación, historial, planes de práctica y progreso.
- Mantener los contratos de dominio y API compatibles o versionados.

## 10. Decisión actual

La estructura que debe implementarse primero es la de **MVP simple**. La estructura completa funciona como destino arquitectónico, no como requisito para crear todos los archivos desde el primer día.

La primera implementación debe evitar tanto:

- un único archivo monolítico con toda la lógica; como
- una sobrearquitectura con docenas de módulos vacíos.

La regla práctica será:

> Crear una separación cuando exista una responsabilidad real que probar, sustituir o evolucionar.

El proyecto comienza con una web simple, pero desde el inicio conserva los límites necesarios para que el motor musical, la evaluación, el agente y la interfaz puedan crecer de forma independiente.

## 11. Skills del agente

Las skills son instrucciones especializadas que el agente puede cargar para trabajar en áreas específicas del proyecto. Se ubican en:

```text
.agents/skills/
├── piano-mentor-ai-development/   Desarrollo y mantenimiento del proyecto
├── piano-mentor-github-projects/  Automatización de GitHub Projects
├── piano-mentor-architecture/     Mantenimiento del filetree y contexto por archivo
├── opencode/                      Gestión y configuración de OpenCode
└── report/                        Reporte de issues y bugs
```

| Skill | Propósito |
|---|---|
| `piano-mentor-ai-development` | Desarrollo y mantenimiento de PianoMentor AI: diseño de módulos, parsing/reproducción MIDI, evaluación, interfaz web (Next.js + Web Audio), LangGraph/LLM. |
| `piano-mentor-github-projects` | Automatización de GitHub Projects: crear Issues, sincronizar Priority y Target date, exportar respaldo, detectar duplicados, revisar límites de API. |
| `piano-mentor-architecture` | Regenerar `ARCHITECTURE.md` desde `docs/architecture/architecture_base.md` + `docs/architecture/files.csv` + filetree real. No editar `ARCHITECTURE.md` a mano. |
| `opencode` | Uso, configuración y troubleshooting de OpenCode: agentes, comandos, skills, herramientas, permisos, MCP, modelos, temas, keybinds, formatters, CLI, TUI, apps. |
| `report` | Reporte de issues o bugs de OpenCode con diagnósticos estándar y publicación mediante GitHub CLI. |

Las skills se cargan automáticamente cuando el agente detecta que una tarea coincide con su descripción. No modifican el código del proyecto; son instrucciones de contexto para el agente.

## 12. Mantenimiento de este documento (base + CSV + filetree generado)

`ARCHITECTURE.md` es un archivo **generado**. No editarlo a mano: cualquier cambio manual se pierde en la siguiente regeneración.

| Pieza | Rol | Se edita a mano |
|---|---|---|
| `docs/architecture/architecture_base.md` | Contenido manual: principios, capas, contratos, evolución. Es la fuente de verdad arquitectónica. | Sí |
| `docs/architecture/files.csv` | Contexto por archivo: columnas `path,description,context`. Fuente de verdad del "qué hace cada archivo" para agentes. | Sí |
| `docs/architecture/generate_architecture.py` | Script que combina base + filetree real + tabla del CSV y escribe `ARCHITECTURE.md`. No toca la base. | Solo si cambia el formato |
| `ARCHITECTURE.md` | Salida final: base + `Anexo A` (filetree real) + `Anexo B` (tabla del CSV). | No |

Flujo de la skill `piano-mentor-architecture`:

```text
1. Editar docs/architecture/architecture_base.md y/o docs/architecture/files.csv
2. Ejecutar: python docs/architecture/generate_architecture.py
3. Revisar el diff de ARCHITECTURE.md generado
```

El script nunca modifica `architecture_base.md` ni `files.csv`; solo lee y escribe `ARCHITECTURE.md`.

---

> Anexo generado automáticamente el 2026-12-31 19:43 UTC por `docs/architecture/generate_architecture.py`. No editar a mano.

## Anexo A — Filetree real del repositorio

```text
piano-mentor-ai/
├── .agents/
├── .agents/commands/
├── .agents/commands/impeccable.md
├── .agents/skills/
├── .agents/skills/impeccable/
├── .agents/skills/impeccable/reference/
├── .agents/skills/impeccable/reference/adapt.md
├── .agents/skills/impeccable/reference/adapt.native.md
├── .agents/skills/impeccable/reference/android.md
├── .agents/skills/impeccable/reference/animate.md
├── .agents/skills/impeccable/reference/audit.md
├── .agents/skills/impeccable/reference/audit.native.md
├── .agents/skills/impeccable/reference/bolder.md
├── .agents/skills/impeccable/reference/clarify.md
├── .agents/skills/impeccable/reference/colorize.md
├── .agents/skills/impeccable/reference/component-review.md
├── .agents/skills/impeccable/reference/craft-floor.md
├── .agents/skills/impeccable/reference/craft.md
├── .agents/skills/impeccable/reference/critique.md
├── .agents/skills/impeccable/reference/degraded/
├── .agents/skills/impeccable/reference/degraded/asset-producer.md
├── .agents/skills/impeccable/reference/degraded/documenter.md
├── .agents/skills/impeccable/reference/degraded/finish-reviewer.md
├── .agents/skills/impeccable/reference/degraded/manual-edit-applier.md
├── .agents/skills/impeccable/reference/delight.md
├── .agents/skills/impeccable/reference/distill.md
├── .agents/skills/impeccable/reference/doctor.md
├── .agents/skills/impeccable/reference/document.md
├── .agents/skills/impeccable/reference/extract.md
├── .agents/skills/impeccable/reference/generate.md
├── .agents/skills/impeccable/reference/harden.md
├── .agents/skills/impeccable/reference/hooks.md
├── .agents/skills/impeccable/reference/init.md
├── .agents/skills/impeccable/reference/ios.md
├── .agents/skills/impeccable/reference/layout.md
├── .agents/skills/impeccable/reference/live-setup.md
├── .agents/skills/impeccable/reference/live.md
├── .agents/skills/impeccable/reference/mode-operate.md
├── .agents/skills/impeccable/reference/mode-persuade.md
├── .agents/skills/impeccable/reference/mode-read.md
├── .agents/skills/impeccable/reference/new-work.md
├── .agents/skills/impeccable/reference/onboard.md
├── .agents/skills/impeccable/reference/operate.md
├── .agents/skills/impeccable/reference/optimize.md
├── .agents/skills/impeccable/reference/overdrive.md
├── .agents/skills/impeccable/reference/polish.md
├── .agents/skills/impeccable/reference/quieter.md
├── .agents/skills/impeccable/reference/region-map.md
├── .agents/skills/impeccable/reference/routing.md
├── .agents/skills/impeccable/reference/shape.md
├── .agents/skills/impeccable/reference/typeset.md
├── .agents/skills/impeccable/reference/visualize.md
├── .agents/skills/impeccable/scripts/
├── .agents/skills/impeccable/scripts/command-metadata.json
├── .agents/skills/impeccable/scripts/data/
├── .agents/skills/impeccable/scripts/data/font-index-failures.json
├── .agents/skills/impeccable/scripts/data/font-index.json
├── .agents/skills/impeccable/scripts/engine-checksums.txt
├── .agents/skills/impeccable/scripts/impeccable
├── .agents/skills/impeccable/scripts/impeccable.cmd
├── .agents/skills/impeccable/scripts/live-browser-dom.js
├── .agents/skills/impeccable/scripts/live-browser-ignores.js
├── .agents/skills/impeccable/scripts/live-browser-session.js
├── .agents/skills/impeccable/scripts/live-browser.js
├── .agents/skills/impeccable/scripts/modern-screenshot.umd.js
├── .agents/skills/impeccable/scripts/VERSION
├── .agents/skills/impeccable/SKILL.md
├── .agents/skills/piano-mentor-add-piece/
├── .agents/skills/piano-mentor-add-piece/scripts/
├── .agents/skills/piano-mentor-add-piece/scripts/analyze_piece.py
├── .agents/skills/piano-mentor-add-piece/scripts/cover_from_commons.py
├── .agents/skills/piano-mentor-add-piece/scripts/cover_search.py
├── .agents/skills/piano-mentor-add-piece/SKILL.md
├── .agents/skills/piano-mentor-ai-development/
├── .agents/skills/piano-mentor-ai-development/SKILL.md
├── .agents/skills/piano-mentor-architecture/
├── .agents/skills/piano-mentor-architecture/SKILL.md
├── .agents/skills/piano-mentor-chat-burbuja/
├── .agents/skills/piano-mentor-chat-burbuja/SKILL.md
├── .agents/skills/piano-mentor-css/
├── .agents/skills/piano-mentor-css/SKILL.md
├── .agents/skills/piano-mentor-dummy-vivecoder/
├── .agents/skills/piano-mentor-dummy-vivecoder/SKILL.md
├── .agents/skills/piano-mentor-github-projects/
├── .agents/skills/piano-mentor-github-projects/SKILL.md
├── .agents/skills/rgpd/
├── .agents/skills/rgpd/references/
├── .agents/skills/rgpd/references/rgpd-checklists.md
├── .agents/skills/rgpd/SKILL.md
├── .agents/skills/terms-of-service/
├── .agents/skills/terms-of-service/SKILL.md
├── .dockerignore
├── .drawcms/
├── .drawcms/.gitignore
├── .drawcms/arquitectura.json
├── .drawcms/config.json
├── .drawcms/datos.json
├── .drawcms/decision.json
├── .env.example
├── .gitattributes
├── .github/
├── .github/workflows/
├── .github/workflows/deploy.yml
├── .github_projects/
├── .github_projects/project-backlog.csv
├── .github_projects/project-backup.json
├── .github_projects/README.md
├── .github_projects/scripts/
├── .github_projects/scripts/create-github-subissues.ps1
├── .github_projects/scripts/export-github-project.ps1
├── .github_projects/scripts/import-github-issues.ps1
├── .github_projects/scripts/sync-github-project.ps1
├── .gitignore
├── .impeccable/
├── .impeccable/design.json
├── .opencode/
├── .opencode/plugins/
├── .opencode/plugins/piano-mentor-worktrees/
├── .opencode/plugins/piano-mentor-worktrees/index.js
├── .opencode/plugins/piano-mentor-worktrees/strategy.js
├── AGENTS.md
├── backend/
├── backend/data/
├── backend/data/piano_mentor.db
├── backend/Dockerfile
├── backend/pyproject.toml
├── backend/scripts/
├── backend/scripts/build_midi_fixtures.py
├── backend/scripts/create_user.py
├── backend/scripts/describe_corpus_tracks.py
├── backend/src/
├── backend/src/piano_mentor/
├── backend/src/piano_mentor/__init__.py
├── backend/src/piano_mentor/accompaniment.py
├── backend/src/piano_mentor/agent.py
├── backend/src/piano_mentor/api.py
├── backend/src/piano_mentor/auth.py
├── backend/src/piano_mentor/catalog.py
├── backend/src/piano_mentor/chat.py
├── backend/src/piano_mentor/config.py
├── backend/src/piano_mentor/database.py
├── backend/src/piano_mentor/evaluation.py
├── backend/src/piano_mentor/llm.py
├── backend/src/piano_mentor/llm_aplazados.py
├── backend/src/piano_mentor/mailer.py
├── backend/src/piano_mentor/main.py
├── backend/src/piano_mentor/midi.py
├── backend/src/piano_mentor/migrations/
├── backend/src/piano_mentor/migrations/0001_init_pieces.sql
├── backend/src/piano_mentor/migrations/0002_add_tempo.sql
├── backend/src/piano_mentor/migrations/0003_add_hash_and_provenance.sql
├── backend/src/piano_mentor/migrations/0004_add_cover.sql
├── backend/src/piano_mentor/migrations/0005_add_sessions.sql
├── backend/src/piano_mentor/migrations/0006_add_chat_messages.sql
├── backend/src/piano_mentor/migrations/0007_create_users.sql
├── backend/src/piano_mentor/migrations/0008_add_password_and_color.sql
├── backend/src/piano_mentor/migrations/0009_add_registration.sql
├── backend/src/piano_mentor/migrations/0010_add_password_reset.sql
├── backend/src/piano_mentor/migrations/0011_add_practice_mode_and_hand.sql
├── backend/src/piano_mentor/migrations/0012_add_practice_signals.sql
├── backend/src/piano_mentor/migrations/0013_add_agent_decisions.sql
├── backend/src/piano_mentor/migrations/0014_add_user_piece_library.sql
├── backend/src/piano_mentor/migrations/0015_add_pending_llm_replies.sql
├── backend/src/piano_mentor/migrations/0016_add_run_to_practice_signals.sql
├── backend/src/piano_mentor/migrations/0017_add_anticipated_to_practice_signals.sql
├── backend/src/piano_mentor/migrations/0018_add_piece_visibility.sql
├── backend/src/piano_mentor/migrations/0019_add_piece_symbols.sql
├── backend/src/piano_mentor/migrations/0020_add_music_profile.sql
├── backend/src/piano_mentor/migrations/0021_add_user_preferences.sql
├── backend/src/piano_mentor/migrations/0022_add_user_role.sql
├── backend/src/piano_mentor/passwords.py
├── backend/src/piano_mentor/practice.py
├── backend/src/piano_mentor/practice_channel.py
├── backend/src/piano_mentor/practice_report.py
├── backend/src/piano_mentor/practice_rules.py
├── backend/src/piano_mentor/schemas.py
├── backend/src/piano_mentor/score_symbols.py
├── backend/src/piano_mentor/score_xml.py
├── backend/src/piano_mentor/storage.py
├── backend/src/piano_mentor/tools.py
├── backend/src/piano_mentor/validators.py
├── backend/tests/
├── backend/tests/conftest.py
├── backend/tests/fixtures/
├── backend/tests/fixtures/midi/
├── backend/tests/fixtures/midi/corrupt.mid
├── backend/tests/fixtures/midi/mixed_problems.mid
├── backend/tests/fixtures/midi/multi_track.mid
├── backend/tests/fixtures/midi/no_tempo.mid
├── backend/tests/fixtures/midi/practice_phrase.mid
├── backend/tests/fixtures/midi/single_track.mid
├── backend/tests/fixtures/midi/tempo_change.mid
├── backend/tests/fixtures/midi/test_one_channel.mid
├── backend/tests/fixtures/midi/test_scale.mid
├── backend/tests/fixtures/midi/test_three_channels_no_piano.mid
├── backend/tests/fixtures/midi/test_three_channels_with_piano.mid
├── backend/tests/fixtures/midi/unclosed_note.mid
├── backend/tests/test_accompaniment.py
├── backend/tests/test_agent.py
├── backend/tests/test_agent_actions.py
├── backend/tests/test_agent_chat.py
├── backend/tests/test_agent_chat_integration.py
├── backend/tests/test_auth.py
├── backend/tests/test_catalog.py
├── backend/tests/test_catalog_load.py
├── backend/tests/test_chords.py
├── backend/tests/test_database.py
├── backend/tests/test_evaluation.py
├── backend/tests/test_hands.py
├── backend/tests/test_health.py
├── backend/tests/test_llm_aplazados.py
├── backend/tests/test_llm_reintentos.py
├── backend/tests/test_mailer.py
├── backend/tests/test_me_settings.py
├── backend/tests/test_measure_grid.py
├── backend/tests/test_measure_range.py
├── backend/tests/test_midi.py
├── backend/tests/test_passwords.py
├── backend/tests/test_piece_admin_visibility.py
├── backend/tests/test_piece_contract.py
├── backend/tests/test_piece_dedup.py
├── backend/tests/test_piece_list.py
├── backend/tests/test_piece_musical_metadata.py
├── backend/tests/test_piece_notes.py
├── backend/tests/test_piece_persistence.py
├── backend/tests/test_piece_polyphony.py
├── backend/tests/test_piece_preview.py
├── backend/tests/test_piece_symbols.py
├── backend/tests/test_piece_upload.py
├── backend/tests/test_practice_integrity.py
├── backend/tests/test_practice_report.py
├── backend/tests/test_practice_rules.py
├── backend/tests/test_register.py
├── backend/tests/test_score_xml.py
├── backend/tests/test_sessions.py
├── backend/tests/test_storage.py
├── backend/tests/test_validators.py
├── broll/
├── broll/config.yaml
├── data/
├── data/.piano_mentor.db-litestream/
├── data/.piano_mentor.db-litestream/generations/
├── data/.piano_mentor.db-litestream/generations/e19338182afc68d4/
├── data/.piano_mentor.db-litestream/generations/e19338182afc68d4/wal/
├── data/midi/
├── data/midi/.gitkeep
├── data/midi/catalog.json
├── data/midi/corpus/
├── data/sessions/
├── data/sessions/.gitkeep
├── data/uploads/
├── data/uploads/.gitkeep
├── deploy/
├── deploy/.env.example
├── deploy/ddns/
├── deploy/ddns/diagnose-token.sh
├── deploy/ddns/install.sh
├── deploy/ddns/pm-ddns.env.example
├── deploy/ddns/pm-ddns.py
├── deploy/ddns/pm-ddns.service
├── deploy/ddns/pm-ddns.timer
├── deploy/docker-compose.yml
├── deploy/hardening/
├── deploy/hardening/ssh-hardening.sh
├── deploy/host/
├── deploy/host/install-night-cycle.sh
├── deploy/host/pm-night-suspend.timer
├── deploy/host/pm-night-wake.service
├── deploy/host/pm-night-wake.timer
├── deploy/host/power-optimize.sh
├── deploy/nginx/
├── deploy/nginx/conf.d/
├── deploy/nginx/conf.d/00-default.conf
├── deploy/nginx/conf.d/_plantilla.conf.example
├── deploy/nginx/conf.d/mivia.conf.example
├── deploy/nginx/conf.d/pianomentor.conf
├── deploy/nginx/nginx.conf
├── deploy/README.md
├── deploy/scripts/
├── deploy/scripts/deploy.sh
├── deploy/usb-tunnel/
├── deploy/usb-tunnel/.gitignore
├── deploy/usb-tunnel/autorun.inf
├── deploy/usb-tunnel/launch.bat
├── deploy/usb-tunnel/launch.ps1
├── deploy/usb-tunnel/pianomentor.rdp
├── deploy/usb-tunnel/protect-key.ps1
├── deploy/usb-tunnel/README.txt
├── deploy/usb-tunnel/ssh/
├── deploy/usb-tunnel/ssh/.gitkeep
├── deploy/usb-tunnel/tunnel-only.bat
├── deploy/usb-tunnel/tunnel-only.ps1
├── DESIGN.md
├── docker-compose.debug.yml
├── docker-compose.yml
├── docs/
├── docs/architecture/
├── docs/architecture/architecture_base.md
├── docs/architecture/files.csv
├── docs/architecture/generate_architecture.py
├── docs/CANDIDATAS_CORPUS.md
├── docs/decisions/
├── docs/decisions/0001-monorepo.md
├── docs/decisions/0002-deterministic-music-engine.md
├── docs/decisions/0003-web-first-interface.md
├── docs/decisions/0004-structured-agent-actions.md
├── docs/decisions/0005-sqlite-vector-storage.md
├── docs/decisions/0006-google-oauth-identity.md
├── docs/decisions/0007-gate-strikes-single-decision.md
├── docs/decisions/0008-demonstracion-por-consentimiento.md
├── docs/DEMO_AGENT.md
├── docs/DEMO_VIDEO.md
├── docs/design/
├── docs/design/diagrams/
├── docs/design/diagrams/D1-arquitectura-alfa.png
├── docs/design/diagrams/D1-arquitectura.png
├── docs/design/diagrams/D1-arquitectura.svg
├── docs/design/diagrams/D1-arquitectura@2x.png
├── docs/design/main_page.ai
├── docs/design/main_page_box.jpg
├── docs/design/main_page_desing.jpg
├── docs/design/stitch/
├── docs/design/stitch/ajustes/
├── docs/design/stitch/ajustes/desktop.html
├── docs/design/stitch/ajustes/desktop.png
├── docs/design/stitch/ajustes/mobile.html
├── docs/design/stitch/ajustes/mobile.png
├── docs/design/stitch/ajustes/README.md
├── docs/design/stitch/biblioteca/
├── docs/design/stitch/biblioteca/base.png
├── docs/design/stitch/biblioteca/index.html
├── docs/design/stitch/biblioteca/README.md
├── docs/design/stitch/biblioteca/variantA.png
├── docs/design/stitch/biblioteca/variantB.png
├── docs/design/stitch/biblioteca/variantC.png
├── docs/design/stitch/menu-lateral/
├── docs/design/stitch/menu-lateral/index.html
├── docs/design/stitch/menu-lateral/README.md
├── docs/design/stitch/menu-lateral/variantA-editorial.html
├── docs/design/stitch/menu-lateral/variantA-editorial.png
├── docs/design/stitch/menu-lateral/variantB-cristal.html
├── docs/design/stitch/menu-lateral/variantB-cristal.png
├── docs/design/stitch/menu-lateral/variantC-teclado.html
├── docs/design/stitch/menu-lateral/variantC-teclado.png
├── docs/design/stitch/PROJECT-CONTEXT.md
├── docs/design/stitch/README.md
├── docs/diagnostico/
├── docs/diagnostico/corte-sonido-pulsacion-temprana.md
├── docs/diagnostico/robot-timings-perfecta.md
├── docs/GETTING_STARTED.md
├── docs/issues/
├── docs/issues/B-001/
├── docs/issues/B-001/B-001.1.md
├── docs/issues/B-001/B-001.2.md
├── docs/issues/B-001/B-001.3.md
├── docs/issues/B-001/B-001.4.md
├── docs/issues/B-001/B-001.5.md
├── docs/issues/B-001/B-001.6.md
├── docs/issues/B-001/B-001.7.md
├── docs/issues/B-001/B-001.8.md
├── docs/issues/B-001/B-001.md
├── docs/issues/B-002/
├── docs/issues/B-002/B-002.1.md
├── docs/issues/B-002/B-002.2.md
├── docs/issues/B-002/B-002.3.md
├── docs/issues/B-002/B-002.4.md
├── docs/issues/B-002/B-002.md
├── docs/issues/B-003/
├── docs/issues/B-003/B-003.1.md
├── docs/issues/B-003/B-003.2.md
├── docs/issues/B-003/B-003.3.md
├── docs/issues/B-003/B-003.md
├── docs/issues/B-004/
├── docs/issues/B-004/B-004.1.md
├── docs/issues/B-004/B-004.2.md
├── docs/issues/B-004/B-004.3.md
├── docs/issues/B-004/B-004.md
├── docs/issues/B-005/
├── docs/issues/B-005/B-005.1.md
├── docs/issues/B-005/B-005.2.md
├── docs/issues/B-005/B-005.3.md
├── docs/issues/B-005/B-005.4.md
├── docs/issues/B-005/B-005.md
├── docs/issues/B-006/
├── docs/issues/B-006/B-006.1.md
├── docs/issues/B-006/B-006.2.md
├── docs/issues/B-006/B-006.3.md
├── docs/issues/B-006/B-006.4.md
├── docs/issues/B-006/B-006.5.md
├── docs/issues/B-006/B-006.md
├── docs/issues/B-007/
├── docs/issues/B-007/B-007.1.md
├── docs/issues/B-007/B-007.2.md
├── docs/issues/B-007/B-007.3.md
├── docs/issues/B-007/B-007.4.md
├── docs/issues/B-007/B-007.5.md
├── docs/issues/B-007/B-007.md
├── docs/issues/B-008/
├── docs/issues/B-008/B-008.1.md
├── docs/issues/B-008/B-008.2.md
├── docs/issues/B-008/B-008.3.md
├── docs/issues/B-008/B-008.md
├── docs/issues/B-009/
├── docs/issues/B-009/B-009.1.md
├── docs/issues/B-009/B-009.2.md
├── docs/issues/B-009/B-009.3.md
├── docs/issues/B-009/B-009.md
├── docs/issues/B-012/
├── docs/issues/B-012/B-012.1.md
├── docs/issues/B-012/B-012.2.md
├── docs/issues/B-012/B-012.3.md
├── docs/issues/B-012/B-012.4.md
├── docs/issues/B-012/B-012.5.md
├── docs/issues/B-012/B-012.6.md
├── docs/issues/B-012/B-012.7.md
├── docs/issues/B-012/B-012.8.md
├── docs/issues/B-012/B-012.md
├── docs/issues/B-020/
├── docs/issues/B-020/B-020.md
├── docs/issues/B-023/
├── docs/issues/B-023/B-023.md
├── docs/issues/B-024/
├── docs/issues/B-024/B-024.1.md
├── docs/issues/B-024/B-024.2.md
├── docs/issues/B-024/B-024.3.md
├── docs/issues/B-024/B-024.md
├── docs/issues/B-027/
├── docs/issues/B-027/B-027.1.md
├── docs/issues/B-027/B-027.2.md
├── docs/issues/B-027/B-027.3.md
├── docs/issues/B-027/B-027.4.md
├── docs/issues/B-027/B-027.md
├── docs/issues/B-028/
├── docs/issues/B-028/B-028.md
├── docs/issues/B-029/
├── docs/issues/B-029/B-029.md
├── docs/issues/B-030/
├── docs/issues/B-030/B-030.md
├── docs/issues/B-031/
├── docs/issues/B-031/B-031.md
├── docs/issues/B-032/
├── docs/issues/B-032/B-032.1.md
├── docs/issues/B-032/B-032.10.md
├── docs/issues/B-032/B-032.2.md
├── docs/issues/B-032/B-032.3.md
├── docs/issues/B-032/B-032.4.md
├── docs/issues/B-032/B-032.5.md
├── docs/issues/B-032/B-032.6.md
├── docs/issues/B-032/B-032.7.md
├── docs/issues/B-032/B-032.8.md
├── docs/issues/B-032/B-032.9.md
├── docs/issues/B-032/B-032.md
├── docs/issues/B-033/
├── docs/issues/B-033/B-033.1.md
├── docs/issues/B-033/B-033.2.md
├── docs/issues/B-033/B-033.3.md
├── docs/issues/B-033/B-033.4.md
├── docs/issues/B-033/B-033.5.md
├── docs/issues/B-033/B-033.6.md
├── docs/issues/B-033/B-033.7.md
├── docs/issues/B-033/B-033.8-diagnostico-integridad.md
├── docs/issues/B-033/B-033.8.md
├── docs/issues/B-033/B-033.9.md
├── docs/issues/B-033/B-033.md
├── docs/issues/B-034/
├── docs/issues/B-034/B-034.md
├── docs/issues/B-035/
├── docs/issues/B-035/B-035.md
├── docs/issues/B-036/
├── docs/issues/B-036/B-036.1.md
├── docs/issues/B-036/B-036.2.md
├── docs/issues/B-036/B-036.3.md
├── docs/issues/B-036/B-036.md
├── docs/issues/B-037/
├── docs/issues/B-037/B-037.1.md
├── docs/issues/B-037/B-037.2.md
├── docs/issues/B-037/B-037.3.md
├── docs/issues/B-037/B-037.4.md
├── docs/issues/B-037/B-037.5.md
├── docs/issues/B-037/B-037.md
├── docs/issues/B-038/
├── docs/issues/B-038/B-038.1.md
├── docs/issues/B-038/B-038.2.md
├── docs/issues/B-038/B-038.md
├── docs/issues/D-002/
├── docs/issues/D-002/D-002.1.md
├── docs/issues/D-002/D-002.2.md
├── docs/issues/D-002/D-002.3.md
├── docs/issues/D-002/D-002.4.md
├── docs/issues/D-002/D-002.5.md
├── docs/issues/D-002/D-002.md
├── docs/issues/M-001/
├── docs/issues/M-001/M-001.1.md
├── docs/issues/M-001/M-001.2.md
├── docs/issues/M-001/M-001.3.md
├── docs/issues/M-001/M-001.4.md
├── docs/issues/M-001/M-001.5.md
├── docs/issues/M-001/M-001.6.md
├── docs/issues/M-001/M-001.7.md
├── docs/issues/M-001/M-001.8.md
├── docs/issues/M-001/M-001.md
├── docs/issues/P-001/
├── docs/issues/P-001/P-001.md
├── docs/issues/P-002/
├── docs/issues/P-002/P-002.md
├── docs/issues/U-001/
├── docs/issues/U-001/U-001.md
├── docs/issues/U-004/
├── docs/issues/U-004/U-004.md
├── docs/issues/U-005/
├── docs/issues/U-005/U-005.md
├── docs/issues/U-006/
├── docs/issues/U-006/U-006.1.md
├── docs/issues/U-006/U-006.md
├── docs/issues/U-007/
├── docs/issues/U-007/AuthShell.tsx
├── docs/issues/U-007/ForgotPasswordForm.tsx
├── docs/issues/U-007/page.tsx
├── docs/issues/U-007/recovery.module.css
├── docs/issues/U-007/ResetPasswordForm.tsx
├── docs/issues/U-007/U-007.md
├── docs/issues/U-008/
├── docs/issues/U-008/U-008.1.md
├── docs/issues/U-008/U-008.2.md
├── docs/issues/U-008/U-008.3.md
├── docs/issues/U-008/U-008.md
├── docs/issues/U-009/
├── docs/issues/U-009/U-009.1.md
├── docs/issues/U-009/U-009.10.md
├── docs/issues/U-009/U-009.2.md
├── docs/issues/U-009/U-009.3.md
├── docs/issues/U-009/U-009.4.md
├── docs/issues/U-009/U-009.5.md
├── docs/issues/U-009/U-009.6.md
├── docs/issues/U-009/U-009.7.md
├── docs/issues/U-009/U-009.8.md
├── docs/issues/U-009/U-009.9.md
├── docs/issues/U-009/U-009.md
├── docs/navegacion-accesibilidad-plan.md
├── docs/REVISION.md
├── docs/store/
├── docs/store/feature-graphic-1024x500.png
├── docs/store/icon-512.png
├── docs/store/README.md
├── docs/TROUBLESHOOTING.md
├── docs/VideoDemo/
├── docs/VideoDemo/Proyecto sin título2.osp
├── docs/VideoDemo/video2-ES-EN-color.ass
├── entrypoint.sh
├── frontend/
├── frontend/.dockerignore
├── frontend/AGENTS.md
├── frontend/android/
├── frontend/android/.gitignore
├── frontend/android/app/
├── frontend/android/app/.gitignore
├── frontend/android/app/build.gradle
├── frontend/android/app/capacitor.build.gradle
├── frontend/android/app/proguard-rules.pro
├── frontend/android/app/src/
├── frontend/android/app/src/androidTest/
├── frontend/android/app/src/androidTest/java/
├── frontend/android/app/src/androidTest/java/com/
├── frontend/android/app/src/androidTest/java/com/getcapacitor/
├── frontend/android/app/src/androidTest/java/com/getcapacitor/myapp/
├── frontend/android/app/src/androidTest/java/com/getcapacitor/myapp/ExampleInstrumentedTest.java
├── frontend/android/app/src/debug/
├── frontend/android/app/src/debug/AndroidManifest.xml
├── frontend/android/app/src/debug/java/
├── frontend/android/app/src/debug/java/com/
├── frontend/android/app/src/debug/java/com/androsdev/
├── frontend/android/app/src/debug/java/com/androsdev/pianomentoria/
├── frontend/android/app/src/debug/java/com/androsdev/pianomentoria/app/
├── frontend/android/app/src/debug/java/com/androsdev/pianomentoria/app/DebugVirtualMidiService.java
├── frontend/android/app/src/debug/res/
├── frontend/android/app/src/debug/res/xml/
├── frontend/android/app/src/debug/res/xml/debug_midi_device.xml
├── frontend/android/app/src/main/
├── frontend/android/app/src/main/AndroidManifest.xml
├── frontend/android/app/src/main/java/
├── frontend/android/app/src/main/java/com/
├── frontend/android/app/src/main/java/com/androsdev/
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/FileSaverPlugin.java
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/GoogleAuthPlugin.java
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/KeepAwakePlugin.java
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/MainActivity.java
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/NativeMidiPlugin.java
├── frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/SecureSessionPlugin.java
├── frontend/android/app/src/main/res/
├── frontend/android/app/src/main/res/drawable/
├── frontend/android/app/src/main/res/drawable/ic_launcher_background.xml
├── frontend/android/app/src/main/res/drawable/splash.png
├── frontend/android/app/src/main/res/drawable-land-hdpi/
├── frontend/android/app/src/main/res/drawable-land-hdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-ldpi/
├── frontend/android/app/src/main/res/drawable-land-ldpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-mdpi/
├── frontend/android/app/src/main/res/drawable-land-mdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-hdpi/
├── frontend/android/app/src/main/res/drawable-land-night-hdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-ldpi/
├── frontend/android/app/src/main/res/drawable-land-night-ldpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-mdpi/
├── frontend/android/app/src/main/res/drawable-land-night-mdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-xhdpi/
├── frontend/android/app/src/main/res/drawable-land-night-xhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-xxhdpi/
├── frontend/android/app/src/main/res/drawable-land-night-xxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-night-xxxhdpi/
├── frontend/android/app/src/main/res/drawable-land-night-xxxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-xhdpi/
├── frontend/android/app/src/main/res/drawable-land-xhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-xxhdpi/
├── frontend/android/app/src/main/res/drawable-land-xxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-land-xxxhdpi/
├── frontend/android/app/src/main/res/drawable-land-xxxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-night/
├── frontend/android/app/src/main/res/drawable-night/splash.png
├── frontend/android/app/src/main/res/drawable-port-hdpi/
├── frontend/android/app/src/main/res/drawable-port-hdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-ldpi/
├── frontend/android/app/src/main/res/drawable-port-ldpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-mdpi/
├── frontend/android/app/src/main/res/drawable-port-mdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-hdpi/
├── frontend/android/app/src/main/res/drawable-port-night-hdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-ldpi/
├── frontend/android/app/src/main/res/drawable-port-night-ldpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-mdpi/
├── frontend/android/app/src/main/res/drawable-port-night-mdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-xhdpi/
├── frontend/android/app/src/main/res/drawable-port-night-xhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-xxhdpi/
├── frontend/android/app/src/main/res/drawable-port-night-xxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-night-xxxhdpi/
├── frontend/android/app/src/main/res/drawable-port-night-xxxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-xhdpi/
├── frontend/android/app/src/main/res/drawable-port-xhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-xxhdpi/
├── frontend/android/app/src/main/res/drawable-port-xxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-port-xxxhdpi/
├── frontend/android/app/src/main/res/drawable-port-xxxhdpi/splash.png
├── frontend/android/app/src/main/res/drawable-v24/
├── frontend/android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml
├── frontend/android/app/src/main/res/layout/
├── frontend/android/app/src/main/res/layout/activity_main.xml
├── frontend/android/app/src/main/res/mipmap-anydpi-v26/
├── frontend/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml
├── frontend/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml
├── frontend/android/app/src/main/res/mipmap-hdpi/
├── frontend/android/app/src/main/res/mipmap-hdpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-hdpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/mipmap-ldpi/
├── frontend/android/app/src/main/res/mipmap-ldpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-ldpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-ldpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-ldpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/mipmap-mdpi/
├── frontend/android/app/src/main/res/mipmap-mdpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-mdpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/mipmap-xhdpi/
├── frontend/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-xhdpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/mipmap-xxhdpi/
├── frontend/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/mipmap-xxxhdpi/
├── frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png
├── frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png
├── frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png
├── frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png
├── frontend/android/app/src/main/res/values/
├── frontend/android/app/src/main/res/values/ic_launcher_background.xml
├── frontend/android/app/src/main/res/values/strings.xml
├── frontend/android/app/src/main/res/values/styles.xml
├── frontend/android/app/src/main/res/xml/
├── frontend/android/app/src/main/res/xml/file_paths.xml
├── frontend/android/app/src/test/
├── frontend/android/app/src/test/java/
├── frontend/android/app/src/test/java/com/
├── frontend/android/app/src/test/java/com/getcapacitor/
├── frontend/android/app/src/test/java/com/getcapacitor/myapp/
├── frontend/android/app/src/test/java/com/getcapacitor/myapp/ExampleUnitTest.java
├── frontend/android/build.gradle
├── frontend/android/capacitor.settings.gradle
├── frontend/android/gradle/
├── frontend/android/gradle/wrapper/
├── frontend/android/gradle/wrapper/gradle-wrapper.jar
├── frontend/android/gradle/wrapper/gradle-wrapper.properties
├── frontend/android/gradle.properties
├── frontend/android/gradlew
├── frontend/android/gradlew.bat
├── frontend/android/README.md
├── frontend/android/settings.gradle
├── frontend/android/variables.gradle
├── frontend/android/version.properties
├── frontend/assets/
├── frontend/assets/icon-background.png
├── frontend/assets/icon-foreground.png
├── frontend/assets/icon-only.png
├── frontend/assets/splash-dark.png
├── frontend/assets/splash.png
├── frontend/capacitor.config.ts
├── frontend/Dockerfile
├── frontend/Dockerfile.prod
├── frontend/next.config.ts
├── frontend/package-lock.json
├── frontend/package.json
├── frontend/postcss.config.js
├── frontend/public/
├── frontend/public/assets/
├── frontend/public/assets/covers/
├── frontend/public/assets/covers/bach.jpg
├── frontend/public/assets/covers/beethoven.jpg
├── frontend/public/assets/covers/beethoven_sonata14_title.jpg
├── frontend/public/assets/covers/bizet.jpg
├── frontend/public/assets/covers/brahms.jpg
├── frontend/public/assets/covers/burgmuller.jpg
├── frontend/public/assets/covers/chopin.jpg
├── frontend/public/assets/covers/CREDITS.md
├── frontend/public/assets/covers/debussy.jpg
├── frontend/public/assets/covers/grieg.jpg
├── frontend/public/assets/covers/joplin.jpg
├── frontend/public/assets/covers/joplin_elite_syncopations.jpg
├── frontend/public/assets/covers/joplin_peacherine_rag.jpg
├── frontend/public/assets/covers/joplin_pineapple_rag.jpg
├── frontend/public/assets/covers/joplin_the_entertainer.jpg
├── frontend/public/assets/covers/korobeiniki.jpg
├── frontend/public/assets/covers/maple_leaf_rag.jpg
├── frontend/public/assets/covers/mendelssohn.jpg
├── frontend/public/assets/covers/mozart.jpg
├── frontend/public/assets/covers/satie.jpg
├── frontend/public/assets/covers/schubert.jpg
├── frontend/public/assets/covers/schumann.jpg
├── frontend/public/assets/covers/tchaikovsky.jpg
├── frontend/public/assets/icons/
├── frontend/public/assets/icons/back.svg
├── frontend/public/assets/icons/bot.svg
├── frontend/public/assets/icons/cronometer.svg
├── frontend/public/assets/icons/debug.svg
├── frontend/public/assets/icons/eye.svg
├── frontend/public/assets/icons/file.svg
├── frontend/public/assets/icons/firma.svg
├── frontend/public/assets/icons/google.svg
├── frontend/public/assets/icons/hand.svg
├── frontend/public/assets/icons/info.svg
├── frontend/public/assets/icons/inform.svg
├── frontend/public/assets/icons/Learn.svg
├── frontend/public/assets/icons/Library.svg
├── frontend/public/assets/icons/loading.svg
├── frontend/public/assets/icons/Lock.svg
├── frontend/public/assets/icons/Logo.svg
├── frontend/public/assets/icons/metrics.svg
├── frontend/public/assets/icons/metronome.svg
├── frontend/public/assets/icons/midi.svg
├── frontend/public/assets/icons/next.svg
├── frontend/public/assets/icons/partitura-ocultar.svg
├── frontend/public/assets/icons/partitura.svg
├── frontend/public/assets/icons/pause.svg
├── frontend/public/assets/icons/piano.svg
├── frontend/public/assets/icons/play.svg
├── frontend/public/assets/icons/play2.svg
├── frontend/public/assets/icons/Settings.svg
├── frontend/public/assets/icons/stars.svg
├── frontend/public/assets/icons/stop.svg
├── frontend/public/assets/images/
├── frontend/public/assets/images/motivo-80.jpg
├── frontend/public/assets/images/motivo.png
├── frontend/public/assets/images/piano-keys.jpg
├── frontend/public/assets/piano_virtual_88_pressed.svg
├── frontend/public/audio/
├── frontend/public/audio/piano/
├── frontend/public/audio/piano/manifest.json
├── frontend/public/docs/
├── frontend/public/docs/legal/
├── frontend/public/docs/legal/aviso-legal.md
├── frontend/public/docs/legal/cookies.md
├── frontend/public/docs/legal/privacidad.md
├── frontend/public/docs/legal/terminos.md
├── frontend/public/docs/project/
├── frontend/public/docs/project/design.md
├── frontend/public/docs/project/getting-started.md
├── frontend/public/docs/project/glossary.md
├── frontend/public/docs/project/product.md
├── frontend/public/docs/project/project-context.md
├── frontend/public/docs/project/readme.md
├── frontend/public/docs/project/third-party-notices.md
├── frontend/public/docs/project/troubleshooting.md
├── frontend/public/fonts/
├── frontend/public/fonts/jetbrains-mono-latin-var.woff2
├── frontend/public/fonts/LICENSE-MaterialSymbols.txt
├── frontend/public/fonts/manrope-latin-var.woff2
├── frontend/public/fonts/material-symbols-outlined.woff2
├── frontend/public/fonts/OFL-JetBrainsMono.txt
├── frontend/public/fonts/OFL-Manrope.txt
├── frontend/public/fonts/README.md
├── frontend/public/vendor/
├── frontend/public/vendor/swiper/
├── frontend/public/vendor/swiper/swiper-bundle.esm.mjs
├── frontend/public/vendor/swiper/swiper-bundle.min.css
├── frontend/scripts/
├── frontend/scripts/build-android-release.mjs
├── frontend/scripts/build-android.mjs
├── frontend/scripts/build-mobile-assets.mjs
├── frontend/scripts/build-store-assets.mjs
├── frontend/scripts/fetch-piano-samples.mjs
├── frontend/scripts/subset-material-symbols.py
├── frontend/src/
├── frontend/src/app/
├── frontend/src/app/(home)/
├── frontend/src/app/(home)/HomePractice.tsx
├── frontend/src/app/(home)/layout.module.css
├── frontend/src/app/(home)/layout.tsx
├── frontend/src/app/(home)/page.tsx
├── frontend/src/app/ajustes/
├── frontend/src/app/ajustes/AjustesClient.tsx
├── frontend/src/app/ajustes/layout.tsx
├── frontend/src/app/ajustes/page.tsx
├── frontend/src/app/api/
├── frontend/src/app/api/auth/
├── frontend/src/app/api/auth/[...nextauth]/
├── frontend/src/app/api/auth/[...nextauth]/route.web.ts
├── frontend/src/app/documentacion/
├── frontend/src/app/documentacion/page.tsx
├── frontend/src/app/fonts/
├── frontend/src/app/fonts/manrope-latin-var.woff2
├── frontend/src/app/fonts.ts
├── frontend/src/app/globals.css
├── frontend/src/app/icon.svg
├── frontend/src/app/layout.tsx
├── frontend/src/app/legal/
├── frontend/src/app/legal/aviso-legal/
├── frontend/src/app/legal/aviso-legal/page.tsx
├── frontend/src/app/legal/cookies/
├── frontend/src/app/legal/cookies/page.tsx
├── frontend/src/app/legal/privacidad/
├── frontend/src/app/legal/privacidad/page.tsx
├── frontend/src/app/legal/terminos/
├── frontend/src/app/legal/terminos/page.tsx
├── frontend/src/app/library/
├── frontend/src/app/library/page.tsx
├── frontend/src/app/practice/
├── frontend/src/app/practice/page.tsx
├── frontend/src/app/practice/PracticeRedirect.tsx
├── frontend/src/app/recuperar/
├── frontend/src/app/recuperar/AuthShell.module.css
├── frontend/src/app/recuperar/AuthShell.tsx
├── frontend/src/app/recuperar/ForgotPasswordForm.tsx
├── frontend/src/app/recuperar/page.tsx
├── frontend/src/app/recuperar/RecoverGate.tsx
├── frontend/src/app/recuperar/ResetPasswordClient.tsx
├── frontend/src/app/recuperar/ResetPasswordForm.tsx
├── frontend/src/app/registro/
├── frontend/src/app/registro/page.tsx
├── frontend/src/components/
├── frontend/src/components/AgentDock/
├── frontend/src/components/AgentDock/AgentDock.module.css
├── frontend/src/components/AgentDock/AgentDock.test.ts
├── frontend/src/components/AgentDock/AgentDock.tsx
├── frontend/src/components/AgentDock/AgentDock.types.ts
├── frontend/src/components/AppearanceSync.tsx
├── frontend/src/components/AppFooter/
├── frontend/src/components/AppFooter/AppFooter.module.css
├── frontend/src/components/AppFooter/AppFooter.tsx
├── frontend/src/components/AppHeader/
├── frontend/src/components/AppHeader/AppHeader.module.css
├── frontend/src/components/AppHeader/AppHeader.tsx
├── frontend/src/components/AppHeader/AppHeader.types.ts
├── frontend/src/components/AppHeader/AuthUserMenu/
├── frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/
├── frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.module.css
├── frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.tsx
├── frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.types.ts
├── frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.module.css
├── frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.tsx
├── frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.types.ts
├── frontend/src/components/AppHeader/BrandLogo/
├── frontend/src/components/AppHeader/BrandLogo/BrandLogo.module.css
├── frontend/src/components/AppHeader/BrandLogo/BrandLogo.tsx
├── frontend/src/components/AppHeader/BrandLogo/BrandLogo.types.ts
├── frontend/src/components/AppHeader/MainNav/
├── frontend/src/components/AppHeader/MainNav/MainNav.module.css
├── frontend/src/components/AppHeader/MainNav/MainNav.tsx
├── frontend/src/components/AppHeader/MainNav/MainNav.types.ts
├── frontend/src/components/AppHeader/MainNav/nav-items.test.ts
├── frontend/src/components/AppHeader/MainNav/nav-items.ts
├── frontend/src/components/AppHeader/MainNav/useMainNavSignedIn.ts
├── frontend/src/components/AppHeader/MidiStatus/
├── frontend/src/components/AppHeader/MidiStatus/MidiStatus.module.css
├── frontend/src/components/AppHeader/MidiStatus/MidiStatus.tsx
├── frontend/src/components/AppHeader/MidiStatus/MidiStatus.types.ts
├── frontend/src/components/AppHeader/NavDrawer/
├── frontend/src/components/AppHeader/NavDrawer/NavDrawer.module.css
├── frontend/src/components/AppHeader/NavDrawer/NavDrawer.tsx
├── frontend/src/components/AppHeader/NavDrawer/NavDrawer.types.ts
├── frontend/src/components/AppHeader/UserAvatar/
├── frontend/src/components/AppHeader/UserAvatar/UserAvatar.module.css
├── frontend/src/components/AppHeader/UserAvatar/UserAvatar.tsx
├── frontend/src/components/AppHeader/UserAvatar/UserAvatar.types.ts
├── frontend/src/components/AudioLoadingBridge.tsx
├── frontend/src/components/ChatSpotlight/
├── frontend/src/components/ChatSpotlight/ChatSpotlight.module.css
├── frontend/src/components/ChatSpotlight/ChatSpotlight.tsx
├── frontend/src/components/ChatSpotlight/ChatSpotlight.types.ts
├── frontend/src/components/component-tree.test.ts
├── frontend/src/components/Feedback/
├── frontend/src/components/Feedback/Feedback.module.css
├── frontend/src/components/Feedback/Feedback.tsx
├── frontend/src/components/Feedback/Feedback.types.ts
├── frontend/src/components/LibrarySection/
├── frontend/src/components/LibrarySection/LibraryPage/
├── frontend/src/components/LibrarySection/LibraryPage/LibraryPage.module.css
├── frontend/src/components/LibrarySection/LibraryPage/LibraryPage.tsx
├── frontend/src/components/LibrarySection/LibraryPage/LibraryPage.types.ts
├── frontend/src/components/LibrarySection/LibraryToolbar/
├── frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.module.css
├── frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.tsx
├── frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.types.ts
├── frontend/src/components/LibrarySection/SongDetailPanel/
├── frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.module.css
├── frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.tsx
├── frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.types.ts
├── frontend/src/components/LibrarySection/SongTable/
├── frontend/src/components/LibrarySection/SongTable/SongRow/
├── frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.module.css
├── frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.tsx
├── frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.types.ts
├── frontend/src/components/LibrarySection/SongTable/SongTable.module.css
├── frontend/src/components/LibrarySection/SongTable/SongTable.tsx
├── frontend/src/components/LibrarySection/SongTable/SongTable.types.ts
├── frontend/src/components/LibrarySection/TablePagination/
├── frontend/src/components/LibrarySection/TablePagination/TablePagination.module.css
├── frontend/src/components/LibrarySection/TablePagination/TablePagination.tsx
├── frontend/src/components/LibrarySection/TablePagination/TablePagination.types.ts
├── frontend/src/components/LoadingOverlay/
├── frontend/src/components/LoadingOverlay/LoadingOverlay.tsx
├── frontend/src/components/MentorColumn/
├── frontend/src/components/MentorColumn/MentorColumn.tsx
├── frontend/src/components/MentorPanel/
├── frontend/src/components/MentorPanel/MentorChat/
├── frontend/src/components/MentorPanel/MentorChat/AgentHintButton/
├── frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.module.css
├── frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.test.tsx
├── frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.tsx
├── frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.types.ts
├── frontend/src/components/MentorPanel/MentorChat/MentorChat.module.css
├── frontend/src/components/MentorPanel/MentorChat/MentorChat.tsx
├── frontend/src/components/MentorPanel/MentorChat/MentorChat.types.ts
├── frontend/src/components/MentorPanel/MentorChat/OfferActions/
├── frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.module.css
├── frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.test.tsx
├── frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.tsx
├── frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.types.ts
├── frontend/src/components/MentorPanel/MentorDecor/
├── frontend/src/components/MentorPanel/MentorDecor/MentorDecor.module.css
├── frontend/src/components/MentorPanel/MentorDecor/MentorDecor.tsx
├── frontend/src/components/MentorPanel/MentorDecor/MentorDecor.types.ts
├── frontend/src/components/MentorPanel/MentorPanel.module.css
├── frontend/src/components/MentorPanel/MentorPanel.tsx
├── frontend/src/components/MentorPanel/MentorPanel.types.ts
├── frontend/src/components/MentorPanel/MentorTabs/
├── frontend/src/components/MentorPanel/MentorTabs/MentorTabs.module.css
├── frontend/src/components/MentorPanel/MentorTabs/MentorTabs.tsx
├── frontend/src/components/MentorPanel/MentorTabs/MentorTabs.types.ts
├── frontend/src/components/MentorPanel/ModeSelector/
├── frontend/src/components/MentorPanel/ModeSelector/ModeSelector.module.css
├── frontend/src/components/MentorPanel/ModeSelector/ModeSelector.tsx
├── frontend/src/components/MentorPanel/ModeSelector/ModeSelector.types.ts
├── frontend/src/components/MentorPanel/PerformanceStats/
├── frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/
├── frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.module.css
├── frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.tsx
├── frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.types.ts
├── frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.module.css
├── frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.tsx
├── frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.types.ts
├── frontend/src/components/MidiUploader.module.css
├── frontend/src/components/MidiUploader.tsx
├── frontend/src/components/NativeShellBridge.tsx
├── frontend/src/components/PianoStage/
├── frontend/src/components/PianoStage/Keyboard/
├── frontend/src/components/PianoStage/Keyboard/Keyboard.module.css
├── frontend/src/components/PianoStage/Keyboard/Keyboard.tsx
├── frontend/src/components/PianoStage/Keyboard/Keyboard.types.ts
├── frontend/src/components/PianoStage/Keyboard/SvgKeyboard/
├── frontend/src/components/PianoStage/Keyboard/SvgKeyboard/PianoVirtual88Pressed.tsx
├── frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.module.css
├── frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.tsx
├── frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.types.ts
├── frontend/src/components/PianoStage/NoteFallGrid/
├── frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.module.css
├── frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.test.tsx
├── frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.tsx
├── frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.types.ts
├── frontend/src/components/PianoStage/PianoStage.module.css
├── frontend/src/components/PianoStage/PianoStage.tsx
├── frontend/src/components/PianoStage/PianoStage.types.ts
├── frontend/src/components/PlaybackArea/
├── frontend/src/components/PlaybackArea/PlaybackArea.module.css
├── frontend/src/components/PlaybackArea/PlaybackArea.test.ts
├── frontend/src/components/PlaybackArea/PlaybackArea.tsx
├── frontend/src/components/PlaybackArea/PlaybackArea.types.ts
├── frontend/src/components/PlayerBar/
├── frontend/src/components/PlayerBar/CompactPlayer/
├── frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.module.css
├── frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.test.tsx
├── frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.tsx
├── frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.types.ts
├── frontend/src/components/PlayerBar/PlaybackControls/
├── frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.module.css
├── frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.tsx
├── frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.types.ts
├── frontend/src/components/PlayerBar/PlayerBar.module.css
├── frontend/src/components/PlayerBar/PlayerBar.tsx
├── frontend/src/components/PlayerBar/PlayerBar.types.ts
├── frontend/src/components/PlayerBar/PracticeModeSelector/
├── frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.module.css
├── frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.test.tsx
├── frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.tsx
├── frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.types.ts
├── frontend/src/components/PlayerBar/ProgressBar/
├── frontend/src/components/PlayerBar/ProgressBar/ProgressBar.module.css
├── frontend/src/components/PlayerBar/ProgressBar/ProgressBar.tsx
├── frontend/src/components/PlayerBar/ProgressBar/ProgressBar.types.ts
├── frontend/src/components/PlayerBar/ScoreTools/
├── frontend/src/components/PlayerBar/ScoreTools/ScoreTools.module.css
├── frontend/src/components/PlayerBar/ScoreTools/ScoreTools.test.tsx
├── frontend/src/components/PlayerBar/ScoreTools/ScoreTools.tsx
├── frontend/src/components/PlayerBar/ScoreTools/ScoreTools.types.ts
├── frontend/src/components/PlayerBar/SongInfo/
├── frontend/src/components/PlayerBar/SongInfo/SongInfo.module.css
├── frontend/src/components/PlayerBar/SongInfo/SongInfo.tsx
├── frontend/src/components/PlayerBar/SongInfo/SongInfo.types.ts
├── frontend/src/components/PlayerBar/TempoMeasure/
├── frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.module.css
├── frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.tsx
├── frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.types.ts
├── frontend/src/components/PlayerBar/WaitModeSwitch/
├── frontend/src/components/PlayerBar/WaitModeSwitch/WaitModeSwitch.module.css
├── frontend/src/components/PlayerBar/WaitModeSwitch/WaitModeSwitch.tsx
├── frontend/src/components/PracticeBridge.tsx
├── frontend/src/components/PracticeModeBridge.tsx
├── frontend/src/components/Register/
├── frontend/src/components/Register/register.module.css
├── frontend/src/components/Register/RegisterWizard.steps.test.ts
├── frontend/src/components/Register/RegisterWizard.steps.ts
├── frontend/src/components/Register/RegisterWizard.tsx
├── frontend/src/components/ScoreStrip/
├── frontend/src/components/ScoreStrip/ScoreStrip.module.css
├── frontend/src/components/ScoreStrip/ScoreStrip.test.ts
├── frontend/src/components/ScoreStrip/ScoreStrip.tsx
├── frontend/src/components/ScoreStrip/ScoreStrip.types.ts
├── frontend/src/components/ScoreStrip/ScoreStripDiagnostics.module.css
├── frontend/src/components/ScoreStrip/ScoreStripDiagnostics.tsx
├── frontend/src/components/ScoreStrip/ScoreStripDiagnostics.types.ts
├── frontend/src/components/SessionDebug/
├── frontend/src/components/SessionDebug/LlmDebug/
├── frontend/src/components/SessionDebug/LlmDebug/LlmDebug.module.css
├── frontend/src/components/SessionDebug/LlmDebug/LlmDebug.tsx
├── frontend/src/components/SessionDebug/LlmDebug/LlmDebug.types.ts
├── frontend/src/components/SessionDebug/PracticeReport/
├── frontend/src/components/SessionDebug/PracticeReport/PracticeReport.module.css
├── frontend/src/components/SessionDebug/PracticeReport/PracticeReport.tsx
├── frontend/src/components/SessionDebug/PracticeReport/PracticeReport.types.ts
├── frontend/src/components/SessionDebug/SessionDebug.module.css
├── frontend/src/components/SessionDebug/SessionDebug.tsx
├── frontend/src/components/SessionStatus.module.css
├── frontend/src/components/SessionStatus.tsx
├── frontend/src/components/SessionStatusLive.module.css
├── frontend/src/components/SessionStatusLive.tsx
├── frontend/src/components/Settings/
├── frontend/src/components/Settings/sections/
├── frontend/src/components/Settings/sections/AccountSection.tsx
├── frontend/src/components/Settings/sections/AdminAgentSection.tsx
├── frontend/src/components/Settings/sections/AdminFeedbackSection.tsx
├── frontend/src/components/Settings/sections/AdminHealthSection.tsx
├── frontend/src/components/Settings/sections/AdminLegalSection.tsx
├── frontend/src/components/Settings/sections/AdminOverviewSection.tsx
├── frontend/src/components/Settings/sections/AdminPiecesSection.tsx
├── frontend/src/components/Settings/sections/AdminSessionsSection.tsx
├── frontend/src/components/Settings/sections/AdminUsersSection.tsx
├── frontend/src/components/Settings/sections/AppearanceSection.test.tsx
├── frontend/src/components/Settings/sections/AppearanceSection.tsx
├── frontend/src/components/Settings/sections/HelpSection.tsx
├── frontend/src/components/Settings/sections/MusicProfileSection.test.tsx
├── frontend/src/components/Settings/sections/MusicProfileSection.tsx
├── frontend/src/components/Settings/sections/NotificationsSection.tsx
├── frontend/src/components/Settings/sections/PracticeSection.test.tsx
├── frontend/src/components/Settings/sections/PracticeSection.tsx
├── frontend/src/components/Settings/sections/PrivacySection.tsx
├── frontend/src/components/Settings/settings-changes.test.ts
├── frontend/src/components/Settings/settings-changes.ts
├── frontend/src/components/Settings/settings-sections.test.ts
├── frontend/src/components/Settings/settings-sections.ts
├── frontend/src/components/Settings/settings-tree.test.ts
├── frontend/src/components/Settings/SettingsAdminGate/
├── frontend/src/components/Settings/SettingsAdminGate/SettingsAdminGate.tsx
├── frontend/src/components/Settings/SettingsAdminGate/SettingsAdminGate.types.ts
├── frontend/src/components/Settings/SettingsApplyBar/
├── frontend/src/components/Settings/SettingsApplyBar/SettingsApplyBar.module.css
├── frontend/src/components/Settings/SettingsApplyBar/SettingsApplyBar.tsx
├── frontend/src/components/Settings/SettingsApplyBar/SettingsApplyBar.types.ts
├── frontend/src/components/Settings/SettingsCard/
├── frontend/src/components/Settings/SettingsCard/SettingsCard.tsx
├── frontend/src/components/Settings/SettingsCard/SettingsCard.types.ts
├── frontend/src/components/Settings/SettingsControls/
├── frontend/src/components/Settings/SettingsControls/SettingsControls.tsx
├── frontend/src/components/Settings/SettingsControls/SettingsControls.types.ts
├── frontend/src/components/Settings/SettingsCurrentSection/
├── frontend/src/components/Settings/SettingsCurrentSection/SettingsCurrentSection.tsx
├── frontend/src/components/Settings/SettingsCurrentSection/SettingsCurrentSection.types.ts
├── frontend/src/components/Settings/SettingsGuard/
├── frontend/src/components/Settings/SettingsGuard/SettingsGuard.tsx
├── frontend/src/components/Settings/SettingsGuard/SettingsGuard.types.ts
├── frontend/src/components/Settings/SettingsPlaceholder/
├── frontend/src/components/Settings/SettingsPlaceholder/SettingsPlaceholder.tsx
├── frontend/src/components/Settings/SettingsPlaceholder/SettingsPlaceholder.types.ts
├── frontend/src/components/Settings/SettingsRow/
├── frontend/src/components/Settings/SettingsRow/SettingsRow.tsx
├── frontend/src/components/Settings/SettingsRow/SettingsRow.types.ts
├── frontend/src/components/Settings/SettingsSection/
├── frontend/src/components/Settings/SettingsSection/SettingsSection.tsx
├── frontend/src/components/Settings/SettingsSection/SettingsSection.types.ts
├── frontend/src/components/Settings/SettingsShell/
├── frontend/src/components/Settings/SettingsShell/SettingsShell.tsx
├── frontend/src/components/Settings/SettingsShell/SettingsShell.types.ts
├── frontend/src/components/Settings/SettingsSidebar/
├── frontend/src/components/Settings/SettingsSidebar/SettingsSidebar.tsx
├── frontend/src/components/Settings/SettingsSidebar/SettingsSidebar.types.ts
├── frontend/src/components/Settings/SettingsTable/
├── frontend/src/components/Settings/SettingsTable/SettingsTable.tsx
├── frontend/src/components/Settings/SettingsTable/SettingsTable.types.ts
├── frontend/src/components/SoundLoadingOverlay/
├── frontend/src/components/SoundLoadingOverlay/SoundLoadingOverlay.tsx
├── frontend/src/components/Spinner/
├── frontend/src/components/Spinner/Spinner.module.css
├── frontend/src/components/Spinner/Spinner.tsx
├── frontend/src/components/Spinner/Spinner.types.ts
├── frontend/src/components/StitchDocs/
├── frontend/src/components/StitchDocs/Documentation.tsx
├── frontend/src/components/TransportProvider/
├── frontend/src/components/TransportProvider/TransportProvider.tsx
├── frontend/src/lib/
├── frontend/src/lib/.gitkeep
├── frontend/src/lib/admin-access.test.ts
├── frontend/src/lib/admin-access.ts
├── frontend/src/lib/agent-accompany.test.ts
├── frontend/src/lib/agent-accompany.ts
├── frontend/src/lib/agent-chat.test.ts
├── frontend/src/lib/agent-chat.ts
├── frontend/src/lib/agent-commands.test.ts
├── frontend/src/lib/agent-commands.ts
├── frontend/src/lib/agent-demo.test.ts
├── frontend/src/lib/agent-demo.ts
├── frontend/src/lib/agent-hint.test.ts
├── frontend/src/lib/agent-hint.ts
├── frontend/src/lib/agent-offer.test.ts
├── frontend/src/lib/agent-offer.ts
├── frontend/src/lib/agent-playback.test.ts
├── frontend/src/lib/agent-playback.ts
├── frontend/src/lib/api-client.test.ts
├── frontend/src/lib/api-client.ts
├── frontend/src/lib/app-routes.test.ts
├── frontend/src/lib/app-routes.ts
├── frontend/src/lib/appearance-store.test.ts
├── frontend/src/lib/appearance-store.ts
├── frontend/src/lib/assets-case.test.ts
├── frontend/src/lib/audio-doubles.ts
├── frontend/src/lib/audio-trace.ts
├── frontend/src/lib/auth-android-provider.test.ts
├── frontend/src/lib/auth-android-provider.ts
├── frontend/src/lib/auth-client.test.ts
├── frontend/src/lib/auth-client.ts
├── frontend/src/lib/auth-events.test.ts
├── frontend/src/lib/auth-events.ts
├── frontend/src/lib/auth-provider.android.test.ts
├── frontend/src/lib/auth-provider.android.ts
├── frontend/src/lib/auth-provider.test.ts
├── frontend/src/lib/auth-provider.ts
├── frontend/src/lib/auth-provider.types.ts
├── frontend/src/lib/auth-session.test.ts
├── frontend/src/lib/auth-session.ts
├── frontend/src/lib/auth-token-fallback.android.ts
├── frontend/src/lib/auth-token-fallback.ts
├── frontend/src/lib/auth-token.test.ts
├── frontend/src/lib/auth-token.ts
├── frontend/src/lib/auth-user.test.ts
├── frontend/src/lib/auth-user.ts
├── frontend/src/lib/auth.ts
├── frontend/src/lib/chat-espera.test.ts
├── frontend/src/lib/chat-espera.ts
├── frontend/src/lib/chat-feed.test.ts
├── frontend/src/lib/chat-feed.ts
├── frontend/src/lib/chat-prompt.test.ts
├── frontend/src/lib/chat-prompt.ts
├── frontend/src/lib/debug-bubble.ts
├── frontend/src/lib/docs-registry.ts
├── frontend/src/lib/falling-notes.test.ts
├── frontend/src/lib/falling-notes.ts
├── frontend/src/lib/feature-flags.test.ts
├── frontend/src/lib/feature-flags.ts
├── frontend/src/lib/file-download.android.ts
├── frontend/src/lib/file-download.ts
├── frontend/src/lib/gate-controller.test.ts
├── frontend/src/lib/gate-controller.ts
├── frontend/src/lib/gate-display.test.ts
├── frontend/src/lib/gate-display.ts
├── frontend/src/lib/hand-color.test.ts
├── frontend/src/lib/hand-color.ts
├── frontend/src/lib/key-geometry.test.ts
├── frontend/src/lib/key-geometry.ts
├── frontend/src/lib/key-shadow.test.ts
├── frontend/src/lib/key-shadow.ts
├── frontend/src/lib/key-shadows.test.ts
├── frontend/src/lib/key-shadows.ts
├── frontend/src/lib/key-states.test.ts
├── frontend/src/lib/key-states.ts
├── frontend/src/lib/legal.ts
├── frontend/src/lib/library-preview.test.ts
├── frontend/src/lib/library-preview.ts
├── frontend/src/lib/library.test.ts
├── frontend/src/lib/library.ts
├── frontend/src/lib/loading-service.ts
├── frontend/src/lib/markdown.ts
├── frontend/src/lib/measures.test.ts
├── frontend/src/lib/measures.ts
├── frontend/src/lib/mentor-tab-events.ts
├── frontend/src/lib/midi-state-store.ts
├── frontend/src/lib/midi-status-store.ts
├── frontend/src/lib/midi-store.test.ts
├── frontend/src/lib/midi-store.ts
├── frontend/src/lib/native-back.test.ts
├── frontend/src/lib/native-back.ts
├── frontend/src/lib/native-midi-adapter.test.ts
├── frontend/src/lib/native-midi-adapter.ts
├── frontend/src/lib/native-midi.android.ts
├── frontend/src/lib/native-midi.ts
├── frontend/src/lib/native-shell.android.ts
├── frontend/src/lib/native-shell.ts
├── frontend/src/lib/note-input.test.ts
├── frontend/src/lib/note-input.ts
├── frontend/src/lib/now-playing.test.ts
├── frontend/src/lib/now-playing.ts
├── frontend/src/lib/offer-choice.ts
├── frontend/src/lib/paquete-import.test.ts
├── frontend/src/lib/paquete-import.ts
├── frontend/src/lib/pc-keyboard-store.test.ts
├── frontend/src/lib/pc-keyboard-store.ts
├── frontend/src/lib/pc-keyboard.test.ts
├── frontend/src/lib/pc-keyboard.ts
├── frontend/src/lib/piano-model.test.ts
├── frontend/src/lib/piano-model.ts
├── frontend/src/lib/piano-samples.test.ts
├── frontend/src/lib/piano-samples.ts
├── frontend/src/lib/piece-store.test.ts
├── frontend/src/lib/piece-store.ts
├── frontend/src/lib/pitch.test.ts
├── frontend/src/lib/pitch.ts
├── frontend/src/lib/playback-engine.test.ts
├── frontend/src/lib/playback-engine.ts
├── frontend/src/lib/playback-schedule.test.ts
├── frontend/src/lib/playback-schedule.ts
├── frontend/src/lib/practice-debug.test.ts
├── frontend/src/lib/practice-debug.ts
├── frontend/src/lib/practice-gate.test.ts
├── frontend/src/lib/practice-gate.ts
├── frontend/src/lib/practice-mode.test.ts
├── frontend/src/lib/practice-mode.ts
├── frontend/src/lib/practice-recorder.ts
├── frontend/src/lib/practice-report.test.ts
├── frontend/src/lib/practice-report.ts
├── frontend/src/lib/practice-scenarios.test.ts
├── frontend/src/lib/practice-scenarios.ts
├── frontend/src/lib/preferences-store.test.ts
├── frontend/src/lib/preferences-store.ts
├── frontend/src/lib/rec-store.ts
├── frontend/src/lib/ronda-final-store.ts
├── frontend/src/lib/score-capture.test.ts
├── frontend/src/lib/score-capture.ts
├── frontend/src/lib/score-clock.test.ts
├── frontend/src/lib/score-clock.ts
├── frontend/src/lib/score-diag-store.test.ts
├── frontend/src/lib/score-diag-store.ts
├── frontend/src/lib/score-diagnostics.test.ts
├── frontend/src/lib/score-diagnostics.ts
├── frontend/src/lib/score-highlight.test.ts
├── frontend/src/lib/score-highlight.ts
├── frontend/src/lib/score-scroll.test.ts
├── frontend/src/lib/score-scroll.ts
├── frontend/src/lib/score-scrub-preview.test.ts
├── frontend/src/lib/score-scrub-preview.ts
├── frontend/src/lib/score-strip-store.ts
├── frontend/src/lib/score-xml.test.ts
├── frontend/src/lib/score-xml.ts
├── frontend/src/lib/screen-awake.test.ts
├── frontend/src/lib/screen-awake.ts
├── frontend/src/lib/session-interpretation.test.ts
├── frontend/src/lib/session-interpretation.ts
├── frontend/src/lib/session-piece.test.ts
├── frontend/src/lib/session-piece.ts
├── frontend/src/lib/session-store.test.ts
├── frontend/src/lib/session-store.ts
├── frontend/src/lib/settings-access.test.ts
├── frontend/src/lib/settings-access.ts
├── frontend/src/lib/snapshot-pack.test.ts
├── frontend/src/lib/snapshot-pack.ts
├── frontend/src/lib/spotlight-dismiss.test.ts
├── frontend/src/lib/spotlight-dismiss.ts
├── frontend/src/lib/spotlight-placement.test.ts
├── frontend/src/lib/spotlight-placement.ts
├── frontend/src/lib/spotlight-store.test.ts
├── frontend/src/lib/spotlight-store.ts
├── frontend/src/lib/spotlight-targets.test.ts
├── frontend/src/lib/spotlight-targets.ts
├── frontend/src/lib/swiper-decor-core.ts
├── frontend/src/lib/swiper-decor.android.test.ts
├── frontend/src/lib/swiper-decor.android.ts
├── frontend/src/lib/swiper-decor.test.ts
├── frontend/src/lib/swiper-decor.ts
├── frontend/src/lib/sync-pack.test.ts
├── frontend/src/lib/sync-pack.ts
├── frontend/src/lib/synth.test.ts
├── frontend/src/lib/synth.ts
├── frontend/src/lib/transport-context.ts
├── frontend/src/lib/ui-sounds.test.ts
├── frontend/src/lib/ui-sounds.ts
├── frontend/src/lib/use-admin-access.ts
├── frontend/src/lib/use-app-routes.ts
├── frontend/src/lib/use-corner-bubble-drag.test.ts
├── frontend/src/lib/use-corner-bubble-drag.ts
├── frontend/src/lib/use-is-tablet.test.ts
├── frontend/src/lib/use-is-tablet.ts
├── frontend/src/lib/use-preferences.ts
├── frontend/src/lib/use-spotlight-anchor.ts
├── frontend/src/lib/useComputerKeyboard.ts
├── frontend/src/lib/usePlayback.ts
├── frontend/src/lib/useResponsiveRange.ts
├── frontend/src/lib/useVisibleRange.ts
├── frontend/src/lib/verovio-loader.test.ts
├── frontend/src/lib/verovio-loader.ts
├── frontend/src/lib/visible-range-store.test.ts
├── frontend/src/lib/visible-range-store.ts
├── frontend/src/lib/visible-range.test.ts
├── frontend/src/lib/visible-range.ts
├── frontend/src/lib/wait-mode-store.test.ts
├── frontend/src/lib/wait-mode-store.ts
├── frontend/src/lib/wav.ts
├── frontend/src/lib/web-midi-store.ts
├── frontend/src/lib/web-midi.test.ts
├── frontend/src/lib/web-midi.ts
├── frontend/src/lib/web-rewrites.test.ts
├── frontend/src/lib/web-rewrites.ts
├── frontend/src/lib/websocket-client.test.ts
├── frontend/src/lib/websocket-client.ts
├── frontend/src/lib/zip.ts
├── frontend/src/proxy.web.ts
├── frontend/tailwind.config.js
├── frontend/tsconfig.json
├── frontend/vitest.config.ts
├── GLOSSARY.md
├── LICENSE
├── litestream.yml
├── PLAN.md
├── PRODUCT.md
├── README.md
├── shared/
├── shared/schemas/
├── shared/schemas/action.schema.json
├── THIRD_PARTY_NOTICES.md
├── U-007_summary.md
```

## Anexo B — Contexto por archivo (`docs/architecture/files.csv`)

| Ruta | Descripción | Contexto para el agente |
|---|---|---|
| `README.md` | Producto PianoMentor AI: visión, alcance del MVP, principios y mapa de documentos. | Leer antes de cualquier cambio de arquitectura o comportamiento. |
| `PLAN.md` | Cronograma y aceptación del MVP en 5 semanas: backlog, entregables semanales y Definition of Done. | Fuente de verdad de qué hacer y en qué orden; no describe estructura técnica. |
| `ARCHITECTURE.md` | Arquitectura generada: base manual + Anexo A (filetree real) + Anexo B (tabla de este CSV). | NO editar a mano; editar docs/architecture/architecture_base.md o docs/architecture/files.csv y regenerar. |
| `AGENTS.md` | Instrucciones persistentes del entorno: terminal PowerShell 7.6, UTF-8 sin BOM, worktrees en E:\Proyectos\PianoMentor-worktrees\<vertical> y ramas por vertical, launch.json por worktree y agregado en main, puertos de desarrollo y cuenta admin de cada worktree, reglas del proyecto y regla de revisión manual/visto bueno con docs/REVISION.md. | Leer antes de crear o sobrescribir archivos desde herramientas o de levantar la app en un worktree. |
| `GLOSSARY.md` | Definiciones de términos musicales, técnicos y pedagógicos del proyecto. | Resolver vocabulario (nota, compás, timing, acción) antes de diseñar. |
| `.dockerignore` | Exclusiones del contexto de build Docker (raíz del repo). | Obligatorio desde que el backend se construye desde la raíz: evita subir .env, frontend/node_modules y artefactos al builder; el corpus data/midi sí entra en la imagen. |
| `docker-compose.yml` | Orquestación local: servicios backend (FastAPI) y frontend (Next.js) con volúmenes de datos. | Arranque reproducible del MVP; base del despliegue local. El backend se construye con contexto en la raíz y dockerfile backend/Dockerfile, igual que en Render. Desde U-005 el frontend recibe también GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y AUTH_SECRET interpolados del .env raíz. |
| `.env.example` | Plantilla de variables de entorno sin secretos (puertos, CORS, rutas MIDI, Groq). | Copiar a .env para desarrollo; nunca commitear valores reales. |
| `.gitignore` | Exclusiones de git: secretos, venv, node_modules, .next, datos locales y *.skill. | Evita subir .env, uploads MIDI y artefactos generados. |
| `LICENSE` | Licencia del repositorio. | Marco legal de uso y distribución del código. |
| `docs/architecture/architecture_base.md` | Fuente manual de ARCHITECTURE.md: principios, capas, contratos y evolución. Sin filetree. | Editar aquí la arquitectura; el script añade los anexos generados. |
| `docs/architecture/files.csv` | Único CSV de contexto por archivo: path,description,context para agentes. | Leer para saber qué hace cada archivo; mantener una fila por archivo relevante. |
| `docs/architecture/generate_architecture.py` | Script que combina base + filetree real + files.csv y escribe ARCHITECTURE.md. | Ejecutar con python tras editar la base o el CSV; no modifica la base. Localiza la raíz del repo por .git, así que funciona desde cualquier carpeta. |
| `backend/Dockerfile` | Imagen reproducible del backend FastAPI. | Despliegue local y base del servicio Docker en Render. El contexto de build es la raíz del repo (no backend/) para poder hornear data/midi en la imagen; CMD y healthcheck leen $PORT con fallback a 8000. |
| `backend/pyproject.toml` | Dependencias y config Python del backend (FastAPI, Pydantic, Mido, pytest). | Instalar y fijar versiones del backend. |
| `backend/scripts/build_midi_fixtures.py` | Genera los fixtures MIDI deterministas de backend/tests/fixtures/midi/ (una pista, multi-track, cambio de tempo, sin tempo, corrupto, la escala de tres notas de los tests de /pieces y la frase de práctica de B-012.1 con dos manos y acordes). | Regenerar fixtures de B-005.1 con python backend/scripts/build_midi_fixtures.py; no editar los .mid a mano. La frase de práctica se copia además a data/midi/corpus/practice_phrase.mid, que es la pieza p16 del catálogo. |
| `backend/scripts/describe_corpus_tracks.py` | Tabla regenerable de pistas y manos del corpus: notas, rango, mediana y mano por pista, y distancia entre medianas, solape de rangos y coincidencia con la mano izquierda de referencia por pieza. | Evidencia de B-009.2 que se regenera con python backend/scripts/describe_corpus_tracks.py; la referencia de mano izquierda está puesta a mano leyendo la partitura y el script avisa de las piezas sin referencia. |
| `backend/src/piano_mentor/__init__.py` | Marca el paquete Python piano_mentor. | Raíz de importaciones del backend. |
| `backend/src/piano_mentor/main.py` | Entrada FastAPI: crea app, configura CORS y registra el router. | Arranque del backend y endpoint /health. Al levantar la app arranca |
| `backend/src/piano_mentor/config.py` | Configuración tipada desde variables de entorno (Settings). | Centraliza puertos, CORS, rutas MIDI y base de datos. |
| `backend/src/piano_mentor/api.py` | Rutas HTTP y WebSocket del MVP (/pieces, /sessions, /actions, /agent-step, /ws, /auth/*). Debe mantenerse delgado. POST /sessions/{id}/actions valida y ejecuta la acción del agente (B-012.4–B-012.7): demonstrate/return_control cambian el control y accompany difunde la mano de la IA y sus notas; el WS responde ping con pong para medir la latencia. Desde B-032.4-B-032.6 traduce también modos de práctica, posición y señales de práctica; tras cada señal decide en vivo y ejecuta las reglas de strikes (practice_rules), y una demostración de strikes programa su propia return control al acabar la ventana. Con B-032.7 (ADR 0008) el WS lleva además la respuesta del alumno a la oferta (`offer_accept`/`offer_dismiss`/`offer_repeat`), que ejecuta la demo con los parámetros ya guardados y mueve el motor solo cuando el alumno lo pide. B-033.8: el informe acepta ?final=true (409 session_not_finished si la sesión no está terminada; sin final sigue on-demand), POST /sessions/{id}/finish (difunde estado) y POST /sessions/{id}/runs; el WS cuenta señales recibidas vs persistidas vía practice_channel y las cita en el informe. 2026-12-27: GET/PUT /pieces/{id}/symbols (simbología por pieza; PUT solo administrador) y hidden_symbols efectivo (persistido por pieza, default derivado del MusicXML) en GET /pieces/{id}/score. U-009.3: GET/PATCH/PUT /me, require_admin (403 auth_forbidden), AuthUser con role/level y promoción de ADMIN_EMAIL. | Traduce HTTP/WS a servicios; sin lógica musical compleja. La identidad (U-005) y el registro por pasos (U-006) también viven aquí. El acompañamiento no cambia el control (el estudiante sigue tocando) y sus notas viajan con tiempos relativos al inicio de la sección. |
| `backend/src/piano_mentor/schemas.py` | Modelos Pydantic de peticiones y respuestas de la API. B-033.8: PracticeExecutionBlock y PracticeRunSummary nuevos, PracticeReportResponse lleva execution/runs y SessionRunResponse responde el nº de pasada abierta. U-009.3: AuthUser añade role/level y nuevos MeResponse, MePreferencesResponse y UserPreferencesUpdateRequest. B-033.9: PracticeSignalItem lleva anticipated (false en las señales anteriores a la migración). 2026-12-27: ScoreResponse añade hidden_symbols (simbología por pieza) y nuevos PieceSymbolsResponse/PieceSymbolsUpdate para GET/PUT /pieces/{id}/symbols. | Contrato tipado entre frontend y backend. |
| `backend/src/piano_mentor/validators.py` | Validación de uploads MIDI: nombre, extensión, tamaño y contenido. | Rechaza archivos inválidos antes de guardarlos. |
| `backend/src/piano_mentor/storage.py` | Guardado local de piezas MIDI en filesystem, con delete() para limpiar huérfanos y content_hash() (SHA-256) como base de la deduplicación. | Persistencia MVP de bytes MIDI; delete() lo usa B-005.4 para no dejar archivos huérfanos y content_hash() decide si una subida es nueva. |
| `backend/src/piano_mentor/midi.py` | Motor MIDI determinista: lectura de metadatos con Mido (tracks, tempo inicial, notas, duración y canales), mapa de tempo inmutable `TempoMap` que convierte ticks a segundos, nota normalizada `NormalizedNote` (pitch, inicio, duración, velocity, canal y pista en segundos), rejilla de compases inmutable `MeasureGrid` (inicios en ticks/segundos, firma por compás, measure_at/bounds_s/resolve_range), agrupación de notas simultáneas en acordes (`Chord` inmutable con ancla temporal y notas ordenadas de grave a agudo, y `group_chords(notes, tolerance_seconds)`), análisis de pistas (`hand_by_track`, `describe_tracks`, `TrackInfo` con notas, canales, rango, mediana y mano) y MidiService.resolve_measure_range/play_section. | Núcleo musical; no decide pedagogía ni responde HTTP. Errores con código estable vía MidiParseError; TempoMap y NormalizedNote son el contrato de tiempo y de nota, MeasureGrid el de compás, Chord el de acorde y Hand el de mano, para reproducción (B-006), compases (B-008), polifonía (B-009) y evaluación (B-013). group_chords es puro y determinista: tolerancia de 1 ms por defecto, borde incluido, un acorde puede cruzar canales y pistas y cada nota conserva velocity, canal y pista. hand_by_track también es puro: decide por mediana de alturas por pista (izquierda la más grave), deja unknown con una sola pista, con pistas intermedias o con empate, y no cambia la salida mezclada por defecto (decisión merge de B-009.2). |
| `backend/src/piano_mentor/score_symbols.py` | Simbologia de la partitura por pieza (2026-12-27): claves validas (rests, accid, tie, dots, clef, meter, key), parseo/serializacion del JSON guardado en pieces.symbols, normalizacion y default por pieza derivado del MusicXML (oculta silencios por defecto en partituras densas: >=4 silencios por compas). Puro y testeable. | La columna symbols la anade la migracion 0019. El backend persiste el default la primera vez que se pide la partitura; solo el administrador puede sobrescribirlo (PUT /pieces/{id}/symbols). El frontend solo lee hidden_symbols. Default por pieza: si <rest> por parte / compases por parte >= 4 (p45: 105 silencios / 20 compases = 5.25) arranca ocultando silencios; el resto, todo visible. |
| `backend/src/piano_mentor/score_xml.py` | Partitura grabada (B-037.1): conversión determinista del motor a MusicXML con music21. Lee el MIDI con el motor (filtro de canales de B-029), empareja notas en ticks (`PairedNoteEvent`), cuantiza a rejilla de 4 divisiones por pulso (semicorchea: legibilidad para aprender piano; 2026-12-27 se cambió desde 24 — tresillos 3:2/64avos/silencios de 1/24 de negra en MIDI humano como Kinderszenen; el audio y la rejilla del motor NO cambian; los múltiplos siguen siendo flotantes para PPQ no divisible como 1000), decide los compases desde `MeasureGrid` (no `makeMeasures`) con las barras también cuantizadas a la rejilla, asigna pentagramas con `hand_by_track` (sol la mano derecha, fa la izquierda), trocea y liga las notas que cruzan compás, agrupa acordes por (inicio, figura, ligadura), reparte voces por solape para la polifonía intra-mano (empaquetando por (inicio, longitud) ÚNICO: con dos spans para el mismo (s,l) y distinto rol las notas se duplicaban — ligaduras «stop» huérfanas en Traumerei, 2026-12-27), inserta las armaduras del propio MIDI (`key_signature`) y, si el MIDI no declara ninguna, infiere una tonalidad candidata con music21 (`_infer_key`: Krumhansl con correlación ≥0,80 y ≥30 notas, formato mido; si es ambigua graba sin armadura), resuelve becuadros compás a compás con contexto y escribe firmas solo cuando cambian. DIBUJO (2026-12-27): cada nota lleva `id` explícito determinista (`P<parte>-s<unidad>p<altura>`) para que el frente haga dos pasadas (timemap con tempo, dibujo sin marcas); toda duración visible se ajusta a figura GRABABLE validada por music21 (tabla de unidades exactas de la rejilla: figuras estándar, ≤2 puntillos, tuplets simples 3:2 — fuera 12:7/24:19/«Unknown dur») y los huecos se enlosan con silencios grabables propios (`_fill_rests`, Fractions exactas); el export va con `makeNotation=False` (makeNotation recreaba ligaduras tuplets absurdas) y se piden aparte `makeAccidentals` y `makeBeams`. `build_musicxml` lanza MidiParseError estable (`score_unsupported` sin dos manos etiquetables, `score_conversion_failed` si el grabado falla) y `musicxml_for_piece` cachea el XML en disco por content_hash + metadatos (JSON, escritura atómica en `<midi_storage_path>/../scores`). | Capa del motor determinista (ADR 0002): music21 solo graba, nunca releerá el MIDI; la fuente única de emparejamiento es `_pair_note_events` de midi.py. Determinista: misma pieza produce el mismo XML byte a byte (los tests lo comprueban, incluidos los ids estables de parte e instrumento que music21 genera de memoria). Fuera del camino de reproducción: solo lo llama GET /pieces/{id}/score bajo demanda del front. |
| `backend/src/piano_mentor/evaluation.py` | Evaluador determinista (B-012.2): PerformanceEvaluator compara partitura e interpretación con tolerancia por nota (±100 ms por defecto, configurable de 1 a 1000), clasifica cada nota esperada en correct/early/late/wrong_pitch/omitted/extra y calcula notes_score, timing_score, accuracy_pct, timing_ms, drift_ms y score_total; EvaluationService es el caso de uso que resuelve sesión, pieza, ventana (por segundos o por compases) y log de eventos antes de comparar. | Mide la interpretación sin LLM ni UI. El matching va en tres pasadas y determinista: misma altura dentro de la tolerancia, misma altura fuera de ella pero dentro de la ventana de detección de 500 ms (early/late en vez de omitida + extra) y altura equivocada en el momento justo (wrong_pitch); los eventos se ordenan antes de comparar y los desempates son por distancia y por instante, así que el resultado no depende del orden de llegada. Un acorde (B-009) es una unidad: si falta una tecla, el acorde entero cuenta como omitido, y una altura repetida por dos pistas se compara una sola vez. La ventana acota también las sobras: tocar más allá del trozo pedido no es un error del estudiante y no penaliza. |
| `backend/src/piano_mentor/accompaniment.py` | Acompañamiento determinista del agente (B-012.7): la IA toca una mano y el estudiante la otra. | Filtra por mano (B-009.2) y recorta la sección de la rejilla (B-008); no usa LLM ni toca MIDI. build_accompaniment desplaza los tiempos al inicio de la sección y AccompanimentService resuelve sesión, pieza y compases con dependencias inyectadas; la API lo valida y lo difunde por WS, y el front decide si degrada a demostración por latencia. |
| `backend/src/piano_mentor/practice.py` | Casos de uso de sesión de práctica: crear sesión, estado, eventos MIDI, posición del transporte, modos de práctica (B-032.4) y eventos de práctica del modo espera (B-032.5: validación `_validate_practice_event` y persistencia en `practice_signals`). Con B-032.6 arma el contexto de strikes (build_strike_context: señales desde el baseline de la última decisión, dedup por gate y límites ya consumidos) y con B-032.7 el recuento de ofertas del compás (offers_in_measure). B-033.8: SESSION_STATUSES gana el estado terminal finished (TERMINAL_STATUSES) con finish_session (idempotente, POST /sessions/{id}/finish) y start_new_run (POST /sessions/{id}/runs; solo el reinicio explícito abre pasada); receive_event ya no resucita sesiones terminadas y receive_practice_event persiste la señal con el run_id vigente. B-033.9: _validate_practice_event acepta la bandera anticipated (bool opcional, no bool → invalid_event_payload) y la persiste con la señal. | Coordina pieza + interpretación + estado persistido en SQLite (B-012.1); las señales de práctica no se mezclan con session_events porque el evaluador solo mira note_on/note_off. |
| `backend/src/piano_mentor/practice_report.py` | Informe consolidado de práctica (B-033.3 + summary de B-033.4): función pura `build_report` que arma el JSON del informe (sesión con ventana derivada de las señales, agregación por compás con conteos por outcome, decisiones del agente en orden temporal, destacados `summary` deterministas que traduce la interpretación del chat y señales crudas truncadas) y `session_report` que reúne lo persistido por B-032.6. B-033.8: build_report añade el bloque execution (run de la pasada, último gate/compás alcanzados, duration_audio_s opcional y signals_emitted_vs_persisted del canal) y el bloque runs (resumen comprimido por pasada); session_report informa UNA pasada (run, por defecto la última con señales; sesiones viejas → 1) manteniendo session.signal_count GLOBAL (compatibilidad B-033.3) y runs_block traduce el GROUP BY por run_id. | Solo lectura de lo ya persistido: no calcula métricas pedagógicas nuevas ni toca el transporte. La evaluación (B-032.3) la inyecta la API con la misma versión compacta que consume el agente, y el `summary` solo agrega lo servido (outcomes, compases a mejorar, fallo dominante, intervenciones). Determinista: el mismo id de sesión con los mismos datos devuelve el mismo informe (orden estable por `id`, desempates fijos); `generated_at` es el único campo volátil. |
| `backend/src/piano_mentor/agent.py` | Agente determinista: lista blanca y reglas de decisión (wait, give_hint, slow_down, demonstrate, accompany, return_control, offer_demo, offer_dismiss, repeat_demo). | Fallback obligatorio sin LLM; nunca envía MIDI directo. DEFAULT_PARAMS rellena los parámetros que faltan (accompany fija hand=left, B-012.7) para que una propuesta ejecutable no se rechace por un campo opcional. Desde B-032.6 decide() es el único punto de decisión y recibe las señales de práctica (DecisionContext.strikes) como regla 3, con prioridad sobre el corte por silencio; demonstrate admite una sección de un solo compás. Con B-032.7 (ADR 0008) la demostración se ofrece (`offer_demo` no toca control ni motor) y el «otra vez» de una demo ya ejecutada (`repeat_demo`) lo pide el alumno acotado: demo_repeat_allowed centra sus topes sin E/S. |
| `backend/src/piano_mentor/database.py` | Conexión SQLite + sqlite-vec (DATABASE_URL) en modo WAL y con busy_timeout, migraciones SQL versionadas (0012 practice_signals, 0013 agent_decisions incluidas), open_db() como conexión con el esquema al día, metadatos de piezas (incluye tracks, duration_s, notes_count y tempo desde B-005.4) con búsqueda por content_hash y prioridad del corpus (find_piece_by_hash), y persistencia de sesiones y su log de eventos (insert_session, get_session, update_session_state, insert_session_event, list_session_events de B-012.1), señales de práctica (insert_practice_signal y las consultas de ventana de B-032.6), decisiones del agente (insert_agent_decision, count_agent_action_total y la oferta pendiente last_pending_offer de B-032.7) y las cuentas de usuario: find_user_by_email, upsert_user (U-005) y del registro por pasos (U-006) create_pending_registration, find_user_by_verification_token, mark_email_verified, regenerate_verification_token y update_pending_registration (reenvío). B-033.3 añade para el informe las lecturas completas list_practice_signals (con created_at) y list_agent_decisions (en orden temporal). B-033.8: list_practice_signals trae run_id, y nuevos get_current_run/increment_current_run (solo reinicio explícito) y summarize_runs (GROUP BY run_id con conteos por outcome y ventana); PRACTICE_SIGNAL_COLUMNS incluye run_id. Migración 0019 (2026-12-27): pieces.symbols guarda la simbología oculta por pieza en JSON y set_piece_symbols la actualiza (solo la llama el backend/admin). U-009.3: ensure_configured_admin_role promueve ADMIN_EMAIL y la migración 0022 añade users.role. | Persistencia de piezas (B-003.2/B-003.3), base de la deduplicación de subidas y de las sesiones de B-012. WAL deja leer mientras el WebSocket escribe y busy_timeout (3 s) evita fallos por lock; si el sistema de archivos no admite WAL, SQLite mantiene el modo anterior en vez de fallar. |
| `backend/src/piano_mentor/migrations/0001_init_pieces.sql` | Migración inicial: tabla pieces con metadatos de carga y de catálogo (sin vectores todavía). | Esquema versionado de SQLite; piezas sin embedding hasta B-005/B-013. |
| `backend/src/piano_mentor/migrations/0002_add_tempo.sql` | Migración 0002: añade la columna tempo (REAL) a la tabla pieces. | Persistir el tempo inicial (BPM) que el motor ya calcula desde B-005.1. |
| `backend/src/piano_mentor/migrations/0003_add_hash_and_provenance.sql` | Migración 0003: añade content_hash (SHA-256), source ('corpus'/'upload') y owner_id (reservado, NULL = anónimo), con índice sobre el hash y clasificación de las filas existentes por midi_path. | Detección de duplicados y procedencia; owner_id prepara la futura issue de usuarios. |
| `backend/src/piano_mentor/migrations/0004_add_cover.sql` | Migración 0004: añade la columna cover (ruta pública de la portada) a pieces. | Portadas del corpus (B-027.3) servidas por el frontend desde /assets/covers; las subidas de usuario quedan sin portada. |
| `backend/src/piano_mentor/migrations/0005_add_sessions.sql` | Migración 0005: crea sessions (id, piece_id, status, control, current_measure, position_s, created_at, updated_at) y session_events (log append-only con type, pitch, velocity, t_s y received_at), con índices por pieza y por sesión (B-012.1). | sessions guarda el estado vivo y session_events es el log de la interpretación que leerá la evaluación (B-012.2). Sin claves foráneas, como el resto del esquema; t_s es el reloj del estudiante y received_at solo diagnóstico. |
| `backend/src/piano_mentor/catalog.py` | Carga idempotente de data/midi/catalog.json en pieces (upsert por id) con verificación previa de los MIDI referenciados; calcula content_hash y marca source='corpus' para que subir un MIDI idéntico reutilice el catálogo. ensure_catalog_loaded siembra el corpus cuando la tabla no tiene ninguna pieza suya (B-027.4). | CLI python -m piano_mentor.catalog para forzar la carga; GET /pieces llama a ensure_catalog_loaded, así que un arranque limpio ya sirve la Library. Un catálogo ausente o inválido se avisa por el log y no rompe el listado. B-003.3 no toca el formato del catálogo. |
| `backend/src/piano_mentor/tools.py` | Registro de funciones del chat con lista blanca cerrada (B-012.8): define ToolDef (name, description en español, parameters como JSON Schema y side server/client) y REGISTRY con 13 funciones — listar_piezas, buscar_pieza, info_pieza y estado_sesion de servidor; reproducir_pieza, pausar, reanudar, parar y abrir_practica de navegador; y, desde B-032.7, aceptar_oferta, descartar_oferta y repetir_demo de navegador (la respuesta del alumno a la oferta del mentor, sin parámetros: los de la demo los guarda el backend). point_at es de navegador y señala un elemento con el bocadillo del mentor; su destino es un enum cerrado (POINT_AT_TARGETS, espejo de spotlight-targets.ts), nunca un selector libre. Expone list_tools(), tool_names(), execute_tool() y ToolError. buscar_pieza compara por palabras sueltas (sin acentos, con prefijo cuando el lado corto llega a 4 letras) y ordena los candidatos por número de coincidencias, conservando el orden del catálogo en los empates. | La lista blanca es el criterio de honestidad del agente: lo que no está aquí se rechaza antes de ejecutarse. El reparto side fija la frontera arquitectónica: el backend ejecuta las de servidor (tienen la BD) y solo devuelve la intención de las de navegador, porque el transporte y el audio viven en el navegador (B-012.8 decisión 3). La búsqueda por palabras en vez de la frase entera es lo que permite encadenar buscar -> reproducir en un turno: el proveedor reduce la orden a palabras clave y el servidor devuelve candidatos ordenados y deterministas (así «minueto bach» encuentra el Minueto antes que una Invention que solo encaja con «bach»). point_at sigue la misma regla de ADR-0004: el modelo propone un nombre del catálogo y añadir un destino son dos líneas (aquí y en spotlight-targets.ts) más el atributo data-mentor-target en el componente. |
| `backend/src/piano_mentor/llm.py` | Proveedores de LLM para el chat del agente (B-012.8). Desde B-036.1 la petición al proveedor lleva política de reintentos: transitorios (429/5xx/timeout) con espera corta respetando Retry-After y techo configurable; contexto desbordado se recorta del historial a la mitad por turnos completos; los permanentes (4xx sin marcas) se propagan y FallbackProvider salta de proveedor dejando el motivo en el log. Desde B-036.3, FallbackProvider anota `saturado`/`motivo_saturacion` (todos los reales cayeron con fallo transitorio) para que ChatService aplace el turno en la cola. El MockProvider reconoce ademas «donde esta el logo?» y «donde esta la partitura?» y responde con point_at (signal o focus). | Interfaz intercambiable (OpenAI-compatible) y MockProvider determinista. |
| `backend/src/piano_mentor/chat.py` | Orquestación de un turno del chat del agente (B-012.8). Desde B-036.3, si la cadena LLM se saturó (FallbackProvider.saturado) el caller puede pasar `aplazar` para encolar el trabajo: el turno responde igual con el fallback y la respuesta lleva `deferred`. El system prompt admite ayudar con la propia interfaz (point_at) sin abrir la puerta a charla de otros temas, y la redacción determinista de point_at explica el destino si el modelo no redactó. | Historial + contexto -> proveedor -> validación contra lista blanca -> |
| `backend/src/piano_mentor/llm_aplazados.py` | Worker de la cola de respuestas aplazadas del chat (B-036.3): `procesar_pendientes` recoge los pendientes vencidos (next_attempt_at pasado), reintenta el turno GUARDADO con la cadena LLM, guarda la redacción lograda como mensaje del mentor en el historial del chat y la manda por correo si hay dirección asociada (status enviada; sin correo queda lista para asociarse en B-036.4). El fallo reprograma con backoff exponencial (1 min → 5 → 15 → 1 h) y el tope de intentos cierra en fallida. `iniciar_worker` arranca el bucle en un hilo daemon (config llm_retry_worker/llm_retry_worker_intervalo_s). | La cola vive en pending_llm_replies (migración 0015); el encolado lo hace api.py vía el callback `aplazar` de ChatService cuando el FallbackProvider reporta saturación. Sin clave de Resend el envío queda en el log (patrón del mailer) y el estado queda 'lista', sin romper. Tests: llaman a procesar_pendientes con proveedor/envío/fecha inyectados (reloj falso); el hilo real no corre en la suite (conftest apaga llm_retry_worker). |
| `backend/tests/test_health.py` | Verifica que la API arranca y /health responde. | Humo del backend. |
| `backend/tests/test_midi.py` | MIDI válido, inválido, metadatos (tracks, tempo, notas, duración, canales), conversión ticks→segundos con TempoMap, nota normalizada (emparejamiento, acordes, orden estable y notas sin cerrar) y la especificación de la frase de práctica de B-012.1 (22 notas, 8 s, dos manos separadas por registro). | Confianza en el parsing, el mapa de tempo y el normalizador. |
| `backend/tests/test_score_xml.py` | Tests de la partitura grabada B-037.1: dos pentagramas con claves sol/fa, número de compases igual al de la rejilla del motor, fidelidad de notas (ni perdidas ni duplicadas, comparando alturas por mano), mano derecha en el pentagrama superior, determinismo byte a byte, armadura declarada conservada, score_unsupported con una sola pista, invalid_midi_content con contenido corrupto, caché en disco por content_hash (segundo pase sin MIDI), clave de caché sensible a metadatos y endpoint GET /pieces/{id}/score (200 con MusicXML, 400 score_unsupported, 404 piece_not_found, caché entre peticiones). | Confianza en que el pentagrama cuenta la misma historia que suena y se evalúa; la suite no requiere red y usa los fixtures MIDI del repo más el corpus. |
| `backend/tests/test_chords.py` | Agrupación en acordes (B-009.1): notas que empiezan juntas, detalle de cada nota (velocity, canal y pista), orden de grave a agudo, bordes de la tolerancia, arpegio que no se agrupa, determinismo e invariancia del corpus. | Confianza en el contrato de acorde que consumirán la evaluación y la UI; lee el catálogo para localizar las piezas reales. |
| `backend/tests/test_hands.py` | Etiquetado de manos (B-009.2): pista grave como izquierda, pista única, pistas intermedias y empate en unknown, independencia del orden de las pistas y del canal, canales de cada pista, merge por defecto y solape de rangos en las 63 piezas de terceros (la p16 propia queda fuera: sus manos están separadas a propósito). | Confianza en que la mano sale de la altura de la pista y no del canal ni del orden; el corpus se normaliza una vez y queda en caché para que los tests sigan rápidos. |
| `backend/tests/test_evaluation.py` | Matching del evaluador (B-012.2): notas exactas, dentro de tolerancia, adelantadas, retrasadas, de altura equivocada, omitidas y extras; acordes completos, parciales y con tecla equivocada; repetición de la misma tecla; tolerancia configurable y sus límites; pieza de tempo variable; ventanas por segundos y por compases (con su resolución); errores estables del caso de uso; y el endpoint /sessions/{id}/evaluation con la frase de práctica entera (12 acordes, score_total 100), sus 400 y sus 404. | Confianza en el evaluador determinista. |
| `backend/tests/test_accompaniment.py` | Acompañamiento del agente (B-012.7): recorte por mano y sección, plan, difusión WS y medida de latencia. | La IA toca una mano mientras el estudiante la otra; cubre el motor puro, el servicio con dependencias inyectadas y el endpoint (control intacto, notas relativas, ping/pong y rechazos). |
| `backend/tests/test_agent.py` | Agente determinista: reglas, lista blanca (con offer_demo/offer_dismiss/repeat_demo y el tope del «otra vez»), validación de acciones y devolución del control. | Confianza en el agente determinista. |
| `backend/tests/test_validators.py` | Extensión, tamaño, nombre y contenido de uploads. | Confianza en el rechazo de archivos malos. |
| `backend/tests/test_storage.py` | Guardado y recuperación local de piezas. | Confianza en el filesystem del MVP. |
| `backend/tests/test_piece_upload.py` | Integración del endpoint POST /pieces. | Contrato de carga extremo a extremo. |
| `backend/tests/test_piece_musical_metadata.py` | Integración del cable motor MIDI -> carga: metadatos reales en respuesta y BD (los números del fixture test_scale.mid: 1 pista, 3 notas, 120 BPM y 1,5 s), y MIDI ilegible rechazado sin huérfanos. | Confianza en B-005.4: inspect_file conectado a POST /pieces. |
| `backend/tests/test_piece_dedup.py` | Deduplicación por SHA-256 en POST /pieces: subida repetida devuelve la misma pieza sin archivo ni fila extra, contenido distinto crea pieza nueva y subida idéntica al corpus reutiliza la entrada del catálogo con su título. El total de piezas se cuenta del propio catálogo. | Confianza en la detección de duplicados y en la procedencia corpus/upload. |
| `backend/tests/test_piece_notes.py` | Endpoint GET /pieces/{id}/notes de B-006.1: partitura ordenada y determinista, ventana from_s/to_s, 404 estable ante id inexistente y 400 ante MIDI ilegible o ventana inválida. | Confianza en el contrato de la partitura reproducible. |
| `backend/tests/test_piece_list.py` | Listado GET /pieces: corpus primero, filtro por source, campos del catálogo (portada, dificultad, licencia) y forma de la respuesta que consume la Library. El número de piezas se cuenta del catálogo. | Confianza en el contrato del selector de piezas (B-027.3); aísla el storage en un temporal. |
| `backend/tests/test_piece_preview.py` | Subida efímera POST /pieces/preview: devuelve la partitura ordenada sin dejar fila en pieces ni archivo en el almacén, y rechaza extensión, contenido vacío e ilegible. | Confianza en que escuchar un MIDI a mano no ensucia el catálogo (B-027.3). |
| `backend/tests/test_piece_polyphony.py` | Contrato de acordes y manos de B-009.3 en /notes y /preview: sin los parámetros la respuesta trae exactamente las claves de antes, con with_hands llegan la mano por nota y el resumen de pistas (la ventana no vuelve unknown una sola mano) y con with_chords los acordes de las notas devueltas. | Confianza en que lo que ya sonaba no cambia y en que la información nueva es aditiva y opcional. |
| `backend/tests/test_piece_contract.py` | Contrato de metadatos de pieza del MVP. | Evita rupturas del formato de pieza. |
| `backend/tests/test_catalog.py` | Integridad de data/midi/catalog.json: número y orden de los ids, campos obligatorios, dificultad, licencia, notas reales de cada MIDI y portadas. Separa las 63 piezas de terceros (con source_url y portada obligatorias) de la pieza propia de práctica p16. | B-027.2; detecta catálogos incompletos o metadatos que no cuadran con el MIDI. |
| `backend/tests/test_database.py` | Conexión SQLite, carga de sqlite-vec, WAL + busy_timeout, esquemas de pieces y de sesiones (sessions y session_events, con sus valores por defecto) e idempotencia de migraciones. | Confianza en la persistencia de metadatos y de sesiones de práctica. |
| `backend/tests/conftest.py` | Fixtures globales que aíslan la base de datos y el almacén MIDI de cada test. | Evita escribir data/*.db y, sobre todo, dejar archivos MIDI fuera del repo: la ruta del almacén depende del directorio desde el que se lanza pytest. |
| `backend/tests/test_piece_persistence.py` | Persistencia de POST /pieces: carga válida guardada, inválida sin escrituras y error de BD → 500. | Confianza en la persistencia del endpoint (B-003.2). |
| `backend/tests/test_catalog_load.py` | Carga del catálogo: 64 piezas (63 de terceros más la propia de práctica), idempotencia, licencia/fuente, metadatos de p16 y fallo si falta algún MIDI. | Confianza en el corpus cargado en SQLite (B-003.3); p16 es la pieza propia de B-012.1. |
| `backend/tests/test_measure_grid.py` | Rejilla de compases (B-008.1): 4/4 por defecto, cambios de firma y de tempo, measure_at/bounds_s/signature_at y validaciones con código estable. | Confianza en el cálculo de compases del motor. |
| `backend/tests/test_measure_range.py` | Rango de compases a ventana temporal (B-008.2/B-008.3): resolve_range y validaciones, endpoint /notes con from_measure/to_measure y la rejilla measures servida (con cambio de firma 3/4 -> 4/4). | Confianza en la reproducción por tramos y en la rejilla que consume el PlayerBar. |
| `backend/tests/test_sessions.py` | Sesiones de práctica: creación, estado, eventos y WebSocket en tiempo real (B-012.1), con el bucle de strikes del modo espera (B-032.6) y la oferta de demostración por consentimiento con «Sí, muéstralo»/«Sigo yo»/«Otra vez» (B-032.7). | Contrato REST y push por WS sin evaluación ni agente todavía; el bucle y la oferta se prueban con el WebSocket de TestClient, y las decisiones se comprueban leyendo agent_decisions. |
| `backend/tests/test_practice_report.py` | Tests del informe consolidado de práctica (B-033.3 + summary de B-033.4): endpoint `GET /sessions/{id}/practice-report` (404 estable, informe vacío de sesión sin señales, agregación por compás con conteos por outcome y último outcome por gate, decisiones del agente en orden con params como objeto, truncado de `signals` con `limit`, determinismo, sección `evaluation` compacta de B-032.3 y destacados `summary` deterministas de B-033.4). | La señales se insertan por el servicio (`receive_practice_event`, la vía del WS sin el bucle de strikes) para controlar el agregado; la correlación señal→decisión real se prueba una vez con el WebSocket (mismo patrón de `test_sessions.py`) y las decisiones fuera del bucle se insertan con `insert_agent_decision`. La BD queda aislada por `conftest.py`. |
| `backend/tests/test_agent_chat.py` | Chat del agente: registro de funciones (con las respuestas a la oferta del mentor, B-032.7, y point_at con su catálogo cerrado), MockProvider, memoria y endpoint (B-012.8). | Todo probado con MockProvider (sin red ni clave), incluido su bucle de dos pasos |
| `backend/tests/test_agent_chat_integration.py` | Pruebas de integración del proveedor real (B-012.8 bloque B), marcadas como `integration`: Groq elige función de cliente y de servidor con argumentos, responde texto sin función, completa el bucle con ChatService y devuelve client_action; Gemini hace tool calling; la cadena no se rompe si un proveedor cae. Se omiten en la suite normal (addopts -m 'not integration') y se ejecutan con `python -m pytest -q -m integration`. | Única red del backend contra LLM reales; necesita claves reales, así que nunca corre en CI. Verifican el camino exacto (tool_call -> ejecución -> resultado) que el MockProvider oculta. |
| `frontend/Dockerfile` | Imagen reproducible del frontend Next.js. | Servir la UI en local y base del despliegue en Vercel. |
| `frontend/package.json` | Dependencias y scripts del frontend (Next.js, TypeScript, Tailwind v4 con el tema de Stitch). Bootstrap retirado el 2026-11-12; el layout nuevo va con Tailwind o CSS Modules. | Instalar y arrancar la web; no introducir frameworks CSS adicionales. Desde M-001.2 incluye `build:android` (export estático verificado) y los scripts móviles de Capacitor (assets, sync y APK debug); M-001.8 añade `android:release`, `android:apk:release`, `android:aab:release` y `store:assets`. |
| `frontend/next.config.ts` | Configuración dual de Next.js: build web con servidor y proxy, y export estático Android (APP_TARGET=android) con rutas query, URLs de producción y proveedor de sesión nativo. | M-001.2/M-001.3; APP_TARGET=android activa output:'export', trailingSlash, images.unoptimized, inyecta NEXT_PUBLIC_API_URL=https://api.pianomentoria.com, NEXT_PUBLIC_WS_URL=wss://api.pianomentoria.com y NEXT_PUBLIC_GOOGLE_CLIENT_ID (desde GOOGLE_CLIENT_ID/NEXT_PUBLIC_GOOGLE_CLIENT_ID, sobreescribibles con .env al compilar) y ordena resolveExtensions con .android.ts delante para que ./auth-provider y ./auth-token-fallback resuelvan a sus versiones Android (sin next-auth). El build web mantiene pageExtensions con *.web.ts para NextAuth y proxy.web.ts; el Android los deja fuera. |
| `frontend/tsconfig.json` | Configuración del compilador TypeScript, versionada desde B-027.3 con el alias @/* -> ./src/*. | Tipos estrictos en el frontend. Está en git a propósito: si se ignora, cada clon queda sin paths y los imports con @/ no resuelven. next-env.d.ts y *.tsbuildinfo siguen ignorados. |
| `frontend/vitest.config.ts` | Configuración de Vitest del frontend: entorno node y tests de src/**/*.test.ts(x). | La suite es pura (sin DOM ni red); fija el entorno y el patrón de ficheros para que npm test, el Explorador de pruebas de VS Code y vitest run coincidan. |
| `frontend/AGENTS.md` | Aviso que next dev escribe y reescribe para agentes (bloque nextjs-agent-rules): leer los docs de la versión instalada antes de tocar código. | Mantenido por Next; borrarlo solo recrea el cambio sin commitear, así que se versiona tal cual. |
| `frontend/src/app/layout.tsx` | Layout global de la aplicación web. | Envoltorio común de páginas: carga Tailwind (globals.css con @import tailwindcss + @config al tema de Stitch), los estilos globales y la fuente Manrope local (fonts.ts, next/font/local); Material Symbols y JetBrains Mono van con @font-face desde /fonts en globals.css (M-001.4, sin Google Fonts); exporta viewport con viewport-fit=cover (M-001.5); monta AgentDock, ChatSpotlight y NativeShellBridge (botón atrás nativo, no-op en web). U-009.6 añade los defaults data-* de apariencia en <html>, el script beforeInteractive appearance-boot y AppearanceSync para hidratar el store tras el montaje. Bootstrap retirado el 2026-11-12. |
| `frontend/src/app/(home)/layout.tsx` | Layout de la portada, con y sin sesión de práctica activa. AppHeader va dentro de TransportProvider (2026-12-29) para que el mini reproductor del menú lateral pueda leer y gobernar el mismo motor. | La práctica es la propia portada: al compartir layout entre / y /{id}, la navegación no remonta el piano ni el panel del mentor y el chat se queda donde estaba. La sesión la monta la página [sessionId] con PracticeBridge. El transporte vive en TransportProvider (B-032.2), por encima del piano y de las páginas, para que la sesión y el piano compartan un solo reloj; el header no añade DOM al provider (Context.Provider) y queda fuera del provider en el resto de páginas. |
| `frontend/src/app/(home)/layout.module.css` | Layout de dos columnas de la portada, con o sin sesión de práctica. | B-006.4 / 100% de alto de pantalla; la columna izquierda (.main) pasa a PlaybackArea en B-007.3. Vive en el grupo (home) desde la reposición de la práctica sobre la portada. |
| `frontend/src/app/(home)/page.tsx` | Portada estática: monta HomePractice, que lee el id de sesión de la ubicación (?session= en la app, /{uuid} en la web). | M-001.2; sustituye a la página dinámica [sessionId]. La práctica sigue compartiendo layout con la portada para no remontar piano ni chat. |
| `frontend/src/app/globals.css` | Estilos globales de la aplicación: paleta de tokens (incluido --bg3 para el fondo base con el mosaico, los colores de mano de la cascada y el violeta de la IA del acompañamiento — B-012.7), tipografía, fuentes locales (M-001.4), variables --safe-* y padding seguro de shell/.app-safe-area (M-001.5), botones, clases globales cristal y el estilo base de los inputs numéricos (flechitas del spinner en tono con la página); U-009.6 añade los ganchos globales de data-reduce-motion, data-text-size y data-high-contrast. | Base visual de la web; los tokens de D-002.1, B-012.7 y M-001.5 viven aquí para que los componentes solo consuman var(...). El body usa --bg3 junto con /assets/images/motivo.png; --safe-* usa env(safe-area-inset-*) en web y MainActivity las sobrescribe inline con WindowInsets en Android. |
| `frontend/src/app/library/page.tsx` | Ruta /library (Server Component): AppHeader con active='library' + LibraryPage + AppFooter. | B-027.3; el catálogo y el transporte de preview viven en LibraryPage (cliente). |
| `frontend/src/app/ajustes/layout.tsx` | Layout de /ajustes: header y footer siempre visibles con el armazón sidebar + contenido y la ruta protegida por un guard de sesión en cliente. | M-001.2; SettingsGuard sustituye al auth() de servidor para que la página sea estática y exportable; sin sesión se redirige a la portada y no se pinta contenido protegido. |
| `frontend/src/components/Settings/SettingsApplyBar/SettingsApplyBar.tsx` | Botón flotante reutilizable «Aplicar cambios»: aparece solo cuando la sección activa tiene cambios pendientes y ejecuta el `onApply` que le pasa esa sección. | U-009.4; fijo abajo a la derecha y desplazado 88px para no tapar la burbuja del chat (FAB de 56px + margen 8px); z-index 30, por debajo del dock (40). La sección decide visibilidad y qué guardar. |
| `frontend/src/components/Settings/settings-changes.ts` | Cambios pendientes de una sección de ajustes: mapa de valores tocados y comparación contra lo guardado. | U-009.4; `hasSettingsChanges` es puro (sin DOM ni red) y decide si la barra de aplicar cambios se muestra. |
| `frontend/src/components/Settings/sections/AccountSection.tsx` | Sección Cuenta: perfil real de la sesión, nombre y color persistentes con vista previa, correo de solo lectura, contraseña (crear/cambiar), acceso con Google, cierre de sesión y borrado desactivado. | U-009.4; nombre/color con PATCH /me/profile, contraseña con POST /me/password y cierre con la fachada de sesión; eliminar cuenta espera a U-009.10. |
| `frontend/src/components/Settings/sections/MusicProfileSection.tsx` | Sección Perfil musical: nivel de solo lectura, chips de géneros, mano por defecto y objetivo semanal persistentes con GET/PATCH /api/v1/me/music-profile. | U-009.4; reutiliza LEVELS/GENRES del registro y SettingsApplyBar; la práctica aún no consume estas preferencias. |
| `frontend/src/components/Settings/sections/MusicProfileSection.test.tsx` | Smoke test estático de Perfil musical: bloques visibles, chips activables y controles de mano/objetivo habilitados. | U-009.4; react-dom/server sin DOM, como el resto de tests de componentes puros. |
| `frontend/src/components/Settings/sections/PracticeSection.tsx` | Sección Práctica: modo al abrir, modo espera, metrónomo, volumen y ayudas visuales persistentes con GET/PATCH /api/v1/me/practice-preferences. | U-009.5; controles editables, cambios pendientes contra lo guardado y SettingsApplyBar; los stores y el motor aún no consumen estos valores. |
| `frontend/src/components/Settings/sections/PracticeSection.test.tsx` | Smoke test estático de Práctica: bloques visibles y controles (select, sliders y switches) interactivos con sus defaults. | U-009.5; react-dom/server sin DOM. |
| `frontend/src/components/Settings/sections/AppearanceSection.tsx` | Sección Apariencia y accesibilidad: movimiento, lectura, interfaz e idioma con guardado en localStorage y atributos data-* en <html>. | U-009.6; store local, script beforeInteractive del layout, AppearanceSync, SettingsApplyBar y botón Restablecer para la burbuja; la densidad, la burbuja, los sonidos y el aviso del chat ya leen la preferencia; el inglés sigue desactivado. |
| `frontend/src/components/Settings/sections/AppearanceSection.test.tsx` | Smoke test estático de Apariencia: bloques visibles, switches y selects interactivos salvo el idioma deshabilitado. | U-009.6; react-dom/server sin DOM. |
| `frontend/src/components/MidiUploader.tsx` | Selector de un MIDI a mano: valida en cliente, lo manda a POST /pieces/preview (efímero) y publica la partitura en piece-store para que suene en el piano, sin guardarla. | B-027.3; vive en el MentorPanel (Learn) y en SongDetailPanel (Library). Si no estamos en la portada (o en una sesión, web o app), navega al piano tras cargarla; la subida persistente (uploadPiece) se conserva sin uso. |
| `frontend/src/components/SessionStatus.module.css` | Estilos del cuadro de estado de sesión: el acento dorado de la demostración en marcha (B-012.5). | Panel del mini cuadro del mentor; el color sale del token --gold, sin salir de la paleta. |
| `frontend/src/components/SessionStatus.tsx` | Estado de la sesión de práctica: modo (esperando/tocando/en pausa), control efectivo (estudiante/agente con la demostración del agente en cuenta — B-012.5), indicador IA demostrando o acompañando con su ventana de compases y tempo (B-012.5/B-012.7), las intervenciones de strikes (slow_down y give_hint con strikeLabel, B-032.6), compás, estado de la conexión, la latencia medida del canal (diagnóstico), la procedencia de la última pista del agente (solo fuera de producción) y el último error; con las props opcionales muestra 'Sin sesión activa.' donde todavía no hay práctica (B-012.1). | Sustituye el marcador estático que usaba el armazón del piano (B-006.4) y lo pinta SessionStatusLive con el estado que llega por WebSocket. El control y las intervenciones salen de la lógica pura de agent-demo y agent-accompany: el backend cambia el control sin re-empujar state, así que el sobre agent_action manda. La latencia y la procedencia son diagnóstico: se ocultan en producción. |
| `frontend/src/components/PracticeBridge.tsx` | Enlace entre la sesión de la ruta y la portada: WebSocket (estado, latencia y acciones del agente), puerto de entrada de notas, almacén de estado y la pieza que la sesión manda al piano (B-032.1). Desde B-032.2 el `t_s` de cada nota y la posición que viaja al backend salen del transporte único, y una puerta corta el audio y el envío mientras el agente demuestra. B-033.8: cada señal de práctica enviada incrementa el contador de la ronda (ronda-final-store) — es lo que habilita el chip «informe» al final; reset del latch/contador al cambiar de sessionId. | La práctica vive en /{id} sobre la portada (reposición post-B-012.1); absorbe la lógica de PracticeSession (B-012.1). No pinta nada: manda las notas al servidor (bloqueadas mientras el agente demuestra, B-012.5), publica el estado en session-store, decide si el acompañamiento se puede sonar o hay que degradarlo a demostración según la latencia del canal (B-012.7) y reconcilia la pieza del almacén con el `piece_id` de la sesión (B-032.1). La posición se manda a 4 Hz y el backend decide cuándo difundirla. Con B-032.5/B-032.6 vive además el gate-controller (activa gates por modo y emite `practice`) y aplica las decisiones del agente: `slow_down` cambia el tempo del transporte y `return_control` publica el stop con el compás demostrado, donde la práctica reanuda y rearma el gate. Con B-032.7 suscribe el bus offer-choice y traduce la respuesta del alumno a la oferta en los sobres WS (y con B-032.8 pasa onWrong al gate-controller). Con B-033.1 monta el runner de escenarios sintéticos solo en desarrollo: import dinámico guardado por NODE_ENV, que también captura los eventos dev `practice:scenario-start` (con detalle {scenario, seed}) y `practice:scenario-stop`. Ajuste del 2026-11-07: el aviso de cierre (B-032.10) se aplaza en un temporizador cancelable que el remonte cancela — StrictMode (reactStrictMode: true) simula montar-desmontar-montar en dev y, sin el aplazamiento, el desmonte simulado publicaba «Cerramos esta práctica» justo al abrir la sesión nueva. |
| `frontend/src/components/MentorColumn/MentorColumn.tsx` | Columna del mentor de la portada: panel lateral en escritorio y chat + burbuja independiente de estado/depuración en vista tablet (≤1200 px). | En tablet no hay sitio para las dos columnas; MentorColumn monta AgentDock y SessionStatusLive como burbujas separadas, con alineación horizontal común y separación vertical. |
| `frontend/src/components/SessionStatusLive.tsx` | Mini cuadro de estado de sesión enganchado al almacén de la práctica. B-033.2: solo en desarrollo añade el strip de pestañas Estado/Depurar y carga la pestaña de depuración con lazy condicional a NODE_ENV; en producción el código del menú no existe. Acepta márgenes X/Y configurables para reanclar la burbuja en tablet. | Enganchado a session-store y al transporte; vive dentro de MentorPanel en escritorio y como burbuja independiente junto a AgentDock en tablet. Sin práctica abierta pinta el estado vacío; el gate de debug en producción no cambia. Desde M-001.3 lee el correo con getSession() de la fachada común en vez de /api/auth/session. |
| `frontend/src/lib/use-corner-bubble-drag.ts` | Hook para arrastrar burbujas a las esquinas y reanclarlas al cambiar el tamaño del panel o del viewport. | Conserva el margen uniforme y admite márgenes horizontal y vertical independientes; cornerPosition calcula las cuatro posiciones y el estado de esquina se persiste por usuario. U-009.6 añade preferredCorner (la preferencia de apariencia manda al cambiar) y resetEventName para devolver la burbuja a su esquina inicial. |
| `frontend/src/lib/use-corner-bubble-drag.test.ts` | Tests puros de cornerPosition: márgenes X/Y independientes por esquina y compatibilidad con margen uniforme. | B-033; asegura que la burbuja de depuración pueda compartir alineación horizontal con el chat y conservar separación vertical. |
| `frontend/src/components/SessionDebug/SessionDebug.tsx` | Pestaña «Depurar» del panel de estado (B-033.2, dev-only) con cuatro sub-pestañas: «Escenarios» (lanzar los escenarios del pianista robot de B-033.1 con relanzar y parar), «Registro» (registro en vivo de señales e intervenciones, trazas [audio] si «Traza de audio» está activa e interruptor «rec» de grabación temporal), «Informe» (el informe técnico JSON de B-033.3 + unzip descargable de B-033.5 y el botón «Reiniciar sesión») y «LLM» (caos de verificación de B-036.1: simular 429 una vez o siempre para probar los reintentos sin saturar el proveedor). | Solo se carga con NODE_ENV !== "production" (lazy en SessionStatusLive). No gobierna el transporte directamente: al lanzar un escenario hace stop + play desde 0 por las vías existentes y el resto es disparar-observar (eventos practice:scenario-* que captura PracticeBridge). El log vive en practice-debug.ts (las trazas [audio] entran por audio-trace, canal audio); el interruptor rec lo gobierna rec-store (arranque automático con robot/demostración, WAV temporal en memoria); «Reiniciar sesión» para robot/transporte/rec/registro/consola/grabación y abre una sesión NUEVA de la misma pieza (el informe y la evaluación parten de cero con el id nuevo); el informe es fetch on-demand en su sub-pestaña (la interpretación pedagógica del mentor vive en el chat, B-033.4). B-038: el preroll síncrono del lanzador de escenarios fija START_LEAD_S (antes defaultPreroll_s, que dependía del tempo). Desde 2026-12-07 la pestaña «Señal» (dev) prueba el bocadillo del mentor apuntando al logo, en modo señalizar y en modo enfocar. 2026-12-11: sub-pestaña «Partitura» (antes «Sincronía») con el panel de diagnóstico de la partitura (no necesita sesión: el early-return de «sin sesión» lo exime como informe/llm/señal). |
| `frontend/src/components/SessionDebug/SessionDebug.module.css` | Estilos de la pestaña Depurar del panel de estado (B-033.2): strip de sub-pestañas (B-033.3: Escenarios/Registro/Informe), lista de escenarios, estado del robot, registro en vivo con el anillo de entradas por canal y, de B-033.5, el interruptor «rec» de grabación temporal y el botón «Reiniciar sesión» del Informe. | Dev-only: solo se carga con NODE_ENV !== "production". Estética del panel: fondo oscuro translúcido, acento dorado, tipografía pequeña y apretada. El rec encendido marca la píldora en verde (estado vivo: grabando/WAV listo) y el Reiniciar usa el acento dorado porque borra y cambia de sesión. |
| `frontend/src/components/SessionDebug/PracticeReport/PracticeReport.tsx` | Informe técnico de la práctica (B-033.3, dev-only): pide el informe consolidado on-demand al cambiar a «Informe» en Depurar (GET practice-report vía api-client), muestra cargando/error (session_not_found del 404 estable se pinta como sesión sin señales, no como fallo), línea de cifras (señales, compases, intervenciones) y botones copiar (clipboard), descarga del paquete .zip (B-033.5: informe.json + registro.txt + grabacion.wav si hay rec + LÉEME.md) y volver a pedir explícito; el JSON viaja con sangría legible en un pre con tabindex. | Vive como sub-pestaña «Informe» del panel Depurar (movido del chat en la revisión de B-033.3). No toca el transporte ni el WS: el informe es lectura de lo ya persistido por B-032.6 con la evaluación compacta de B-032.3. Lo puro (texto de error, formato, nombre de archivo y descarga) vive en lib/practice-report.ts y lib/snapshot-pack.ts (B-033.5: el zip puro con bytes CRC-checked); desde B-033.5 «Reiniciar sesión» vive en SessionDebug, a su lado, y la interpretación pedagógica del mentor en el chat (B-033.4). |
| `frontend/src/components/SessionDebug/PracticeReport/PracticeReport.module.css` | Estilos del modo informe del chat (B-033.3, dev-only): franja de acciones (copiar/descargar/volver a pedir) con los botones secundarios de la casa, línea de descripción apagada, stats con cifra y JSON con sangría en pre de alto flexible con scrollbar fina y tabindex para el teclado. | Dev-only; convive con la estética del MentorPanel (fondo translúcido, acento dorado var(--gold-soft)). El pre absorbe el alto sobrante del modo maximizado (flex: 1) y el estado vacío no avisa como error, como lo hace la pestaña Depurar (B-033.2). |
| `frontend/src/components/SessionDebug/PracticeReport/PracticeReport.types.ts` | Props del componente del informe técnico (B-033.3): sessionId nullable. | Sin sesión se enseña el aviso «No hay sesión activa»; con sesión se pide el informe on-demand al entrar en la sub-pestaña. |
| `frontend/src/components/SessionDebug/LlmDebug/LlmDebug.tsx` | Sub-pestaña «LLM» del menú Depurar (B-036.1, dev-only): los modos de caos para verificar a mano la política de reintentos — Normal, «Forzar fallo (429 una vez)» y «429 siempre (agota reintentos)» — fijados vía /api/v1/dev/llm/chaos, con la explicación de qué mirar en el log del backend. Desde B-033.6, la sección «Opinión del evaluador sobre un paquete»: se importa el .zip de B-033.5, se lee solo su informe.json y el MISMO pipeline de interpretación (buildInterpretation + turno ephemeral con el summary agregado, chat_id null) da la opinión sin repetir la pieza — pintada inline y rotulada «paquete importado», sin tocar la sesión activa (lastStep intacto) y sin que el WAV salga del navegador. | El modo de caos vive en memoria del proceso del backend (llm.fijar_llm_chaos); el 429 simulado se levanta ANTES de tocar la red, así que la política real (espera con Retry-After, reintento, salto de proveedor) es la que se ejercita con Groq/Gemini de verdad sin saturarlos. El endpoint responde 404 en producción y SessionDebug no existe fuera de dev. Cambio optimista: si el POST falla, se vuelve al modo anterior con el error a la vista. La importación (B-033.6) es local: descomprime readStoreZip, valida lib/paquete-import y solo viaja al LLM el contexto agregado, igual que la interpretación en vivo de B-033.4; con Mock/used_fallback la redacción no se inventa y quedan los bloques deterministas. |
| `frontend/src/components/SessionDebug/LlmDebug/LlmDebug.module.css` | Estilos de la sub-pestaña «LLM» del menú Depurar (B-036.1, dev-only): fila de modos como píldoras de la casa (oscuras translúcidas, acento dorado en la activa), descripción apagada y error honesto; desde B-033.6, la sección de opinión sobre un paquete importado (fichero a píldora, ficha dorada y bloques de interpretación). | Dev-only; convive con la estética del MentorPanel (fondo translúcido, acento dorado var(--gold-soft)), misma familia de píldora que PracticeReport/SessionDebug sin inventar una nueva. |
| `frontend/src/components/SessionDebug/LlmDebug/LlmDebug.types.ts` | Props de las utilidades LLM del menú Depurar (B-036.1 caos + B-033.6 opinión sobre un paquete importado). Sin props: el modo de caos vive en el proceso del backend y se lee/fija por la API dev; la importación del paquete es local (el fichero lo elige la propia sección). | Sin props: el modo de caos se lee/fija por la API dev (getLlmChaos/setLlmChaos) y el fichero a importar lo elige la sección. |
| `frontend/src/components/ChatSpotlight/ChatSpotlight.tsx` | Bocadillo del mentor anclado a un elemento de la página (señalización): triángulo de pensamiento, modo señalizar (la página sigue usable) o señalar y enfocar (máscara SVG y aro dorado), texto congelado al abrirse, botón «Cerrar» y Escape, reglas de cierre configurables y restauración del foco. | No es una segunda suscripción a la conversación: al abrirse fotografía el mensaje del store (spotlight-store) y los mensajes posteriores del chat no lo reescriben; solo otro point_at o updateSpotlightText lo cambian. El clic del modo enfocar se resuelve por coordenadas porque la máscara no bloquea el hit-testing. z-index 700 (sobre el chrome, bajo auth/Feedback) y trampa de Tab en document para que no se escape en el primer frame. |
| `frontend/src/components/ChatSpotlight/ChatSpotlight.module.css` | Estilos del bocadillo señalizado: capa fija, panel con el borde degradado de la casa, triángulo recortado con clip-path por lado (data-side), aro dorado y máscara SVG del modo enfocar y respeto de prefers-reduced-motion. | El triángulo es un nodo span con relleno --panel que tapa el borde en la base: un ::before chocaría con el borde y un cuadrado rotado se pierde contra el fondo oscuro. Sin frameworks nuevos; tokens de globals.css. La caja repite el lenguaje visual de la burbuja del chat (--panel, borde degradado por máscara, Manrope), pero el triángulo va en un nodo aparte porque ::before ya lo ocupa ese borde. El bocadillo aísla su propio stacking context (isolation) para que la flecha con z-index negativo se pinte sobre su fondo pero no se cuele bajo la máscara. |
| `frontend/src/components/ChatSpotlight/ChatSpotlight.types.ts` | Props y tipos del bocadillo señalizado: estado del store, anclaje medido y tamaño del panel. | El trío .tsx/.module.css/.types.ts de la casa. |
| `frontend/src/lib/practice-debug.ts` | Registro en vivo del modo depuración (B-033.2 + B-033.5): anillo de entradas (señales de práctica, teclas del robot, intervenciones del agente, eventos de escenario y, nuevo, las trazas [audio] del sampler/transporte cuando el switch del acortador está activo), estado del robot y los textos de las entradas. El menú dev lo pinta y parce también el texto plano del paquete descargado (registro.txt); ni en producción se publica. | Módulo puro, sin DOM ni React, al estilo de session-store/agent-playback: los publicadores son PracticeBridge (señal practice, acciones del agente, robot) y el registro se lee con useSyncExternalStore. La publicación es no-op bajo NODE_ENV === "production", así que el bundle prod no arrastra historial. |
| `frontend/src/lib/practice-debug.test.ts` | Tests del registro del modo depuración (B-033.2): anillo con límite, no-op bajo producción, notificación estable de referencias para useSyncExternalStore y textos de práctica/agente. | B-033.2; puro y sin DOM. |
| `frontend/src/lib/appearance-store.ts` | Preferencias locales de apariencia y accesibilidad (U-009.6): defaults, normalización, localStorage, atributos data-* en <html> y script de arranque para aplicarlas antes de la primera pintura. | Slice mínimo; el store no importa React y los componentes usan useSyncExternalStore. AppearanceSync lo hidrata en toda la app, NoteFallGrid lee la densidad, AgentDock la posición/oculta, ui-sounds los sonidos y el inglés sigue desactivado. |
| `frontend/src/lib/appearance-store.test.ts` | Tests de apariencia (U-009.6): normalización, localStorage, atributos data-*, script de arranque, guardado/restablecimiento y reset de la burbuja. | Sin DOM real; documentos y almacenes falsos inyectados. |
| `frontend/src/lib/preferences-store.ts` | Estado puro de preferencias híbridas (U-009.3): práctica y perfil musical de GET /me, apariencia desde localStorage, estados de carga/guardado/error y mezcla de cambios para debounce. | Sin React; use-preferences lo consume con useSyncExternalStore. La apariencia vive en appearance-store y se refleja aquí. |
| `frontend/src/lib/preferences-store.test.ts` | Tests del estado de preferencias híbridas (U-009.3): carga de GET /me, aplicación de PUT, apariencia local, debounce y reset. | Sin DOM ni React. |
| `frontend/src/lib/use-preferences.ts` | Hook cliente de preferencias híbridas (U-009.3): carga GET /me, guarda PUT /me/preferences con debounce y flush al desmontar, mezcla la apariencia local y escucha cambios de sesión. | Usa useSyncExternalStore sobre preferences-store y appearance-store; la caché de auth-session evita otra lectura. |
| `frontend/src/lib/admin-access.ts` | Decisión pura del guard admin (U-009.3): solo el rol admin confirmado por el backend puede ver el bloque de administración. | Sin DOM; la consumen use-admin-access, SettingsSidebar y SettingsAdminGate. |
| `frontend/src/lib/admin-access.test.ts` | Tests del guard admin (U-009.3): reconoce solo role admin, deniega anónimos/cuentas normales y permite admin. | Puro y sin DOM. |
| `frontend/src/lib/use-admin-access.ts` | Hook cliente del guard admin (U-009.3): expone checking/allowed/denied leyendo la sesión cacheada y suscribiéndose a cambios. | Comparte la lectura con el sidebar y SettingsAdminGate. |
| `frontend/src/lib/ui-sounds.ts` | Sonidos breves de interfaz (clic y aviso) con Web Audio, activos solo si la preferencia local ui_sounds está encendida. | U-009.6; sin assets ni DOM obligatorio, no-op silencioso si está apagado o no hay AudioContext. |
| `frontend/src/lib/ui-sounds.test.ts` | Tests de los sonidos de interfaz (U-009.6): apagado por defecto, tono corto al activar y tolerancia sin AudioContext. | AudioContext falso inyectado; sin DOM real. |
| `frontend/src/lib/api-client.ts` | Cliente HTTP tipado hacia FastAPI con tipos de los contratos Pydantic (PieceResponse con source y deduplicated; PieceNotesResponse con la rejilla PieceMeasures y los opcionales tracks/chords y PlayableNote.hand de B-009.3; PieceCatalogItem para la lista del catálogo) y errores ApiError con código estable. Expone previewPiece (POST /pieces/preview, efímero), getPieceList (GET /pieces?source=corpus\|upload), getPieceNotes (con opciones withHands/withChords) y uploadPiece (conservado sin uso, ahora con id_token opcional de Google para owner_id); desde B-012.1 añade createSession (POST /sessions) y getSessionState (GET /sessions/{id}/state) con los tipos SessionResponse/SessionState, los estados idle/playing/paused y el control student/agent; y desde B-012.8 añade sendAgentMessage (POST /agent/chat) con los tipos AgentChatRequest/AgentChatResponse, AgentClientAction y AgentToolCall; desde B-012.6 añade runAgentStep (POST /sessions/{id}/agent-step) con el tipo AgentStepResponse (action, status, provider, reason y used_fallback); desde U-005 añade registerAuthSession (POST /auth/session) con AuthUser/AuthSessionResponse y los códigos auth_*, y loginWithPassword (POST /auth/login) para el login simple con contraseña (AuthLoginResponse con access_token); desde B-033.3 añade getPracticeReport (GET /sessions/{id}/practice-report, con PracticeReport y sus bloques) y desde B-033.4 los tipos del resumen determinista (PracticeSummary y sus subobjetos) y la bandera ephemeral del turno de chat que no graba historial. B-033.8: finishSession (POST /sessions/{id}/finish, estado terminal finished) y startSessionRun (POST /sessions/{id}/runs); SessionStatus acepta finished. U-009.4 añade getMusicProfile/updateMusicProfile/changePassword y U-009.5 getPracticePreferences/updatePracticePreferences. U-009.3 añade getMe, updateMe, updatePreferences, UserRole, MeProfile/MePreferences/PreferencesUpdate, AuthUser.role/level y los códigos auth_forbidden/profile_update_empty/preferences_update_empty. | Único punto de llamadas REST desde componentes; usado por B-004 y reutilizado por B-012. La subida persistente se conserva a propósito, aunque hoy la interfaz use previewPiece. Los campos de B-009.3 son opcionales en los tipos y no los pide ningún componente todavía: el uso visible (manos, acordes) es de B-012. Los códigos session_not_found, invalid_event_payload y ws_error se reconocen como errores estables, al igual que invalid_chat_payload, unknown_tool y tool_failed del chat; los auth_* de identidad llegan con U-005. Desde M-001.3 obtiene el Bearer del registro auth-token (fachada auth-session) y ante un 401 auth_invalid_token/header/missing en una llamada autenticada (no en endpoints /auth/) notifica la invalidación de la sesión. |
| `frontend/src/lib/agent-chat.ts` | Lógica del chat del agente (B-012.8 bloque C): runChatTurn, un turno completo (envía el mensaje, ejecuta la orden devuelta en client_action y devuelve respuesta, chat_id y error por separado) con send/executeAction inyectados; y la presentación de la burbuja: chatFontSize (tamaño de letra dinámico: corto en grande, mediano en normal, largo en pequeño), typingStep (cuántos caracteres revelar por paso para que la escritura dure lo mismo sea corta o larga la respuesta, con tope CHAT_TYPING_MAX_MS ~2.6 s), typedSlice e isTyping (revelado progresivo para el efecto de escritura). | Puro y testeable sin DOM; lo consume MentorChat. La respuesta se muestra completa: la altura la fija el CSS (burbuja fija con overflow-y auto) y el desbordamiento hace scroll, así que no hay tope de caracteres ni recorte con puntos suspensivos. typingStep revela carácter a carácter lo corto y en bloques lo largo, para que una respuesta de ~1400 caracteres no tarde ~25 s en revelarse. En runChatTurn un fallo de la orden no borra la respuesta: la respuesta ya es buena y el fallo se cuenta aparte; solo si el envío falla no hay turno nuevo y se devuelve CHAT_FALLBACK_REPLY. |
| `frontend/src/lib/api-client.test.ts` | Tests del cliente HTTP con fetch simulado: éxito, error 400 del backend, caída del servicio, rejilla de compases en la respuesta de notas, los parámetros opcionales with_hands/with_chords de B-009.3 (con ellos y sin ellos), las sesiones de B-012.1 (createSession con el piece_id en el cuerpo y piece_not_found; getSessionState y session_not_found), el chat de B-012.8 (sendAgentMessage enviando mensaje, chat_id y contexto, devolviendo client_action entero, sin chat_id cuando no hay conversación previa y con network_error si el servicio cae) y el paso del agente de B-012.6 (runAgentStep enviando el POST al endpoint de la sesión, devolviendo la propuesta completa y network_error si el servicio cae). | Criterio de B-004.3, B-012.1 y B-012.6; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/playback-schedule.ts` | Matemática pura de reproducción (B-006.2): schedule ordenado con factor de tempo, ventana de eventos, pitch a Hz, recortes y tempoFactorFor, que convierte el BPM que pide el usuario en el factor multiplicativo (B-006.5). | Sin DOM ni AudioContext; testeable con números, la ejecuta el motor de transporte. El factor es una razón sobre el tempo base, así que el cambio de velocidad es relativo y respeta los cambios de tempo internos de la pieza. |
| `frontend/src/lib/playback-engine.ts` | Motor de transporte sin framework (play/pausa/stop/seek) con reloj y voz inyectados; con audible (B-012.7) la cascada sigue midiendo la pieza entera pero el audio sale solo de una parte (la mano de la IA). En modo espera el gate congela cuando la posición LLEGA a su tiempo (no en horizonte), el audio no se programa más allá del gate y las notas de su instante suenan al reanudar (B-032.5/B-032.8). El snapshot expone desde B-033.2 también `upcomingGate` — el primer gate sin tocar a la posición en curso, incluso con los gates apagados — para que el robot de depuración pueda conducirse en flujo (sin espera, no hay currentGate). Ajuste 2026-11-07: markGatePlayed(time_s) marca como tocado el gate satisfecho por anticipación y el transporte lo cruza sonando, sin congelar. Segundo ajuste del día (petición del usuario): margen al empezar SIEMPRE — el preroll ya no depende de los gates: play() desde el 0 cuenta atrás (objetivo = valor explícito de setPreroll o un compás/2 s por defecto, menos la demora que la pieza ya trae en su silencio inicial) así el Stop→play y el relanzamiento del robot también muestran las barras cayendo; reanudar de mitad de pieza no cuenta atrás. | B-006.2/B-012.7/B-032.5/B-032.8/B-033.2/B-037.4; testeable con tiempo falso. usePlayback lo viste con React+WebAudio. La reprogramación tras silence() parte de scheduledUpto, que nace antes del t=0 para que la primera nota entre en la ventana de eventos (from, upto]. B-038: el arranque es estándar en los tres casos (desde el inicio con RECORTE del silencio propio — s0 = max(0, primeraNota − START_LEAD); desde un seek parado con lead de aire; reanudar tras pausa sin cuenta atrás POR DEFECTO — play(true) la pide), con prerollStartPos_s como posición de aterrizaje de la cuenta (display de s0−preroll a s0). B-037.4 (bug del usuario, 2026-12-07): en el arranque SEEKADO —y en la reanudación de pausa con cuenta (play(true)) a posición > 0— el display NO retrocede durante la cuenta (viajar de T−lead a T mostraba caer en silencio las barras del tramo saltado): se queda congelado en el punto y la música arranca ahí sin salto; la cuenta desde el PRINCIPIO conserva su viaje. setPreroll(null) retira el override y devuelve el estándar (la política por sesión vive en usePlayback: el aire y el contador 3-2-1 son exclusivos de la práctica con sesión). |
| `frontend/src/lib/usePlayback.ts` | Hook React del transporte (B-006.2): snapshot, notas, rejilla de compases (measures), acciones, audición y getPosition; load acepta `audible` para el acompañamiento (B-012.7). B-033.5: al montar el motor publica el tap del limitador para la grabación rec del modo depuración. B-037.4: el aire de arranque (preroll) es EXCLUSIVO de la práctica con sesión abierta — en escucha libre el play suena de inmediato. | B-006.2/B-007.5/B-012.7/B-037.4; la lógica testeable vive en playback-engine.ts, aquí solo el cableado: cadena master → limitador → destino y el sampler de muestras con su voz de reserva. `audible` deja el audio en la mano de la IA sin borrar la pieza de la cascada (B-012.7). La política de preroll se aplica al crear el motor y al entrar/salir de sesión (setPreroll(null) devuelve el estándar B-038; setPreroll(0) en escucha libre), sin carreras porque se lee la sesión a la hora de aplicar. B-037.4: en sesión, el play desde pausa pide play(true) — vuelve de pausa o detención SIEMPRE con aire y cuenta (el contador 3-2-1 congelado a posición > 0, viajero desde el inicio). |
| `frontend/src/lib/synth.ts` | Voz aditiva de reserva (senos con inarmonicidad y envolvente percusiva) compartida por transporte y audición. B-033 ajuste (2026-11-07): `silence(options)` acepta `keepAudition` — no corta las notas sostenidas del alumno — para que el congelado del gate no mate la tecla que él pulsó antes de la línea (antes se quedaba en corte completo). | B-007.5; suena mientras no hay muestra decodificada y si una falla. Polifonía limitada a 24 voces robando la más vieja. |
| `frontend/src/lib/pc-keyboard.ts` | Mapa tecla del PC → pitch MIDI (por e.code, independiente del layout). | B-007.2; puro y testeable. Distribución estilo GarageBand "Musical Typing": blancas en la fila del home (A S D F G H J K L ;), negras arriba (W E T Y U O P), Z/X y flechas cambian de octava. |
| `frontend/src/lib/pc-keyboard.test.ts` | Tests del mapa tecla del PC → pitch (independencia de layout y octavas). | Criterio de B-007.2; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/useComputerKeyboard.ts` | Adaptador del teclado del PC al puerto de entrada (B-032.2): mapa clásico de una ventana o distribución partida de dos manos ajustada a la pieza, con octava móvil y etiquetas para pintar el piano. | B-007.2/B-032.2; captura keydown/keyup por `e.code`, ignora repeticiones y focos de escritura, y solo emite notas: el audio y el envío a la sesión salen del mismo evento en note-input. La distribución partida usa `[` y `]` para mover sus dos ventanas; el mapa clásico sigue con Z/X y flechas. |
| `frontend/src/lib/key-states.ts` | Ids de teclas sonando y esperada desde schedule y posición; exporta HORIZON_S (2 s) como horizonte compartido. | B-007.2; puro y testeable, sin DOM. La cascada usa el mismo horizonte para que la nota llegue justo cuando la tecla se enciende. D-002.4 retiró del teclado el pintado de las esperadas, pero expectedKeyIds sigue aquí documentado y testeado por si una pista del agente lo vuelve a necesitar. |
| `frontend/src/lib/key-states.test.ts` | Tests de sonando/esperada con schedule falso. | Criterio de B-007.2; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/key-shadow.ts` | Dirección e intensidad de la sombra interna de la tecla pulsada. | D-002.4; puro y testeable, sin DOM ni SVG: el componente solo pinta lo que este módulo decide, así la matemática se puede probar aparte. |
| `frontend/src/lib/key-shadow.test.ts` | Tests de la sombra interna direccional de la tecla pulsada. | Criterio de D-002.4; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/hand-color.ts` | Color de relleno de las barras de la cascada según la mano, con un color propio para la mano que toca la IA durante el acompañamiento (B-012.7) y la atenuación de la mano que no se practica (B-032.4). | D-002.1/B-012.7/B-032.4; puro y sin DOM. Los tokens viven en globals.css para que la línea .final__line y las barras compartan la misma fuente de verdad; isAgentNote decide qué notas tiñe el acompañamiento y handOpacity atenúa (sin borrar) la mano que no se practica. |
| `frontend/src/lib/hand-color.test.ts` | Tests del color de mano de la cascada, del color propio de la mano que toca la IA en el acompañamiento (B-012.7) y de la atenuación de la mano que no se practica (B-032.4). | D-002.1/B-012.7/B-032.4; verifica el mapeo mano → token, isAgentNote, que no se cuele ningún hexadecimal fuera de globals.css y la opacidad de la mano atenuada (y que la mano de la IA no se atenúe). |
| `frontend/src/lib/falling-notes.ts` | Notas de la cascada visibles en la ventana de caída y su progreso 0 a 1, derivado de la posición del transporte. | B-007.3; puro y sin DOM: sin reloj propio, así que pausar congela y el factor de tempo escala la caída. |
| `frontend/src/lib/falling-notes.test.ts` | Tests de la cascada con reloj falso: llega al teclado justo cuando suena, ventana exacta, pausa que no mueve y escala por tempo. | Criterio de B-007.3; se ejecutan con npm run test (Vitest). |
| `frontend/src/lib/key-geometry.ts` | Geometría horizontal del teclado: centro y ancho de cada tecla como fracción del contenedor, del asset uniforme (blanca cada 40 u). | B-007.3; usado por NoteFallGrid para alinear líneas y bloques con las teclas; SvgKeyboard deja 8 u de margen al recortar el viewBox. |
| `frontend/src/lib/key-geometry.test.ts` | Tests de la geometría contra el asset real: centros de las 88 teclas, anchos, inset y recuento de blancas. | Criterio de B-007.3; si cambia el SVG de diseño, el barrido falla y avisa. |
| `frontend/src/lib/playback-schedule.test.ts` | Tests de la matemática de reproducción: escala por factor, orden estable, ventana, pitch, recortes y tempoFactorFor (BPM pedido → factor, rango 0.5–2.0, sin base válida → tiempo real). | Criterio de B-006.2; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/playback-engine.test.ts` | Tests del motor con reloj falso y voz que graba: programación, pausa, seek, fin, tempo, audible del acompañamiento (B-012.7), preroll y congelado del gate (B-032.5) y el rebote visual del gate (B-032.8): sobresalto, rebobinado, hold, hit temprano que desvanece y tecla errónea que pega a la línea. | Criterio de B-006.2/B-012.7/B-032.5/B-032.8; verifica play/pausa/stop/seek/tempo y el rebote sin audio real. |
| `frontend/src/lib/measures.ts` | Compás actual a partir de la rejilla y la posición del transporte. | B-008.3; puro y sin DOM. La posición va escalada por el factor de tempo, así que se compara contra los inicios originales multiplicando por el factor: el mismo criterio que buildSchedule y la cascada de notas. |
| `frontend/src/lib/measures.test.ts` | Tests del compás actual con reloj falso: borde de compás, pausa que no avanza, factor de tempo, recorte en extremos y formato con indicador vacío. | Criterio de B-008.3; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/library.ts` | Adapta el catálogo de la API al modelo de la Library (Song con título, compositor, iniciales, portada, dificultad, BPM, duración formateada y en segundos) y resuelve la vista de forma pura: toSong(s), initialsFromTitle, formatDuration, paginate, matchesFilters (búsqueda, estado, dificultad, duración y tempo), sortSongs (título, compositor, dificultad, duración y tempo en los dos sentidos) y toggleSort (el clic de una cabecera). | B-027.3/B-027.4; lógica pura y testeable, los componentes solo pintan y la barra solo cambia LibraryFilters/SortState. bestScore, status, timing y notes quedan a null hasta que existan evaluaciones (B-012/B-014). |
| `frontend/src/lib/library.test.ts` | Tests de la lógica pura de la Library: adaptación del catálogo (iniciales, duración formateada, dificultad traducida, portada, valores por defecto), paginación, matchesFilters (búsqueda y tramos de estado, dificultad, duración y tempo) y sortSongs/toggleSort (los dos sentidos de cada campo, huecos al final y clic de cabecera). | Criterio de B-027.3/B-027.4; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/agent-chat.test.ts` | Tests del chat del agente: runChatTurn (envío con chat_id y contexto de la página, respuesta y chat_id para el siguiente turno, ejecución de la orden de client_action, orden ausente que no llama a la ejecución, fallo de red con CHAT_FALLBACK_REPLY y error aparte, fallo sin mensaje legible y orden que falla conservando la respuesta) y la presentación de la burbuja: chatFontSize (tamaño dinámico por longitud), typingStep (carácter a carácter en corto, en bloques en largo, nunca 0 ni más que el propio largo, y duración total bajo el tope), typedSlice (revelado progresivo, índices negativos y fuera de rango) e isTyping. | Criterio de B-012.8 bloque C; se ejecutan con `npm run test` (Vitest). Cubre envío, respuesta, acción ejecutada y error de red del chat, con send/executeAction sustituidos por fakes. |
| `frontend/src/lib/agent-hint.ts` | Traducción de la propuesta del agente a un mensaje para el alumno: AGENT_ACTION_LABELS con la etiqueta en español de cada acción de la lista blanca (incluidas offer_demo, offer_dismiss y repeat_demo de B-032.7) y hintMessage, que une la etiqueta con el motivo y omite la procedencia (provider/used_fallback); incluye providerLabel, la etiqueta de quién propuso (Groq, Gemini, reglas…) que solo se usa en la línea de diagnóstico del estado de sesión fuera de producción. | B-012.6; acompaña al chip «Pedir pista al agente» del chat. La procedencia es diagnóstico del desarrollador, no contenido del estudiante: no se enseña en la burbuja, solo en SessionStatus y fuera de producción. |
| `frontend/src/lib/agent-hint.test.ts` | Tests del mensaje de pista (etiqueta en español para toda la lista blanca, acción cruda si aparece una nueva fuera del mapa, motivo vacío que deja solo la etiqueta y ausencia de la procedencia en el texto) y de providerLabel (Groq, Gemini, reglas, simulado y el sufijo «→ reglas deterministas» del fallback). | Criterio de B-012.6; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/chat-espera.ts` | Frases musicales de espera del chat (B-036.2): la lista que la burbuja rota mientras el turno del agente está en vuelo y el selector puro fraseDeEspera, que reparte las frases en rondas (round-robin) cada INTERVALO_ESPERA_MS. | Puras y testeables sin DOM, al estilo de agent-hint.ts; las consume MentorChat. La rotación solo cambia el texto del mensaje de espera (sin re-render de la conversación) y se limpia al llegar la respuesta. Tono de la skill piano-mentor-chat-burbuja: mentor cercano, musical, sin prometer tiempos ni tecnicismos. Los reintentos del backend (B-036.1) alargan el turno unos segundos: estas frases visten esa espera. |
| `frontend/src/lib/feature-flags.ts` | Feature flags de la casa (B-023): MIDI_UPLOAD_ENABLED controla si la interfaz enseña las entradas de «Subir MIDI». Es un flag de BUILD (NEXT_PUBLIC_ENABLE_MIDI_UPLOAD inlined por Next en cliente y servidor): false en el despliegue público de la prueba, true (o ausente) en desarrollo. | La decisión de la issue unida B-023: subir MIDI queda fuera de la prueba pública porque no hay tiempo de probarla como es — la entrada se deshabilita/oculta SIN quitar la funcionalidad (código, tests y rutas del backend intactos). Cuando se pruebe la subida con calma, se quita el flag o se reenciende. La lógica vive en midiUploadEnabled (pura y testeable); la constante es la que consumen los componentes. |
| `frontend/src/lib/feature-flags.test.ts` | Tests del flag de subida de MIDI (B-023): la lógica pura midiUploadEnabled — enabled por defecto (valor ausente o "true"/"1"), disabled solo con "false" exacto — y el contrato de la constante de build. | Flag de BUILD: NEXT_PUBLIC_ENABLE_MIDI_UPLOAD viaja inline en el bundle, así que los tests no pueden retocarlo en caliente; lo que se fija es la función que lo interpreta y que la constante es booleana. |
| `frontend/src/lib/swiper-decor.ts` | Cargador de Swiper para el carrusel del panel (B-023) en web: import dinámico de ESM — CDN primero (jsDelivr, fuera del bundle de Vercel) con respaldo /vendor/swiper/swiper-bundle.esm.mjs si la CDN falla; el CSS viaja por <link> en el mismo orden. El bundle completo exporta Swiper con TODOS los módulos registrados (coverflow, autoplay). | M-001.4; comparte la mecánica con swiper-decor-core.ts y en el build Android se resuelve swiper-decor.android.ts (solo vendor local, sin CDN). Los comentarios webpackIgnore/turbopackIgnore son obligatorios para que Next no resuelva las URLs externas en build. El cargador es idempotente (una promesa única). Único consumidor: MentorDecor, que solo se monta sin sesión con la subida apagada — en sesiones nunca se carga. |
| `frontend/src/lib/swiper-decor.test.ts` | Tests del cargador de Swiper (B-023): las dos fuentes (CDN jsDelivr /+esm y respaldo local) y el CSS en el mismo orden, y el reset de la promesa única. | El cargador solo corre en el navegador (no se ejecuta en la suite): se fijan las constantes y el reset de la promesa única. |
| `frontend/src/lib/swiper-decor-core.ts` | Núcleo común del cargador de Swiper: importa un ESM en runtime y su CSS en el orden de fuentes recibido, con promesa única y reset. | M-001.4; lo usan swiper-decor.ts (web) y swiper-decor.android.ts (Android). |
| `frontend/src/lib/swiper-decor.android.ts` | Cargador de Swiper del build Android (M-001.4): SOLO el bundle y el CSS empaquetados en /vendor/swiper, sin CDN ni peticiones externas. | next.config.ts resuelve ./swiper-decor a este fichero en APP_TARGET=android; el build falla si aparece cdn.jsdelivr.net en el export. |
| `frontend/src/lib/swiper-decor.android.test.ts` | Tests del cargador de Swiper de Android: solo vendor local, sin constantes de CDN y reset seguro. | M-001.4; se ejecuta con npm test. |
| `frontend/src/lib/chat-espera.test.ts` | Tests de las frases musicales de espera del chat (B-036.2): lista variada y no vacía, rotación en rondas que no repite frase hasta cerrar el ciclo, normalización de índices negativos y absurdos, y el intervalo de rotación fijo. | Puras sin DOM (criterio de la lib): MentorChat las consume con un intervalo que avanza el índice cada INTERVALO_ESPERA_MS y lo limpia al llegar la respuesta. |
| `frontend/src/lib/session-interpretation.ts` | Interpretación del mentor para el modo maximizado del chat (B-033.4): buildInterpretation, función pura que traduce el resumen determinista del informe de práctica (PracticeSummary de B-033.3) a los bloques fijos que el alumno lee («Lo que salió bien», «A mejorar», «Lo que hice yo», «Recomendaciones»), más el prompt y el contexto del turno efímero del chat con el que el LLM redacta su versión amable. Revisión del 2026-11-09 (petición del usuario): la apertura se conecta en una frase (práctica + notas + acierto en % + valoración), se habla de notas/teclas en vez de «entradas», y el prompt pide redacción larga en TEXTO PLANO (nada de ** ni listas) con algún emoji de conversación. Revisión B-033.8 (diagnóstico de integridad): los bloques ya no llaman «notas» a las señales — la apertura habla de «paradas de espera resueltas» y las métricas dicen «Paradas del modo espera» (signals cuenta paradas, no notas totales ni compases); el prompt del turno efímero aclara el vocabulario para el LLM (paradas ≠ notas totales; received_ratio compara notas MIDI contra unidades de partitura, > 1 es normal; hit_ratio no es puntería temporal) y exige usar solo los agregados por compás. | B-033.4; la lógica de las frases vive en src/lib, no en el componente. Es además el fallback determinista de la casa: si el LLM no está (Mock en la cadena) o su turno falla, lo que se muestra son estos bloques tal cual, sin error visible. La voz es la de la skill piano-mentor-chat-burbuja: mentor en primera persona, alumno en segunda, sin códigos ni siglas (los outcomes se traducen: teclas equivocadas, notas que llegaron tarde; el gate del fallo dominante no se imprime — diagnóstico, no contenido del alumno). |
| `frontend/src/lib/session-interpretation.test.ts` | Tests de la interpretación del mentor (B-033.4): buildInterpretation con práctica real (frases de los cuatro bloques, detalles por compás, intervenciones con sus motivos y recomendaciones coherentes con lo que ocurrió), práctica perfecta (sin bloque «A mejorar»), sesión sin señales (forma vacía) y determinismo estricto. | Todo sale de la lib pura `session-interpretation.ts` sin tocar la red ni el informe: el resumen llega como el objeto `PracticeSummary` que sirve B-033.3/B-033.4. La voz debe seguir la skill del chat: primera persona del mentor, segunda del alumno, sin códigos ni siglas en las frases (nada de `gate_` ni `wrong` crudo). |
| `frontend/src/lib/library-preview.ts` | Lógica pura del play por fila de la Library: previewStep(loadedId, songId, status) decide start, pause o resume comparando la pieza cargada con la pulsada. | B-027.3; sin pieza, otra pieza o una terminada arrancan desde el principio; la misma pieza pausada se reanuda. |
| `frontend/src/lib/library-preview.test.ts` | Tests de la decisión del preview: sin pieza, otra pieza, pausar la que suena, reanudar la pausada y reiniciar la terminada. | Criterio de B-027.3; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/piece-store.ts` | Almacén en memoria de la pieza que debe sonar en el piano: PianoPiece = subida a mano (partitura completa) o pieza del catálogo (id, título y portada, cuyas notas pide el piano al backend), con autoPlay opcional. Expone publishPianoPiece, getPianoPiece y subscribePianoPiece. B-037.5: la elección de catálogo se persiste en ?piece=<id> (replaceState, sin navegación) y se restaura en el arranque; pieceRequestFromUrl lee además play=1 (el Reproducir de la Library) y la publicación lo consume de la URL (petición de una sola vez). | B-027.3; mismo patrón que visible-range-store (useSyncExternalStore). El subidor y la Library publican, PlaybackArea se suscribe. Al recargar se pierde y vuelve la demo, porque nada se persiste. |
| `frontend/src/lib/piece-store.test.ts` | Tests del almacén: arranque sin pieza, notificación al publicar subida o catálogo, vuelta a la demo con null, silencio si la pieza es la vigente y baja de suscriptores. | Criterio de B-027.3; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/agent-demo.test.ts` | Tests de la demostración: control efectivo (demostrar bloquea y return_control desbloquea aunque el estado diga lo contrario), ventana, parámetros ausentes y etiqueta; y de demoSubScore (recorte de notas y rejilla, desplazado al 0, ventana invertida, índices acotados, sin rejilla y sin notas). | Criterio de B-012.5 (front muestra IA demostrando, bloquea input y hace sonar la ventana); se ejecutan con `npm run test` (Vitest) sin DOM. El canal de reproducción se prueba en agent-playback.test.ts. |
| `frontend/src/lib/agent-accompany.ts` | Lógica pura del acompañamiento del agente (B-012.7): plan a partir del sobre agent_action (mano, sección y notas), mano del estudiante, etiqueta del indicador, umbral de latencia y degradación a demostración con parámetros válidos. | Sin DOM ni React; PracticeBridge decide con él si acompañar o degradar, SessionStatus pinta la etiqueta y PlaybackArea recibe el plan por el canal de agent-playback. El backend manda los tiempos relativos al inicio de la sección; aquí se pasan a absolutos para el transporte. |
| `frontend/src/lib/agent-accompany.test.ts` | Tests del acompañamiento en el front (B-012.7): plan desde el sobre (mano, sección y notas absolutas), mano del estudiante, umbral de latencia, degradación a demostración y etiqueta del indicador. | Criterio de B-012.7 (la IA toca una mano sin bloquear al estudiante y el acompañamiento se degrada si el canal es lento); Vitest sin DOM. |
| `frontend/src/lib/agent-demo.ts` | Lógica pura de la demostración del agente (B-012.5): control efectivo del piano (el sobre agent_action manda sobre el estado cacheado en ambos sentidos), ventana demostrada (compases y tempo), etiqueta del indicador y de las intervenciones de strikes incluida la oferta del mentor (B-032.7); y demoSubScore, que recorta la ventana de compases de la partitura (notas y rejilla desplazadas al 0) para que suene en el transporte. | Sin DOM ni React; el bloqueo y el indicador los consumen PracticeBridge y SessionStatus, y el recorte lo consume PlaybackArea (único dueño del reloj). El canal que lleva la orden al transporte vive en agent-playback (B-012.5/B-012.7). El backend cambia el control sin re-empujar state, así que el estado del cliente puede estar desfasado y el sobre manda. Sin rejilla no hay mapa compase→segundo: se devuelve la pieza entera. |
| `frontend/src/lib/agent-playback.ts` | Canal de reproducción del agente (B-012.5/B-012.7): órdenes de demostración, de acompañamiento y de parada, con contador monotónico. Desde B-032.6 el `stop` lleva dónde reanuda la práctica (compás demostrado) y el tempo vigente para no perder un slow_down al recargar. | Es un evento, no un estado: solo lo escucha PlaybackArea, único dueño del reloj del transporte. PracticeBridge publica lo que llega por WebSocket y agent-demo/agent-accompany solo calculan; así el WS nunca toca el motor. |
| `frontend/src/lib/agent-playback.test.ts` | Tests del canal de reproducción del agente (B-012.5/B-012.7): entrega con contador creciente, baja de suscriptores, publicación sin nadie escuchando y órdenes de acompañamiento. | PlaybackArea es el único suscriptor real; aquí se comprueba el contrato del canal sin DOM. |
| `frontend/src/lib/agent-offer.ts` | Lógica pura de la oferta de demostración (B-032.7/ADR 0008): la oferta pendiente del sobre agent_action (isPendingOffer), el compás ofertado (offerMeasure), la pregunta determinista del mentor (offerMessage), la ventana que se ejecutaría al aceptar (offerDemoWindow), la etiqueta del mini cuadro (offerLabel) y la frase fija del «Otra vez» (repeatOfferMessage). | Puro y sin DOM; MentorChat decide qué se muestra en la burbuja y SessionStatus usa solo la etiqueta. La propuesta ya decidió el backend (la oferta llega por el WS con los parámetros guardados); aquí solo se traduce y se lee. |
| `frontend/src/lib/agent-offer.test.ts` | Tests de la oferta de demostración (B-032.7): la oferta pendiente del sobre, la pregunta determinista por compás/rango/pieza, la ventana reutilizada sin recalcular, la etiqueta del mini cuadro y la frase fija del «Otra vez». | Módulo puro sin DOM; la misma señal produce siempre la misma frase (feed determinista, B-032.10). |
| `frontend/src/lib/chat-feed.ts` | Feed informativo del chat (B-032.10): inform con la semántica de burbuja que pide el usuario — inform(texto) limpia y muestra solo ese mensaje; inform(texto, capacidad) apila hasta esa cantidad FIFO (tope MAX_FEED_LINES=3) — con anti-duplicados consecutivos, getChatFeedSnapshot/subscribeChatFeed para useSyncExternalStore, clearChatFeed y los textos fijos del aula (practiceOpeningText, playingText, pausedText, stoppedText, sessionClosedText, modeText). | Puro y sin DOM; es la otra voz del chat (feed, no conversación): no entra en el historial del LLM, no borra respuestas y no activa el tecleo. Emisores solo de la acción del usuario: SongDetailPanel (práctica abierta), PlayerBar (reproducir/pausar/parar, dentro o fuera de sesión), ModeSelector vía usePracticeModeChange (cambio de modo) y PracticeBridge (cierre de sesión, que limpia la pila); el backend nunca envía texto para el feed. Misma señal → misma frase. |
| `frontend/src/lib/chat-feed.test.ts` | Tests del feed informativo (B-032.10): limpiar y mostrar solo el mensaje sin capacidad, apilado FIFO hasta el tope, acotado a MAX_FEED_LINES, recorte al bajar la capacidad, duplicado consecutivo sin repetir ni avisar, la baja, ref estable de la fotografía, clearChatFeed y textos deterministas por modo/mano. | Módulo puro sin DOM; la misma señal produce siempre la misma frase y la pila corta evita que la burbuja se vuelva un log de sistema (skill piano-mentor-chat-burbuja, principios 4 y 5). |
| `frontend/src/lib/chat-prompt.ts` | Mensaje de espera de la burbuja del mentor (chatPrompt, U-008.3): con un usuario activo saluda por su nombre en lugar del mensaje de bienvenida genérico (personalWelcome) y, sin usuario, cae al placeholder de la prop. | Puro y sin DOM; MentorChat lo compone al pintar la burbuja. Los dos mensajes son fijos y deterministas (feed informativo, no los compone el LLM); la conversación real manda: esto solo se ve mientras `reply` es null. La bienvenida ya no se guarda en el estado de `reply`: es derivada en el render y no compite con las respuestas. |
| `frontend/src/lib/chat-prompt.test.ts` | Tests del mensaje de espera de la burbuja: con usuario activo saluda por su nombre, misma señal misma frase y, sin usuario, cae al genérico de la prop. | Módulo puro sin DOM; los dos mensajes son fijos (feed determinista, no los compone el LLM). |
| `frontend/src/lib/spotlight-targets.ts` | Catalogo cerrado de destinos senalizables (data-mentor-target): logo y partitura; isSpotlightTargetName descarta lo que no esta en la lista y resolveSpotlightTarget devuelve el elemento o null. | Misma regla que el enum de acciones del agente (ADR-0004): el LLM elige un nombre, nunca un selector CSS. Espejo del POINT_AT_TARGETS del backend. La partitura apunta a lo que la representa en cada estado: el icono flotante si esta plegada, la franja desplegada si no (siempre hay exactamente un elemento con el atributo). |
| `frontend/src/lib/spotlight-targets.test.ts` | Tests del catalogo de destinos: lista cerrada (logo y partitura, espejo del backend), validacion de nombres inventados y resolucion del elemento marcado (incluido el caso sin DOM). | Puro; sin DOM real. |
| `frontend/src/lib/spotlight-placement.ts` | Geometría pura del bocadillo: preferencia top→bottom→right→left, clamp al viewport (padding), offset del triángulo acotado, lado center sin flecha y null si el elemento no es medible o está fuera de vista. | Sin DOM ni React; la consume use-spotlight-anchor. El clamp es la garantía de que el box nunca sale de la pantalla. |
| `frontend/src/lib/spotlight-placement.test.ts` | Tests de la geometría del bocadillo: lados preferidos y alternativos, clamp en los cuatro bordes, triángulo acotado y casos sin medida. | Puro con rectángulos simulados. |
| `frontend/src/lib/spotlight-store.ts` | Estado del bocadillo: pointAt abre o reemplaza con el mensaje congelado, updateSpotlightText cambia solo el texto, dismissSpotlight cierra; ids monotónicos y reglas de cierre por defecto (doble clic fuera, clic sobre el foco). | En memoria y sin persistencia, como chat-feed/session-store. Es la tercera vista del mensaje del mentor (skill piano-mentor-chat-burbuja): el bocadillo NO sigue a la conversación; congela lo que leyó al abrirse. |
| `frontend/src/lib/spotlight-store.test.ts` | Tests del store del bocadillo: apertura y reemplazo, congelado frente a mensajes posteriores, update sin reabrir, cierre idempotente y reset. | Puro; el congelado es el criterio central. |
| `frontend/src/lib/spotlight-dismiss.ts` | Reglas puras de cierre del bocadillo: shouldDismissOnPointer (doble clic fuera, clic simple sobre el foco, clic fuera) y shouldDismissOnTargetEvent para eventos del propio foco (p. ej. una nota). | Extensible por evento sin tocar el componente; el botón «Cerrar» y Escape viven en el componente. |
| `frontend/src/lib/spotlight-dismiss.test.ts` | Tests de las reglas de cierre por puntero y por evento del foco (incluidas las combinaciones por defecto). | Puro. |
| `frontend/src/lib/use-spotlight-anchor.ts` | Hook de anclaje vivo: mide el elemento señalado con el scroll capturado y rAF, reacciona con ResizeObserver y visualViewport y marca lost si el target desaparece o sale de vista. | Sin estado global: el hook solo devuelve la medición; el store conserva el mensaje. Cierra el bocadillo si el elemento deja de existir en la ruta. |
| `frontend/src/lib/offer-choice.ts` | Canal de la respuesta del alumno a la oferta del mentor (B-032.7): publishOfferChoice (aceptar, rechazar o repetir) con contador monotónico y subscribeOfferChoice. | Es un evento, no un estado: solo lo escucha PracticeBridge, único dueño del WebSocket. La burbuja del chat publica lo que el alumno pulsa y el puente lo traduce a los sobres WS; así el chat nunca toca el transporte ni el canal directamente. |
| `frontend/src/lib/session-store.ts` | Almacén de la sesión de práctica abierta en la portada, con `agentAction`: la última acción del agente por WebSocket (B-012.5/B-012.7), `latencyMs`: la latencia medida del canal (B-012.7), `practiceMode`/`studentHand`: el modo de práctica y la mano del alumno (B-032.4) y `lastStep`: la procedencia de la última pista pedida al agente (B-012.6), solo para diagnóstico. | La práctica es la portada con el id en la ruta (/{id}); PracticeBridge publica aquí el estado, las acciones, la latencia y el modo que llegan por WebSocket, el selector de modos lo escribe y el mini cuadro del panel del mentor se suscribe, igual que piece-store con la pieza. Vive solo en memoria: al salir de la ruta se limpia. `agentAction` decide el bloqueo del teclado y el indicador de la intervención; `latencyMs` se pinta como diagnóstico y `lastStep` lo escribe MentorChat al pedir la pista; updateSession avisa también cuando solo cambia uno de esos campos o el modo. |
| `frontend/src/lib/session-store.test.ts` | Tests del almacén de la sesión activa: publicar, suscribirse, limpiar y el aviso cuando solo cambia la acción del agente, la procedencia o el modo de práctica (B-032.4). | Criterio de la reposición de la práctica sobre la portada y de B-012.5/B-032.4; sin DOM: se prueba la decisión del almacén, no el pintado del mini cuadro. |
| `frontend/src/lib/agent-commands.ts` | Acciones que el agente manda al navegador: canal al transporte, ejecución de client_action y, desde B-032.7, las respuestas del alumno a la oferta del mentor conversadas con el chat. Incluye point_at (señalizar un elemento con el bocadillo del mentor), que valida el destino contra el catálogo cerrado y congela el texto del bocadillo. | B-012.8 bloque C; el backend solo devuelve la intención y valida contra la lista blanca, aquí se convierte en efectos reales con las dependencias inyectadas (piece-store, agent-commands, createSession, navegación, offer-choice, señales de la partitura), igual que piece-store: publicar/suscribirse, en memoria y sin persistencia. El LLM nunca toca el reloj de reproducción: solo elige el nombre de la función. En point_at, un destino fuera del catálogo se ignora en silencio y el texto es el de la orden o, si no viene, la respuesta del turno (lo mismo que lee el alumno en el chat). |
| `frontend/src/lib/agent-commands.test.ts` | Tests del canal de comandos del agente y del despacho de client_action, incluidas las respuestas a la oferta del mentor (B-032.7) y point_at (destino del catálogo, modo, texto congelado y destino inexistente). | Criterio de B-012.8 bloque C y B-032.7; el navegador ejecuta las órdenes y el backend no toca el reloj. Sin DOM: los efectos llegan inyectados y se comprueban como fakes. |
| `frontend/src/lib/websocket-client.ts` | Cliente WebSocket de la sesión de práctica (B-012.1/B-012.5/B-012.7/B-032.1/B-032.2/B-032.7): SessionSocket abre la conexión, envía note_on/note_off con el sobre {type, pitch, velocity, t_s} y la posición del transporte con {type: "position", t_s, measure}, avisa del estado de conexión, de los mensajes state/error y de las acciones del agente (sobre agent_action con demonstrate/return_control/accompany/offer_demo, su ventana, su mano y sus notas), manda la respuesta del alumno a la oferta (offer_accept/offer_dismiss/offer_repeat, sobres sin parámetros), mide la latencia del canal con ping/pong y reconecta con backoff exponencial (el contador solo se reinicia cuando llega un mensaje, no al abrir). Incluye las piezas puras sessionSocketUrl, reconnectDelay, roundSeconds, encodeNoteEvent, encodePosition y parseServerMessage. Desde B-032.5 añade sendPracticeEvent, el sobre {type: "practice", gate, measure, outcome, wait_ms, hand} del modo espera, y desde B-032.6 el sobre agent_action también trae el `reason` de las reglas de strikes. | Mismo sobre que el backend; se escribe sin DOM, así que el WebSocket y el reloj se inyectan en los tests. Un cierre pedido con close() no reconecta, y si el socket aún está en CONNECTING el cierre se aplaza a onopen para no disparar el aviso del navegador (B-032.1). La RTT medida decide si el acompañamiento se degrada a demostración (B-012.7). |
| `frontend/src/lib/websocket-client.test.ts` | Tests del cliente WebSocket con socket falso: composición de la URL (barra final, escapado y variable vacía), backoff exponencial con tope, redondeo del reloj, forma de note_on/note_off, normalización del sobre del servidor, estados de conexión, envío solo con el socket abierto, entrega de estado, errores y acciones del agente (B-012.5/B-012.7, incluido el acompañamiento con su mano y sus notas), medida de la latencia con ping/pong (B-012.7), reconexión con retardo creciente, reinicio del contador cuando la sesión vuelve a estar viva, ausencia de reconexión al cerrar a propósito y cierre aplazado de un socket en CONNECTING (B-032.1). | Criterio de B-012.1/B-012.5/B-012.7/B-032.1; se ejecutan con `npm run test` (Vitest) sin DOM. |
| `data/midi/.gitkeep` | Mantiene la carpeta de MIDI de demo en git. | Piezas de prueba con licencia compatible. |
| `data/midi/catalog.json` | Catálogo versionado con las 64 piezas: las 63 de terceros (título, compositor, opus, licencia, source_url, portada, dificultad y métricas; 40 de Mutopia y 23 de Pianovera en total) más p16, la pieza propia de práctica (CC0, sin fuente externa ni portada). La pieza por defecto de la portada la fija el front (DEMO_PIECE_ID en PlaybackArea; p01, el Minuet in G major, desde 2026-11-02), no el catálogo. | Metadatos cargados por B-003.3; su formato lo define B-027.2 y no lo toca el backend. Desde la política revisada de 2026-10 todo el corpus .mid sí se versiona (licencias redistribuibles con atribución) para que el despliegue en Render sirva la Library completa. |
| `data/uploads/.gitkeep` | Mantiene la carpeta de uploads locales en git. | MIDI subidos durante el desarrollo (privados). |
| `data/sessions/.gitkeep` | Mantiene la carpeta de sesiones locales en git. | Datos temporales o exportaciones de sesión. |
| `shared/schemas/action.schema.json` | Contrato JSON de acciones permitidas del agente. | Valida wait/give_hint/slow_down/demonstrate/accompany/return_control. |
| `docs/REVISION.md` | Regla general de revisión manual y visto bueno: checklist transversal para todo el proyecto, con explicación de cada bloque y plantilla de checklist específica por issue. | Se aplica junto a la sección «Revisión para el visto bueno» de la issue antes de marcarla Done o integrarla; cambios aquí van también a main. |
| `docs/GETTING_STARTED.md` | Guía reproducible de instalación, arranque y validación local. | Primer arranque del proyecto. |
| `docs/TROUBLESHOOTING.md` | Bitácora viva de problemas, diagnóstico y soluciones. | Consultar ante fallos conocidos. |
| `docs/DEMO_AGENT.md` | Guion de demo del chat del agente (B-012.8 bloque D): preparación, turno a turno con la client_action del backend y el efecto en el navegador, transcripciones reales con Groq y con el MockProvider, tabla de fallover y checklist de verificación manual. | Fuente de verdad de la demo del agente: qué escribir en el chat, qué debe pasar y qué mirar si algo falla. Las transcripciones son literales de ejecuciones reales, así que cualquier cambio de comportamiento del chat debe reflejarse aquí. |
| `docs/DEMO_VIDEO.md` | Guion y producción del vídeo demo (B-024.1): narración literal por capítulos, shot list, especificación de los diagramas D1–D4, tabla claim → evidencia, preflight y plan B por toma. | Fuente de verdad del vídeo: qué se dice, qué se ve y con qué evidencia. Los diagramas se especifican aquí y viven en DrawCMS; el tema de DrawCMS no es la identidad del proyecto, así que para el vídeo se recolorea el SVG exportado. La regla editorial es que si no se ve en pantalla, no se dice. |
| `docs/decisions/0001-monorepo.md` | ADR 0001: un monorepo para backend, frontend, contratos y documentación. | Explica por qué el backend se construye desde la raíz y por qué los contratos viven en shared/. |
| `docs/decisions/0002-deterministic-music-engine.md` | ADR 0002: el motor musical es determinista y el LLM queda fuera del bucle de notas. | Gobierna B-005, B-008, B-009 y B-012: evaluación, reglas y validación no dependen del proveedor LLM. |
| `docs/decisions/0003-web-first-interface.md` | ADR 0003: la interfaz principal es web (Next.js + Web Audio), no una app nativa. | Justifica el navegador, el teclado del ordenador como entrada mínima y Web MIDI como mejora posterior. |
| `docs/decisions/0004-structured-agent-actions.md` | ADR 0004: las acciones del agente son un enum cerrado, validadas en el backend. | Contrato compartido en shared/schemas/action.schema.json; ninguna acción del LLM se ejecuta sin validar. |
| `docs/decisions/0005-sqlite-vector-storage.md` | ADR 0005: persistencia con SQLite + sqlite-vec en el MVP, con migraciones SQL versionadas. | Explica WAL, busy_timeout, el worker único y por qué no hay Postgres todavía. |
| `docs/issues/B-001/B-001.md` | Resumen y aceptación de la Issue B-001 (estructura monorepo). | alcance de la issue principal; detalle en B-001.N.md. |
| `docs/issues/B-002/B-002.md` | Resumen y aceptación de la Issue B-002 (contrato y almacenamiento de piezas). | Contrato base de piezas MIDI. |
| `docs/issues/B-003/B-003.md` | Resumen y aceptación de la Issue B-003 (carga MIDI con SQLite + sqlite-vec). | Persistencia MVP de piezas; los vectores llegan con B-005/B-013. |
| `docs/issues/B-005/B-005.md` | Resumen y aceptación de la Issue B-005 (normalizar notas MIDI): parsing, TempoMap, normalizador y metadatos en la carga. | Contrato musical determinista; detalle en B-005.N.md. |
| `docs/issues/B-006/B-006.md` | Resumen y aceptación de la Issue B-006 (reproducción básica): API de notas, reloj en el navegador, tempo y base de componentes del front. | Transporte play/pausa/stop sin estado en el servidor; detalle en B-006.N.md. |
| `docs/issues/B-007/B-007.md` | Resumen y aceptación de la Issue B-007 (piano virtual básico): teclado SVG, resaltado sonando/esperada y cascada sincronizada. | Solo visualización, sin entrada de usuario; detalle en B-007.N.md. |
| `.agents/skills/piano-mentor-add-piece/SKILL.md` | Skill de altas de piezas: fuente, MIDI, portada, catálogo, tests y base. | Cargar al añadir una canción nueva al corpus o al elegir pieza por defecto. |
| `.agents/skills/piano-mentor-add-piece/scripts/analyze_piece.py` | Analiza un MIDI antes de meterlo en el corpus y emite el veredicto de aceptación. | Soporte de la skill piano-mentor-add-piece; se lanza desde la raíz del repo sobre un MIDI candidato. |
| `.agents/skills/piano-mentor-add-piece/scripts/cover_from_commons.py` | Busca, verifica y descarga portadas de dominio público desde Wikimedia Commons. | Soporte de la skill piano-mentor-add-piece; consulta la API de Commons y guarda en frontend/public/assets/covers. |
| `.agents/skills/piano-mentor-add-piece/scripts/cover_search.py` | Buscador multi-fuente de portadas (Commons, Openverse, MusicBrainz, Cover Art Archive, iTunes, Internet Archive) con filtro PD, caché de 24 h y reintentos. | Soporte de la skill piano-mentor-add-piece; amplía cover_from_commons.py con más fuentes y descarga redimensionada a 960 px. |
| `.agents/skills/piano-mentor-ai-development/SKILL.md` | Skill de desarrollo: separación determinista/API/UI/agente, contratos y checklist. | Cargar al modificar MIDI, evaluación, frontend o agente. |
| `.agents/skills/piano-mentor-github-projects/SKILL.md` | Skill de GitHub Projects: importar issues, sincronizar Priority/Target date y respaldar. | Cargar al operar backlog e issues B-xxx. |
| `.agents/skills/piano-mentor-css/SKILL.md` | Skill de CSS: regla de Bootstrap, módulos, tokens, orden y verificación. | Cargar antes de tocar cualquier fichero .css o un className. |
| `.github_projects/README.md` | Guía del flujo de GitHub Projects: importar issues, sincronizar campos, exportar respaldo y convenciones del backlog. | Leer antes de operar el backlog; los scripts están en .github_projects/scripts/. |
| `.github_projects/project-backlog.csv` | Backlog operativo: ID, título, descripción, prioridad, semana, área, riesgo, tamaño, estado y dependencias de cada tarea. | Fuente que consumen import-github-issues.ps1 y sync-github-project.ps1; mantener coherente con PLAN.md. |
| `.github_projects/project-backup.json` | Respaldo exportado del Project de GitHub con campos y valores reales, incluido el Status por issue. | Generado por export-github-project.ps1; ejecutarlo antes de analizar cambios del Project. |
| `.github_projects/scripts/export-github-project.ps1` | Exporta el Project a project-backup.json (o a una instantánea fechada) con campos y elementos. | Paso de respaldo del flujo; nunca imprime tokens. |
| `.github_projects/scripts/import-github-issues.ps1` | Crea o reutiliza las Issues del backlog (busca por [B-xxx]), usa docs/issues/B-xxx/B-xxx.md como cuerpo, las añade al Project y sincroniza campos. | Paso 1-2; -Preview valida el CSV sin tocar GitHub y omite tareas sin documento local. |
| `.github_projects/scripts/create-github-subissues.ps1` | Crea o reutiliza las Sub-issues de una Issue padre desde docs/issues/B-xxx/B-xxx.N.md, las vincula con --parent y las añade al Project. | Paso 3; -Preview y -SkipProject evitan llamar a GitHub o al Project. |
| `.github_projects/scripts/sync-github-project.ps1` | Sincroniza solo Priority y Target date de los elementos del Project. | Paso 4; no toca Status, Start date ni sub-issues, y -Preview muestra los cambios sin aplicarlos. |
| `.agents/skills/piano-mentor-architecture/SKILL.md` | Skill de arquitectura: regenerar ARCHITECTURE.md desde base + CSV + filetree. | Cargar al documentar archivos o estructura; ejecuta el script. |
| `docs/design/main_page.ai` | Diseño en Illustrator de la main page del frontend (referencia visual, no asset compilado). | Fuente de diseño de la página inicial; implementar en Next.js según este diseño. |
| `docs/design/main_page_box.jpg` | Cajas de referencia de la main page (encabezado, controles, piano virtual, lateral del mentor y zona de subida) usadas para derivar el árbol de componentes. | Fuente estructural de B-006.4; el estilo final lo marca docs/design/main_page_desing.jpg. |
| `docs/design/main_page_desing.jpg` | Render estilizado de referencia de la main page (cabecera, player, piano C1–C6 y panel del mentor). | Solo idea visual para B-006.4; simplicidad primero, el CSS full vendrá después. En código el rótulo se escribe 'Progress' (el diseño pone 'Progess'). |
| `docs/design/diagrams/D1-arquitectura.svg` | Diagrama D1 del vídeo demo (B-024.1): arquitectura en cinco piezas con el LLM en carril aparte, en SVG 1920×1080 con la paleta real del proyecto (navy, oro, violeta IA) y animación de entrada. | Fuente de verdad visual de D1 en el vídeo. Exportado también a PNG 1920×1080, @2x 3840×2160 y alfa; para cambios se edita el SVG y se reexporta. No usa el tema de DrawCMS, que no coincide con la identidad. |
| `frontend/public/assets/piano_virtual_88_pressed.svg` | Piano virtual de 88 teclas en SVG con ids por tecla y estados de tecla presionada. | Asset del teclado virtual; SVGR lo convierte en el componente inline. Vive en public/ para poder servirse también por HTTP. |
| `frontend/src/components/AppHeader/AppHeader.tsx` | Encabezado principal cliente con la clase global cristal: botón hamburguesa (solo ≤1200 px) + logo + navegación + estado MIDI + avatar, y controla el menú lateral NavDrawer (abre/cierra por hamburguesa, fondo, Escape o navegación; bloquea scroll y cierra al volver a escritorio). Tres estados visuales: normal arriba, burbuja vertical sobre la cascada con la partitura visible y hamburguesa + menú lateral en tablet/móvil. B-035: MidiStatus lee su estado del almacén midi-store. | B-006.4/B-035; 2026-12-29 responsive hamburguesa. El estado 2 lo activa ScoreStrip con html[data-immersive="1"] y solo aplica en >1200 px; el estado 3 manda en ≤1200 px. |
| `frontend/src/components/AppHeader/AppHeader.module.css` | Estilos del encabezado en sus tres estados: barra normal en escritorio, burbuja vertical fija sobre la cascada con html[data-immersive=1] (>1200 px), y barra con hamburguesa (barras que pasan a X) en ≤1200 px; el menú desplegado es fijo y el header queda por encima (z-index 950). | B-006.4/B-037.2; 2026-12-29 responsive hamburguesa. El estado inmersivo se limita a min-width 1201 px para que en tablet/móvil no salga la burbuja. |
| `frontend/src/components/AppHeader/AppHeader.types.ts` | Props del encabezado (userInitial, active). | B-006.4; active (NavSection) permite resaltar Learn o Library según la ruta (B-027.3). B-035: cae midiConnected (el indicador se alimenta solo). |
| `frontend/src/components/AppHeader/BrandLogo/BrandLogo.tsx` | Logo de marca con barras de piano y nombre. | B-006.4; armazón estático. Lleva el atributo data-mentor-target=logo para que el mentor pueda señalarlo con point_at (prueba de la señalización). |
| `frontend/src/components/AppHeader/BrandLogo/BrandLogo.module.css` | Estilos del logo de marca. | B-006.4; simplicidad primero. |
| `frontend/src/components/AppHeader/BrandLogo/BrandLogo.types.ts` | Props del logo (brandName). | B-006.4. |
| `frontend/src/components/AppHeader/MainNav/MainNav.tsx` | Navegación principal de escritorio: Learn, Library y Docs son enlaces reales (next/link); Settings («Opciones») solo aparece con sesión activa y Progress sigue deshabilitada; consume los items compartidos de nav-items.ts y el hook useMainNavSignedIn. | B-006.4/B-027.3/M-001.3; resalta la sección activa que llega por props. En código 'Progress' (el diseño pone 'Progess'). U-009.2: consulta fetchSignedIn y oculta «Opciones» sin usuario; M-001.3 se suscribe a la sesión para mostrar/ocultar «Opciones» sin recarga en Android. 2026-12-29: en ≤1200 px AppHeader la oculta y manda el menú lateral. |
| `frontend/src/components/AppHeader/MainNav/MainNav.module.css` | Estilos de la navegación principal. | B-006.4; simplicidad primero. |
| `frontend/src/components/AppHeader/MainNav/MainNav.types.ts` | Props de navegación (active) y tipo NavSection ('learn' \| 'library') que comparten AppHeader y MainNav. | B-006.4/B-027.3. |
| `frontend/src/components/AppHeader/MainNav/nav-items.ts` | Datos compartidos de la navegación: MAIN_NAV_ITEMS (Aprender, Biblioteca, Docs, Progreso y Opciones) con icono SVG de barra, icono Material Symbols del menú lateral, href, requiresSession y grupo (Explorar/Tu cuenta), más visibleNavItems(signedIn) y NAV_GROUPS. | 2026-12-29; MainNav y NavDrawer consumen la misma lista. Los iconos Material deben estar en scripts/subset-material-symbols.py (lo vigila nav-items.test.ts). |
| `frontend/src/components/AppHeader/MainNav/nav-items.test.ts` | Tests de los items compartidos del nav: ids únicos y destinos, grupos con contenido, filtrado de «Opciones» por sesión e iconos presentes en el subconjunto local de Material Symbols. | 2026-12-29; se ejecuta con npm test. |
| `frontend/src/components/AppHeader/MainNav/useMainNavSignedIn.ts` | Hooks de sesión para la navegación: useMainNavSession arranca anónimo, consulta getSession (caché de la visita) y se suscribe a subscribeAuthSession; expone signedIn y el usuario (AuthUserInfo) para la tarjeta del menú lateral. useMainNavSignedIn devuelve solo el booleano para MainNav. | 2026-12-29; antes useMainNavSignedIn; comparten la misma caché con AuthUserMenu. |
| `frontend/src/components/AppHeader/NavDrawer/NavDrawer.tsx` | Menú lateral responsivo del header (diseño Stitch B adaptado + reproductor de C): tarjeta de usuario arriba (Invitado/Sesión de práctica o nombre+avatar con sesión), grupos Explorar/Tu cuenta/Ayuda con contadores, filas en píldora con icono circular y activo en degradado dorado, Progreso con «Pronto», Contacto; mini reproductor «Ahora suena» (portada, título de nowPlayingInfo y botón play/pausa conectado al mismo motor con useOptionalTransport, informando al chat como PlayerBar) y barra-badge con describeMidiState + v1.0; cierre por hamburguesa, fondo, Escape o navegación con foco atrapado. | 2026-12-29; visible solo ≤1200 px. Usa items compartidos de MainNav/nav-items.ts, nowPlayingInfo, midi-store y el subconjunto local de Material Symbols (person, play_circle, pause_circle, music_note); no ocupa espacio de layout (position: fixed). |
| `frontend/src/components/AppHeader/NavDrawer/NavDrawer.module.css` | Estilos del menú lateral (iteración Stitch B + C): backdrop fijo con velo oscuro y blur; panel fixed rectangular pegado a la izquierda bajo el header (sin margen ni radio, fondo bg-surface-container-lowest de Tailwind con el mismo navy que docs/ajustes), tarjeta de usuario, filas píldora con icono circular y activo con --gradient2, mini reproductor y barra-badge de estado MIDI; reutiliza tokens de globals.css (--text, --text-soft, --text-mute, --line, --line-strong, --panel, --bg2, --bg3, --gold-soft, --gradient2), scroll interno y prefers-reduced-motion. | 2026-12-29; z-index backdrop 900, drawer 910 y header 950 para que la hamburguesa cierre; oculto por completo en >1200 px y compactado en alturas ≤520 px. |
| `frontend/src/components/AppHeader/NavDrawer/NavDrawer.types.ts` | Props del menú lateral: open | onClose y active. |
| `frontend/src/components/AppHeader/MidiStatus/MidiStatus.tsx` | Indicador honesto del estado del teclado MIDI (B-035): sin soporte, denegado, sin teclado o conectado con el nombre del primer teclado; lo consume del almacén midi-store con useSyncExternalStore y la descripción pura describeMidiState (compartida con el badge del menú lateral). | B-006.4 armazón; B-035 le da la verdad real: antes mentía con default true. La fuente la sincroniza TransportProvider (solicitud Web MIDI + hot-plug). 2026-12-29: describeMidiState evita duplicar etiquetas en NavDrawer. |
| `frontend/src/components/AppHeader/MidiStatus/MidiStatus.module.css` | Estilos del indicador MIDI. | B-006.4; simplicidad primero. |
| `frontend/src/components/AppHeader/MidiStatus/MidiStatus.types.ts` | Props del indicador: ya sin `connected` (B-035) — el estado llega del midi-store. | B-006.4; B-035. |
| `frontend/src/components/AppHeader/UserAvatar/UserAvatar.tsx` | Avatar de usuario con inicial. | B-006.4; sin autenticación todavía (B-029). |
| `frontend/src/components/AppHeader/UserAvatar/UserAvatar.module.css` | Estilos del avatar. | B-006.4; simplicidad primero. |
| `frontend/src/components/AppHeader/UserAvatar/UserAvatar.types.ts` | Props del avatar (initial). | B-006.4. |
| `frontend/src/components/AppFooter/AppFooter.tsx` | Pie de página: logo enlazado, aviso de copyright con el año actual y enlace al GitHub del autor. | Cierra las páginas; hoy lo montan la página inicial y /library. |
| `frontend/src/components/AppFooter/AppFooter.module.css` | Estilos del pie de página. | Simplicidad primero. |
| `frontend/src/components/PlaybackArea/PlaybackArea.tsx` | // description: Columna principal: consume el transporte único de la portada (useTransport) y decide qué suena, por este orden: la pieza publicada en el almacén (subida a mano, o pieza del catálogo elegida en la Library, que pide sus notas al backend), o la demo p01 (el Minuet in G major, BWV Anh. 114, del catálogo). Además gestiona las intervenciones del agente: la demostración (B-012.5) recorta con demoSubScore la ventana de compases de la pieza de la sesión y la carga al tempo pedido; el acompañamiento (B-012.7) suena solo la mano que mandó el backend desde el inicio de la sección, con la pieza entera aún en la cascada, y al acabar la sección vuelve la pieza normal. Reparte player a PlayerBar y PianoStage, se suscribe al canal de comandos del agente para pausar, reanudar y parar, y decide la portada de la barra con coverForPiece (exportada y con test). 2026-12-29: título, portada y autor salen de lib/now-playing.ts (nowPlayingInfo), compartido con el mini reproductor del menú lateral. 2026-12-31: en tablet/móvil (≤1200 px) PlayerBar se oculta; PlaybackArea pasa progress a PianoStage (barra de 3 px), CompactPlayer como overlay de la cascada y envuelve ScoreStrip en scoreWrap para superponer ScoreTools (tempo + Modo espera) cuando la partitura está desplegada. |  |
| `frontend/src/components/PlaybackArea/PlaybackArea.module.css` | Estilos de la columna principal (reproductor + piano) y del wrapper .scoreWrap que ancla ScoreTools sobre la partitura. | B-007.3; la regla vivía en page.module.css como .main y baja aquí: esta columna ya tiene dueño, que es quien reparte el transporte. 2026-12-31: .scoreWrap (position relative) para los controles de tempo/modo espera de tablet/móvil. |
| `frontend/src/components/PlaybackArea/PlaybackArea.types.ts` | Props de la columna (octaves, reenviadas a PianoStage). | B-007.3. |
| `frontend/src/components/PlaybackArea/PlaybackArea.test.ts` | Tests de coverForPiece: qué portada anuncia la barra según la pieza vigente. | Criterio del arreglo de SongInfo; sin DOM, igual que AgentDock: se prueba la decisión pura (demo, catálogo o subida), con el stub del SVG pesado de turno. |
| `frontend/src/components/ScoreStrip/ScoreStrip.tsx` | // description: Franja de partitura grabada (B-037.2): pentagrama de Verovio que fluye bajo una aguja, colapsable tipo Flowkey, montada en PlaybackArea bajo PianoStage. B-037.4: la partitura es INTERACTIVA — doble clic situa el motor en el punto pulsado (el dibujo viaja con easing exponencial de constante FOLLOW_TAU_MS y el motor hace seek via player.seek(t/factor)), un clic sobre una nota (o sobre un ACORDE entero: las g.note de su g.chord) la dispara por el puerto note-input (emitNoteOn/off source screen: TransportProvider la suena y Keyboard hunde la tecla, como el teclado del PC) y el arrastre hace scrub visual (scrubX = x inicial − dx, saturada a la partitura) cuyo cambio del motor se aplica SOLO al soltar; todo gesto se ignora mientras el dibujo no haya asentido en la posicion del motor (lockedRef, liberado al converger el easing) y en estados preroll/waiting (seekAllowed exportado y testeado: en preroll el seek se perderia, en waiting hay un gate). El oro de las notas sigue a la x PINTADA durante la interaccion (timeAtX). El papel de carga (2026-12-09): mientras Verovio renderiza, la franja muestra papel blanco con las 10 lineas de pauta vacias a todo el ancho (geometria real medida a escala 40, cacheada del ultimo render) y el Spinner compartido centrado; error y subida a mano conservan el texto de placeholder oscuro. Aguja SIEMPRE en el centro (2026-12-11, peticion del usuario): relleno izquierdo clonado de pauta igual al ancla (50% del viewport) que coloca la primera medida bajo la aguja sin desplazar el canvas; re-medida con ResizeObserver del viewport porque el padding izquierdo depende de su ancho. El preroll conserva el viaje de la cuenta (needleXAt). 2026-12-27 (peticion del usuario): la aguja es una BANDA translucida del ancho de una cabeza de nota +25% — mediana pintada de los g.notehead dejada en --needle-w del elemento — con gradiente de oro (bordes algo mas fuertes, centro translucido para leer la nota bajo ella), apoyada por su borde izquierdo en el ancla: cubre la cabeza desde su onset y sobresale por la derecha de la caja. El oro de las notas que suenan se recorta (SOUNDING_TAIL_MS 180, antes 150/350) y se ADELANTA 110 ms (SOUNDING_LEAD_MS 110, bucket 30 ms; antes 60: la nota necesita tiempo para encenderse antes de que la aguja la alcance) con fades de fill asimetricos en el CSS (entrada 90 ms, salida 160 ms; hover 60 ms): la nota se enciende justo antes de llegar la banda y se despinta al salir de ella. Durante el arrastre se publica la vista previa (setScoreScrubPreview, en segundos de schedule) para que NoteFallGrid adelante/retroceda suavemente la cascada sin tocar el motor hasta el drop (2026-12-27). El boton flotante de apertura (franja plegada) se ancla tambien en horizontal al borde derecho de la seccion Piano (antes: right fijo del viewport, caia sobre el panel del mentor). La ventana muerta del bloqueo tras un seek desaparece (2026-12-11, peticion del usuario): el easing gana un tope temporal (700 ms — el residual invisible se asienta, la cola del exponencial bajaba de 0.5 px medio segundo despues de verse quieto) y un pointerdown durante el easing deja empezar el gesto — el arrastre retira el easing al cruzar el umbral y el drop aplica el seek; los doble clics siguen bloqueados durante el asentado. Panel DEV-ONLY de diagnostico (plan A 2026-12-11): el toggle D mide conteos, deriva de reloj Verovio<->rejilla y error de x pintada (en Minuet in G: relojes en 0.2 ms, error de x hasta 66.7 px — el intra-compas es el culpable del «disparejo»). Publica las medidas del diagnóstico en score-diag-store (el panel las consume desde la franja o desde Depurar) y atiende las peticiones de re-medida del panel. B-037.5 (plan B): con timemap disponible, la aguja y el oro siguen el mapa onset→x renormalizado por compás (score-clock) — el reloj de Verovio se lleva al de la rejilla; fallback al lineal por compás. Menú «Símbolos» (2026-12-27, petición del usuario): oculta/muestra por CSS visibility:hidden los grupos del SVG (silencios g.rest, alteraciones g.accid, ligaduras g.tie, puntillos g.dots, claves g.clef, compás g.meterSig, armadura g.keySig) sin tocar XML, layout, timemap ni aguja; solo visual. Al cambiar de pieza se ejecuta sola la acción de «Limpiar y volver a medir» (clearScoreDiag + requestScoreDiagRemeasure) y el efecto de medida depende también de `player.measures` para reconstruir el mapa onset→x con la rejilla nueva aunque el SVG llegue antes (2026-12-27: la aguja se desincronizaba al cambiar de canción). La simbología oculta por defecto de cada pieza llega de la BD (hidden_symbols del score, migración 0019) y los toggles de «Símbolos» son solo de la sesión. | // context: Vista de estudio del mismo reloj (B-032.2). La interaccion usa Pointer Events con captura (try/catch para eventos sinteticos) y touch-action pan-y en CSS; las notas bajo el puntero se leen en el POINTERDOWN (con captura activa el pointerup apunta al viewport, no a la nota) y los extremos los satura timeAtX (ni antes del inicio ni despues del fin). Las notas pulsadas nunca quedan colgadas (pluckRef apaga el pluck anterior antes de re-disparar). Sin barra de titulo: toggle flotante anclado con ResizeObserver y toggle en la esquina de la franja; html[data-immersive] al desplegarse o en tablet. Exporta stripTarget, stripErrorMessage y seekAllowed. La animacion de carga de la pagina (loading-service + LoadingOverlay) perdio sus keyframes con la migracion a Tailwind y vive ahora en el componente Spinner compartido. |
| `frontend/src/components/ScoreStrip/ScoreStrip.module.css` | /* description: Estilos de la franja: viewport de 210 px con overflow hidden y BORDER-RADIUS 14 px (peticion del usuario, B-037.4), cursor grab/grabbing segun arrastre, cursor pointer sobre las notas (pulsables, B-037.4), touch-action pan-y (el gesto horizontal es de la partitura, el scroll vertical de pagina sigue), user-select none; canvas flex con el SVG CENTRADO en vertical (con los margenes de Verovio a 0 el grabado llena la franja), fondo blanco, aguja dorada — banda translucida del ancho de una cabeza de nota +25% apoyada en el ancla (2026-12-27, --needle-w medida del grabado), oro de nota sonando con fades asimetricos (entrada 90 ms, salida 160 ms), hover de nota en oro con transicion corta de 60 ms (2026-12-27: mas agil, sin dejar de ser fundido; y ACORDES enteros via g.chord:has(g.note:hover): notas conjuntas, peticion del usuario) excluyendo el area de golpe con :not(.note-hit) (los rects invisibles que permiten pulsar el hueco de las blancas), nota sonando en oro, boton flotante circular y boton de ocultar. El papel de carga (2026-12-09): mientras Verovio renderiza, la franja muestra papel blanco con las 10 lineas de pauta vacias a todo el ancho (geometria real medida a escala 40, cacheada del ultimo render) y el Spinner compartido centrado; error y subida a mano conservan el texto de placeholder oscuro. Anade el toggle D del diagnostico (espejo del ocultar, esquina izquierda, solo development) y el menu «Símbolos» (2026-12-27): despinta g.rest/g.accid/g.tie/g.dots/g.clef/g.meterSig/g.keySig con visibility:hidden segun data-hidden-symbols del canvas, sin mover huecos ni sincronia. */ | /* context: B-037.2/B-037.4; identidad navy+oro, CSS Modules sin frameworks nuevos. Los estados de carga y error se pintan como texto de placeholder y el modo inmersivo vive en AppHeader.module.css y en el layout (home), no aqui. */ |
| `frontend/src/components/ScoreStrip/ScoreStrip.types.ts` | Props de ScoreStrip: solo el transporte (player: PlaybackHandle), la misma forma que PianoStage.types, porque la aguja y la cascada son hermanos del mismo reloj. | B-037.2; el trío .tsx/.module.css/.types.ts de la casa. |
| `frontend/src/components/ScoreStrip/ScoreStrip.test.ts` | Tests de los helpers puros de la franja: stripTarget (sin pieza → demo del catalogo; catalogo → su id; subida → no disponible), stripErrorMessage (codigos estables a mensajes) y seekAllowed de B-037.4 (stopped/paused/playing admiten situar la partitura; preroll y waiting bloquean). | La suite es sin DOM; la aguja (score-scroll) y la cache (score-xml) tienen su propio test. |
| `frontend/src/components/PlayerBar/PlayerBar.tsx` | Franja del reproductor cableada al transporte: play/pausa (botón único que alterna ▶/⏸), parar, Atrás al inicio, Adelante +5 s, tempo real editable (el BPM pedido se convierte en factor con tempoFactorFor), compás actual real (derivado de la rejilla con measureIndexAt), progreso redondeado y desde B-033.2 el switch «Modo espera» junto a la firma (WaitModeSwitch). | B-007.3/B-008.3/B-027.3; B-006.4 la dejó solo HTML/CSS. El título y la portada llegan por props (la demo, el nombre del archivo subido o la ficha del catálogo) y nunca son un marcador: siempre nombran la pieza que suena. |
| `frontend/src/components/PlayerBar/PlayerBar.module.css` | Estilos de la franja del reproductor; oculta la barra completa en tablet/móvil (≤1200 px). | B-006.4; simplicidad primero. 2026-12-31: @media (max-width:1200px) .bar display:none; la sustituyen CompactPlayer, la barra de 3 px de PianoStage y ScoreTools. |
| `frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.tsx` | Reproductor compacto flotante de tablet/móvil (≤1200 px): portada + título + botón único play/pausa; opacidad 0.5 sin foco y 1 con hover/focus-within; informa al chat como PlayerBar. | 2026-12-31; se dibuja arriba a la izquierda de la cascada vía overlay de PianoStage; en escritorio se oculta y manda PlayerBar. Solo play/pausa (decisión del usuario). |
| `frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.module.css` | Estilos del reproductor compacto flotante: rectángulo navy translúcido con blur, opacidad 0.5 por defecto y 1 al enfocar, botón circular dorado; display:none en escritorio y posición absoluta (top/left 12 px) en ≤1200 px. | 2026-12-31; relativo a .stage de PianoStage (position:relative). |
| `frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.types.ts` | Props de CompactPlayer (player, songTitle, songCover). | 2026-12-31; mismas props de pieza que PlayerBar. |
| `frontend/src/components/PlayerBar/CompactPlayer/CompactPlayer.test.tsx` | Tests de CompactPlayer: portada/título, glifo sin portada, etiqueta Reproducir/Pausar y botón deshabilitado sin duración. | 2026-12-31; renderToStaticMarkup sin DOM. |
| `frontend/src/components/PlayerBar/ScoreTools/ScoreTools.tsx` | Controles de partitura de tablet/móvil (≤1200 px): píldora de tempo editable (input BPM con tempoFactorFor y borrador local) y botón switch «Modo espera» conectado a wait-mode-store con aspecto de los botones de ScoreStrip. | 2026-12-31; se superponen arriba a la derecha de la partitura desde PlaybackArea (scoreWrap) junto a Símbolos, sin editar ScoreStrip; ocultos en escritorio y cuando la partitura está plegada. |
| `frontend/src/components/PlayerBar/ScoreTools/ScoreTools.module.css` | Estilos de ScoreTools: píldoras blancas translúcidas height 34 px como Símbolos; estado activo de Modo espera en oro; posición absoluta top 8 px right 129 px (6 px de hueco con Símbolos) solo en ≤1200 px, compactado en ≤520 px ocultando la etiqueta Tempo. | 2026-12-31; z-index 6 sobre los botones de ScoreStrip. |
| `frontend/src/components/PlayerBar/ScoreTools/ScoreTools.types.ts` | Props de ScoreTools (player con tempo_bpm/tempoFactor/setTempoFactor). | 2026-12-31. |
| `frontend/src/components/PlayerBar/ScoreTools/ScoreTools.test.tsx` | Tests de ScoreTools: tempo efectivo editable, BPM con factor, modo espera activado/desactivado y tempo desconocido. | 2026-12-31; renderToStaticMarkup sin DOM; resetWaitMode entre pruebas. |
| `frontend/src/components/PlayerBar/PlayerBar.types.ts` | Props de la franja (player, título, portada, arreglo); el compás ya no es una prop, se deriva del transporte. | B-007.3/B-008.3; tempo, compás y progreso se derivan del transporte, no se pasan por props. |
| `frontend/src/components/PlayerBar/SongInfo/SongInfo.tsx` | Portada y título de la pieza en reproducción. | B-006.4; el título es obligatorio porque debe nombrar la pieza que suena (la demo o la elegida), nunca un texto fijo. La portada llega por prop y, si no la hay, se reserva el glifo ♫. |
| `frontend/src/components/PlayerBar/SongInfo/SongInfo.module.css` | Estilos de la información de la pieza. | B-006.4; simplicidad primero. |
| `frontend/src/components/PlayerBar/SongInfo/SongInfo.types.ts` | Props de información (title, cover, subtitle). | B-006.4. |
| `frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.tsx` | Botones de transporte: reenvían callbacks sin lógica propia; el play alterna entre ▶ y ⏸ según isPlaying. | B-006.4; cableados desde PlayerBar al transporte con B-007.3. |
| `frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.module.css` | Estilos de los botones de transporte. | B-006.4; simplicidad primero. |
| `frontend/src/components/PlayerBar/PlaybackControls/PlaybackControls.types.ts` | Callbacks de transporte (onRewind/onTogglePlay/onStop/onForward) e isPlaying. | B-006.4; ya enchufados al usePlayback de B-006.2. |
| `frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.tsx` | Tempo efectivo editable (input numérico de BPM con min/máx del rango del motor), compás actual/total y firma en reproducción, con indicador vacío (—) cuando falta el dato. | B-008.3; el tempo es real (BPM × factor) desde B-007.3 y el compás real desde B-008.3, sin valores inventados. La edición (B-006.5) solo existe con baseTempoBpm + onTempoChange: mientras el usuario teclea vive un borrador local y al salir manda el valor real ya recortado. |
| `frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.module.css` | Estilos de tempo y compás, más el input numérico del tempo editable (ancho fijo, borde suave hasta el foco). | B-006.4; simplicidad primero. |
| `frontend/src/components/PlayerBar/TempoMeasure/TempoMeasure.types.ts` | Props de tempo, compás actual/total y firma (tempoBpm, measure, measureCount, signature), más baseTempoBpm y onTempoChange para hacer el tempo editable (B-006.5). | B-008.3; sin datos se muestra indicador vacío, nunca un valor inventado. |
| `frontend/src/components/PlayerBar/ProgressBar/ProgressBar.tsx` | Barra de progreso con porcentaje y rol progressbar. | B-006.4; recibe el porcentaje ya redondeado que calcula PlayerBar. |
| `frontend/src/components/PlayerBar/ProgressBar/ProgressBar.module.css` | Estilos de la barra de progreso. | B-006.4; simplicidad primero. |
| `frontend/src/components/PlayerBar/ProgressBar/ProgressBar.types.ts` | Props de progreso (value 0–100). | B-006.4. |
| `frontend/src/components/PianoStage/PianoStage.tsx` | // description: Estanque del escenario: compone NoteFallGrid (la cascada con el schedule de la pieza entera como referencia de estudio) y Keyboard (la verdad del sonido, que desde B-032.9 compone su schedule de sombras audible por modo). B-037.4: pasa a la cascada la cuenta atrás del arranque seekado (countdown_s = prerollRemaining_s solo en preroll de un adelanto; la del inicio viaja y no la lleva). 2026-12-27: reenvía restPreview (escucha libre) para que la cascada no se vacíe en reposo. 2026-12-31: acepta progress (barra de 3 px en el top:0 de la cascada, solo ≤1200 px) y overlay (CompactPlayer de tablet/móvil). |  |
| `frontend/src/components/PianoStage/PianoStage.module.css` | Estilos del contenedor del piano (.stage position:relative) y de la barra de progreso fina de 3 px del top:0 de la cascada (solo ≤1200 px). | B-006.4; simplicidad primero. 2026-12-31: .progressTrack/.progressFill display:none en escritorio y visibles en ≤1200 px; z-index 10 y sin pointer-events. |
| `frontend/src/components/PianoStage/PianoStage.types.ts` | Props del contenedor del piano completo (player, octaves, agentHand, dimmedHand, restPreview, progress y overlay). | 2026-12-31; progress (0–100) para la barra fina y overlay (CompactPlayer) sobre la cascada. |
| `frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.tsx` | // description: Cuadrícula con las notas cayendo: una columna por tecla blanca visible y bloques movidos por un rAF local, sin re-render por frame; la mano que toca la IA se pinta con su color (B-012.7). B-037.4: con countdown_s (preroll de un arranque seekado) monta el 3-2-1 centrado — tres números que aparecen pequeños, crecen y se desvanecen, uno por tercio del aire (ciclo capturado al entrar en preroll, animación CSS pura); se desmonta solo al arrancar la música. 2026-12-27: durante el arrastre de la partitura (score-scrub-preview) la cascada sigue la vista previa con easing exponencial (adelante y atrás, incluso en pausa/parada) y al soltar vuelve suavemente a la posición del motor. Con restPreview (escucha libre, sin sesión) en stopped no se vacía: muestra las notas del horizonte en reposo para que no aparezcan de golpe al dar play ni se borren al soltar el scrub en el inicio. |  |
| `frontend/src/components/AppearanceSync.tsx` | Puente cliente sin DOM que hidrata el store de apariencia al montar el layout raíz y escucha cambios de localStorage de otras pestañas. | U-009.6; mantiene alineados NoteFallGrid, AgentDock, ui-sounds y la sección de ajustes con lo que el script beforeInteractive ya pintó en <html>. |
| `frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.test.tsx` | Tests de la densidad de la cascada (U-009.6): ancho de bloque compacto y atributo data-density en el HTML. | Node puro; renderToStaticMarkup con snapshot servidor. |
| `frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.module.css` | Estilos de la cuadrícula: líneas verticales por tecla, carriles horizontales fijos y capa de bloques que recorta lo que aún no ha entrado; y la cuenta atrás 3-2-1 (B-037.4): overlay centrado sin punteros con el número en oro que aparece pequeño, crece y se desvanece (keyframes countdown-pop, ciclo por la variable --countdown-cycle y retardo calc por nth-child). | B-007.3/B-037.4; las líneas verticales siguen las teclas visibles del teclado y los bloques de nota los coloca el bucle rAF en línea (posiciones por frame). D-002.1: el color de cada bloque lo escribe placeNote() según su mano. D-002.2: la máscara de .notes atenúa las barras por posición (arriba invisible). U-009.6 añade la variante compacta de densidad (carriles de 28px y bloques más finos sin tocar la alineación). |
| `frontend/src/components/PianoStage/NoteFallGrid/NoteFallGrid.types.ts` | // description: Props de la cuadrícula (octaves, schedule, status, horizon_s, getPosition, agentHand, dimmedHand, countdown_s de B-037.4: segundos restantes de la cuenta atrás del arranque seekado, null = sin ella, y restPreview de 2026-12-27: escucha libre, la cascada muestra las notas del horizonte también en stopped). |  |
| `frontend/src/components/PianoStage/Keyboard/Keyboard.tsx` | Teclado del escenario: recibe el transporte por props, entrega al SvgKeyboard las teclas sonando y las letras del teclado del PC, y emite por el puerto de entrada lo que se toca con el puntero (B-032.2). Desde B-032.9 las sombras del schedule las pinta solo el reproductor cuando suena de verdad, con el schedule audible del modo (key-shadows); la tecla del alumno se hunde solo por su entrada. | B-007.4 jubilo el PianoKeyboard temporal: sin via de inyeccion, el teclado SVG es el unico render. D-002.4 retiro el aviso de nota esperada. Desde B-032.2 el teclado no captura el PC (lo hace TransportProvider) ni suena por su cuenta: publica note_on/note_off en note-input, y de ahi salen el audio y el envio a la sesion. En practica el rango visible se ensancha para que la cascada pinte la pieza entera. B-037.4: con la franja de partitura desplegada anade withStrip y el teclado cede ~12% de altura (menos del 20% valorado) para que la cascada respire. |
| `frontend/src/components/PianoStage/Keyboard/Keyboard.module.css` | Estilos del envoltorio del teclado: define --keyboard-height (clamp 120-170 px) y la variante withStrip que la baja ~12% cuando la franja de partitura esta desplegada (B-037.4). | B-006.4; simplicidad primero. La altura vive aqui y el marco del SvgKeyboard la lee por var: un solo sitio para ajustarla. |
| `frontend/src/components/PianoStage/Keyboard/Keyboard.types.ts` | Props del teclado del escenario: solo el transporte (el schedule de sombras lo compone el propio teclado según el modo, B-032.9). | B-007.4; el transporte lo reparte PianoStage porque el NoteFallGrid comparte la misma fuente de verdad temporal. Sin vía de inyección: el teclado real sustituyó al placeholder y pinta su propio SvgKeyboard. |
| `frontend/src/components/MentorPanel/MentorPanel.tsx` | Columna derecha completa (chat, modos, pestañas y estado de sesión). | B-006.4; reutiliza MidiUploader y SessionStatus, enganchado a la sesión viva con SessionStatusLive. B-032.10: sin sesión se ocultan el selector de manos y la pestaña «Rendimiento»; con sesión se oculta «Carga pieza» (petición del usuario). B-033.3: con el modo interpretación del chat activo el resto de bloques se ocultan y el chat ocupa todo el alto del panel; desde B-033.5 (petición del usuario) la burbuja de estado con el menú de depuración NO se oculta: flota encima del chat maximizado (overlay) para poder mirar registro/informe mientras se lee la interpretación. B-023: con la subida de MIDI deshabilitada para la prueba pública (flag de build), el hueco de la pestaña «Carga pieza» lo ocupa MentorDecor, puramente estético. |
| `frontend/src/components/MentorPanel/MentorTabs/MentorTabs.tsx` | Pestañas del mentor con icono (Carga pieza y Rendimiento) que hospedan MidiUploader y PerformanceStats; escucha mentor:switch-tab en polling de eventos DOM y el hospedador filtra cuáles existen con visibleTabs. | B-012.8 / UI del mentor; el conmutador emite mentor:switch-tab y aquí se escucha el evento personalizado. B-032.10: solo «Carga pieza» sin sesión, solo «Rendimiento» con ella; una petición a una pestaña oculta se ignora y la activa siempre cae a la primera visible. |
| `frontend/src/components/MentorPanel/MentorTabs/MentorTabs.types.ts` | Props de las pestañas del mentor: weakPoint (punto débil de rendimiento) y visibleTabs (qué pestañas existen hoy). | B-012.8 / UI del mentor. B-032.10 añade visibleTabs; por defecto todas, para retrocompatibilidad. |
| `frontend/src/components/MentorPanel/MentorDecor/MentorDecor.tsx` | Carrusel Cover Flow interactivo del panel del mentor (B-023, decisión del usuario): ocupa el sitio de la pestaña «Carga pieza» cuando la subida de MIDI está deshabilitada para la prueba pública. Muestra las piezas DISPONIBLES para la sesión de usuario (GET /pieces CON el token de la fachada de sesión: corpus + subidas del usuario por la visibilidad de B-029; sin portada se descartan) y UN CLIC EN LA CARÁTULA carga la pieza en el reproductor de la misma página y la reproduce (publishPianoPiece autoPlay, el mismo camino que «Continuar en Learn»; el feed del chat lo cuenta con playingText). El autoplay gira cada 2,4 s y sigue con el cursor encima (la pausa por hover congelaba el carrusel al observarlo; arrastrar sí lo interrumpe y al soltar sigue; DECISIÓN del usuario: sin puerta prefers-reduced-motion — era la causa del «no se anima» en Edge y Brave). Swiper en runtime (CDN → local): coverflow 3D, 3 visibles, alto fijo 150 px, overflow oculto. Sin catálogo cae a los retratos estáticos (sin clic); sin CDN ni respaldo, a una píldora sin error. | Tres efectos encadenados: catálogo (el Swiper nace con las carátulas definitivas), cargar la librería (la CLASE no puede ir directa al setState: React la invocaría como updater) y, con el contenedor en el DOM, inicializar. Desde M-001.3 el catálogo se refresca al cambiar la sesión por suscripción de la fachada (en Android no hay recarga; en web el login/logout sigue recargando). El fondo se cicla hasta 6 slides para el loop; el clic va por botón (Swiper evita el click tras arrastre) y SOLO las slides con id son botones. Ya no es aria-hidden: section con aria-label de piezas. En sesión el panel muestra «Rendimiento» y el carrusel nunca se carga; destroy(true) al abrir sesión. |
| `frontend/src/components/MentorPanel/MentorDecor/MentorDecor.module.css` | Estilos del carrusel decorativo del panel (B-023, Cover Flow con Swiper): alto fijo de 150 px con overflow oculto, carátulas de 92 px con borde dorado suave, nombre de la pieza (claro) sobre compositor (apagado), y la píldora estática que cae si ni la CDN ni el respaldo local cargan. | Mismo lenguaje que el resto del MentorPanel (navy translúcido, acento var(--gold-soft)). Las clases swiper-wrapper/swiper-slide son del DOM de Swiper (no del módulo): el layout base lo pone swiper-bundle.min.css (CDN → local) y el JS aplica las transformaciones del efecto coverflow en línea. Sin sesión el bloque se ve; en sesión el panel muestra «Rendimiento» y nunca se carga la librería. |
| `frontend/src/components/MentorPanel/MentorDecor/MentorDecor.types.ts` | Props del hueco decorativo del panel (B-023). | Sin props: puramente estético y no recibe ni emite nada. |
| `frontend/src/components/MentorPanel/MentorPanel.module.css` | Estilos de la columna del mentor. | B-006.4; simplicidad primero. |
| `frontend/src/components/MentorPanel/MentorPanel.types.ts` | Props del panel (weakPoint). | B-006.4. |
| `frontend/src/components/MentorPanel/MentorChat/MentorChat.tsx` | Chat real del agente (B-012.8 bloque C): burbuja con la respuesta completa, escritura progresiva por bloques (rápida en largas), tamaño de letra dinámico según la longitud, mensaje de espera musical rotatorio (B-036.2: frases de chat-espera cada ~2,5 s mientras el turno está en vuelo, también en la carga de la interpretación maximizada), error visible y envío con Enter. Recupera y persiste el chat_id en localStorage para continuar la conversación y ejecuta la orden que el backend devuelve en client_action a través de executeClientAction (reproducir publica en piece-store y navega al piano, las órdenes de transporte viajan por agent-commands y abrir_practica crea sesión y navega a ella). Desde B-012.6, con sesión abierta, enseña el chip «Pedir pista al agente» (AgentHintButton), escribe la propuesta validada en la propia burbuja y guarda su procedencia en session-store para el diagnóstico del estado de sesión. Con B-032.7 la oferta del mentor se escribe EN la burbuja («¿Te muestro el compás 3?», «¿Repetimos la demostración?») y sus respuestas viven en la franja OfferActions con píldoras del estilo del chip, publicando la decisión en offer-choice; el mensaje de espera sale de chat-prompt (bienvenida con nombre o genérico). B-032.10 añade el feed informativo (chat-feed): las líneas «hito de la práctica» (reproducir, pausar, parar, cambio de modo, práctica abierta/cerrada) se pintan DENTRO de la burbuja con .informantLine, apiladas (máx 3, FIFO), con la misma máquina de escribir de la conversación sobre la línea nueva, sin borrar respuestas y sin entrar en el historial del LLM; el chip de pista se vuelve translúcido cuando el texto es muy largo y recupera la opacidad al hover. B-033.4 da contenido al modo interpretación (maximizado, revisión del 2026-11-08: botón de producto): descarga el informe de la sesión una vez (getPracticeReport), renderiza los bloques deterministas del `summary` (session-interpretation.ts, lib pura) y pide la redacción amable del agente por un turno efímero del chat (ephemeral, sin historial) cuya procedencia va a session-store.lastStep; con el Mock o si falla, el fallback es el determinismo, sin error visible. B-033.8: el chip de pista es multimodo — modo = fin de pieza (latch ronda-final-store) Y señales de la ronda > 0 (event-driven desde PracticeBridge, sin polling); en modo informe la acción abre la interpretación (setReportMode) y SELLA la ronda on-demand (POST /finish + POST /runs: la siguiente ronda nace con run nuevo); reset del latch al cambiar de sessionId (tras Reiniciar sesión el chip nace en pista). | B-012.8; el backend propone funciones y valida, el navegador ejecuta. La respuesta no se recorta: la burbuja es de altura fija y hace scroll cuando el texto no cabe, así que el usuario puede leerla entera. La animación de escritura usa typingStep para no alargarse ~25 s en respuestas de ~1400 caracteres. Usa useRouter de Next para navegar tras ejecutar la orden; un fallo de la orden se enseña sin borrar la respuesta. La pista del agente reutiliza ese mismo mecanismo de escritura y su traducción vive en lib/agent-hint.ts. La oferta del mentor vive del último agentAction del almacén y de un estado local mínimo (repeticiones), sin tocar el WS. El nombre del usuario es estado, no ref: el mensaje de espera lo lee en el render. La interpretación (B-033.4) comparte chat_id con la conversación para que el agente redacte con memoria, pero su turno no se graba en la historia y su render va en la burbuja maximizada (no en la de la conversación). Desde 2026-12-07 monta la señalización: su executeAction despacha point_at y entrega al bocadillo la misma respuesta del turno, congelada. Desde M-001.3 lee la sesión y su nombre por la fachada común y se suscribe a sus cambios (Android sin recarga). |
| `frontend/src/components/MentorPanel/MentorChat/MentorChat.module.css` | Estilos del chat: burbuja de alto mínimo 174px que absorbe el espacio sobrante del panel, flex:1, con overflow-y auto y scrollbar fina (safe center), tres tamaños de letra (fontLg/fontMd/fontSm), cursor parpadeante con prefers-reduced-motion, hueco absoluto del chip «Pedir pista» (B-032.7, translúcido con texto no corto: .hintGhost), botón de cierre circular del flotante (D-002.5) y estilo del input. B-032.10 añade el feed informativo (.feed/.informantLine): pila de líneas cortas DENTRO de la burbuja, apagadas y con acento dorado, separadas de la conversación. B-033.4 añade el cuerpo de la interpretación en el modo maximizado (.reportMode arriba alineado, .reportNarration con acento dorado, .reportBlock/.reportHeading/.reportList para los bloques deterministas). | B-012.8; la altura fija de la burbuja evita que el layout salte y el overflow-y auto permite leer respuestas largas con scroll en vez de recortarlas. D-002.3 realoca aquí el alto de la fila Tomar Control que retiró del selector; el botón de cierre (D-002.5) solo existe cuando el hospedador pasa onClose y su × va dibujada con CSS. Con B-032.7 el chip no se posiciona a sí mismo: lo encaja .hintSlot dentro de la burbuja. |
| `frontend/src/components/MentorPanel/MentorChat/MentorChat.types.ts` | Props del chat (exampleMessage y onClose del flotante, D-002.5) y MentorChatTurn para representar una conversación completa. | B-012.8; los tipos de las acciones del agente vienen del cliente API. Solo el AgentDock pasa onClose: sin la prop no se pinta el botón de cierre y el panel del mentor no se entera. |
| `frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.tsx` | Chip píldora del chat para acciones hacia el agente: por defecto «Pedir pista al agente» (B-012.6) y, desde B-032.7, reutilizado para las respuestas a la oferta del mentor («Sí, muéstralo», «Otra vez») cambiando la etiqueta y el icono. B-033.8: chip MULTIMODO — prop modo «pista»/«informe»; en informe cambia a «Ver informe de la práctica» con inform.svg (mask-image teñido de oro) y clase .chipInforme (más grande y oro desde el primer momento); el hospedador calcula modo y acción. | B-012.6/B-032.7; la propuesta la escribe MentorChat en la burbuja y la posición la pone el hospedador: el chip no se sitúa a sí mismo. La píldora solo pinta etiqueta y estrella. |
| `frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.types.ts` | Props del chip píldora de acciones del chat: etiqueta e icono configurables para reutilizarlo en la pista del agente (B-012.6) y en las respuestas a la oferta del mentor (B-032.7). | B-012.6/B-032.7; la posición la fija el hospedador, no el chip. |
| `frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.test.tsx` | Tests del chip píldora del chat: etiqueta por defecto «Pedir pista al agente», etiqueta configurable para las respuestas a la oferta del mentor (B-032.7) e icono omitible. | Se renderiza a HTML con react-dom/server (sin DOM ni navegador) para comprobar el contrato del componente. |
| `frontend/src/components/MentorPanel/MentorChat/AgentHintButton/AgentHintButton.module.css` | Estilos del chip píldora del chat (por defecto «Pedir pista al agente»; reutilizado por la oferta del mentor, B-032.7). | B-012.6/B-032.7; píldora sin posicionarse a sí misma: el hospedador decide dónde va (hueco absoluto en MentorChat, franja inferior en OfferActions). |
| `frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.tsx` | Franja de respuestas a la oferta del mentor dentro de la burbuja del chat (B-032.7/ADR 0008): en «pending» «Sigo yo» + «Sí, muéstralo», en «repeat» solo el «Otra vez» de una demo ya ejecutada. La pregunta va en el texto de la burbuja; aquí solo hay píldoras. | B-032.7; reutiliza AgentHintButton como píldora principal (etiqueta e icono configurables) y una píldora secundaria propia para lo callado. Todo va a lo ancho de la burbuja, en una sola línea: si el espacio no da, baja el font-size o se pierde el icono (container query), nunca crece hacia abajo. |
| `frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.types.ts` | Props de la franja de respuestas a la oferta del mentor (B-032.7): el modo («pending»/«repeat»), el flag del tope anti-nag, el flag de respuesta en viaje y las tres respuestas. | B-032.7; la pregunta se escribe en la burbuja, no aquí; los callbacks van al bus offer-choice, no al WS directamente. |
| `frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.module.css` | Estilos de la franja de respuestas a la oferta del mentor dentro de la burbuja del chat (B-032.7). | B-032.7; franja absoluta sobre el ancho de la burbuja, en una sola línea (nowrap): si el espacio no da, con container query baja el font-size y se oculta el icono de la píldora reutilizada, nunca se apila hacia abajo. |
| `frontend/src/components/MentorPanel/MentorChat/OfferActions/OfferActions.test.tsx` | Tests de la franja de respuestas a la oferta del mentor (B-032.7): en «pending» las dos píldoras; en «repeat» solo «Otra vez», deshabilitado por el tope anti-nag o por la respuesta en viaje; y sin caja propia. | Criterio de B-032.7; se renderiza a HTML con react-dom/server (sin DOM ni navegador) para comprobar el contrato del componente. |
| `frontend/src/components/AgentDock/AgentDock.tsx` | Chat del agente flotante y colapsable: FAB circular cerrada por defecto con bot.svg y panel al pulsarla (D-002.5); se oculta en la portada (/ y /{id}) donde ya está el del mentor. shouldShowDock y shouldCollapseOnNavigate son los predicados puros. | El layout no re-renderiza al navegar y no puede leer la ruta, así que la ubicación se lee aquí con useAppLocation y no en el layout (guía de layout de Next 16). Las rutas de práctica son UUID en la raíz en la web y ?session= en la app (M-001.2); una ruta suelta que no lo sea se trata como página normal. D-002.5: el estado arranca cerrado, el panel queda montado y oculto (hidden) para no perder la conversación, se cierra con el botón de su cabecera u Escape, y shouldCollapseOnNavigate lo devuelve a cerrado en cada navegación. U-009.6: lee la posición/oculta de la burbuja en appearance-store y toca un clic con ui-sounds. |
| `frontend/src/components/AgentDock/AgentDock.module.css` | Estilos del chat flotante y colapsable: FAB de 56px con bot.svg abajo a la derecha y panel de 340px con tope del viewport, sombra, radio, animación de apertura y ajuste bajo 900px. | B-012.8 bloque C trajo el panel fijo; D-002.5 añade la FAB y la animación dockIn (200ms). Se oculta desde el componente y no desde el CSS, porque el pathname no está disponible al pintar el layout. |
| `frontend/src/components/AgentDock/AgentDock.test.ts` | Tests del chat flotante: shouldShowDock (oculto en la principal y en /{id} UUID en la raíz, en minúsculas y mayúsculas; visible en Library, rutas desconocidas y sin pathname) y shouldCollapseOnNavigate (colapsa al cambiar de ruta). | Criterios de B-012.8 bloque C y D-002.5; sin DOM: se prueban las decisiones puras de mostrar y de volver a cerrado, no el render. |
| `frontend/src/components/MentorPanel/ModeSelector/ModeSelector.tsx` | Switch del modo del mentor: Observar, Mano izquierda, Dos manos y Mano derecha. | B-006.4 armazón; D-002.3 lo hace switch de 4 posiciones con un color por opción y retira Tomar Control (cualquier mano que no sea Observar implica que el estudiante toca); el estado es interno y cosmético, y los colores por opción son los mismos que tiñen la cascada (D-002.1). Sin sesión no se monta: lo decide MentorPanel (B-032.10). |
| `frontend/src/components/MentorPanel/ModeSelector/ModeSelector.module.css` | Estilos del switch de manos del mentor. | D-002.3; contenedor píldora con borde de 2px y fondo translúcido del color de la opción activa, lente circular que se desliza sobre la opción activa (con clon recortado con overflow) y los cuatro colores de la cascada (--hand-unknown, --hand-left, --text, --hand-right); CSS Modules y tokens, sin Bootstrap. |
| `frontend/src/components/MentorPanel/ModeSelector/ModeSelector.types.ts` | Posiciones del switch del mentor (MentorMode) y la prop mode. | B-006.4; D-002.3 amplia el union de tres modos a las cuatro manos del switch. Los contratos de comportamiento los decide B-012. |
| `frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.tsx` | Rendimiento del pasaje: dos filas de medidores (session y compás actual) sobre la evaluación real de B-012.2. Petición del usuario (2026-11-08): el hueco del «hint» —la franja del punto débil y los mensajes de carga/vacío— queda deshabilitado, con el JSX conservado en comentario para traerlo de vuelta desde B-033.4. | B-006.4; valores reales desde B-012.2. B-032.10 pintaba el prop weakPoint como franja dorada bajo los medidores (revisión de estilos con el usuario; ahora apuntado). |
| `frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.module.css` | Estilos de las estadísticas: tarjeta en columna (medidores repartidos y franja dorada del punto débil con el icono de mano). | B-006.4; simplicidad primero. B-032.10: sustituye la tarjeta fija de 115px por auto altura con punto débil visible. |
| `frontend/src/components/MentorPanel/PerformanceStats/PerformanceStats.types.ts` | Props de estadísticas (timing, notes, weakPoint). | B-006.4. |
| `frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.tsx` | Medidor circular reutilizable en SVG puro con color de arco configurable (prop color, por defecto el acento de página). | B-006.4; armazón estático. B-032.10: Rendimiento le pasa los tokens de la cascada (--hand-right para Timing, --hand-left para Notas) para no desentonar. |
| `frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.module.css` | Estilos del medidor circular. | B-006.4; simplicidad primero. |
| `frontend/src/components/MentorPanel/PerformanceStats/GaugeChart/GaugeChart.types.ts` | Props del medidor (value, label, color). | B-006.4. B-032.10 añade color con default var(--accent). |
| `frontend/src/components/component-tree.test.ts` | Humo del árbol de componentes: los 21 existen y son funciones. | Criterio de B-006.4; no renderiza (sin DOM en los tests). Incluye PlaybackArea desde B-007.3 y AgentDock desde B-012.8 bloque C. Los componentes de la Library (B-027.3) aún no entran en el humo. |
| `frontend/src/components/LibrarySection/LibraryPage/LibraryPage.tsx` | Página de la Library (cliente): pide el corpus con getPieceList('corpus'), filtra y ordena las piezas (LibraryFilters + SortState) con la lógica pura de library.ts, pagina, guarda la pieza seleccionada y compone el hero de detalle, el panel de filtros colapsable (oculto por defecto) y la rejilla de tarjetas. Además es dueña del transporte de preview, así que reproduce la pieza pulsada sin salir de la lista. | B-027.3/B-027.4/M-001.3; cambiar cualquier filtro o el orden vuelve a la primera página. El estado filtersOpen vive aquí y el botón del hero lo alterna. La decisión del play por tarjeta vive en src/lib/library-preview.ts y las partituras del preview se cachean en memoria mientras dura la visita. Desde M-001.3 lee la sesión por la fachada común, avisa de tokens inválidos y recarga el corpus al cambiar la sesión sin recarga de página (Android). |
| `frontend/src/components/LibrarySection/LibraryPage/LibraryPage.module.css` | Estilos de la página de la Library (columna, resumen, contenedor del catálogo y avisos en cristal). | B-027.3; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css y a las clases globales cristal. |
| `frontend/src/components/LibrarySection/LibraryPage/LibraryPage.types.ts` | Tipos de la Library reexportados de src/lib/library.ts (Song, Difficulty, SongStatus, SongFilter, LibraryFilters, SortField, SortDirection, SortState, DifficultyFilter, DurationFilter, TempoFilter) y PreviewState (id cargado, si suena y qué se está cargando). | B-027.3/B-027.4; los componentes de la sección importan de aquí, no de src/lib. |
| `frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.tsx` | Barra de la Library (panel en cristal): búsqueda por canción o compositor, filtro por estado (Todas / En progreso / Dominadas) y desplegables de dificultad, duración, tempo y orden; los desplegables se resaltan cuando tienen un filtro activo. | B-027.3/B-027.4; solo cambia LibraryFilters/SortState, el filtrado y el orden viven en library.ts. LibraryPage la monta solo cuando el panel colapsable está desplegado y aplica la clase global cristal al panel, la búsqueda, las píldoras y los selects. El filtro por estado real solo se llenará con las evaluaciones (B-012/B-014). |
| `frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.module.css` | Estilos de la barra de búsqueda y filtros (panel con búsqueda, estados y desplegables en dos filas sobre clases globales cristal). | B-027.3/B-027.4; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css y a las clases globales cristal. |
| `frontend/src/components/LibrarySection/LibraryToolbar/LibraryToolbar.types.ts` | Props de la barra (filters, sort y sus callbacks onFiltersChange/onSortChange), las opciones de cada desplegable (STATUS_OPTIONS, DIFFICULTY_OPTIONS, DURATION_OPTIONS, TEMPO_OPTIONS) y el desplegable de orden (SORT_OPTIONS con su SortState y sortOptionValue, que serializa el orden a la clave del `<select>`). | B-027.3/B-027.4. |
| `frontend/src/components/LibrarySection/SongTable/SongTable.tsx` | Rejilla de tarjetas de piezas (columnas compactas auto-ajustadas al ancho de la portada) con una tarjeta en cristal por canción y aviso en cristal cuando no hay coincidencias. | B-027.3/B-027.4; recibe el estado del preview y lo reparte a cada tarjeta; el orden se elige en la barra (LibraryToolbar). |
| `frontend/src/components/LibrarySection/SongTable/SongTable.module.css` | Estilos de la rejilla de tarjetas: columnas compactas auto-fill (la tarjeta queda un poco más ancha que la portada) y estado vacío. | B-027.3/B-027.4; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css. |
| `frontend/src/components/LibrarySection/SongTable/SongTable.types.ts` | Props de la rejilla de tarjetas (songs, selectedId, onSelect, preview y onPlay). | B-027.3/B-027.4; el orden se elige en LibraryToolbar y la tabla ya no pinta cabeceras de columna. |
| `frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.tsx` | Tarjeta en cristal de la pieza: portada compacta con índice y play/pausa superpuesto abajo a la derecha, título (que selecciona, con máximo 2 líneas, elipsis y title nativo), subtítulo y compositor, badges de dificultad, duración y tempo con iconos; sin «Mejor puntaje» ni estado «Nueva» por ahora. | B-027.3; el botón alterna play/pausa (aria-pressed), avisa por aria-label del título y se deshabilita mientras se pide esa partitura. El puntaje queda oculto a la espera de B-012/B-014; los estados «En progreso» y «Dominada» se muestran en la portada. |
| `frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.module.css` | Estilos de la tarjeta en cristal: portada de 170 px con índice y play/pausa superpuesto abajo a la derecha, estado superpuesto arriba a la derecha solo si no es «Nueva», título limitado a dos líneas con elipsis y sin altura reservada, y badges de dificultad, duración y tempo con iconos. | B-027.3; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css y a las clases globales cristal. «Mejor puntaje» queda oculto a la espera de B-012/B-014. |
| `frontend/src/components/LibrarySection/SongTable/SongRow/SongRow.types.ts` | Props de la tarjeta (song, index, selected, preview, onSelect, onPlay) y etiquetas de dificultad y estado. | B-027.3. |
| `frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.tsx` | Hero compacto de detalle de la pieza seleccionada (portada con vinilo asomando, sombra interior, título, compositor, estadísticas en cristal, acciones con botón dorado de icono inline y botón para desplegar los filtros), con acceso al piano, la práctica y carga de MIDI (B-027.3). B-023: con la subida deshabilitada para la prueba pública (flag de build), el botón y el uploader no se montan — la funcionalidad no se toca. | "Continuar en Learn" navega a ?piece=<id>&play=1 y la portada restaura la pieza por la ruta (B-037.5); "Practicar" abre una sesión real (B-012.1), publica la pieza en el almacén para que el piano la cargue al entrar (B-032.1) y lleva a su vista. El botón de la esquina inferior derecha controla el panel de filtros de LibraryPage. |
| `frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.module.css` | Estilos del hero compacto de detalle en cristal: sombra interior intensa, portada con vinilo asomando al 30 %, estadísticas en cristal, botón principal dorado con icono currentColor, acciones y botón de filtros en la esquina inferior derecha. | B-027.3; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css y a las clases globales cristal. |
| `frontend/src/components/LibrarySection/SongDetailPanel/SongDetailPanel.types.ts` | Props del hero de detalle (song o null, estado del panel de filtros y su callback para mostrar/ocultar). | B-027.3; el botón de filtros vive en la esquina inferior derecha del hero y controla el panel con id filtersPanelId. |
| `frontend/src/components/LibrarySection/TablePagination/TablePagination.tsx` | Paginación de la tabla: Anterior/Siguiente y botones numerados, con el recuento de piezas mostradas. | B-027.3; recibe la página y los totales ya calculados por paginate(). |
| `frontend/src/components/LibrarySection/TablePagination/TablePagination.module.css` | Estilos de la paginación (recuento y botones; página activa en oro). | B-027.3; rediseño inspirado en la variante C de Stitch adaptado a los tokens de globals.css. |
| `frontend/src/components/LibrarySection/TablePagination/TablePagination.types.ts` | Props de la paginación (page, totalPages, shown, total, onPageChange). | B-027.3. |
| `frontend/src/components/PianoStage/Keyboard/SvgKeyboard/PianoVirtual88Pressed.tsx` | Teclado de 88 teclas generado con SVGR desde el asset (no editar a mano). | Regenerar con `npm run generate:keyboard`; el envoltorio lo usa por ref. |
| `frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.tsx` | Teclado SVG con ventana visible y resaltado de la tecla pulsada. | B-007.1 dibuja y recorta; B-007.2 pinta el estado de la tecla pulsada; D-002.4 lo hunde (base oscura + sombra interna direccional) y retira el aviso de nota próxima. PianoVirtual88Pressed se genera con SVGR: no editar ese fichero. |
| `frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.module.css` | Estilos del marco del teclado SVG. | B-007.1; el SVG se estira (preserveAspectRatio none) para llenar el contenedor con teclas planas como el diseno; la altura es plana y controlada via --keyboard-height (var que define el envoltorio, B-037.4). B-032.2: `touch-action: none` para que tocar el piano en pantalla no haga scroll ni zoom y el puntero llegue entero a la tecla. |
| `frontend/src/components/PianoStage/Keyboard/SvgKeyboard/SvgKeyboard.types.ts` | Props del teclado SVG con ventana visible, resaltado y pulsación con puntero (B-032.2). | B-007.1 ventana; B-007.2 estado de la tecla pulsada; D-002.4 retira el acento de "nota próxima": la única prop de resaltado es activeIds. Los callbacks de puntero permiten tocar el piano en pantalla con ratón o dedo. |
| `frontend/src/lib/pitch.ts` | Mapeo pitch MIDI ↔ id de tecla del asset (pitchToKeyId, keyIdToPitch, isKeyInRange, countWhiteKeys). | B-007.1/B-007.3; puro y testeable con barrido contra el asset. |
| `frontend/src/lib/pitch.test.ts` | Tests del mapeo pitch ↔ id: bordes, inversa, rango, cobertura total del asset y teclas blancas. | Criterio de B-007.1; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/visible-range.ts` | Rango de octavas visibles (fromKey/toKey) según el ancho del contenedor. | B-007.2; al ensanchar el contenedor se añaden octavas para que cada tecla blanca no supere MAX_WHITE_KEY_PX y deje de verse estirada. Puro y testeable. |
| `frontend/src/lib/visible-range.test.ts` | Tests de resolveVisibleRange (octavas responsive según ancho). | B-007.2; verifica contracción en estrechos, rango base, expansión y techo. |
| `frontend/src/lib/useResponsiveRange.ts` | Hook que mide el contenedor y publica el rango de octavas visible, ensanchado si hace falta para cubrir la pieza (B-032.2). | B-007.2; usa ResizeObserver para recalcular al redimensionar. El rango se publica en el almacén compartido: el SvgKeyboard lo recibe por props y el NoteFallGrid se suscribe con useVisibleRange. |
| `frontend/src/lib/visible-range-store.ts` | Almacén compartido del rango visible (publish/subscribe/get): el evento que dispara el teclado y escucha la cuadrícula. | B-007.3; singleton en memoria, no notifica si el rango no cambia. |
| `frontend/src/lib/visible-range-store.test.ts` | Tests del almacén: notificación al cambiar, silencio si no cambia y baja de suscriptores. | Criterio de B-007.3; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/useVisibleRange.ts` | Hook suscrito al rango visible con useSyncExternalStore y snapshot de servidor. | B-007.3; seguro con SSR de Next.js (en el servidor pinta el rango por defecto). |
| `frontend/public/assets/icons/Learn.svg` | Icono de la pestaña Learn de la navegación principal. | B-006.4; Next lo sirve desde public/ como /assets/icons/Learn.svg. |
| `frontend/public/assets/icons/Library.svg` | Icono de la pestaña Library de la navegación principal. | B-006.4; MainNav lo pide como Library.svg (mayúscula) en Linux/Docker. |
| `frontend/public/assets/icons/Lock.svg` | Icono de candado de las pestañas bloqueadas (Progress y Settings). | B-006.4; MainNav lo pide como Lock.svg (mayúscula) en Linux/Docker. |
| `frontend/public/assets/icons/Logo.svg` | Logo en SVG servido desde public/. | B-006.4; hoy no lo referencia ningún componente del front. |
| `frontend/public/assets/icons/` | Iconos de la interfaz: Learn, Library, Lock y Logo (en uso) más bot, eye, info, metrics, piano, play, cronometer, firma, metronome, next, pause, play2 y stop (reservados del diseño). | B-006.4/B-027.3; MainNav los pide por nombre como /assets/icons/<icon>.svg (mayúscula en Linux/Docker). |
| `frontend/public/assets/covers/` | Cuatro portadas de dominio público en JPG (bach, beethoven, chopin, mozart) para las piezas del catálogo. | B-027.3; sin texto incrustado y con la procedencia documentada en CREDITS.md. |
| `frontend/public/assets/covers/CREDITS.md` | Procedencia y licencia de cada portada del catálogo. | B-027.3; requisito de atribución de las imágenes de dominio público. |
| `THIRD_PARTY_NOTICES.md` | Atribución y licencias de recursos de terceros que viajan con el proyecto (muestras de piano Salamander, CC BY 3.0). | B-007.5; requisito de la licencia: debe acompañar a los MP3 aunque se muevan a un almacén externo. |
| `frontend/scripts/fetch-piano-samples.mjs` | Script idempotente (`npm run samples`) que descarga el banco Salamander (SHA-1 fijado), extrae 30 teclas x 2 capas y trascodifica a MP3 en dos calidades. | B-007.5; requiere ffmpeg en el PATH; --force regenera; el banco de 78 MB queda en frontend/.cache (ignorado por git). |
| `frontend/scripts/subset-material-symbols.py` | Script que genera el subconjunto local de Material Symbols Outlined con los 54 iconos usados y sus ligaduras rlig. | M-001.4; requiere fonttools y brotli; si se añade un icono nuevo, actualizar ICONS y regenerar public/fonts/material-symbols-outlined.woff2. |
| `frontend/src/lib/piano-model.ts` | Modelo de piano puro: elección de la muestra más cercana, detune en céntimos, mezcla de capas por velocity y voz aditiva de reserva (parciales, pesos y decaimientos). | B-007.5; sin WebAudio ni DOM: toda la matemática del timbre vive aquí para poder testearla. |
| `frontend/src/lib/piano-model.test.ts` | Tests del modelo: cercanía y empates, tope de detune, cruce de capas con potencia constante, calidades por rango y voz aditiva. | Criterio de B-007.5; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/piano-samples.ts` | Cargador de muestras de piano y sampler que las reproduce (carga simple con progreso, U-004). B-030 (2026-11-06, Sesión paralela): robo de la voz más vieja al saturar (como la voz de reserva), sostén de notas largas con recorte del anillo del fade antes del final del buffer (evita el clic del corte brusco) y warmup de todas las muestras del pitch cargado al montar. B-033 ajuste (2026-11-07): silence(options) con keepAudition no corta las voces sostenidas del alumno (el congelado del gate las respeta). | B-007.5/U-004; expone el mismo contrato PolySynth que synth.ts, así el transporte de B-006 y el teclado del PC no cambian. Carga simple: todas las muestras de una vez con barra de progreso; si una muestra no está decodificada, suena la voz aditiva de reserva. |
| `frontend/src/lib/piano-samples.test.ts` | Tests del sampler con dobles de WebAudio y fetch: manifiesto caído, semitonaje, mezcla de capas, reserva y poda de memoria. | Criterio de B-007.5; se ejecutan con `npm run test` (Vitest). |
| `frontend/src/lib/synth.test.ts` | Tests de la voz aditiva de reserva: parciales, envolvente, sostenido, silencio y robo de voces al saturar. | Criterio de B-007.5; con AudioContext doble, sin DOM. |
| `frontend/src/lib/audio-doubles.ts` | Dobles de WebAudio y de fetch para tests (contexto, ganancias, osciladores, fuentes de buffer y rutas falsas). | Solo lo usan los tests de synth.ts y piano-samples.ts; la app no lo importa, así que no entra en el bundle. |
| `frontend/public/audio/piano/` | 120 MP3 de piano (30 teclas en terceras menores x 2 capas de velocity x 2 calidades, 4,7 MB) generados por `npm run samples`. | B-007.5; HQ para la ventana visible C1–C6 y LQ para el resto; atribución en THIRD_PARTY_NOTICES.md. |
| `frontend/public/audio/piano/manifest.json` | Manifiesto de las muestras: pitch, capa, calidad, fichero, duración, bytes y SHA-256, más licencia y procedencia del banco. | B-007.5; lo pide piano-samples.ts a /audio/piano/manifest.json; regenerarlo con el script, no a mano. |
| `backend/src/piano_mentor/auth.py` | Validación de id_token de Google con PyJWT + JWKS (RS256, iss, exp, aud igual a GOOGLE_CLIENT_ID) y errores con códigos estables (auth_invalid_token, auth_not_configured). | U-005 con el ADR 0006; sin red en los tests: el cliente de JWKS se sustituye en test_auth.py. |
| `backend/src/piano_mentor/migrations/0007_create_users.sql` | Tabla users mínima: google_sub UNIQUE, email, name, picture, created_at y updated_at. | U-005; solo lo que entrega Google; los datos personales quedan reservados y vacíos. |
| `backend/tests/test_auth.py` | Tests herméticos de identidad: /auth/session (sin header, malformado, token expirado, aud distinto, sin client id, registro y re-registro) y owner_id en POST /pieces. | U-005; clave RSA de juguete y JWKS falsos, la suite nunca toca la red. |
| `frontend/src/lib/auth.ts` | Instancia de NextAuth (Auth.js v5) con Google: sesión jwt y id_token expuesto en session.accessToken. | U-005 con el ADR 0006; GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y AUTH_SECRET; trustHost detrás de Vercel. U-009.3 propaga role/level del backend a token y sesión. |
| `frontend/src/app/api/auth/[...nextauth]/route.web.ts` | Handlers GET/POST de Auth.js (solo build web): signin, callback, session y csrf del flujo de Google. | U-005/M-001.2; la extensión .web.ts lo excluye del export Android gracias a pageExtensions de next.config.ts (allí no hay servidor NextAuth). La URI de redirección de Google Cloud apunta a /api/auth/callback/google. |
| `frontend/src/lib/auth-user.ts` | Puente de identidad: normaliza la sesión cruda de Auth.js (id, nombre, foto y color de burbuja) para la cabecera; el registro en el backend vive en los callbacks de lib/auth.ts, ya no aquí. | U-005; también lo usan la vía de contraseña y el autologin; lo cubre auth-user.test.ts. U-009.3 añade role y level a AuthUserInfo. |
| `frontend/src/lib/auth-user.test.ts` | Tests del puente de identidad: mapeo de sesión completa (con color), sesión sin color y sin token, y sesión vacía. | U-005; Vitest, igual que api-client.test.ts. |
| `frontend/src/lib/auth-session.ts` | Fachada única de sesión para la UI: getSession, fetchAuthSession, fetchSignedIn, getToken, signInWithPassword, signInWithGoogle, signOut, invalidateSession, subscribeAuthSession, resetSignedIn e isInvalidAuthError; delega en el proveedor de plataforma y registra token/401 en auth-token. | M-001.3; sustituye las lecturas directas a /api/auth/session y los imports de next-auth/react en componentes. La lógica con caché y suscripción vive en auth-client.ts; el proveedor se resuelve en build (auth-provider.ts web/tests; auth-provider.android.ts en el export Android). En web recarga como siempre; en Android emite cambios y abre el modal de login ante caducidad o 401. |
| `frontend/src/lib/auth-session.test.ts` | Tests de la consulta de sesión cliente: con token e identidad responde true, sin token o con error responde false, y la promesa se comparte una sola vez por visita. | U-009.2; sin DOM, fetch simulado con vi.stubGlobal. |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.tsx` | Menú de usuario de la cabecera (cliente): botón «Iniciar sesión» que abre el mini box, avatar con color aleatorio del usuario y Salir; lee la sesión por la fachada común, valida el token en el backend, escucha cambios/invalidación y activa el autologin (AUTOLOGIN, solo fuera de producción). | U-005/M-001.3; punto visible de la identidad en AppHeader; única pieza cliente de la cabecera. En web sign-in/sign-out recargan; en Android la suscripción actualiza la UI sin recargar y un token inválido/caducado limpia el almacén y abre el modal de login. |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.module.css` | Estilos del menú de usuario: botón «Iniciar sesión», fila de avatar con color más Salir y placeholder mientras carga. | U-005; usa el amarillo #e8a13e del avatar estático. |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthUserMenu.types.ts` | Tipos del menú de usuario: AuthUserMenuStatus y AuthUserMenuProps. | U-005; triada de convención con el resto de componentes. |
| `backend/src/piano_mentor/passwords.py` | Hash unidireccional PBKDF2-SHA256 con sal embebida (formato tipo Django) y color aleatorio de burbuja (#rrggbb con HUE al azar y S/L fijas). | U-005 (login simple); solo biblioteca estándar; lo usan el endpoint /auth/login y el script create_user.py. |
| `backend/src/piano_mentor/mailer.py` | Envío de emails de autenticación (U-006/U-007) vía Resend. | Si hay RESEND_API_KEY, envía con el SDK de Resend; si no, queda |
| `backend/src/piano_mentor/migrations/0008_add_password_and_color.sql` | Columnas nuevas en users: password_hash (NULL para quien solo entra con Google) y bubble_color (fija desde el alta). | U-005; ALTER TABLE simple, sin tocar filas existentes. |
| `backend/src/piano_mentor/migrations/0009_add_registration.sql` | Migración 0009 del registro por pasos: añade a users level, genres (JSON), terms_version, terms_accepted_at, email_verified (0 para los registros nuevos), verification_token y verification_expires_at; la UPDATE final marca email_verified=1 a todas las cuentas anteriores. | U-006: nivel, géneros, términos (versión de P-001) y el centinela de activación; Google ya entrega el correo verificado, así que las filas existentes nacen activas. |
| `backend/scripts/create_user.py` | Alta manual de usuarios con contraseña: hash PBKDF2 de la contraseña y color de burbuja; idempotente (si existe el correo, solo fija la contraseña). | U-005; único camino hoy para cuentas sin Google (la cuenta admin); se ejecuta desde la raíz: python backend/scripts/create_user.py --email ... --password ... |
| `backend/tests/test_passwords.py` | Tests del hash (formato, sal distinta por llamada, rechazo de contraseña errónea, sin hash o vacía) y del color (formato #rrggbb y variación). | U-005; suite hermética de biblioteca estándar. |
| `backend/tests/test_mailer.py` | Tests del mailer vía Resend: sin clave solo log, con clave el correo se monta con from/to/subject/html correctos y un fallo del proveedor no rompe el registro. | U-006; suite hermética: `resend.Emails.send` se sustituye por un capturador; nunca hay tráfico. |
| `backend/tests/test_llm_aplazados.py` | Tests de la cola de respuestas aplazadas del chat (B-036.3): detección de saturación en FallbackProvider (todos los reales caen con 429/timeout → sí; 401 o respuesta vacía → no), el aplazamiento de ChatService (callback con chat_id/messages/max_tokens, deferred solo en turnos de conversación), la persistencia en pending_llm_replies (encolado, vencidos, backoff, cierre) y el worker (reintento con éxito → historial del chat + correo + enviada/lista; fallo → backoff; tope → fallida; sin Resend queda en el log). | Reloj falso (datetime fijo) y proveedores/envío inyectados: nada duerme ni llama a la red. El hilo del worker no corre en la suite (conftest apaga llm_retry_worker). El endpoint real se prueba con el caos «siempre» de B-036.1: el 429 simulado satura la cadena sin red. |
| `backend/tests/test_llm_reintentos.py` | Tests de la política de reintentos ante LLM saturado (B-036.1): transitorios (429/5xx/timeout) con espera corta respetando Retry-After y techo; 400/401 permanentes sin reintento; contexto desbordado (400 «too large») con recorte del historial a la mitad por turnos completos y un solo reintento; log del salto de proveedor en FallbackProvider. | El httpx real con Client parcheado (patrón de test_agent.py): las respuestas son httpx.Response de verdad para que raise_for_status levante HTTPStatusError con headers y cuerpo. La espera pasa por llm._dormir, parcheada: los tests nunca duermen. settings se parchea por test (llm_retry_intentos, llm_retry_espera_max_s). |
| `backend/tests/test_register.py` | Tests del registro por pasos: alta inactiva con email capturado, duplicado ya verificado (409), reenvío sobre cuenta pendiente con datos nuevos, login pendiente (auth_email_unverified), verificación y login posterior, token inexistente/caducado y validaciones 422. | U-006; suite hermética: el mailer se sustituye por un capturador de enlaces y la BD es temporal por test (isolated_database). |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.tsx` | Mini box de acceso sobre el fondo atenuado: usuario o correo, contraseña, Entrar (signInWithPassword de la fachada) y Continuar con Google (NextAuth en web, Credential Manager en Android); mensaje de error del backend o de combinación errónea. | U-005/M-001.3; usa la fachada de sesión común en vez de next-auth/react. En web recarga al acertar; en Android cierra el modal y la cabecera se actualiza por suscripción. Los enlaces a registro/recuperación cierran el modal y funcionan con las rutas estáticas. |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.types.ts` | Props del mini box: open y onClose (lo controla AuthUserMenu). | U-005; triada de convención. |
| `frontend/src/components/AppHeader/AuthUserMenu/AuthSignInModal/AuthSignInModal.module.css` | Estilos del mini box: overlay fijo con velo rgba(15,15,15,0.45), caja blanca redondeada, inputs y botón amarillo de la cabecera. | U-005/M-001.3; alineado con #e8a13e de AuthUserMenu. El overlay hace scroll si no cabe y con @media (max-height: 520px) el box se compacta para que en móvil horizontal se vean los inputs y el botón de Google. |
| `frontend/src/app/registro/page.tsx` | Página /registro del formulario por pasos (Server Component): metadata y montaje de RegisterWizard. | U-006; ruta propia sin popup ni modales; toda la interacción vive en el componente cliente. |
| `frontend/src/components/Register/RegisterWizard.tsx` | Wizard de registro por pasos (cliente): barra de progreso y lista de pasos, formulario por pantalla con errores a pie de campo y botones Atrás/Siguiente; en el paso previo al email llama a registerUser y mapea los códigos del backend a campos (el correo reservado vuelve al paso 1); el paso final pide abrir el enlace del email. Los steps de géneros y términos están construidos y activos con ENABLE_EXTRA_STEPS. | U-006/M-001.3; usa api-client (registerUser) y la lógica de RegisterWizard.steps. Los enlaces legales abren pestaña en web y navegan en la app (target _blank solo fuera de Android); el enlace de verificación del email abre la web en el navegador (v1). |
| `frontend/src/components/Register/RegisterWizard.steps.ts` | Datos y lógica pura del wizard: ALL_STEPS, visibleSteps (salta del 2 al 5 con el interruptor a false), INITIAL_FORM, catálogos LEVELS y GENRES sincronizados con AUTH_LEVELS/GENRES_UI del backend, EMAIL_RE, validateStep por paso y errorForCode (códigos auth_* del backend al campo del formulario). | U-006; vive aparte para que Vitest la cubra sin DOM ni red; la consume RegisterWizard. |
| `frontend/src/components/Register/RegisterWizard.steps.test.ts` | Tests de la lógica del wizard: longitudes 5/3 del interruptor con salto del 2 al 5, validación por paso (correo, contraseña y confirmación, nivel, géneros opcionales, aceptación de términos), mapeo completo de códigos a campos y coincidencia de los catálogos con el backend. | U-006; se ejecutan con npm run test (Vitest) sin DOM. |
| `frontend/src/components/Register/register.module.css` | Estilos del wizard de registro en CSS Module: tarjeta con panel lateral sobre la foto del piano, paleta propia (naranja del logo, azul del foco), opciones de radio con selección, chips, barra de progreso y errores suaves, con @media (prefers-reduced-motion). | U-006; mismos tonos que la portada; el fondo del panel remite a /assets/images/piano-keys.jpg. |
| `frontend/src/components/TransportProvider/TransportProvider.tsx` | Provider del transporte único de la portada (B-032.2): crea el reproductor una sola vez, captura el teclado del PC, suena lo que llega por el puerto de entrada y engancha MIDI (Web MIDI en web; plugin nativo NativeMidi en Android con el mismo MidiAccessLike). B-035 (2026-11-06, sesión paralela): sincroniza midi-store (soporte/permiso/teclados con hot-plug) para el indicador honesto y llama al warmup del sampler con los pitches cargados. M-001.5: al pasar la app a segundo plano (appStateChange) suelta las notas pulsadas y pausa el transporte; mantiene la pantalla encendida (setKeepAwake) con sesión abierta o transporte en marcha. M-001.6: publica el permiso que informa el acceso nativo y libera el plugin al desmontar. | Vive en app/(home)/layout.tsx envolviendo PlaybackArea y {children}, así que no se remonta al navegar entre / y /{id}: el reloj es el mismo para el piano y para la sesión. El audio local y el envío al WebSocket salen del mismo evento de note-input; la puerta que cierra PracticeBridge durante una demostración corta ambos. La distribución partida se activa con una sesión abierta y las dos manos de la pieza cargada. En web subscribeNativeAppState/setKeepAwake son no-op y manda Web MIDI (M-001.5/M-001.6). |
| `frontend/src/lib/note-input.test.ts` | Tests del puerto único de entrada de notas (B-032.2): normalización, suscripción, puerta que corta solo note_on, aviso a quien suena al cerrarse y la fuente `debug` con el mismo contrato (B-033.1). | Criterio de B-032.2; es estado de módulo, así que cada test parte de resetNoteInput(). |
| `frontend/src/lib/audio-trace.ts` | Trazas de diagnóstico del audio (2026-11-07): registra en consola las operaciones relevantes del sampler/transporte cuando el navegador abre la app con el parámetro ?traceAudio — dev-only, silencio total en producción y por defecto. Desde B-033.5 publica la misma línea en el Registro del menú de depuración. | Nace del corte de sonido residual con la pulsación anticipada (B-032.8): grabando el audio, este log dice QUÉ operación silenció la voz y cuándo. No toca el flujo de sonido: solo imprime pila de llamadas recortada. Desde B-033.5 la misma línea va también al Registro del menú de depuración (practice-debug, canal audio) cuando la traza está activa — se escribe en los dos lados a la vez y el registro conserva su anillo. |
| `frontend/src/lib/note-input.ts` | Puerto único de entrada de notas (B-032.2): un evento por tecla con su fuente (teclado del PC, piano en pantalla, Web MIDI o `debug` del robot dev de B-033.1), un canal de suscripción y una puerta que bloquea las pulsaciones mientras el agente tiene el control. | El audio local y el envío a la sesión salen del mismo evento: TransportProvider suena lo que llega y PracticeBridge lo manda al WebSocket. La puerta solo corta los `note_on` (soltar una tecla siempre es seguro); quien suena libera lo que tuviera pulsado al cerrarse. Vive en memoria y sin DOM, así que se prueba con Vitest en entorno node. |
| `frontend/src/lib/pc-keyboard-store.test.ts` | Tests del almacén visible del teclado del PC (B-032.2): foto inicial, publicación con aviso y sin aviso si no cambia nada. | Criterio de B-032.2; es estado de módulo, así que cada test parte de resetPcKeyboard(). |
| `frontend/src/lib/pc-keyboard-store.ts` | Estado visible del teclado del PC (B-032.2): octava activa, letras que se pintan sobre el piano y si manda la distribución partida de dos manos. | TransportProvider captura el teclado y publica aquí lo que hay que pintar; Keyboard se suscribe para rotular las teclas, igual que piece-store o visible-range-store. Vive en memoria y no pinta nada. |
| `frontend/src/lib/midi-store.ts` | Almacén del estado visible del teclado MIDI (B-035, 2026-11-06 sesión paralela): soporte del navegador, permiso, número y nombre del primer teclado conectado, con cambios por hot-plug (syncMidiFromAccess) y resetMidi para tests; describeMidiState(state) da la etiqueta honesta y connected que comparten MidiStatus y el badge del menú lateral. | Puro, sin DOM, estilo pc-keyboard-store; TransportProvider sincroniza aquí lo que obtiene de Web MIDI y MidiStatus (AppHeader) lo consume para mostrar la verdad (sin soporte / denegado / sin teclado / conectado con nombre). Vive en memoria. |
| `frontend/src/lib/midi-store.test.ts` | Tests del almacén MIDI (B-035): foto inicial, publicación con aviso, sin aviso si no cambia, reset y derivación desde un MIDIAccess falso. | Criterio de B-035; estado de módulo, cada test parte de resetMidi(). |
| `frontend/src/lib/midi-status-store.ts` | Alias de midi-store (B-035). | Reexporta ./midi-store: el propio nombre del módulo si algún consumidor lo escribiría distinto; candado barato contra bifurcación de almacenes. |
| `frontend/src/lib/midi-state-store.ts` | Alias de midi-store (B-035). | Reexporta ./midi-store, mismo motivo que midi-status-store. |
| `frontend/src/lib/web-midi-store.ts` | Alias de midi-store (B-035). | Reexporta ./midi-store, mismo motivo que midi-status-store. |
| `frontend/src/lib/now-playing.ts` | Datos de la pieza en reproducción compartidos por PlaybackArea y el mini reproductor del NavDrawer: constantes de la demo, coverForPiece y nowPlayingInfo(piece, inSession) con título, portada y autor (demo, catálogo o subida; «Cargando pieza…» en sesión sin pieza). | 2026-12-29; extraído de PlaybackArea para que el mini reproductor muestre exactamente la misma pieza que suena; PlaybackArea reexporta coverForPiece por compatibilidad con su test. |
| `frontend/src/lib/now-playing.test.ts` | Tests de nowPlayingInfo y coverForPiece: demo, sesión cargando, catálogo con/sin portada y autor, subida y fallback de portada. | 2026-12-29; se ejecuta con npm test. |
| `frontend/src/lib/session-piece.test.ts` | Tests de la pieza de la sesión (B-032.1): publicación al practicar, pieza que representa a la sesión, comparación por id, reconciliación idempotente (no recarga la partitura si ya está), cambio de pieza y no duplicar publicación si dos mensajes de estado coinciden. | Criterio de B-032.1; se ejecutan con `npm run test` (Vitest) sin DOM, contra el almacén real de piece-store (se vacía después de cada test). |
| `frontend/src/lib/session-piece.ts` | Pieza que la sesión manda al piano (B-032.1): publica la pieza elegida en la Library al abrir la práctica y reconcilia el almacén con el `piece_id` de la sesión por id, no por referencia, para no recargar la partitura en cada mensaje de estado. | "Practicar esta pieza" publica antes de navegar y PracticeBridge reconcilia al recibir el primer `state` (URL directa, F5). No existe GET /pieces/{id}: el título y la portada se resuelven con un resolvedor inyectado (fetchPieceInfo, B-012.8) y, si no está en el catálogo, la pieza se publica con el id y sin portada. |
| `frontend/src/lib/transport-context.ts` | Contexto del transporte único de la portada (B-032.2): TransportProvider crea el reproductor en el layout y PlaybackArea | PracticeBridge y el mini reproductor del menú lateral lo consumen con useTransport/useOptionalTransport. |
| `frontend/src/lib/web-midi.test.ts` | Tests del adaptador de Web MIDI (B-032.2): traducción de mensajes, note_on con velocity 0, canales, mensajes que no son notas, enganche de teclados y petición de acceso sin soporte o con permiso denegado. | Criterio de B-032.2; sin DOM, con un MIDIAccess falso inyectado. |
| `frontend/src/lib/web-midi.ts` | Adaptador de Web MIDI (B-032.2): traduce los mensajes de los teclados conectados a note_on/note_off del puerto de entrada, con detección de soporte y sin dependencia del DOM para poder probarlo con un MIDIAccess falso. | El navegador expone `navigator.requestMIDIAccess`; el pitch MIDI es el mismo número que usa el proyecto (`pitchToKeyId(60) === "c4"`). Se entrega sin probar con hardware (no hay cable USB-B): el día que lo haya, el adaptador ya está. |
| `frontend/src/lib/practice-mode.ts` | Modo de práctica de la sesión (B-032.4): observar, una mano y dos manos, con la mano que practica el alumno; decide qué se atenúa en la cascada, qué mano suena en el transporte y qué mano se evalúa. En «una mano» la opacidad cae en la mano de la IA (la que suena) y la del alumno queda plena. | Sin DOM ni React: es la lógica pura que comparten el selector (PlayerBar), PlaybackArea (cascada y audio) y el backend (evaluación). El modo vive en la sesión y llega por WebSocket; aquí solo se interpreta. |
| `frontend/src/lib/practice-mode.test.ts` | Tests del modo de práctica (B-032.4): reparto del modo (qué se atenúa, qué se evalúa y si el transporte calla), mano que suena, notas audibles por modo y mano evaluada. | Criterio de B-032.4; se ejecutan con `npm run test` (Vitest) sin DOM. |
| `frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.tsx` | Selector del modo de práctica: Observar, Una mano y Dos manos, con el interruptor de mano izquierda/derecha cuando el modo es «una mano». | B-032.4; vive junto a los controles del transporte en la PlayerBar y solo se pinta con sesión activa. No gobierna el transporte: publica el cambio y quien lo recibe lo manda al backend (el WS no toca el motor). |
| `frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.types.ts` | Props del selector de modo de práctica (observar / una mano / dos manos). | B-032.4; el selector se alimenta del session-store y avisa del cambio a quien lo publica en el backend. Solo aparece con sesión activa. |
| `frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.module.css` | Estilos del selector de modo de práctica (observar / una mano / dos manos). | B-032.4; píldora discreta junto a los controles del transporte, con los tokens de la paleta y el color de mano para la opción activa. |
| `frontend/src/components/PlayerBar/PracticeModeSelector/PracticeModeSelector.test.tsx` | Tests del selector de modo de práctica (B-032.4): los tres modos con el vigente marcado, el interruptor de mano solo en «una mano», el aviso de que la IA tiene el piano y los botones deshabilitados mientras tanto. | Criterio de B-032.4; se renderiza a HTML con `react-dom/server` (sin DOM ni navegador) para comprobar el contrato del componente. |
| `frontend/src/components/PracticeModeBridge.tsx` | Puente del modo de práctica: publica en el session-store el cambio del selector y lo manda al backend (PATCH de la sesión), donde se persiste y se difunde por el WebSocket. | B-032.4; vive en la portada para que el selector nunca toque el transporte: el WS sigue siendo el único camino del estado y el modo del alumno es el que se restaura tras una intervención. |
| `frontend/src/lib/practice-gate.ts` | Gates de modo espera (B-032.5): agrupa el schedule en unidades esperadas (nota o acorde), filtra por mano, decide si la pulsación satisface el gate, si es una tecla equivocada y cuánto se espera antes de contar un strike. Cada gate lleva su duración (la más larga del acorde, B-032.8). Ajuste 2026-11-07: EARLY_HIT_WINDOW (0,4 s) — ventana de anticipación; una tecla correcta dentro de ella consume el gate sin congelar (timing para el agente/evaluación, no espera). | Sin DOM ni React; testeable con números. El motor lo consulta para saber cuándo congelarse y el gate-controller decide hit/miss/wrong/timeout. La duración del gate dimensiona el sobresalto visual de gate-display (B-032.8). B-038: defaultPreroll_s (min(2 |
| `frontend/src/lib/practice-gate.test.ts` | Tests de practice-gate: agrupación de acordes, filtro por mano, duración del gate, gateAt, gateSatisfied/gateWrong, escalera de strikeFor, waitTimeoutMs, assignMeasure y defaultPreroll_s. | Módulo puro sin DOM; los gates salen de schedules de prueba y no tocan el motor. |
| `frontend/src/lib/gate-controller.ts` | Controlador de gates del modo espera (B-032.5): suscrito al puerto de entrada, decide hit/miss/wrong/timeout del gate actual y emite el mensaje `practice` por WebSocket; onHit reanuda el motor y onWrong (B-032.8) solo en transición, para no reiniciar el rebote en cada sondeo. B-033 ajuste (2026-11-07): las pulsaciones se marcan con su instante — en espera solo cuentan las recientes (la espera en curso o la ventana de anticipación), para que el rebote del 60 % se vea entero. Ajuste del mismo día: la anticipación completa consume el gate SIN congelar (onEarlyHit → markGatePlayed del motor; el desvío de timing lo apunta el agente con el flujo de notas WS) — el wait solo existe si no se pulsa o se pulsa una equivocada. B-033.9: los gates que el transporte deja atrás SIN congelar (el bot toca con el modo espera auto-apagado) TAMBIÉN emiten su señal — cola de gates venideros por sondeo con margen de paso 0.25 s, decisión por historial de pulsaciones traducidas a instante de partitura aproximado (hit anticipated si todas las teclas del gate están en la ventana [gate−0.4 s, gate+0.2 s], miss si no) — sin duplicar con el ANTICIPADO (lo marca y lo saca de la cola), descartando la cola al congelar (la vía de espera manda) y cerrando la señal de los gates alcanzados al parar la pieza; un salto de posición > 2 s (seek) descarta la cola. | Sin DOM ni React; vive en PracticeBridge. Cada gate informa una sola vez por outcome (dedup del propio gate). El backend agrega por compás y decide (B-032.6), así que aquí no hay reglas pedagógicas. |
| `frontend/src/lib/gate-controller.test.ts` | Tests del gate-controller: hit, wrong, timeout y deduplicación de señales, con onWrong por transición (B-032.8). | B-032.5/B-032.8; puro y sin DOM. |
| `frontend/src/lib/practice-scenarios.ts` | Runner de escenarios sintéticos dev (B-033.1): pianista robot puro que emite pulsaciones reales por el puerto de notas (submit con fuente `debug` en el montaje) en 7 escenarios: perfecta, siempre_tarde, siempre_equivocada, nunca_press, acorde_incompleto, mezcla con semilla (hash FNV-1a determinista por gate id, props fijas 50/30/20) y teclas_rapidas (el gesto corto del v1). Dos vías de conducción: en espera, el currentGate congelado — el clásico —; en flujo (modo espera apagado por el switch), el upcomingGate que sale en el snapshot: la pieza pasa por los gates sin congelarse. Duración de tecla natural = la duración escrita de la nota menos un hueco de seguridad de 120 ms (recortada a [60, 8000] ms); la suelta se mide contra el muro real del golpe. Ajuste 2026-11-07: el golpe se AGENDA con setTimeout al muro del gate (remaining por tempoFactor) — el poll-inmediato pulsaba 100–400 ms ANTES del instante score justo al soltar la anterior — con apócope por sondeo y cancelación en gate nuevo/stop; los sostenes son independientes por gate (pendingReleases: cada golpe agenda su suleta a muro+hold) — la adopción del gate siguiente no espera manos libres y los sostenes largos ya no tapan ni pierden el gate siguiente. Última carrera del día (log 0.5/1.5/2.0/3.5… sin pulso): CHORD_TOLERANCE_S de 5 ms en nextGate descartaba el gate en el disparo aterrizado algo tarde y el aborto era silencioso — ahora PRESS_LATE_TOLERANCE_S=0.25 admite el pulso ligero tarde («pasaban X s»), el apócope precede a la adopción y ningún desenlace queda sin traza (cancelado / golpe abandonado / puerta cerrada / sin plan). Con todos los gates ya pulsados el log también reveló el reloj del AudioContext detenido ~0.4–0.5 s en ventanas aleatorias (posición estática en plan→agenda→pulso→suelta; error del dispositivo, no del código) — vigilancia con trazas «motor reloj DETENIDO/reanudado» en el sondeo, sin cambiar el pulso. Y la cortada de la gracetilla final: un golpe por temporizador entre el vencimiento de una suleta y su sondeo dejaba una tecla fantasma que mataba la nota recién nacida (el 69 final) — flushDueReleases en firePress: el golpe pasa sus suletas vencidas antes de apretar y el orden lo decide el reloj de pared. Cuarta ronda (piezas con repeticiones): pendingReleases por teclar sueltas por pitch — releaseOverlappedPitches suelta YA el sostén de una tecla re-pulsada (re-ataque audible de la nota repetida; el sampler descartaba «ya sostenido» y la suleta conía la nueva) y flushDueReleases agrupa su traza por gate. | Sin DOM ni React; dependencias inyectadas (snapshot, submit, reloj, canEmit) como en gate-controller, testeable con reloj falso. Lo monta PracticeBridge solo en desarrollo; en producción ni se importa (flag en el import dinámico). Robot no reinventa el transporte ni decide pedagogía: solo habita el snapshot; la decisión sigue siendo del backend (B-032.6). |
| `frontend/src/lib/practice-scenarios.test.ts` | Tests del runner de escenarios (B-033.1): qué teclas pulsa cada escenario y cuándo (reloj falso), no repite gesto, suelta al cambiar de gate, silencio con la IA al control y fuera del modo espera, stop y relanzado limpios, sostén natural de la nota (y el gesto corto de teclas_rapidas) y determinismo exacto de `mezcla` por semilla. | Puro y sin DOM; el `submit` apunta a un registro local en vez del puerto real (el contrato no cambia), a la altura de los tests del gate-controller. |
| `backend/src/piano_mentor/practice_rules.py` | Reglas deterministas de strikes del modo espera (B-032.6/B-032.7): agregación por compás (measure_state, último outcome por gate), escalera 2 fallos → slow_down, 3 → give_hint, timeout → offer_demo (decide_strike_actions) y el puente con el agente (StrikeContext + decide_strikes que devuelve la AgentDecision). | Puro y sin E/S: recibe la ventana de señales (dedup por gate hecha por el servicio) y los recuentos de intervenciones ya ejecutadas (InterventionLimits: caps por compás y por sesión). Importa de agent.py; agent.py solo lo importa dentro de decide(), que es el único punto de decisión. Con ADR 0008 el silencio del gate no demuestra: ofrece la demostración y el alumno decide; los topes de la repetición («otra vez») son de la petición del alumno y viven en agent.py. |
| `backend/tests/test_practice_rules.py` | Tests de practice_rules.py (B-032.6/B-032.7): agregación por compás con el último outcome por gate, dedup, escalera de umbrales con la oferta de demostración, topes anti-bucle y decisiones completas. | módulo puro: los tests no tocan SQLite ni WebSocket. |
| `docs/decisions/0007-gate-strikes-single-decision.md` | ADR 0007: el grano del fallo lo mide el navegador (gate) y la decisión es por compás, determinista, con un solo punto de decisión (decide()); topes anti-bucle, return_control programado y rearme del gate al compás. | Cierre de la vertical B-032 (B-032.6); convive con el ADR 0004 y la evaluación batch de B-012.2. |
| `frontend/src/lib/gate-display.ts` | Visualización pura del gate esperado (B-032.8): el rebote de la cascada — sobrepasa la línea un margen proporcional a la nota (60 %, recortado a [150, 750] ms; el usuario lo subió paso a paso: 25 % → 40 % → 60 %, y con él el tope, para que se vea en notas medianas), rebobina suave (easing cuadrático, 150 ms) y queda quieta en el punto de pulsación; decayOffset_s desvanece el exceso del hit temprano y el retorno de una tecla errónea. | Sin DOM ni React; el motor (displayPosition_s) y el gate-controller lo consumen. El transporte queda congelado en gate.time_s: aquí solo se calcula el offset que se pinta. En waiting el schedule corre 1 segundo escalado por cada segundo de reloj, así que el sobresalto avanza a la misma velocidad que venía la barra. |
| `frontend/src/lib/gate-display.test.ts` | Tests del rebote visual del gate (B-032.8): sobresalto 60 %/recorte [150, 750] ms, avance lineal, rebobinado cuadrático, hold en la línea y desvanecimientos del hit/render del wrong. | Módulo puro sin DOM; el motor y el gate-controller lo consumen. |
| `frontend/src/lib/wait-mode-store.ts` | Estado del switch «Modo espera» del PlayerBar (B-033.2, petición del usuario): getWaitModeSnapshot/subscribeWaitMode y setWaitModeEnabled — con true (default) el transporte se congela en cada gate de práctica; con false la partitura no se congela y suena seguida (sin sesión no tiene efecto: el motor ya no congela fuera de práctica). | Puro, sin DOM ni React, referencia estable para useSyncExternalStore; lo escribe WaitModeSwitch y lo multiplica PlaybackArea con el modo de práctica al configurar los gates. Vive en memoria: al recargar vuelve al default activado. |
| `frontend/src/lib/practice-report.ts` | Lógica pura del informe de práctica (B-033.3, dev-only): texto de error amable por código (session_not_found → «no hay señales aún»), formateo del JSON con sangría legible y el nombre de archivo. La descarga vive en snapshot-pack desde B-033.5: baja el paquete .zip (informe + registro + grabación + LÉEME), no el JSON suelto. | El informe (trío PracticeReport) vive en el panel« Depurar» de SessionDebug y solo se empaqueta en dev; lo puro y testeable de él (errores, formato, nombre) vive aquí al estilo de lib, así los tests de Vitest en entorno node lo cubren sin DOM. |
| `frontend/src/lib/practice-report.test.ts` | Tests de los helpers puros del informe de práctica (B-033.3): texto de error amable del 404 estable (session_not_found describe la sesión sin señales), paso del mensaje del ApiError, genérico fuera de ApiError y formateo con sangría de 2. La descarga del paquete .zip (B-033.5) se prueba en snapshot-pack.test.ts. | Puro y sin DOM, al estilo de los demás tests de lib; la descarga (blob + ancla) nace en snapshot-pack y no se toca aquí. |
| `frontend/src/lib/wait-mode-store.test.ts` | Tests del almacén del modo espera (B-033.2): default activado, avisos solo al cambiar y reset del estado de módulo. | Puro y sin DOM, como los demás tests de almacenes. |
| `frontend/src/lib/score-scrub-preview.ts` | // description: Vista previa de posicion durante el scrub de la partitura (2026-12-27): ScoreStrip publica mientras arrastra la x bajo la aguja convertida a segundos de posicion (escala del schedule) y NoteFallGrid la lee por frame para adelantar/retroceder la cascada con suavizado, sin tocar el motor hasta soltar. Incluye scrubEasePosition (easing exponencial puro) y un store de modulo que solo avisa al cambiar activo/inactivo (no re-renderiza por frame). |  |
| `frontend/src/lib/score-scrub-preview.test.ts` | // description: Tests del store de vista previa del scrub: publicar/leer posicion, avisar solo al cambiar activo/inactivo, aceptar null/NaN como inactivo y easing monotono en ambos sentidos. |  |
| `frontend/src/lib/score-strip-store.ts` | Estado de la franja de partitura (B-037.2): expanded (colapsada por defecto) con setScoreStripExpanded y toggleScoreStrip, mismo patrón que wait-mode-store (useSyncExternalStore, snapshot inmutable). Vive en memoria: al recargar vuelve colapsada. | B-037.2; lo consumen ScoreStrip (toggles y cuerpo) y el modo inmersivo, que ScoreStrip aplica escribiendo html[data-immersive]. |
| `frontend/src/lib/score-xml.ts` | // description: MusicXML en memoria (B-037.2): getScoreXml(pieceId) pide GET /pieces/{id}/score una vez y cachea por pieza mientras dura la visita, incluida su simbología oculta por defecto (hidden_symbols, persistida por pieza en BD); isScoreUnsupported reconoce el código estable del backend y resetScoreXmlCache limpia la caché (tests). |  |
| `frontend/src/lib/score-scroll.ts` | Aguja de la franja (B-037.2) e interaccion (B-037.4): scoreXAt interpola linealmente DENTRO del compas (starts_s de la rejilla contra cajas de compas medidas en pixeles del SVG; el ultimo compas usa end_s o dura lo que el anterior) y scrollTranslate devuelve ancla − x SIN saturacion (modelo Flowkey: la aguja viaja hasta el ancla y ahi se planta); needleXAt satura la aguja a [0 | ancla]. timeAtX es la INVERSA para la interaccion: de la x del canvas al instante de partitura por biseccion de bordes derechos 2026-12-11: con el relleno izquierdo del canvas (igual al ancla), la primera medida nace YA bajo la aguja (x = ancla => translate 0) y la aguja vive en el centro toda la pieza; las funciones no cambian (las cajas se miden contra el canvas, el padding entra solo). |
| `frontend/src/lib/verovio-loader.ts` | Cargador de Verovio (B-037.2/B-037.3): singleton de la visita que importa dinamicamente verovio/wasm y verovio/esm, crea el toolkit una vez y renderiza el MusicXML a un SVG de tirada continua con stripOptions (breaks none, header/footer none, adjustPageHeight, STRIP_SCALE 40 SIN zoom — el 1.2x se probo y se retiro el mismo dia porque cortaba notas en la franja de 210 px, B-037.4 — y margenes de pagina a 0 para que el grabado llene sin blanco sobrante). Tras cargar construye el timemap (renderToMIDI) y expone notesStartingBetween(ms): los xml:id de las notas que EMPIEZAN en la ventana, para el resaltado en oro de B-037.3; y notePitchFor(xmlId) de B-037.4: el pitch MIDI de una nota pulsada en la partitura (getMIDIValuesForElement, exige el renderToMIDI previo) para dispararla en el teclado. Expone getTimemap(): el timemap completo para el diagnostico de sincronia (plan A), y getRenderedSvg(): el ultimo SVG completo para la captura PNG del pack de depuracion. | B-037.2/B-037.3/B-037.4; los dos import() son dinamicos para no pagar bundle ni WASM hasta abrir la franja y nunca en SSR. El toolkit no se destruye al cerrar la franja: recrear el modulo WASM es caro y se reutiliza al reabrir. El timemap comparte reloj con el motor porque score_xml exporta los cambios de tempo (B-037.3). Dependencia verovio@6.x (LGPL-3.0, avisada en THIRD_PARTY_NOTICES). |
| `frontend/src/lib/score-highlight.ts` | Resaltado de notas sonando en la partitura (B-037.3): diffSounding(current, next) devuelve {add, remove} con dedup del timemap; el rAF de ScoreStrip lo usa para tocar el DOM lo mínimo (classList add/remove), sin re-render de React. Puro y sin DOM, testeado en score-highlight.test.ts. | B-037.3; el timemap vive en verovio-loader (soundingNoteIdsAt) y el color es CSS (g.note.sounding → fill var(--gold)); aquí solo la matemática del diff mínimo. |
| `frontend/src/lib/score-capture.ts` | Captura PNG de la partitura COMPLETA para el pack .zip de depuracion: mide el SVG de Verovio ya renderizado (width/height o viewBox), lo rasteriza en un canvas con fondo blanco y lo exporta como PNG; si la tirada supera MAX_CAPTURE_WIDTH la reduce proporcionalmente para no rebasar los limites del canvas. | Dev-only; la parte pura (scoreSvgSize) se testea en node y la rasterizacion exige DOM/canvas (navegador). El SVG que se pasa es el mismo que pinta ScoreStrip (verovio-loader guarda el ultimo render). |
| `frontend/src/lib/score-capture.test.ts` | Tests de la captura de partitura: mide el tamano del SVG de Verovio por width/height o viewBox, rechaza SVG sin tamano y fija el ancho maximo de captura. | La rasterizacion (svgToPng) usa DOM/canvas y se prueba en el navegador; aqui solo la parte pura. |
| `frontend/src/lib/score-highlight.test.ts` | Tests del diff de resaltado (B-037.3): añade las que empiezan a sonar y quita las que cesan, no toca nada si el conjunto repite, vacío quita todo (stop), desde vacío añade todo e ignora duplicados del timemap. | Confianza en que el DOM del pentagrama solo se toca cuando cambia el conjunto de notas sonando. |
| `frontend/src/lib/score-scroll.test.ts` | Tests de la aguja y su inversa: bordes de compas, interpolacion lineal, ultimo compas con end_s y sin el, saturacion fuera de rango, cajas de mas, modelo Flowkey (scrollTranslate sin saturar, needleXAt a [0, ancla]) y timeAtX (B-037.4): mapeo x→tiempo, validacion de extremos (clic antes del inicio o pasado el fin satura), roundtrip con scoreXAt en todo el rango y compas unico sin fin. | B-037.2/B-037.4; fija el contrato de la sincronia partitura ↔ transporte y de la interaccion clic/arrastre. |
| `frontend/src/lib/score-xml.test.ts` | Tests de la caché de MusicXML y del estado de la franja: pide una vez y cachea por pieza (misma referencia), un error no deja caché caliente, isScoreUnsupported, y el almacén de la franja (arranca colapsada, toggle alterna, avisa solo al cambiar). | B-037.2; api-client se dobla con vi.mock, sin red. |
| `frontend/src/components/PlayerBar/WaitModeSwitch/WaitModeSwitch.tsx` | Switch «Modo espera» (B-033.2, petición del usuario): role=switch junto al tempo/firma del PlayerBar, activado por defecto; lee y escribe wait-mode-store. | PlaybackArea multiplica el estado con el modo de práctica al configurar los gates del motor. Sin sesión el switch no cambia nada (los gates solo existen en práctica). |
| `frontend/src/components/PlayerBar/WaitModeSwitch/WaitModeSwitch.module.css` | Estilos del switch «Modo espera» (B-033.2): píldora con pista y tirador, acento dorado activado y tono apagado inactivo. | Dev tanto como el PlayerBar; convive con el indicador de espera del panel de estado (B-032.5). |
| `frontend/src/lib/key-shadows.ts` | Sombras de teclas que pinta el reproductor (B-032.9): qué schedule ilumina el teclado según el modo — observar/demo la pieza entera, una mano la contraria del transporte, dos manos nada — y solo mientras suena de verdad (shadowsActive: solo playing). | Puro y sin DOM; lo consume Keyboard. La tecla del alumno se hunde solo por su entrada (el puerto de nota), nunca por el schedule: reutiliza el audible de B-032.4 y no duplica el filtro. La cascada no cambia (sigue con la pieza entera). |
| `frontend/src/lib/key-shadows.test.ts` | Tests de las sombras de teclas (B-032.9): schedule por modo (observar entero, una mano la contraria, dos manos vacío) y shadowsActive solo en playing (un gate congelado no marca nada aunque la posición esté en la nota). | Módulo puro sin DOM; la tecla del alumno entra por el puerto de nota (playedIds). |
| `frontend/src/lib/wav.ts` | Codificador WAV 16-bit mono (B-033.5): encodeWav16BitMono convierte muestras Float32 [-1..1] en un fichero .wav PCM mono 16-bit con cabecera RIFF/WAVE completa (44 bytes + datos). Puro y determinista: la grabación del modo depuración se convierte aquí a un formato sonable, universal y directo para la IA, sin librerías externas. | B-033.5; el mediaRecorder del navegador graba webm/opus, que ni suena ya bien en Windows ni conviene para archivar; decodificar y bajar a WAV mono 16-bit (~5.5 MB/min en 44.1 kHz) lo resuelve en el mismo navegador. Vive en src/lib por ser matemática de bytes, no DOM: PracticeRecorder la consume tras desconectar la grabación. |
| `frontend/src/lib/zip.ts` | Escritor de ZIP mínimo (B-033.5): buildStoreZip compone un .zip válido sin compresión (método STORE, el formato que la especificación exige admitir a todo descompresor) a partir de ficheros con nombre y datos UTF-8. Puro y determinista, sin dependencias externas: el paquete del informe (evaluación + registro + grabación + LÉEME) no necesita jszip ni weigh de 100 kB. | B-033.5; la matemática de bytes vive en src/lib, no en los componentes. Sin compresión también es determinista: mismo contenido y orden → mismo zip byte a byte. Los nombres van UTF-8 (flag提案 11) con separador '/', fecha DOS cifrada sobre la del paquete para que el orden dentro del zip sea estable. El ensamblado va por segmentos y buffer preasignado — NUNCA por spread (push(...megas del WAV) reventó la pila: «Maximum call stack size exceeded» solo con grabación rec). Y las cabeceras LOCALES usan los offsets del formato local: CRC en +14, tamaños en +18/+22 — copiados por error de los del central (+16/+20/+24) desplazaba 2 bytes y WinRAR tachaba el zip entero de dañado mientras Python (que lee por el central) lo daba por bueno; el test de regresión valida cada cabecera local como un extractor estricto. |
| `frontend/src/lib/practice-recorder.ts` | Grabadora del modo depuración (B-033.5): guarda el tap que publica usePlayback (AudioContext vigente + nodo donde el piano ya está sumado), añade un MediaStreamAudioDestinationNode como cable extra sin cortar el destino real, graba con MediaRecorder lo que suena y, al parar, decodifica y baja a WAV mono 16-bit (lib/wav.ts) que queda en memoria hasta la recarga de la pestaña. | B-033.5; la única pieza con navegador real del flujo rec (MediaRecorder, promesas de blob): el almacén rec-store decide CUANDO, esto decide COMO. La conversión nace de que el webm/opus del navegador no sirve para archivar: WAV mono 16-bit es el formato sonable que se pidió (nunca JSON/CSV). |
| `frontend/src/lib/rec-store.ts` | Almacén de la grabación «rec» del modo depuración (B-033.5): interruptor rec (apagado por defecto, sin memoria entre recargas), el tap de audio que publica usePlayback (AudioContext + nodo donde el sonido ya está sumado), el estado del flujo (idle/grabando/lista) y las reglas automáticas — empezar a grabar cuando suena algo de la IA (robot de escenarios o demostración) y parar cuando vuelve la calma. | B-033.5; módulo puro estilo session-store/practice-debug: sin DOM, los consumidores van con useSyncExternalStore. La grabación es TEMPORAL por definición (blob en memoria tras convertir a WAV, recarga = fuera, jamás localStorage ni back-end). Todo el mecanismo no existe en producción (no-op declarado). |
| `frontend/src/lib/snapshot-pack.ts` | El paquete descargable del informe (B-033.5): snapshot-package monta el .zip con los cuatro ficheros pedidos — informe.json (el informe consolidado con la evaluación y el summary), registro.txt (las líneas del Registro, robot + IA + trazas [audio]), grabacion.wav (la grabación rec si existe) y LÉEME.md (qué es cada cosa, contexto y avisos). Puro salvo la lectura del blob del audio, testeado en node; la descarga delega en saveBlob (file-download). | B-033.5/M-001.5; la matemática del zip vive en zip.ts, el WAV en wav.ts, la grabación en practice-recorder: aquí solo se ensambla el paquete y se redacta el LÉEME. El nombre del archivo sale de la pieza y de la fecha, como el del informe de B-033.3. En Android saveBlob usa el plugin nativo FileSaver (Descargas/PianoMentor). |
| `frontend/src/lib/snapshot-pack.test.ts` | Tests del codificador WAV mono 16-bit, del ZIP mínimo y del paquete del informe (B-033.5): crc32 con vectores conocidos, cabecera RIFF/WAVE/fmt/data con tamaños coherentes, acotado del rango y cuantización a 16 bits, loop del zip (STORE + orden + CRC verificable con readStoreZip), el nombre del paquete con tildes fuera, la selección de ficheros (solo existen los que hay; el LÉEME siempre), la regresión del paquete con grabación de 3 MB (el spread del WAV reventaba la pila; el ensamblado va por segmentos) y la regresión de las cabeceras locales con offsets estrictos +14/+18/+22 (WinRAR las validaba y el zip salía «dañado» aunque Python lo leyese bien). | Puro y sin DOM: los bytes se verifican con los propios helpers de lib (readStoreZip) y vectores de CRC-32 IEEE fijados a mano. |
| `frontend/src/lib/paquete-import.ts` | Importación del paquete .zip del informe para la pestaña LLM de Depurar (B-033.6): descomprime el zip en el navegador con readStoreZip (los paquetes son STORE), lee SOLO informe.json — el grabacion.wav no se interpreta y no sale del navegador, y registro.txt no viaja — y valida que sea un informe de práctica (session + summary con señales) con techo de 1 MB y error amable por camino (sin informe, re-comprimido, JSON corrupto, otra forma). | B-033.6; el zip puede contener cualquier cosa (el usuario lo elige), así que nada se fía: parseo defensivo y mensajes del aula. La única parte con navegador es la lectura del blob (arrayBuffer); el resto es puro y testeado en node. Su resultado alimenta el mismo pipeline de B-033.4 sin tocar el backend. |
| `frontend/src/lib/paquete-import.test.ts` | Tests de la importación del paquete .zip para la pestaña LLM (B-033.6): un paquete real de la casa (informe.json + grabacion.wav + LÉEME, montado con buildStoreZip) se importa con su ficha, y cada camino de error amable — zip sin informe, JSON corrupto, fichero ajeno/re-comprimido, informe sobre el techo y JSON que no es informe de práctica. | Puro salvo el blob (node ≥ 18 tiene Blob global): los zips de prueba salen del mismo escritor que produce los paquetes reales, así el round-trip es el de verdad. |
| `backend/src/piano_mentor/practice_channel.py` | Instrumentación de pérdida de señales de práctica en el WebSocket (B-033.8): contadores en memoria por sesión de eventos practice recibidos (válidos o no) vs persistidos de verdad en practice_signals, con lost como diferencia; counters() devuelve el bloque o None sin eventos, y el informe lo cita en execution.signals_emitted_vs_persisted. | Telemetría del canal vivo: memoria del proceso, no historia persistida (la API puede reiniciar y parte de cero); cierra la hipótesis 8 del diagnóstico de integridad. reset() es solo para tests. |
| `backend/tests/test_practice_integrity.py` | Tests de integridad del informe (B-033.8): estado terminal finished (cierre idempotente, note_on que no resucita, 404 estable), informe final ?final=true (409 session_not_finished con la sesión viva, 200 cerrada, on-demand intacto sin final), bloque execution (cola de la pasada, forma vacía todo null, duración de audio y contadores opcionales), contadores received/persisted/lost de practice_channel, y pasadas: señales con run_id vigente, POST /runs abre pasada, informe de la última pasada con señales con signal_count global, bloque runs comprimido, sesiones viejas → run 1 y determinismo del informe completo. | La BD queda aislada por conftest.py (la migración 0016 corre sola al abrir); las señales van por la vía real del servicio o con run_id directo, y una señal sin run_id prueba el DEFAULT 1 de las anteriores a la migración. |
| `backend/tests/test_piece_symbols.py` | Tests de la simbología por pieza (migración 0019): default por canción persistido en pieces.symbols al pedir /score (p45 densa oculta silencios; p01 todo visible), GET /pieces/{id}/symbols, PUT solo administrador (401 sin token, 403 auth_forbidden a cuenta normal, 200 admin con role admin, claves inválidas 400) y persistencia independiente por pieza. | La configuración vive en SQLite; el endpoint PUT exige require_admin (U-009.3). Corpus real bajo data/midi con caché de partituras en tmp. |
| `backend/tests/test_me_settings.py` | Tests de U-009.3: migración 0022 sobre base existente, GET/PATCH/PUT /me con defaults y validación, rol/level en AuthUser y promoción de ADMIN_EMAIL. | Identidad manual con contraseña; base temporal por test. |
| `backend/src/piano_mentor/migrations/0017_add_anticipated_to_practice_signals.sql` | Migración de la bandera de gates pasados sin congelación (B-033.9): practice_signals.anticipated INTEGER NOT NULL DEFAULT 0 — una señal sin bandera es una resolución normal del modo espera; con true, el gate se consumió sin congelarse (el bot toca con el modo espera auto-apagado). | El informe la expone en signals.items tal cual; summary no distingue (un hit es un hit). |
| `frontend/src/lib/ronda-final-store.ts` | Latch de fin de pieza + contador de señales de la ronda para el chip multimodo (B-033.8): rondaAlFinal se fija cuando el transporte llega al final (status stopped + position >= duration) y se resetea al iniciar ronda nueva (playing/preroll) o al cambiar de sesión; sobrevive al stop manual (que rebobina a 0) — por eso no se deriva en vivo de position_s. senalesRonda lo incrementa PracticeBridge por cada señal enviada; el chip solo pasa a «informe» con fin + señales > 0. | Puro, sin DOM ni React, referencia estable para useSyncExternalStore al estilo de wait-mode-store.ts; el sellado (POST /finish + /runs) lo dispara MentorChat al abrir el informe desde el chip. |
| `docs/issues/B-037/B-037.4.md` | Issue B-037.4: la partitura como instrumento (2026-12-07) — clic en nota/acorde suena por note-input, doble clic traslada con timeAtX y easing, arrastre con scrub y drop, validaciones y bloqueo, huecos pulsables, hover de acordes, radio+zoom, preroll seekado congelado con 3-2-1 y preroll exclusivo de la sesion de practica; incidente --write documentado. | Sub-issue de B-037 (vertical de la partitura). Cuatro iteraciones con verificacion en navegador el mismo dia; el motor gana play(countdownOnResume) y setPreroll(null). |
| `frontend/src/components/Spinner/Spinner.tsx` | Circulo de carga girando: el clasico del LoadingService DOM (aro dorado con el trazo que corre), extraido a componente compartido. | Lo consume el overlay global de carga (LoadingOverlay, el que se ve al abrir la pagina) y los estados de carga locales como la franja de partitura mientras Verovio renderiza. La animacion viaja en su modulo CSS: la regla global que la sostenia se perdio en la migracion a Tailwind. |
| `frontend/src/components/Spinner/Spinner.types.ts` | Props del Spinner: solo el tamano en px del cuadrado que envuelve al circulo. | El overlay mapea big/mid/small a 96/65/36; la franja de partitura usa 44. |
| `frontend/src/components/Spinner/Spinner.module.css` | Animacion del circulo de carga: giro continuo del aro y trazo que corre (dash), oro de la casa. | Restauracion de la animacion perdida del LoadingService DOM original (su regla global en globals.css se retiro en la migracion a Tailwind y las clases spinner/path quedaron sin keyframes). Keyframes dentro del modulo. |
| `frontend/src/components/LoadingOverlay/LoadingOverlay.tsx` | Overlay global de carga reutilizable (reemplaza SoundLoadingOverlay): estado del loading-service con barra real/indeterminada y el Spinner compartido girando. | Consume loadingService y se monta una vez en el layout dentro de TransportProvider. Su spinner era un svg inline con clases spinner/path SIN keyframes (la regla global de globals.css se perdio en la migracion a Tailwind): desde el 2026-12-09 usa el componente Spinner y la animacion volvio. |
| `frontend/src/lib/score-diagnostics.ts` | Diagnostico de sincronia partitura<->sonido (plan A 2026-12-11): analisis PURO sobre datos crudos — deriva de reloj (timemap Verovio ms contra la rejilla del motor, por primera nota de cada compas) y error de x pintada (la x que la aguja interpolaria por compas contra la x real de cada nota), mas liveClockDelta para la lectura en vivo. | El informe cuantifica las hipotesis del «va disparejo» sin corregir nada: relojes distintos (crecimiento = cambios de tempo; salto = anacrusa/repeticion) y espaciado no lineal intra-compas. Los mapas id->x/compas los mide ScoreStrip del SVG; los tests fijan el cero ideal, el crecimiento por tramos y el conteo desalineado. |
| `frontend/src/components/ScoreStrip/ScoreStripDiagnostics.types.ts` | Props del panel de diagnostico: el transporte (para el reloj en vivo), los datos crudos y el cierre. | null en input = sin grabado: el panel no se monta. |
| `frontend/src/components/ScoreStrip/ScoreStripDiagnostics.module.css` | Estilos del panel de diagnostico: tabla oscura monoespaciada con tokens de la casa (--panel, --gold), fija sobre la esquina inferior izquierda. | Dev-only: utilidad primero; filas de deriva coloreadas por umbral. |
| `frontend/src/components/ScoreStrip/ScoreStripDiagnostics.tsx` | Panel DEV-ONLY del diagnostico de sincronia: conteos (rejilla/pintados/notas/onsets), tabla de deriva de reloj por compas coloreada (verde<30ms, ambra<120, rojo), peores notas por error de x y lectura en vivo del delta de reloj a 4 Hz. Vive en DOS sitios (2026-12-11): overlay fijo de la franja (floating, toggle D) y pestaña «Partitura» del menú Depurar (inline) — se alimenta del almacén score-diag-store y del transporte por useTransport, sin props de datos. El botón «Limpiar y volver a medir» vacía el snapshot y pide re-medición. B-037.5: el botón «Pack .zip» baja el paquete de sincronía (momento + cruce por mano + mapa + timemap + notas + MusicXML + captura PNG de la partitura completa) con las fuentes pedidas al backend solo en piezas de catálogo; estados busy/ok/error inline. | El toggle que lo abre solo existe en development (plan A: instrumento de medicion, no correccion). El informe es puro (score-diagnostics); los datos crudos los mide ScoreStrip. Sin grabado no se monta. |
| `frontend/src/lib/score-diagnostics.test.ts` | Tests del diagnostico: cero ideal con geometria proporcional, desfase creciente por tramos, conteo desalineado, error de x pintada y delta en vivo. | Geometrias sinteticas de 4 compases de 100 px; fija que el informe solo mide. |
| `frontend/src/lib/score-diag-store.test.ts` | Tests del almacen del diagnostico: publicacion con deduplicacion, stamp creciente, limpieza avisada y peticion de re-medida. | El reset limpia el estado de modulo entre tests. |
| `frontend/src/lib/score-diag-store.ts` | Almacen del snapshot medido por el diagnostico de sincronia (plan A): ScoreStrip publica los mapas id->x/id->compas y las cajas tras cada medicion; el panel los consume donde este montado (franja o Depurar), y el boton «Limpiar y volver a medir» limpia el snapshot y pide re-medir via requestScoreDiagRemeasure. B-037.5: publica también noteStaff (id de nota → pentagrama dentro de su compás: 0 derecha, 1 izquierda) para el cruce por mano del pack de sincronía. | Mismo patron que score-strip-store (useSyncExternalStore, snapshot inmutable); vive en memoria y es DEV-ONLY. Publicar deduplica (medicion identica = sin aviso); dos juegos de listeners: datos (React) y re-medicion (ScoreStrip). |
| `frontend/src/lib/assets-case.test.ts` | Guardian del casing de assets: cada ruta /assets/... literal del codigo (ts/tsx/css) debe existir en public/ con exactamente las mismas mayusculas y minusculas, y los nombres de las plantillas dinamicas (p. ej. icon: \X\" para icons/${icon}.svg) deben existir con ese casing." | El despliegue corre en Linux (case-sensitive) y el desarrollo en Windows (case-insensitive): una referencia Info.svg para info.svg funciona en local y da 404 en produccion (Googlebot llego a indexar el 404). Compara contra el listado real del directorio, no contra stat, porque el fs de Windows no distingue mayusculas. Ejecutar con `npm run test`. |
| `frontend/src/lib/score-clock.ts` | Mapa onset→x desde el timemap (plan B, B-037.5): renormaliza cada onset del timemap de Verovio al reloj de la rejilla por compás (verovioStart(k) contra gridStart(k), mapa lineal por tramos con punto final en el fin de la pieza) — el supuesto «el XML comparte reloj con el motor» es falso en corpus con compases desbordados (Ase's Death: +4.8 s cada 4 compases hasta 52.8 s). Expone la aguja interpolando entre las x pintadas de los onsets (onsetXAt, con preroll extrapolado), la ventana de ids para el oro (onsetIdsInWindow) y la inversa para la interacción (onsetTimeAt). | Puro y testeable sin DOM (score-clock.test.ts). Null sin timemap/rejilla/cajas → los consumidores caen al lineal de score-scroll (comportamiento de siempre, piezas sanas). La deriva que mide el diagnóstico plan A queda como métrica de calidad de corpus. |
| `frontend/src/lib/score-clock.test.ts` | Tests del mapa onset→x (plan B, B-037.5): renormalización con relojes desalineados (el primer onset de cada compás cae en su gridStart), ritmo intra-compás conservado (fracción del compás escrito), caso ideal degenerado, preroll extrapolado, saturaciones de la aguja, ventana de ids del oro, inversa ida-y-vuelta, anclas no-monótonas filtradas y fallbacks (sin timemap, sin x). | Puro y sin DOM, como score-diagnostics.test.ts. |
| `frontend/src/lib/sync-pack.ts` | Pack de sincronía partitura<->cascada (B-037.5): captura el instante (aguja, oro por ventana de rejilla, cascada congelada, notas MIDI en horizonte), cruce escrito<->MIDI compás a compás POR MANO (parseo del MusicXML renormalizado a rejilla) con los desacuerdos marcados, mapa de anclas, informe plan A y captura PNG de la partitura completa (partitura.png); lo ensambla en .zip (zip.ts) con README y lo baja, para depurar el desfase con agentes externos. Dev-only; puro salvo la descarga, que delega en saveBlob (file-download). | Mismo patrón que snapshot-pack (B-033.5/M-001.5): usa las MISMAS funciones que la UI (buildOnsetMap, onsetIdsInWindow, onsetXAt, fallingNotes, analyzeScoreSync, musicalPosition), así que describe lo que la pantalla pinta. El botón vive en el panel de diagnóstico de la franja (ScoreStripDiagnostics); en Android el zip se guarda con FileSaver. |
| `backend/src/piano_mentor/migrations/0019_add_piece_symbols.sql` | Configuracion de simbolos de la partitura por pieza (JSON de claves ocultas). | `symbols` guarda un objeto JSON {hidden": [...]} con las claves de" |
| `backend/src/piano_mentor/migrations/0020_add_music_profile.sql` | Migración del perfil musical (U-009.4): columnas default_hand y weekly_goal_minutes en users. | level y genres ya venían de 0009; NULL equivale a los defaults both y 90 minutos. |
| `backend/src/piano_mentor/migrations/0022_add_user_role.sql` | Migración de rol de usuario (U-009.3): columna role TEXT NOT NULL DEFAULT 'user' y promoción de la cuenta admin histórica a admin. | Se aplica sobre bases existentes sin perder datos; require_admin y AuthUser leen role. |
| `backend/src/piano_mentor/migrations/0021_add_user_preferences.sql` | Migración de preferencias de usuario (U-009.5): columna preferences TEXT en users con JSON. | NULL = defaults; de momento guarda {"practice": {...}} y U-009.3 añadirá role en 0022. |
| `frontend/scripts/build-android.mjs` | Runner del build Android (export estático): lanza `next build` con APP_TARGET=android y verifica páginas estáticas, ausencia de route handlers/proxy/NextAuth, assets empaquetados (120 muestras, Swiper, fuentes, docs, portadas, chunk de Verovio) y ausencia de Google Fonts, CDN o localhost en HTML/JS/CSS. | M-001.2/M-001.3/M-001.4; `npm run build:android`. Capacitor copia out/ al APK con `npm run android:sync`. ANDROID_ALLOW_LOCAL_API=1 solo para builds E2E contra backend local (no se usa en producción). |
| `frontend/scripts/build-android-release.mjs` | Build de release firmado (M-001.8): export estático con URLs fijas de producción, cap sync, gradlew assembleRelease/bundleRelease con la firma de release, verificación con apksigner (vía apksigner.jar) y jarsigner, y copia de APK/AAB a frontend/android/dist con SHA-256. | npm run android:release (ambos), android:apk:release y android:aab:release. Localiza JDK 21 (JAVA_HOME válido o java del PATH) y el Android SDK (ANDROID_HOME o local.properties). El keystore vive fuera del repo. |
| `frontend/scripts/build-store-assets.mjs` | Genera los activos de ficha de Play Store que no dependen del dispositivo (M-001.8): icono 512x512 y feature graphic 1024x500 a partir de Logo.svg y los colores de marca en docs/store. | npm run store:assets; las capturas landscape se obtienen del dispositivo real. |
| `frontend/src/app/(home)/HomePractice.tsx` | Puente cliente de la portada: lee el id de sesión de la ubicación (?session= en la app, /{uuid} en la web) y monta PracticeBridge. | M-001.2; la práctica sigue compartiendo layout con la portada, así el piano y el chat no se remontan al abrir una sesión. |
| `frontend/src/app/ajustes/page.tsx` | Página estática /ajustes: monta en cliente la sección que llega por ?s= (app) o /ajustes/{slug} (web). | M-001.2; sustituye al catch-all [[...seccion]] para que el export estático no necesite rutas dinámicas. |
| `frontend/src/app/ajustes/AjustesClient.tsx` | Resuelve en cliente la sección de ajustes activa, redirige /ajustes a la sección por defecto y avisa si el slug no existe. | M-001.2; la página ya es estática y el slug llega por ?s= (app) o por el path (web, rewrite del proxy). No añade funcionalidad a las secciones placeholder. |
| `frontend/src/app/practice/page.tsx` | Compatibilidad estática de la ruta antigua de práctica: /practice?session=<id> redirige en cliente a la portada con la sesión. | M-001.2; en la web /practice/{id} lo redirige antes el proxy a /{id}. Sin sesión, vuelve a la portada. |
| `frontend/src/app/practice/PracticeRedirect.tsx` | Redirección cliente de /practice?session=<id> a la portada: /?session=<id> en la app o /{id} en la web. | M-001.2; la página es estática y lee el id del query con los helpers de rutas. |
| `frontend/src/app/recuperar/page.tsx` | Página estática /recuperar: monta RecoverGate, que decide entre el formulario de solicitud y el de nueva contraseña. | M-001.2; en la app el token llega en ?token= y en la web el proxy reescribe /recuperar/{token} a /recuperar?token={token}. |
| `frontend/src/app/recuperar/RecoverGate.tsx` | Decide en cliente qué formulario de recuperación mostrar según haya token o no en la ubicación. | M-001.2; en la app el token llega en ?token= y en la web (rewrite del proxy) en el path /recuperar/{token}. |
| `frontend/src/app/recuperar/ResetPasswordClient.tsx` | Cliente del formulario de nueva contraseña: lee el token de la ubicación y envía la nueva contraseña al backend. | M-001.2; movido de recuperar/[token] a recuperar/ y recibe el token como prop desde RecoverGate; usa los helpers de rutas para el enlace de vuelta. |
| `frontend/src/app/recuperar/ResetPasswordForm.tsx` | Formulario de restablecimiento de contraseña con validación y estados de envío. | M-001.2/M-001.3; tras actualizar la contraseña redirige al login con router.replace(homeRoute()), compatible con web y export estático Android. |
| `frontend/src/app/fonts.ts` | Punto único de carga de la fuente Manrope (next/font/local) para el layout global. | M-001.4; Manrope viaja como woff2 en src/app/fonts/ y el build web/Android no depende de Google Fonts ni de la red. Licencia OFL en public/fonts/OFL-Manrope.txt. |
| `frontend/src/app/fonts/` | Manrope variable (woff2) usada por next/font/local en fonts.ts. | M-001.4; next/font/local la copia con hash a _next/static/media; la licencia OFL viaja en public/fonts. |
| `frontend/public/fonts/` | Fuentes locales empaquetadas (JetBrains Mono, Material Symbols Outlined), licencias OFL/Apache, README y Manrope para el bundle web. | M-001.4; se sirven desde https://localhost en el APK y desde /fonts en la web; sin peticiones a Google Fonts. |
| `frontend/src/components/Settings/SettingsAdminGate/SettingsAdminGate.tsx` | Puerta cliente de las secciones de administración de /ajustes (U-009.3): pinta el contenido solo con rol admin y avisa si no lo es. | El rol llega confirmado por el backend en AuthUser; no sustituye al 403. |
| `frontend/src/components/Settings/SettingsAdminGate/SettingsAdminGate.types.ts` | Props de la puerta de administración de ajustes: contenido admin que solo se pinta con rol confirmado. | U-009.3. |
| `frontend/src/components/Settings/SettingsGuard/SettingsGuard.tsx` | Guard cliente de /ajustes: comprueba la sesión (fetchSignedIn) y solo entonces pinta el contenido; si es anónima redirige a la portada. | M-001.2/M-001.3; sustituye al auth() de servidor para que el mismo layout sirva en la web y en el export estático Android. Se suscribe a la fachada de sesión para reaccionar al logout/caducidad sin recarga en Android. |
| `frontend/src/components/Settings/SettingsGuard/SettingsGuard.types.ts` | Props del guard de sesión de /ajustes: el contenido protegido (layout completo de ajustes). | M-001.2. |
| `frontend/src/components/Settings/settings-sections.ts` | Catálogo de secciones de /ajustes (slug, etiqueta, icono, grupo y fase) y helpers de ruta y de sección activa, con rutas distintas por target (web /ajustes/{slug}; app /ajustes?s={slug}). | U-009/M-001.2; settingsHref, resolveActiveSlugFromLocation, resolveSettingsPage y findSettingsSection se apoyan en app-routes para no repartir condiciones de plataforma. |
| `frontend/src/lib/app-routes.ts` | Helpers puros de rutas de la app (web vs Android) para centralizar las URLs con path (web) y con query (app) sin repartir condiciones de plataforma por los componentes. | M-001.2; la web conserva /{id}, /recuperar/{token} y /ajustes/{seccion}; el export estático Android usa /?session=, /recuperar?token= y /ajustes?s=. |
| `frontend/src/lib/app-routes.test.ts` | Tests puros de los helpers de rutas web/Android: construcción de URLs y lectura de parámetros (sesión, recuperación y ajustes). | M-001.2; sin DOM ni hooks de Next, se prueba la capa pura que usan las rutas estáticas de la app y las páginas web. |
| `frontend/src/lib/web-rewrites.ts` | Traducción pura de las URLs históricas de la web (path) a las rutas query que sirve el árbol estático: /{uuid}, /practice/{id}, /recuperar/{token} y /ajustes/{slug}. | M-001.2; la consume proxy.web.ts del build web para conservar la URL visible con rewrite (y redirigir /practice/{id}). El build Android no incluye el proxy ni necesita estas reglas. |
| `frontend/src/lib/web-rewrites.test.ts` | Tests puros de la traducción de URLs históricas de la web a las páginas query (rewrites) y de la redirección de la ruta antigua de práctica. | M-001.2; sin servidor ni proxy real, se prueba la decisión que aplica proxy.web.ts y que el resto de rutas pasan sin tocar. |
| `frontend/src/lib/settings-access.ts` | Decisión pura del guard de sesión de /ajustes a partir del resultado de la consulta de sesión cliente. | M-001.2; sin DOM para poder probar los tres estados (comprobando, permitido, redirigir a la portada). |
| `frontend/src/lib/settings-access.test.ts` | Tests puros del guard cliente de /ajustes: comprobando, permitido con sesión y redirección sin sesión. | M-001.2; sin DOM ni hooks, se prueba la decisión que usa SettingsGuard. |
| `frontend/src/lib/use-app-routes.ts` | Hook cliente que expone pathname y query visibles para resolver las rutas de la app y de la web con los helpers puros de app-routes. | M-001.2. No usa useSearchParams (obligaría a Suspense y a renderizar en cliente todo el árbol del export): lee window.location, se suscribe a pushState/replaceState/popstate y normaliza la instantánea de servidor/hidratación a la página estática sin query para evitar desajustes de hidratación (#418). |
| `frontend/src/proxy.web.ts` | Proxy del build web: conserva las URLs actuales (/{uuid}, /recuperar/{token}, /ajustes/{slug}) con rewrite a las páginas query y redirige /practice/{id} a /{id}. | M-001.2; la extensión .web.ts lo excluye del build Android (allí no hay servidor ni proxy) gracias a pageExtensions de next.config.ts. Solo actúa sobre las formas históricas; el resto de rutas siguen de largo. |
| `frontend/src/lib/auth-provider.types.ts` | Tipos compartidos de la sesión: AuthSessionInfo, SignInResult, AuthProvider, sesión anónima y isInvalidAuthError (solo auth_invalid_token/header/missing). | M-001.3; sin DOM ni Next/Capacitor para que la fachada y el núcleo Android se prueben con dobles puros. |
| `frontend/src/lib/auth-provider.ts` | Proveedor de sesión web: mantiene NextAuth (GET /api/auth/session y signIn/signOut de next-auth/react) detrás de la fachada común y recarga la página al cambiar sesión. | M-001.3; es el único fichero de cliente que importa next-auth/react. El build Android lo sustituye por auth-provider.android.ts; los tests usan esta versión. |
| `frontend/src/lib/auth-provider.test.ts` | Tests del proveedor web con next-auth/react simulado: lectura de /api/auth/session con cache no-store, normalización a anónima, login por contraseña (redirect:false), autologin, Google, signOut/invalidate y recarga. | M-001.3; comprueba que la web conserva el comportamiento de NextAuth. |
| `frontend/src/lib/auth-provider.android.ts` | Proveedor de sesión Android: conecta el núcleo auth-android-provider con los plugins Capacitor SecureSession y GoogleAuth y con api-client, e inyecta NEXT_PUBLIC_GOOGLE_CLIENT_ID y el aviso de caducidad (requestLogin). | M-001.3; el build Android resuelve ./auth-provider a este fichero (resolveExtensions de next.config.ts) y no incluye next-auth/react. |
| `frontend/src/lib/auth-provider.android.test.ts` | Tests de la adaptación Android con @capacitor/core y api-client simulados: login con SecureSession, canje del id_token con GoogleAuth + serverClientId y aviso sin cliente configurado. | M-001.3; valida el contrato de la capa de plataforma sin dispositivo ni red. |
| `frontend/src/lib/auth-android-provider.ts` | Núcleo del proveedor Android sin dependencias nativas: login por contraseña contra FastAPI, canje de id_token de Google, lectura del exp del JWT, caducidad local, persistencia en almacén inyectado, suscripción y limpieza. | M-001.3; lo cubre auth-android-provider.test.ts con reloj, almacén, Google y backend simulados. U-009.3 persiste y normaliza role/level. |
| `frontend/src/lib/auth-android-provider.test.ts` | Tests del núcleo Android: jwtExpiryMs, login por contraseña, errores del backend y del almacén, Google (canje, cancelación, sin cuentas), sesión corrupta/caducada, 12 h, invalidación, logout y suscripción. | M-001.3; sin red ni Android reales. |
| `frontend/src/lib/auth-client.ts` | Fachada de sesión parametrizada por AuthProvider: getSession/fetchAuthSession/fetchSignedIn con caché por visita, getToken, signInWithPassword, signInWithGoogle, signOut, resetSignedIn, subscribeAuthSession e invalidateSession deduplicada. | M-001.3; la instancia real la crea auth-session.ts; la cubren auth-client.test.ts. |
| `frontend/src/lib/auth-client.test.ts` | Tests de la fachada con proveedor simulado: caché compartida, getToken local o cacheado, reset, login correcto/fallido, suscripción, logout e invalidación deduplicada con apertura del modal solo si no recarga. | M-001.3; sin DOM (window simulado para el evento). |
| `frontend/src/lib/auth-token.ts` | Registro mínimo que conecta api-client con la sesión sin import circular: getAccessToken, resetAuthTokenCache y notifyAuthInvalid; sin proveedor delega en el respaldo de plataforma. | M-001.3; auth-session registra su getToken/invalidate al cargarse; permite mantener api-client.test.ts sin fachada. |
| `frontend/src/lib/auth-token.test.ts` | Tests del registro de token: respaldo /api/auth/session con caché, proveedor registrado, cabecera Bearer en getPieceNotes y aviso de 401 auth_invalid_token solo en llamadas autenticadas (no en login/reset-password). | M-001.3; sin red real. |
| `frontend/src/lib/auth-token-fallback.ts` | Respaldo web/test del token de sesión cuando no hay proveedor registrado: lee GET /api/auth/session una vez por visita y cachea la promesa. | M-001.3; el build Android lo sustituye por auth-token-fallback.android.ts. |
| `frontend/src/lib/auth-token-fallback.android.ts` | Respaldo Android del token: devuelve null siempre, porque la fachada registra el proveedor nativo antes de cualquier llamada y el bundle no debe referenciar /api/auth/session. | M-001.3; resuelto por resolveExtensions en el export Android. |
| `frontend/src/lib/auth-events.ts` | Señal de «pide login» entre sesión y cabecera: requestLogin dispara piano-mentor:open-login y recuerda la petición pendiente; consumeLoginRequest la devuelve y limpia. | M-001.3; la usan la caducidad local del JWT y la invalidación por 401 para abrir el modal aunque la cabecera aún no estuviera montada. |
| `frontend/src/lib/auth-events.test.ts` | Tests de la señal de login: evento piano-mentor:open-login, petición pendiente hasta consumir y comportamiento sin window. | M-001.3. |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/SecureSessionPlugin.java` | Plugin Capacitor propio (SecureSession): guarda el JSON de sesión cifrado con AES-GCM y clave AES-256 no exportable del Android Keystore en SharedPreferences, con get/set/clear y limpieza si la clave se invalida. | M-001.3; nunca se usa localStorage para el token. |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/GoogleAuthPlugin.java` | Plugin Capacitor propio (GoogleAuth): pide id_token con Credential Manager (GetGoogleIdOption + serverClientId) y lo devuelve a JS; traduce cancelación, ausencia de cuentas y errores a códigos estables. | M-001.3; el JS lo canjea en POST /api/v1/auth/session con el cliente web como aud. |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/MainActivity.java` | Actividad principal Capacitor: fija AppTheme.NoActionBar y FEATURE_NO_TITLE antes de super.onCreate (M-001.7: evita la ActionBar nativa que tapaba la cabecera web), edge-to-edge con barras transparentes e iconos claros, registra los plugins propios (SecureSession, GoogleAuth, KeepAwake, FileSaver, NativeMidi) antes del Bridge, inyecta las safe areas de decorView como variables CSS --safe-* (en cambios de insets y onPageFinished), configura la WebView (sin zoom, sin overscroll, fondo navy) y sirve el HTML estático de rutas directas para evitar errores de hidratación. | M-001.2/M-001.3/M-001.5/M-001.6/M-001.7; el WebView local es https://localhost, adjustResize para el teclado virtual y los enlaces externos (correo) los abre el navegador vía BridgeWebViewClient. Las safe areas se leen en decorView porque en android.R.id.content los insets llegan deformados en landscape; se dividen por density para pasarlas a píxeles CSS. M-001.7: BridgeActivity.onCreate llama a super.onCreate antes de su setTheme, por eso el tema sin ActionBar y FEATURE_NO_TITLE se piden antes de super. |
| `frontend/android/app/src/main/res/values/styles.xml` | Temas Android de la app: AppTheme, AppTheme.NoActionBar y AppTheme.NoActionBarLaunch (Theme.SplashScreen con fondo splash y, desde M-001.7, windowActionBar=false, windowNoTitle=true y postSplashScreenTheme=AppTheme.NoActionBar). | M-001.1/M-001.7; sin esas banderas AppCompat crea una ActionBar nativa con el tema de lanzamiento porque BridgeActivity fija el tema NoActionBar después de super.onCreate. |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/KeepAwakePlugin.java` | Plugin Capacitor propio (KeepAwake): añade o quita FLAG_KEEP_SCREEN_ON en la ventana de la actividad según enabled. | M-001.5; lo llama setKeepAwake desde TransportProvider con la regla screen-awake.ts (sesión abierta o transporte en marcha). |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/FileSaverPlugin.java` | Plugin Capacitor propio (FileSaver): guardado por chunks en base64 (begin/append/finish/abort), temporal en caché y publicación en Descargas/PianoMentor con MediaStore.Downloads en Android 10+ (almacenamiento propio de la app en versiones anteriores) y aviso Toast. | M-001.5; lo usa file-download.android.ts para los Blob de snapshot-pack/sync-pack, que el ancla download de WebView no guarda. Sin permisos de almacenamiento. |
| `frontend/android/app/src/main/java/com/androsdev/pianomentoria/app/NativeMidiPlugin.java` | Plugin Capacitor propio (NativeMidi): usa android.media.midi para listar teclados USB/Bluetooth/virtuales con puerto de salida, abrirlos (permiso USB del sistema al abrir), conectar un MidiReceiver a cada MidiOutputPort y emitir midiMessage con bytes crudos y timeStamp monotónico en ms; devicesChanged publica dispositivos y permiso; cierra todo al parar o destruir. | M-001.6; el parser de notas sigue en JS (parseMidiMessage). Sin permisos Bluetooth añadidos: el escaneo BLE (openBluetoothDevice) queda pendiente de hardware y documentado como no verificado; sin hardware USB se verificó con el teclado virtual de debug. |
| `frontend/android/app/src/debug/java/com/androsdev/pianomentoria/app/DebugVirtualMidiService.java` | Servicio MidiDeviceService solo debug que expone un teclado MIDI virtual «Teclado MIDI de prueba» y alterna note_on/note_off de Do central cada 700 ms cuando el host conecta a su puerto de salida. | M-001.6; permite verificar NativeMidi de extremo a extremo en dispositivo real sin teclado USB. No existe en release. |
| `frontend/android/app/src/debug/res/xml/debug_midi_device.xml` | Metadatos XML del dispositivo MIDI virtual de debug (un input-port y un output-port) para DebugVirtualMidiService. | M-001.6; solo se empaqueta en builds debug. |
| `frontend/android/app/src/main/AndroidManifest.xml` | Manifiesto principal: sensorLandscape, adjustResize, enableOnBackInvokedCallback, usesCleartextTraffic=false, INTERNET y usb.host como feature no obligatoria. | M-001.1/M-001.5/M-001.6; release sin tráfico cleartext; el overlay src/debug/AndroidManifest.xml permite cleartext y declara el MIDI virtual de prueba solo en debug. |
| `frontend/android/app/src/debug/AndroidManifest.xml` | Overlay de debug: usesCleartextTraffic=true con tools:replace sobre el manifiesto principal y servicio DebugVirtualMidiService con permiso BIND_MIDI_DEVICE_SERVICE, enabled=${debugVirtualMidiEnabled}. | M-001.5/M-001.6; solo los builds debug pueden hablar con http://localhost (adb reverse); el MIDI virtual queda desactivado salvo `-PvirtualMidi=true` para no sonar en cada arranque debug. Release mantiene usesCleartextTraffic=false y no incluye el servicio. |
| `frontend/src/lib/native-midi-adapter.ts` | Adaptador puro del plugin MIDI nativo: implementa MidiAccessLike sobre NativeMidi (inputs con nombre, midiMessage a bytes crudos, devicesChanged→onstatechange y permiso), alinea el timeStamp monotónico con performance.now(), reutiliza parseMidiMessage para seguir las notas pulsadas y emite note_off sintéticos al desenchufar o hacer dispose. | M-001.6; así connectWebMidi, syncMidiFromAccess y los tests de web-midi no cambian. Probado en native-midi-adapter.test.ts con un plugin falso. |
| `frontend/src/lib/native-midi-adapter.test.ts` | Tests del adaptador MIDI nativo con un NativeMidiPluginLike falso: snapshot de teclados, notas con t_ms convertido, fallback de reloj, hot-plug con suelta de notas colgadas, permiso denegado, dispose y plugin no soportado. | M-001.6; se ejecuta con npm test. |
| `frontend/src/lib/native-midi.ts` | Fachada web (no-op) del MIDI nativo Android: isNativeMidiSupported devuelve false y requestNativeMidi null; en navegador se sigue usando Web MIDI. | M-001.6; el build Android resuelve native-midi.android.ts por el orden de extensiones de next.config.ts. |
| `frontend/src/lib/native-midi.android.ts` | MIDI nativo Android: registra el plugin Capacitor NativeMidi, expone isNativeMidiSupported=true y devuelve createNativeMidiAccess sobre NativeMidi. | M-001.6; lo consume TransportProvider; si el plugin falla devuelve null y MidiStatus muestra el permiso denegado honesto. |
| `frontend/src/lib/native-shell.ts` | Fachada web (no-op) del shell nativo Android: initNativeShell, setKeepAwake y subscribeNativeAppState no hacen nada en navegador. | M-001.5; el build Android resuelve native-shell.android.ts por el orden de extensiones de next.config.ts. |
| `frontend/src/lib/native-shell.android.ts` | Shell nativo Android: listener backButton de @capacitor/app (historial con Navigation API, doble pulsación con práctica activa y aviso, salida con exitApp), subscribeNativeAppState para pausar al segundo plano y puente al plugin KeepAwake. | M-001.5; el botón atrás usa navigation.canGoBack/back porque WebView.canGoBack no cuenta los pushState de Next. La decisión pura está en native-back.ts. |
| `frontend/src/lib/native-back.ts` | Decisión pura del botón atrás nativo: historial primero, salida directa en raíz sin práctica y confirmación con segunda pulsación en EXIT_CONFIRM_MS (2 s) si hay práctica activa. | M-001.5; probada en native-back.test.ts. |
| `frontend/src/lib/native-back.test.ts` | Tests de la decisión del botón atrás: historial, salida sin práctica, primera pulsación de confirmación, segunda dentro del margen, margen vencido y reloj invertido. | M-001.5; se ejecuta con npm test. |
| `frontend/src/lib/screen-awake.ts` | Regla pura de pantalla encendida: true con sesión abierta o transporte en playing/preroll/waiting. | M-001.5; la consume TransportProvider para llamar a setKeepAwake. |
| `frontend/src/lib/screen-awake.test.ts` | Tests de shouldKeepScreenAwake para los cinco estados del transporte con y sin sesión. | M-001.5; se ejecuta con npm test. |
| `frontend/src/lib/file-download.ts` | Descarga web de un Blob con URL.createObjectURL y ancla download (comportamiento previo de snapshot-pack/sync-pack). | M-001.5; en Android se resuelve file-download.android.ts. |
| `frontend/src/lib/file-download.android.ts` | Descarga Android de un Blob mediante el plugin FileSaver: lee el Blob, lo trocea en chunks de 512 KiB en base64 y llama a begin/append/finish con abort en caso de error. | M-001.5; resuelto por resolveExtensions en APP_TARGET=android; evita el límite de un único puente base64 y guarda en Descargas/PianoMentor. |
| `frontend/src/components/NativeShellBridge.tsx` | Puente cliente sin DOM que llama a initNativeShell una vez al montar el layout raíz (botón atrás nativo; no-op en web). | M-001.5; va en el layout raíz para cubrir todas las rutas. |
| `frontend/android/app/build.gradle` | Build Gradle de la app Android: SDK, aplicación com.androsdev.pianomentoria.app, versión desde version.properties, firma de release condicional leída de variables PM_KEYSTORE_* o de keystore.properties git-ignorado, guard que impide assembleRelease/bundleRelease sin firma, placeholder debugVirtualMidiEnabled (false salvo -PvirtualMidi=true) y dependencias (Capacitor, AndroidX, Credential Manager/Google ID desde M-001.3). | M-001.1/M-001.3/M-001.6/M-001.8; añade androidx.credentials 1.6.0, credentials-play-services-auth 1.6.0, googleid 1.2.1 y play-services-auth 22.0.0. El keystore de release está en E:/Proyectos/PianoMentor-secrets (fuera del repo). |
| `frontend/android/version.properties` | Versión de la app Android leída por app/build.gradle: versionCode=1 y versionName=1.0.0 con la regla de incremento documentada. | M-001.8; versionCode sube de 1 en 1 en cada subida a Play y versionName sigue SemVer. |
| `docs/store/README.md` | Ficha de Play Store (M-001.8): activos de tienda, textos es-ES (nombre, descripción corta/larga, categoría), borrador de Data Safety, permisos justificados, política WebView y pendientes legales antes de publicar (aviso legal con placeholders, borrado de cuenta). | No se ha subido nada a Play Console; el login Google del APK release necesita registrar antes la SHA-1 de release en Google Cloud. |
| `docs/store/icon-512.png` | Icono 512x512 de la ficha de Play Store generado desde Logo.svg sobre navy. | M-001.8; regenerable con npm run store:assets. |
| `docs/store/feature-graphic-1024x500.png` | Feature graphic 1024x500 de la ficha de Play Store (logo, PianoMentor AI y claim). | M-001.8; regenerable con npm run store:assets. |
| `.opencode/plugins/piano-mentor-worktrees/index.js` | Plugin OpenCode que registra la estrategia de worktrees de PianoMentor AI (creador de ramas del agente principal) para verticales nuevas. | Al crear un worktree con worktree_create delega en strategy.js; sustituye al git por defecto mientras el plugin esté cargado. |
| `.opencode/plugins/piano-mentor-worktrees/strategy.js` | Estrategia de worktrees: los crea en E:\Proyectos\PianoMentor-worktrees\<vertical> (hermano del árbol principal, fuera de C:), crea la rama work/<vertical>, elige el par de puertos libre más bajo (tabla de AGENTS.md + worktrees existentes + puertos escuchando), copia .env y frontend/.env.local adaptados, genera el .vscode/launch.json mínimo del worktree (backend/frontend ocultos y combinación visible) y regenera el launch.json agregado de main con una combinación visible por árbol; revierte si falla la preparación y actualiza main al borrar un worktree. | Tabla de puertos de AGENTS.md; los .env y .vscode de cada worktree son locales y git-ignorados. En main solo se ve una combinación >>> Todo por rama (300X/81XX); cada worktree solo ve la suya. |

_Para añadir un archivo nuevo: agrega su fila en `docs/architecture/files.csv` y ejecuta `python docs/architecture/generate_architecture.py`._
