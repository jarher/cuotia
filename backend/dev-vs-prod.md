Sí para desarrollo; no automáticamente para producción.
Desarrollo: sí, todo en Docker
Es la forma correcta para este proyecto. La regla práctica es: no mezcles host y Docker.
Intentas	Resultado
Frontend host + API Docker	403 INVALID_ORIGIN (Vite fue al 5174)
API host + Docker	DATABASE_URL es requerida (tsx no carga .env)
Frontend y API en Docker	Funciona: puertos fijos y variables inyectadas por Compose
Además, db también debe estar en Docker: DATABASE_URL usa el hostname db:5432, que solo existe dentro de la red de Compose. Y las pruebas se ejecutan dentro de api contra cuotia_test.
Producción: el código está preparado, la configuración no
Hay targets de producción en ambos Dockerfiles:
- backend/Dockerfile → AS prod (node dist/index.js)
- frontend/Dockerfile → AS prod (nginx:1.27-alpine sirviendo dist/)
Pero docker-compose.yml hoy usa target: dev para ambos y no existe un compose de producción. No basta con cambiar el target.
Lo que aún falta para producción
1. Un docker-compose.prod.yml con target: prod y sin volúmenes de código fuente.
2. Proxy de /api en nginx (o un reverse proxy tipo Caddy/Traefik). En desarrollo lo hace Vite; en producción el nginx del frontend no lo hace y el navegador pediría /api/auth/... al nginx → 404.
3. Fallback SPA en nginx (try_files $uri /index.html) para que /ingreso y /registro funcionen al recargar.
4. Variables de entorno públicas reales:
- FRONTEND_URL=https://tu-dominio.com → trustedOrigins ya lo lee desde ahí, así que no habría que cambiar código.
- BETTER_AUTH_URL apuntando a la URL pública real de la API (con su prefijo /api/auth según cómo se monte).
- BETTER_AUTH_SECRET real y estable.
- DATABASE_URL/POSTGRES_* de producción.
5. Cabeceras X-Forwarded-Proto/X-Forwarded-Host en el reverse proxy para que better-auth detecte HTTPS y emita cookies seguras correctamente.
6. Migraciones: npm run migrate:auth hoy exige también TEST_DATABASE_URL (backend/src/scripts/migrate-auth.ts:27). En producción conviene migrar solo la BD real o adaptar el script.
7. Base de datos y primer usuario: /api/setup solo está abierto si no hay usuarios. Si clonas la BD de desarrollo, el registro ya estará cerrado; si es una BD nueva, hay que definir AUTH_EMAIL antes del primer arranque.
Resumen
- Desarrollo: frontend + backend + DB en Docker. Correcto y es lo que estamos usando.
- Producción: el mismo código sirve, pero hay que añadir la configuración de despliegue (compose prod + proxy nginx + env pública + migraciones). No funcionará automáticamente solo por copiar el compose de desarrollo.
Si quieres, el siguiente paso sería preparar ese docker-compose.prod.yml y el nginx.conf. Estoy en modo plan, así que para implementarlo hay que cambiar de agente.