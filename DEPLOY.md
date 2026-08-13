# Despliegue en Vercel

## Variables obligatorias

- `SUPABASE_URL`: URL del proyecto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: clave secreta `service_role`; solo servidor.
- `CHILECOMPRA_TICKET`: ticket personal de Mercado Público.
- `CRON_SECRET`: cadena aleatoria larga para proteger el sincronizador.
- `BUYER_CODE`: `100488`.

No usar la clave `anon` como `service_role` y nunca publicar estos valores.

## Programación

`vercel.json` ejecuta `/api/cron/sync` diariamente a las 06:30 UTC,
aproximadamente 02:30 en Santiago durante horario de invierno. El plan Hobby
puede iniciar la ejecución dentro de una ventana aproximada de una hora.

## Verificación después del despliegue

1. Abrir la URL pública y comprobar que el histórico aparece.
2. Ejecutar manualmente `/api/cron/sync` con `Authorization: Bearer CRON_SECRET`.
3. Revisar `sync_runs`, `purchase_orders`, `procurements` y `entity_changes`.
4. Confirmar que una segunda ejecución no duplica registros.
