# AGENTS.md — Cuotia

Contexto y stack del proyecto para el agente. Léelo completo antes de tocar código.
La fuente de verdad de requisitos es `docs/requerimientos.md` (v3). Este archivo
resume lo operativo; si hay conflicto, manda el documento de requerimientos.

## 1. Qué es Cuotia

App web de uso personal para que un prestamista controle sus préstamos: a quién
prestó, cuánto, qué interés corresponde, cuándo cobrar y quién está en mora.

- Un solo usuario por instalación. Registro abierto solo si no existe ningún usuario.
- Una sola moneda, 2 decimales, redondeo half-up. Dinero siempre con `decimal.js`.
- Una sola zona horaria. Fechas como texto `AAAA-MM-DD` (`DATEONLY`), nunca `Date`.
- Interfaz y documentación en español; código (variables, funciones, archivos) en inglés.

## 2. Stack

Backend: TypeScript, Node 20 LTS, Hono, Sequelize v6 (fijar versión), better-auth
(plugin `username`), PostgreSQL 16, decimal.js, date-fns, zod + `@hono/zod-validator`.
Frontend: React, Vite, Tailwind, shadcn/ui, React Hook Form + zodResolver,
TanStack Query, Axios, Zustand, React Router, cliente de better-auth.
Pruebas: Vitest + `app.request()` de Hono contra `cuotia_test`.
Entorno: Docker y Docker Compose (`db`, `api`, `web`).

No agregar dependencias sin justificarlo. No usar `latest` en imágenes Docker.

## 3. Arquitectura: vertical slices

- Un slice = una historia de usuario completa: migración, endpoint, pantalla y
  pruebas críticas. Se organiza por funcionalidad, no por capa técnica.
- El handler puede hablar directo con el modelo Sequelize. Se extrae servicio o
  repositorio solo cuando la lógica crece o se repite.
- Lo compartido se extrae al segundo uso (`shared/` o `domain/`).
- El dominio es puro: períodos, cuotas, recordatorios y mora son funciones que
  reciben `today` como parámetro. Sin acceso a base de datos ni `new Date()`.
