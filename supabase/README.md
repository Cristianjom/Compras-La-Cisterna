# Configuración inicial de Supabase

1. Crea un proyecto gratuito en Supabase.
2. Abre **SQL Editor** y crea una consulta nueva.
3. Copia y ejecuta el contenido completo de `schema.sql`.
4. Comprueba en **Table Editor** que existan las tablas `suppliers`,
   `purchase_orders`, `purchase_order_items`, `procurements`, `entity_changes`
   y `sync_runs`.
5. No publiques la contraseña de la base, la clave `service_role` ni el ticket
   de ChileCompra. Esos valores se ingresarán como secretos en Vercel.

El esquema permite lectura pública del dashboard, pero todas las escrituras
quedan reservadas al proceso servidor que utiliza `service_role`.
