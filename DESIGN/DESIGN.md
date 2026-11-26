---
name: Cuotia
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#3e4947'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#6e7977'
  outline-variant: '#bdc9c6'
  surface-tint: '#006a63'
  primary: '#005c55'
  on-primary: '#ffffff'
  primary-container: '#0f766e'
  on-primary-container: '#a3faef'
  inverse-primary: '#80d5cb'
  secondary: '#006a61'
  on-secondary: '#ffffff'
  secondary-container: '#86f2e4'
  on-secondary-container: '#006f66'
  tertiary: '#7f4025'
  on-tertiary: '#ffffff'
  tertiary-container: '#9c573a'
  on-tertiary-container: '#ffe5db'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#9cf2e8'
  primary-fixed-dim: '#80d5cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#00504a'
  secondary-fixed: '#89f5e7'
  secondary-fixed-dim: '#6bd8cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#005049'
  tertiary-fixed: '#ffdbce'
  tertiary-fixed-dim: '#ffb598'
  on-tertiary-fixed: '#370e00'
  on-tertiary-fixed-variant: '#72361b'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

Este sistema de diseño da soporte a **Cuotia**, una herramienta de finanzas personales pensada para transmitir seriedad, confianza, simplicidad y cercanía. Está dirigido a personas que buscan ordenar sus ingresos, gastos y metas de ahorro sin sentirse abrumadas por tecnicismos bancarios ni interfaces recargadas.

La experiencia visual combina **Minimalismo** y **Diseño Corporativo Moderno**, apoyándose en la arquitectura de **shadcn/ui** y **Tailwind CSS** en modo claro únicamente:

- **Claridad y calma:** Amplios espacios en blanco, jerarquía tipográfica nítida y una paleta neutra que reduce la fatiga visual al revisar números.
- **Cercanía sin informalidad:** Bordes suavemente redondeados y un tono verde azulado profundo (*teal*) que equilibra solidez financiera con calidez humana.
- **Enfoque funcional:** Cero adornos innecesarios, sin degradados llamativos ni sombras pesadas; cada elemento cumple un propósito claro y accesible.

## Colors

La paleta está optimizada exclusivamente para **modo claro**, garantizando legibilidad de nivel AA/AAA en textos y cifras financieras.

### Colores de Marca y Superficies
- **Primario (`#0F766E`):** Teal profundo para acciones principales, enlaces activos, estados seleccionados y anillo de foco.
- **Primario Hover (`#115E59`):** Variante más oscura para estados *hover* y *active* de botones primarios.
- **Acento (`#0D9488`):** Teal vibrante para indicadores secundarios, gráficos destacados y microinteracciones.
- **Fondo (`#F8FAFC`):** Gris neutro muy claro para el lienzo principal de la aplicación.
- **Superficie (`#FFFFFF`):** Blanco puro para tarjetas, modales, paneles laterales y campos de entrada.
- **Borde (`#E2E8F0`):** Gris sutil de 1px para delimitar tarjetas, divisores y controles sin peso visual excesivo.

### Tipografía
- **Texto principal (`#0F172A`):** Pizarra oscuro de alto contraste para títulos, montos y cuerpo de texto.
- **Texto secundario (`#475569`):** Gris pizarra medio para etiquetas, subtítulos, fechas y metadatos.

### Estados Semánticos
- **Éxito (`#15803D`):** Para ingresos, metas cumplidas y confirmaciones. Fondo suave `#F0FDF4` y borde `#BBF7D0`.
- **Advertencia (`#B45309`):** Para alertas de presupuesto cercano al límite o recordatorios. Fondo suave `#FFFBEB` y borde `#FDE68A`.
- **Error (`#B91C1C`):** Para gastos excedidos, errores de validación o acciones destructivas. Fondo suave `#FEF2F2` y borde `#FECACA`.

## Typography

La tipografía combina **Plus Jakarta Sans** para encabezados (aportando cercanía y carácter moderno) con **Inter** para cuerpo de texto, etiquetas y cifras financieras (garantizando legibilidad milimétrica).

- **Pesos utilizados:** `400` (Regular), `500` (Medium), `600` (SemiBold) y `700` (Bold).
- **Cifras tabulares:** En tablas de movimientos, resúmenes de saldo y montos monetarios se debe aplicar `font-variant-numeric: tabular-nums` (`tabular-nums` en Tailwind) para asegurar la alineación vertical de los números.
- **Adaptación móvil:** Los encabezados superiores a `32px` escalan automáticamente a `headline-lg-mobile` (`28px`) en pantallas pequeñas para evitar saltos de línea forzados.

## Layout & Spacing

El sistema utiliza una **cuadrícula fluida (Fluid Grid)** con un ancho máximo de contenedor de `1280px` centrado en pantallas grandes, manteniendo aire suficiente alrededor del contenido.

- **Escritorio (`>= 1024px`):** Cuadrícula de 12 columnas con `gutter` de `16px` (`1rem`) y `margin` lateral de `24px` (`1.5rem`).
- **Tableta (`640px – 1023px`):** Cuadrícula de 8 columnas con `gutter` de `16px` y `margin` de `24px`. Las tarjetas de resumen pasan de 3–4 columnas a 2 columnas.
- **Móvil (`< 640px`):** Cuadrícula de 4 columnas con `gutter` de `16px` y `margin` de `16px`. Todos los módulos se apilan en una sola columna para facilitar el desplazamiento vertical y la lectura con una mano.

El ritmo de espaciado interno sigue múltiplos de `4px` (`0.25rem`), priorizando `space-md` (`16px`) entre elementos de formulario y `space-lg` (`24px`) como relleno interno estándar de tarjetas.

## Elevation & Depth

El sistema adopta un **estilo plano con contornos de bajo contraste**, evitando sombras exageradas o efectos de profundidad artificiales.

- **Separación tonal:** La jerarquía se construye principalmente mediante el contraste suave entre el fondo general (`#F8FAFC`) y las superficies elevadas (`#FFFFFF`).
- **Bordes sutiles:** Todas las tarjetas, paneles y controles delimitan su área con un borde sólido de `1px` en `#E2E8F0`.
- **Sombras mínimas:** Solo elementos flotantes como menús desplegables (*dropdowns*), *popovers* o diálogos modales utilizan una sombra muy sutil (`0 4px 12px rgba(15, 23, 42, 0.06)`) acompañada de su borde `#E2E8F0` para despegarse del contenido subyacente.

## Shapes

Las formas equilibran precisión técnica y amabilidad mediante bordes redondeados consistentes:

- **Controles interactivos (`8px` / `rounded-lg`):** Botones, campos de entrada, selectores y elementos de menú utilizan un radio de `8px`.
- **Contenedores y tarjetas (`12px` / `rounded-xl`):** Tarjetas de resumen, bloques de formularios y modales utilizan un radio de `12px`.
- **Etiquetas y avatares:** Los *badges* de estado utilizan `6px` (`rounded-md`) o forma píldora (`9999px`) cuando representan categorías compactas.

## Components

Todos los componentes siguen las convenciones de **shadcn/ui + Tailwind CSS**, con **altura mínima de `44px`** en controles interactivos principales y un **anillo de foco visible de `2px` en `#0F766E`** (`focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2`).

- **Botones:**
  - *Primario:* Fondo `#0F766E`, texto `#FFFFFF`, *hover* en `#115E59`, radio `8px`, altura mínima `44px`, peso `500`.
  - *Secundario / Outline:* Fondo `#FFFFFF`, borde `1px` `#E2E8F0`, texto `#0F172A`, *hover* en `#F8FAFC`, altura mínima `44px`.
  - *Ghost:* Sin borde, texto `#475569`, *hover* en `#F1F5F9` con texto `#0F172A`.

- **Campos de entrada (Inputs & Selects):**
  - Fondo `#FFFFFF`, borde `1px` `#E2E8F0`, radio `8px`, altura mínima `44px`, texto `#0F172A` y *placeholder* `#475569`.
  - En estado de error, el borde cambia a `#B91C1C` acompañado de un mensaje inferior en `#B91C1C` (`13px`).

- **Tarjetas (Cards):**
  - Fondo `#FFFFFF`, borde `1px` `#E2E8F0`, radio `12px`, relleno interno de `24px` (`space-lg`) en escritorio y `16px` (`space-md`) en móvil.

- **Chips y Badges de estado:**
  - Estilo plano con fondo suave y borde semántico: Éxito (`#F0FDF4` / `#BBF7D0` / texto `#15803D`), Advertencia (`#FFFBEB` / `#FDE68A` / texto `#B45309`), Error (`#FEF2F2` / `#FECACA` / texto `#B91C1C`).

- **Checkboxes y Radio Buttons:**
  - Tamaño mínimo de `20px × 20px` con área táctil ampliada a `44px`. Estado seleccionado en `#0F766E` con icono blanco.

- **Listas de movimientos financieros:**
  - Filas limpias separadas por divisores de `1px` `#E2E8F0`, con alineación izquierda para concepto/categoría y alineación derecha con `tabular-nums` para montos (verde `#15803D` para ingresos, `#0F172A` para egresos).