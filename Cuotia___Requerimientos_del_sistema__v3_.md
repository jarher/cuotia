# Cuotia – Requerimientos del sistema (v3)

Nov 21, 2026 · @el

## 1. Resumen

Cuotia es una aplicación web de uso personal para que un prestamista lleve el control de sus préstamos: a quién prestó, cuánto, qué interés le corresponde, cuándo cobrar y quién está en mora.

Principios: simple pero efectivo, sin sobreingeniería, un solo usuario, dinero siempre con decimal.js, pruebas (TDD) solo para lo crítico, y cada entrega es una funcionalidad completa que atraviesa base de datos, backend y frontend.

## 2. Decisiones asumidas

1. **Base del interés tras un abono de capital.** La tasa no cambia, pero cada mes el interés se calcula sobre el saldo de capital vigente al inicio de ese mes
2. **Meses no exactos.** Se cobra la tasa completa por cada mes iniciado, sin prorratear días
3. **Después de la fecha pactada.** Si el capital sigue sin pagar, los intereses continúan generándose cada mes a la misma tasa.
4. **Prestatarios: baja lógica por mora reiterada.** Un prestatario no se borra físicamente. Cuando reincide en mora por más de 4 ocasiones, la aplicación advierte al prestamista y le ofrece darlo de baja como moroso («eliminado»); el prestatario pasa entonces a una sección aparte de «Prestatarios eliminados». Su historial de préstamos, los pagos realizados y los intereses que haya pagado se conservan intactos. *(Pendiente: definir qué cuenta como una «ocasión» de mora; ver «Puntos por confirmar».)*
5. **Usuario y correo en better-auth.** Aun usando el plugin de nombre de usuario, better-auth exige un correo y un nombre al registrar. Como la recuperación de contraseña por correo está fuera de alcance, la app no pide el correo: al registrarse genera uno interno (por ejemplo `usuario@cuotia.local`) y el nombre de better-auth toma el valor del nombre de usuario. El prestamista solo ve y usa nombre de usuario y contraseña.

## 3. Alcance y supuestos

- Un único prestamista por instalación. El registro solo funciona mientras no exista ningún usuario.
- Una sola moneda, con 2 decimales y redondeo half-up (11.665 pasa a 11.67).
- Una sola zona horaria (la del prestamista). Las fechas son solo día, sin hora.
- Los recordatorios y alertas se muestran únicamente dentro de la app, de forma visual y con sonido. Si la app está cerrada no se emite nada, pero al abrirla se muestra todo lo pendiente.
- Fuera de alcance: interés compuesto, penalidades por mora, varias monedas, varios usuarios y recuperación de contraseña por correo.

## 4. Reglas de negocio

### 4.1 Esquemas de préstamo

- **RN-01 Interés simple.** La tasa es mensual (en porcentaje) y se mantiene fija durante toda la vida del préstamo. Los abonos de capital no la modifican.
- **RN-02 Sin interés.** No tiene tasa ni cuotas de interés.
- **RN-03 Fecha de pago.** Ambos esquemas admiten una fecha de pago pactada o fecha libre (sin fecha).

### 4.2 Cálculo del interés

- **RN-04 Interés mensual.** Interés del mes = saldo de capital × (tasa / 100).
- **RN-05 Períodos mensuales.** El período k va desde `fecha del préstamo + (k − 1) meses` hasta `fecha del préstamo + k meses`. Todas las fechas se calculan desde la fecha original del préstamo, nunca encadenando una sobre otra. Si el día no existe en ese mes se usa el último día del mes: préstamo del 31-ene → vencimientos 28-feb, 31-mar, 30-abr.
- **RN-06 Cuota de interés.** La cuota del período k = saldo de capital al inicio del período × tasa / 100. Los abonos de capital con fecha igual o anterior al inicio del período reducen la base. La cuota vence al final del período.
- **RN-07 Mes iniciado = mes completo.** No se prorratea por días: un plazo menor a un mes genera una cuota y un plazo de 45 días genera dos.
- **RN-08 Fecha pactada.** El último período es el que contiene la fecha pactada, y su cuota vence en esa fecha (no al final del período).
- **RN-09 Capital sin pagar tras la fecha pactada.** Los intereses siguen generándose cada mes, con los mismos períodos y la misma tasa, sin capitalizar, hasta que se pague el capital.
- **RN-10 Fecha libre.** Los períodos mensuales continúan mientras haya capital pendiente.
- **RN-11 Cancelación del capital.** Cuando el saldo llega a 0, el período en curso se cobra completo, su cuota vence ese día y no se generan más períodos.
- **RN-12 Interés adeudado.** Interés adeudado = suma de las cuotas con vencimiento menor o igual a hoy − intereses pagados. Los pagos de interés se aplican a las cuotas en orden cronológico, de la más antigua a la más reciente.

### 4.3 Recordatorios (derivados al consultar, no se almacenan)

- **RN-13 Cuándo se emite cada recordatorio:**

| Esquema y fecha | Cuándo aparece | Mensaje |
| --- | --- | --- |
| Interés simple, con fecha pactada o libre | Cada día de vencimiento de una cuota mensual | Cobrar interés del mes |
| Interés simple, con fecha pactada | El día de la fecha pactada | Cobrar capital + intereses adeudados |
| Sin interés, con fecha pactada | El día de la fecha pactada | Cobrar capital |
| Sin interés, fecha libre | Nunca | No aplica recordatorio |

- **RN-14 Persistencia.** Un recordatorio no desaparece hasta que se registre el pago correspondiente. Se evalúa con vencimiento menor o igual a hoy, por lo que no depende de abrir la app el día exacto. Si la fecha pactada coincide con una cuota mensual, se muestra un solo recordatorio combinado.

### 4.4 Mora

- **RN-15 Mora de interés.** Existe cuando alguna cuota de interés tiene vencimiento anterior a hoy y no está cubierta. Aplica a préstamos con interés, con fecha pactada o libre; con fecha libre la primera mora posible es pasado un mes desde la fecha del préstamo.
- **RN-16 Mora de capital.** Existe cuando la fecha pactada es anterior a hoy y el saldo de capital es mayor a 0. Aplica a ambos esquemas. Con fecha libre no existe mora de capital.
- **RN-17 Alerta diaria.** Mientras dure la mora, la app muestra cada día la alerta con el capital y los intereses adeudados. Se sigue notificando hasta que se paguen.
- **RN-18 Sin penalidad.** La mora no agrega recargos; lo adeudado crece solo según RN-09.

### 4.5 Estados, pagos y totales

- **RN-19 Estado.** Se almacena `activo` o `pagado`. La condición «en mora» se calcula al consultar, nunca se guarda.
- **RN-20 Cierre del préstamo.** Pasa a `pagado` automáticamente cuando el saldo de capital es 0 y el interés adeudado es 0 (considerando RN-11). Los préstamos pagados no se eliminan: quedan en el historial.
- **RN-21 Pagos.** Existen dos tipos: `interest` y `capital`, cada uno con monto y fecha. El monto debe ser mayor a 0 y un abono de capital no puede superar el saldo. Un abono parcial reduce el saldo, no la tasa.
- **RN-22 Totales.** Interés total ganado = suma de todos los pagos de tipo interés (incluye préstamos pagados). Capital actual prestado = suma de los saldos de capital de los préstamos activos. Se calculan, no se almacenan en una tabla aparte.

### 4.6 Notificaciones visuales y sonoras

- **RN-23 Visual.** Icono de campana con contador, panel con los cobros del día y las moras, y un aviso emergente al abrir la app.
- **RN-24 Sonido.** Se reproduce un sonido corto al cargar la app y cuando aparece un recordatorio o alerta nuevo, no de forma continua. El prestamista puede silenciarlo. Los navegadores bloquean el sonido hasta que el usuario interactúa con la página; el clic de ingreso lo habilita.
- **RN-25 Actualización.** La app consulta `GET /api/dashboard` al cargar, cada 5 minutos mientras esté abierta y al cambiar de día, para recalcular lo pendiente.

## 5. Requisitos funcionales

### Autenticación

- **RF-01** Registro con nombre de usuario, contraseña y confirmación de contraseña. Solo disponible si no existe ningún usuario. El correo interno que exige better-auth se genera solo (decisión 5).
- **RF-02** Ingreso con nombre de usuario y contraseña, y cierre de sesión.
- **RF-03** Perfil: ver y cambiar nombre de usuario y contraseña (pidiendo la contraseña actual).
- **RF-04** Todas las rutas de la API, excepto registro e ingreso, exigen sesión.

### Prestatarios

- **RF-05** Crear prestatario: nombre (obligatorio) y teléfono celular o fijo (opcional).
- **RF-06** Listar prestatarios con resumen: capital vigente, intereses adeudados y estado (al día, cobro hoy, en mora).
- **RF-07** Perfil del prestatario: datos personales, préstamos activos, historial de préstamos e intereses pagados y los pagos de cada uno.
- **RF-08** Editar nombre y teléfono.
- **RF-09** Dar de baja a un prestatario como moroso reiterado según la decisión 4 (baja lógica: no se borra su historial) y mostrarlo en la sección «Prestatarios eliminados».

### Préstamos

- **RF-10** Crear préstamo para un prestatario nuevo o existente: esquema, capital, tasa (solo interés simple), fecha del préstamo y fecha de pago (vacía = fecha libre).
- **RF-11** Un prestatario puede tener uno o varios préstamos.
- **RF-12** Editar o eliminar un préstamo solo mientras no tenga pagos registrados (corrección de errores de digitación).
- **RF-13** Mostrar por préstamo: saldo de capital, interés adeudado, próxima cuota (fecha y monto) y estado.

### Pagos

- **RF-14** Registrar un pago de interés (monto y fecha).
- **RF-15** Registrar un abono de capital, parcial o total (monto y fecha).
- **RF-16** Anular un pago registrado por error; todo se recalcula.
- **RF-17** Al saldar capital e intereses, el préstamo pasa a `pagado` (RN-20).

### Dashboard

- **RF-18** Mostrar capital actual prestado, interés total ganado, cantidad de préstamos activos y cantidad en mora.
- **RF-19** Mostrar los cobros de hoy y las moras, con notificación visual y sonora (RN-23 y RN-24).

## 6. Modelo de datos (PostgreSQL)

```
-- Tablas de better-auth (las crea y administra better-auth, no Sequelize)
user, session, account, verification      (user.id es texto; incluye username)

-- Tablas del dominio (modelos Sequelize + migraciones)
borrowers  (id, user_id → user.id, name, phone NULL,
            deleted_at date NULL, created_at)
loans      (id, borrower_id → borrowers ON DELETE RESTRICT,
            scheme 'simple' | 'none',
            principal numeric(14,2),
            interest_rate numeric(5,2) NULL,
            loan_date date, due_date date NULL,
            status 'active' | 'paid', paid_at date NULL, created_at)
payments   (id, loan_id → loans ON DELETE CASCADE,
            type 'interest' | 'capital',
            amount numeric(14,2), paid_on date, created_at)
```

- **Esquema por migraciones, no por `sync()`.** Reemplaza al `schema.sql` de la v2. Cada slice agrega las tablas y columnas que necesita (por ejemplo, `payments` llega con el slice que registra el primer pago; `interest_rate` y `due_date`, con los slices que los usan). Las restricciones `CHECK` se escriben en las migraciones.
- **Dos herramientas de esquema, un orden.** Primero se migran las tablas de better-auth (con su CLI) y después las del dominio (Sequelize), porque `borrowers.user_id` apunta a `user.id`.
- Restricciones (`CHECK`): `principal > 0`; si `scheme = 'simple'` entonces `interest_rate > 0`, y si `scheme = 'none'` entonces `interest_rate` es nulo; `due_date > loan_date`; `amount > 0`.
- **Prestatarios dados de baja.** Tienen `deleted_at` no nulo: salen del listado normal y aparecen en «Prestatarios eliminados». `ON DELETE RESTRICT` impide borrar físicamente a quien tiene préstamos, para no perder el historial (decisión 4).
- El dinero va en `DECIMAL(14,2)`, nunca en `FLOAT`. Sequelize lo entrega como texto: hacia el frontend viaja como texto (por ejemplo `"1000.00"`) y en el servidor se opera con `Decimal`.
- No se guardan valores derivados: saldo de capital, interés adeudado, mora y totales se calculan a partir de `loans` y `payments`.
- **Fechas como texto `AAAA-MM-DD`.** Las columnas de fecha se definen como `DATEONLY` para evitar los errores de un día por zona horaria que produce un objeto `Date`. Una prueba en el primer slice que guarde fechas lo confirma.

## 7. API

El backend (Hono) solo expone JSON bajo `/api`. Las pantallas (`/ingreso`, `/registro`, `/`, `/prestatario/:id`) son rutas del frontend, no endpoints. Las rutas `/api/auth/*` las expone better-auth; sus nombres exactos se confirman al implementar los slices 1 y 14, según la versión instalada. La columna «Slice» indica la historia del backlog (sección 11) donde cada ruta aparece por primera vez.

| Método | Ruta | Descripción | Slice |
| --- | --- | --- | --- |
| GET | /api/setup | Indica si el registro está abierto (no existe ningún usuario) | 1 |
| POST | /api/auth/sign-up/email | Registro (better-auth); se rechaza si ya existe un usuario | 1 |
| POST | /api/auth/sign-in/username | Inicia sesión con usuario y contraseña | 1 |
| POST | /api/auth/sign-out | Cierra sesión | 1 |
| GET | /api/auth/get-session | Sesión actual y perfil del prestamista | 1 |
| POST | /api/borrowers | Crea prestatario, opcionalmente con su primer préstamo | 2 |
| POST | /api/borrowers/:id/loans | Agrega un préstamo a un prestatario existente | 2 |
| GET | /api/borrowers | Lista de prestatarios con resumen | 2 |
| GET | /api/borrowers/:id | Perfil con préstamos y pagos | 3 |
| POST | /api/loans/:id/payments | Registra abono de capital (y, después, pago de interés) | 4 y 8 |
| GET | /api/dashboard | Totales, cobros de hoy y moras | 11 y 12 |
| PATCH | /api/borrowers/:id | Edita nombre o teléfono | 13 |
| PATCH | /api/loans/:id | Edita un préstamo (solo sin pagos) | 13 |
| DELETE | /api/loans/:id | Elimina un préstamo (solo sin pagos) | 13 |
| DELETE | /api/payments/:id | Anula un pago registrado por error | 13 |
| POST | /api/auth/change-password | Cambia la contraseña (pide la actual) | 14 |
| POST | /api/auth/update-user | Cambia el nombre de usuario | 14 |
| DELETE | /api/borrowers/:id | Baja lógica del prestatario (decisión 4) | 15 |

El listado `GET /api/borrowers` acepta `?deleted=true` para mostrar la sección «Prestatarios eliminados» (slice 15). Todas las rutas, excepto `/api/setup`, registro e ingreso, exigen sesión (RF-04) mediante un middleware de Hono que consulta la sesión de better-auth.

## 8. Validaciones de entrada (zod)

- Usuario: de 3 a 30 caracteres. Contraseña: mínimo 8 caracteres. Ambos límites se configuran en better-auth. La confirmación de contraseña debe coincidir; solo se valida en el formulario y no se guarda.
- Prestatario: nombre de 1 a 100 caracteres. Teléfono opcional, solo dígitos, espacios, `+` y guiones, de 7 a 15 dígitos.
- Préstamo: el capital es un texto numérico positivo con máximo 2 decimales. Si el esquema es `simple`, la tasa es obligatoria, mayor a 0 y con máximo 2 decimales; si es `none`, no se acepta tasa. La fecha de pago, si existe, debe ser posterior a la fecha del préstamo.
- Pago: monto positivo con máximo 2 decimales y fecha válida. El abono de capital no puede superar el saldo vigente (esta regla se verifica contra la base de datos).
- Los identificadores de la URL deben ser enteros válidos.
- **Dónde se aplican.** En el backend con `@hono/zod-validator`; en el frontend con React Hook Form y `zodResolver`. Los esquemas se escriben a cada lado; si la duplicación empieza a doler, se evalúa un paquete compartido (refactorizar cuando se requiera, no antes).

## 9. Requisitos no funcionales

- **Seguridad.** Contraseñas con hash gestionado por better-auth. Sesiones guardadas en PostgreSQL y enviadas por cookie `httpOnly` y `SameSite`. Consultas parametrizadas (Sequelize las parametriza; si se usa SQL directo, siempre con `replacements` o `bind`, nunca concatenando texto). Límite de intentos de ingreso con el limitador de better-auth y cabeceras de seguridad con `secureHeaders` de Hono si la app se publica en internet. Datos sensibles solo en `.env`, fuera del repositorio.
- **Respaldos.** Respaldo periódico de la base con `docker compose exec db pg_dump -U usuario cuotia > respaldo.sql`, porque son datos financieros. El volumen de Docker conserva los datos entre reinicios, pero no sustituye al respaldo.
- **Usabilidad.** Interfaz en español y usable desde el celular (diseño adaptable con Tailwind y shadcn/ui).
- **Rendimiento.** Sin requisitos especiales: el volumen de datos es pequeño.

## 10. Stack y arquitectura (vertical slices)

**Stack.** Backend: TypeScript, Node.js con Hono, Sequelize, better-auth y PostgreSQL. Frontend: React, React Hook Form, TanStack Query, Axios, Zustand y shadcn/ui. Todo el proyecto corre con Docker. El detalle y la justificación de cada herramienta están en la sección 13.

**Principios de la arquitectura**

- **Un slice es una historia de usuario completa:** migración, endpoint, pantalla y pruebas críticas. El código se organiza por funcionalidad, no por capa técnica.
- **Se empieza simple.** El handler de la ruta puede hablar directamente con el modelo de Sequelize. Se separa un servicio o repositorio solo cuando la lógica crece o se repite; se agrega una abstracción únicamente cuando hace falta.
- **Lo compartido se extrae al segundo uso** (a `shared/` o `domain/`). Se refactoriza cuando se requiere, no por adelantado.
- **El dominio sigue siendo puro.** Las reglas de negocio (períodos, cuotas, recordatorios, mora) son funciones que reciben la fecha de hoy como parámetro, sin acceso a la base de datos ni a `new Date()`. Nacen en el primer slice que las necesita (el 5 para mora de capital y el 6 para cuotas de interés) y las reutilizan la lista, el perfil y el panel.
- **Idioma.** Código en inglés; documentación e interfaz en español.

```
cuotia/
  docker-compose.yml
  .env.example
  AGENTS.md                  contexto y stack para el agente (hola-ai)
  backend/
    src/
      app.ts  server.ts  db.ts  auth.ts
      features/              una carpeta por área funcional; agrupa sus slices
        auth/                middleware de sesión y regla de registro único
        borrowers/           routes.ts, schemas.ts, model.ts, pruebas
        loans/
        payments/
        dashboard/
      domain/                interest.ts, schedule.ts, reminders.ts (funciones puras)
      shared/                errores, utilidades de dinero y fechas
    migrations/
  frontend/
    src/
      features/<área>/       pages, components, api.ts (Axios), queries.ts (TanStack Query),
                             store.ts (Zustand, solo si hay estado de interfaz)
      shared/                components/ui (shadcn), lib/axios.ts, lib/queryClient.ts
```

**Cómo se reparte el trabajo en el frontend**

- **TanStack Query** maneja todo dato que viene del servidor (lista, perfil, panel): caché, estados de carga y error, reintentos y recarga. Ahí vive RN-25: recarga cada 5 minutos, al volver a la pestaña y al cambiar de día.
- **Axios** es el cliente HTTP del resto de la API: base `/api`, cookies de sesión e interceptor que lleva al ingreso cuando llega un 401. Los reintentos los decide solo TanStack Query.
- **Zustand** guarda únicamente estado de interfaz que no viene del servidor: sonido silenciado, alertas que ya sonaron o se mostraron (RN-24) y panel de notificaciones abierto. Nunca duplica datos del servidor.
- **React Hook Form + zod** manejan los formularios, con los componentes de formulario de shadcn/ui.
- **Sesión.** El cliente de better-auth (`useSession`) protege las rutas. En desarrollo, Vite hace proxy de `/api` hacia el backend: mismo origen, sin CORS y con cookies funcionando.

## 11. Metodología y plan de desarrollo

### 11.1 Vertical slices

Se desarrolla por unidades que entregan valor: cada slice es una funcionalidad completa que integra base de datos, backend y frontend. No se divide nunca por capa («primero la base de datos, luego la API»). Los slices salen de historias de usuario. Se agregan capas de abstracción solo cuando son necesarias y se refactoriza cuando se requiera.

### 11.2 Flujo de trabajo con hola-ai

Cada slice sigue el flujo `/backlog → /story → /pair`: qué, qué exactamente y cómo.

| Skill | Qué hace | Qué no hace |
| --- | --- | --- |
| `/backlog` | Convierte la idea en un backlog corto de historias verticales de una línea. La primera es el esqueleto andante: lo más pequeño que se puede usar de punta a punta. | Inventar requisitos, crear historias técnicas o estimar. |
| `/story` | Toma **una** historia, le agrega 2 o 3 criterios Dado/Cuando/Entonces y un mini plan de máximo 5 viñetas para que lo apruebes. Si necesita más de 3 criterios, propone dividir la historia. | Escribir código. |
| `/pair` | Programación en pareja: el agente conduce y tú navegas. Una prueba, rojo, código mínimo, verde; luego se detiene y espera. | Hacer commits, editar pruebas para que pasen o agregar cosas que no pediste. |

- **Instalación.** ya tenemos instalado skills de `https://github.com/nschurmann/hola-ai.git` local y globalmente. Las skills se invocan solo a mano.
- **Contexto.** El contexto y el stack se guardan en `AGENTS.md` (o `CLAUDE.md`), para que cada sesión parta del mismo punto.
- **Historias y criterios** viven en el tracker del proyecto, no en archivos. La sección 11.4 es solo la versión inicial del backlog.
- **No se inventan requisitos.** Si falta información, se pregunta; por eso existe la sección 15.
- **Sin estimaciones ni fechas.** El orden lo marcan las dependencias.

### 11.3 Decisiones costosas de cambiar

Ninguna aplica; todas están fuera de alcance (sección 3): no hay multi-organización (un solo usuario), no hay roles ni permisos, no hay modo sin conexión ni sincronización, y hay una sola moneda y un solo idioma.

### 11.4 Backlog inicial

El actor siempre es el prestamista. No hay historias técnicas: Docker, base de datos, Hono, better-auth, shadcn/ui y el resto de la infraestructura se construyen dentro de la primera historia que los necesita (la 1).

| # | Historia | Requiere |
| --- | --- | --- |
| 1 | Como prestamista, quiero registrarme la primera vez e ingresar y salir con usuario y contraseña, para que solo yo acceda a mis datos. *(esqueleto andante)* | – |
| 2 | Como prestamista, quiero crear un prestatario con un préstamo sin interés y con fecha libre, o agregarle un préstamo a uno existente, y verlos en una lista, para empezar a registrar a quién le presté. | #1 |
| 3 | Como prestamista, quiero abrir el perfil de un prestatario y ver sus préstamos con su saldo y estado, para saber cuánto me debe. | #2 |
| 4 | Como prestamista, quiero registrar abonos de capital, parciales o totales, para que el saldo se actualice y el préstamo pagado quede en el historial. | #3 |
| 5 | Como prestamista, quiero indicar una fecha de pago en un préstamo sin interés y ver cuándo toca cobrar o si está en mora, para no olvidar cobrar el capital. | #3 |
| 6 | Como prestamista, quiero crear préstamos con interés simple mensual y ver sus cuotas, la próxima cuota y el interés adeudado, para saber cuánto cobrar cada mes. | #3 |
| 7 | Como prestamista, quiero que un préstamo con interés y fecha pactada me muestre el cobro de capital más intereses en esa fecha, para cerrar el préstamo a tiempo. | #6 |
| 8 | Como prestamista, quiero registrar pagos de interés y que el préstamo pase a pagado cuando no quede capital ni interés adeudado, para llevar el control de lo ya cobrado. | #4, #6 |
| 9 | Como prestamista, quiero que, al abonar capital en un préstamo con interés, las cuotas siguientes se calculen sobre el nuevo saldo, para cobrar solo lo que corresponde. | #4, #6 |
| 10 | Como prestamista, quiero ver en mora los préstamos con cuotas de interés vencidas sin pagar, con lo adeudado de capital e intereses, para saber a quién cobrarle. | #6, #8 |
| 11 | Como prestamista, quiero un panel con el capital prestado, el interés total ganado, los préstamos activos y los que están en mora, para ver el estado de mi cartera. | #8 |
| 12 | Como prestamista, quiero ver los cobros de hoy y las moras con aviso visual y sonoro, y poder silenciarlo, para no olvidar cobrar sin revisar cada préstamo. | #5, #10 |
| 13 | Como prestamista, quiero corregir errores de digitación (editar prestatarios y préstamos sin pagos, eliminar préstamos sin pagos y anular pagos), para mantener mis datos correctos. | #4 |
| 14 | Como prestamista, quiero cambiar mi usuario y mi contraseña, para mantener mi acceso seguro. | #1 |
| 15 | Como prestamista, quiero dar de baja como moroso a un prestatario que reincide en la mora, para separarlo de los demás sin perder su historial. | #10 *(bloqueada: ver «Puntos por confirmar»)* |

### 11.5 Trazabilidad y hitos

| # | Cubre | Casos de prueba (sección 12) |
| --- | --- | --- |
| 1 | RF-01, RF-02, RF-04 | 12, 13 |
| 2 | RF-05, RF-06 (capital vigente), RF-10 (sin interés, fecha libre), RF-11 | – |
| 3 | RF-07 (préstamos activos), RF-13 (saldo y estado) | – |
| 4 | RF-15, RF-17 (sin interés), RN-19, RN-20, RN-21; RF-07 (historial) | – |
| 5 | RN-03, RN-13 (sin interés), RN-16, RN-18; RF-06 (estado) | 8, 9 |
| 6 | RF-10 (interés simple), RF-13, RN-01, RN-04 a RN-07, RN-10, RN-12 | 1, 2, 3, 11 |
| 7 | RN-08, RN-09, RN-13 (capital + intereses), RN-16 con interés | 4, 5 |
| 8 | RF-14, RF-17, RN-12, RN-20, RN-21 | – |
| 9 | RN-06, RN-11 | 6, 7 |
| 10 | RN-15, RN-17 | 10 |
| 11 | RF-18, RN-22 | – |
| 12 | RF-19, RN-13, RN-14, RN-17, RN-23, RN-24, RN-25 | – |
| 13 | RF-08, RF-12, RF-16 | – |
| 14 | RF-03 | – |
| 15 | RF-09, decisión 4 | – |

- **Hito 1 – Base usable (historias 1 a 4):** ingreso, prestatarios, préstamos sin interés y abonos de capital.
- **Hito 2 – Interés y fechas (5 a 10):** el núcleo de las reglas de negocio, con cuotas, fecha pactada, pagos de interés y mora.
- **Hito 3 – Panel y avisos (11 y 12):** totales, cobros del día y alertas visuales y sonoras.
- **Hito 4 – Mantenimiento (13 a 15):** correcciones, perfil de usuario y baja de morosos.

### 11.6 Definición de terminado de un slice

1. Los criterios Dado/Cuando/Entonces de la historia se cumplen.
2. Incluye su migración, su endpoint y su pantalla; funciona con `docker compose up`.
3. Las pruebas críticas del slice (sección 12) pasan.
4. Se refactorizó solo lo que el propio slice lo requirió.

## 12. Estrategia de pruebas (TDD)

**Se prueba (crítico):** cálculo de interés, períodos y fechas, recordatorios, mora, consultas a la base de datos, validación de entrada, registro, ingreso y acceso protegido. **No se prueba:** componentes visuales.

Cada slice trae sus propias pruebas junto a su código. Flujo (el mismo ciclo que sigue `/pair`): por cada regla RN se escribe primero la prueba, se ve fallar y luego se escribe el código. Herramientas: Vitest; los endpoints se prueban con `app.request()` de Hono, sin levantar un servidor, contra la base `cuotia_test`. Casos de ejemplo (todos con tasa mensual); la columna «Casos de prueba» de la sección 11.5 indica en qué slice se escribe cada uno:

| # | Caso | Resultado esperado |
| --- | --- | --- |
| 1 | Capital 1000, tasa 5 %, préstamo 10-ene, fecha libre, hoy 10-feb | Cuota 1 = 50.00 que vence hoy; recordatorio «cobrar interés» |
| 2 | Préstamo el 31-ene-2026 | Vencimientos 28-feb, 31-mar y 30-abr |
| 3 | Préstamo el 31-ene-2028 (año bisiesto) | Primer vencimiento 29-feb |
| 4 | Capital 1000, 5 %, préstamo 10-ene, fecha pactada 25-feb | 2 cuotas de 50.00 (10-feb y 25-feb); el 25-feb se cobra capital + interés pendiente |
| 5 | Capital 1000, 5 %, préstamo 10-ene, fecha pactada 25-ene | 1 cuota de 50.00 el 25-ene |
| 6 | Como el caso 1, con abono de capital de 400 el 15-feb | Cuotas: 50.00 (10-feb), 50.00 (10-mar) y 30.00 (10-abr) |
| 7 | Como el caso 1, con capital saldado el 20-feb | Cuotas: 50.00 (10-feb) y 50.00 (20-feb); no se generan más; pasa a pagado al cubrir ambas |
| 8 | Sin interés, fecha libre, cualquier fecha | Sin recordatorios y sin mora |
| 9 | Sin interés, fecha pactada 1-mar, hoy 2-mar, sin pago | Mora de capital |
| 10 | Con interés y fecha libre, cuota del 10-feb sin pagar, hoy 11-feb | Mora de interés |
| 11 | Capital 333.33 al 3.5 % | Cuota 11.67 (11.66655 redondeado half-up) |
| 12 | Intento de registro cuando ya existe un usuario | Rechazado |
| 13 | Petición a `/api/loans/:id` sin sesión | Error 401 |

## 13. Herramientas explicadas

Lo mínimo para empezar es Node, TypeScript, Hono, PostgreSQL, Sequelize, better-auth, React, shadcn/ui y Docker; el resto se incorpora cuando llegue su momento. «Mantenida de la v2» indica herramientas que no mencionaste en tu stack y que se conservan; confírmalas en «Puntos por confirmar».

| Área | Herramienta | Qué es y para qué se usa en Cuotia | Decisión |
| --- | --- | --- | --- |
| Backend | Node.js | Programa que ejecuta JavaScript fuera del navegador; es lo que hace funcionar tu servidor. Se usa la versión LTS. | Incluida |
| Backend | TypeScript | JavaScript con tipos: avisa de errores antes de ejecutar, por ejemplo al sumar un texto con un número. | Incluida |
| Backend | tsx | Ejecuta archivos TypeScript directamente mientras desarrollas, sin compilar a mano. | Mantenida de la v2 |
| Backend | Hono | Framework web ligero para definir rutas como `/api/loans`. A diferencia de Express, trae middleware integrado (CORS, cabeceras de seguridad, logger, validadores y un cliente para pruebas) en lugar de tener que instalarlo y configurarlo uno por uno. En Node se ejecuta con el adaptador `@hono/node-server`. | Incluida |
| Backend | zod y `@hono/zod-validator` | Define la forma que deben tener los datos que llegan (por ejemplo, capital positivo con 2 decimales) y rechaza los que no la cumplen, como middleware de Hono. | Mantenida de la v2 |
| Backend | Sequelize (v6) | ORM: describes las tablas como modelos de TypeScript y consultas con métodos, en vez de escribir SQL a mano. Se usa la v6, que es la versión estable; la v7 sigue en alfa. Necesita los paquetes `pg` y `pg-hstore`. | Incluida |
| Backend | sequelize-cli | Genera y ejecuta migraciones: archivos versionados que crean o modifican tablas con cada slice (incluidos los `CHECK`). | Propuesta |
| Backend | better-auth + plugin `username` | Gestiona registro, ingreso con usuario y contraseña, sesiones (guardadas en PostgreSQL, con cookie) y cambio de contraseña. Crea y migra sus propias tablas con su CLI, usando su propia conexión `pg`; no pasa por Sequelize. | Incluida |
| Backend | decimal.js | Aritmética decimal exacta. Evita errores como 0.1 + 0.2 = 0.30000000000000004 al calcular dinero. | Incluida |
| Backend | date-fns | Funciones para fechas. Se usa `addMonths`, que suma meses respetando el fin de mes (31-ene + 1 mes = 28-feb). | Mantenida de la v2 |
| Backend | dotenv | Lee un archivo `.env` fuera de Docker. Con Docker Compose las variables ya llegan al contenedor. | Opcional |
| Base de datos | PostgreSQL | Base de datos relacional (tablas, relaciones y restricciones). Guarda usuarios, sesiones, prestatarios, préstamos y pagos. | Incluida |
| Base de datos | pg\_dump | Comando que viene con PostgreSQL y exporta la base a un archivo de respaldo. | Incluida |
| Frontend | React | Librería para construir las pantallas de la aplicación. | Incluida |
| Frontend | Vite | Arranca el servidor de desarrollo del frontend, lo empaqueta y hace proxy de `/api` al backend. | Mantenida de la v2 |
| Frontend | Tailwind CSS | Estilos mediante clases escritas en el HTML (por ejemplo, `p-4 text-red-600`). Es la base de shadcn/ui. | Incluida |
| Frontend | shadcn/ui | Colección de componentes (botones, formularios, diálogos, tablas, avisos) que se copian a tu proyecto sobre Tailwind, así que son tuyos y se pueden editar. Define el diseño y la experiencia de uso; se agregan solo los que cada slice necesita. | Incluida |
| Frontend | React Hook Form | Maneja formularios: valores, validación y errores, sin escribir el estado a mano. | Incluida |
| Frontend | zodResolver (`@hookform/resolvers`) | Conecta React Hook Form con zod para validar con los mismos esquemas. | Incluida |
| Frontend | TanStack Query | Pide datos al servidor con caché, estados de carga y error, reintentos y recarga automática. Es la base de RN-25. | Incluida |
| Frontend | Axios | Cliente HTTP con configuración común (base `/api`, cookies de sesión, manejo del 401). Los reintentos los decide TanStack Query, no Axios. | Incluida |
| Frontend | Zustand | Almacén pequeño de estado de interfaz: sonido silenciado, alertas ya mostradas y panel abierto. No guarda datos del servidor. | Incluida |
| Frontend | Cliente de better-auth | Ingreso, salida y sesión (`useSession`) en React. Hace sus propias llamadas internas, así que las de autenticación no pasan por Axios. | Incluida |
| Frontend | React Router | Cambia de pantalla (ingreso, panel, perfil del prestatario) sin recargar la página. | Mantenida de la v2 |
| Frontend | `Audio` del navegador | Función nativa que reproduce el sonido de las alertas. No requiere instalar nada. | Incluida |
| Pruebas | Vitest | Ejecuta tus pruebas automáticas; funciona con TypeScript sin configuración. | Incluida |
| Pruebas | `app.request()` de Hono | Simula peticiones HTTP contra tu API sin levantar un servidor (por ejemplo, comprobar que rechaza una petición sin sesión). | Incluida |
| Entorno | Docker y Docker Compose | Empaquetan los programas en contenedores. Aquí levantan PostgreSQL, el backend y el frontend con un solo comando. | Incluida |
| Entorno | ESLint y Prettier | ESLint detecta posibles errores de código; Prettier da formato uniforme. | Opcional |
| Entorno | Workspaces de npm | Un solo proyecto con varios paquetes que comparten código. Se mantienen dos carpetas independientes. | Descartada |

**Herramientas de la v2 que salen**

| Herramienta de la v2 | Qué la reemplaza |
| --- | --- |
| Express | Hono |
| argon2, express-session y connect-pg-simple | better-auth (hash de contraseñas y sesiones guardadas en la base) |
| helmet | `secureHeaders` de Hono |
| express-rate-limit | Limitador de better-auth (o `hono-rate-limiter` si hiciera falta) |
| Supertest | `app.request()` de Hono |
| Drizzle ORM o Kysely | Sequelize (better-auth usa Kysely por dentro, pero no se programa con él) |
| `fetch` | Axios |
| `schema.sql` | Migraciones |
| JWT, node-cron, Telegram o correo | Siguen descartadas, igual que en la v2 |

## 14. Entorno y operación con Docker

**Servicios de `docker-compose.yml`:**

- `db`: imagen oficial de PostgreSQL con versión fija (sin `latest`) y un volumen para conservar los datos. Al crearse genera las bases `cuotia` y `cuotia_test`.
- `api`: Node LTS con el código montado como volumen y reinicio automático en desarrollo; depende de `db`.
- `web`: servidor de desarrollo de Vite, con proxy de `/api` hacia `api`.

**Preparar el entorno:**

1. Instalar Docker con Docker Compose.
2. Copiar `.env.example` a `.env` y completar los datos de conexión y el secreto de better-auth.
3. Levantar todo con `docker compose up`.
4. Crear el esquema: primero la migración de better-auth y después las migraciones de Sequelize.
5. Ejecutar las pruebas dentro del contenedor `api`, contra `cuotia_test` (se vacía en cada ejecución).

Los comandos exactos se fijan y documentan en `AGENTS.md` durante la historia 1. El orden de desarrollo por capas de la v2 (dominio, validaciones, base de datos, API, pantallas) queda reemplazado por el backlog de la sección 11.

## 15. Puntos por confirmar

1. **Correo en better-auth (decisión 5).** ¿Aceptas el correo interno generado, o prefieres pedir un correo real al registrarse?
2. **Mora reiterada (decisión 4).** ¿Qué cuenta como una «ocasión» de mora: cada cuota de interés vencida, cada préstamo que entra en mora o cada episodio de mora? Y para un prestatario dado de baja con préstamos activos: ¿siguen entrando en los totales, recordatorios y alertas? Esto bloquea la historia 15.
3. **Herramientas conservadas de la v2** que no estaban en tu lista: zod, date-fns, tsx, Vite y React Router. También la propuesta de sequelize-cli para las migraciones.
4. **Sequelize v6.** Se elige la v6 por ser la estable (la v7 sigue en alfa). El proyecto está buscando mantenedores, por lo que conviene fijar la versión.
5. **Pruebas.** `/pair` trabaja con prueba primero en cada paso, mientras la v2 dice que no se prueban los componentes visuales. Propuesta: en pasos de interfaz sin lógica crítica se le indica a `/pair` que omita la prueba.
6. **Sonido silenciado (RN-24).** Propuesta: se guarda en el navegador (Zustand con persistencia), por lo que no se comparte entre dispositivos.

## 16. Cambios respecto a la v2

- **Reglas de negocio (RN-01 a RN-25) y requisitos funcionales:** sin cambios, salvo la corrección de RF-09, que apuntaba a RN-23 (notificaciones) en lugar de a la decisión sobre prestatarios.
- **Stack:** Express pasa a Hono; Drizzle/Kysely a Sequelize; argon2 y express-session a better-auth; TanStack Query, React Hook Form y zodResolver pasan de descartadas a incluidas; entran Axios, Zustand, shadcn/ui y Docker (antes descartado).
- **Arquitectura:** de MVC por capas a vertical slices, con carpetas por funcionalidad.
- **Modelo de datos:** tablas de better-auth, `deleted_at` en `borrowers`, `ON DELETE RESTRICT` hacia `loans`, migraciones en lugar de `schema.sql` y fechas `DATEONLY`.
- **API:** las rutas de autenticación pasan a ser las de better-auth; se agrega `GET /api/setup`; cada ruta indica su slice.
- **Decisión 4** reescrita para aclarar la baja lógica; **decisión 5** nueva.
- **Nuevo:** metodología con hola-ai, backlog de 15 historias, trazabilidad, hitos y definición de terminado (sección 11); entorno con Docker (sección 14); puntos por confirmar (sección 15).
