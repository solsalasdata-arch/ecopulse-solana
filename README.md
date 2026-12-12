# EcoPulse · DePIN ambiental ciudadano sobre Solana Devnet

PWA mobile-first para reportar y verificar eventos ambientales (incendios, heladas, sequías, inundaciones) en el Noroeste Argentino, los Andes y LatAm. Cada reporte lleva foto, GPS y el SHA-256 del JPEG publicado, calculado en el servidor. Se contrasta con fuentes públicas mediante **Firecrawl** y puede anclarse en **Solana Devnet** con un SPL Memo. Los reportes verificados elegibles pueden recibir **0.005 SOL** de Devnet. El briefing de zona se escucha con voz IA de **ElevenLabs**.

> Proyecto para el **Dev3pack Global Hackathon**.
>
> **Demo pública:** https://ecopulse-solana.vercel.app (landing) · https://ecopulse-solana.vercel.app/app?judge=1 (app con Demo Wallet lista).

## Funcionalidades

| Pestaña | Qué hace |
| --- | --- |
| **Mapa** | Leaflet con mapas Esri y selector de vista satelital. La ficha carga la foto al abrirse; el listado se actualiza cada 30 segundos y avisa cuando falla la actualización. |
| **Reportar** | Cámara (`capture="environment"`), GPS automático con selector manual en mapa, categoría, severidad y descripción. Validación y SHA-256 de la foto publicada en el servidor. |
| **Alertas** | Solo reportes ciudadanos del almacenamiento persistente con foto validada, estado verificado, al menos una confirmación o corroboración, y antigüedad menor a 24 h (incendio o inundación), 48 h (helada) o 7 días (sequía). La corroboración cuenta wallets distintas de la autora y de las que ya confirmaron, con reportes de la misma categoría, foto validada, hasta 6 horas de diferencia y hasta 5 km. El briefing menciona hasta tres alertas relevantes y no sustituye los avisos oficiales. |
| **Impacto** | Saldo Devnet, historial, recompensas cobradas y exportación de las páginas cargadas (GeoJSON / CSV). Usá «Cargar más reportes» en mapa, alertas o impacto. |

- **Judge Mode**: Demo Wallet Devnet en 1 clic (`Keypair.generate()` en `localStorage`) o Phantom / Solflare.
- Badge **Solana Devnet Live** en el header, que abre la Treasury en Explorer.
- Modo demo sin credenciales: cada integración tiene fallback (memoria, heurística, voz del navegador).

## Arquitectura

```
Next.js 16 (App Router) · TypeScript · Tailwind · Leaflet/react-leaflet · lucide-react
@solana/web3.js (Devnet, SPL Memo, sin Anchor/Rust) · @supabase/supabase-js
```

| Endpoint | Descripción |
| --- | --- |
| `GET/POST /api/reports` | Lista / crea reportes. GET devuelve 25 por defecto (`?limit=1..50`), más recientes primero. Pasá `nextCursor` como `cursor` en la siguiente petición hasta que sea nulo. El listado público no incluye URLs de fotos ciudadanas ni sus bytes. |
| `GET/DELETE /api/reports/[id]` | Lee la URL pública de la foto, si aún está disponible, o retira el reporte con un desafío `report:delete` firmado por la wallet autora. |
| `POST /api/reports/[id]/confirm` | Confirmación ciudadana (sube el Trust Score). |
| `POST /api/verify` | `{ category, location_name, description, lat, lng }` → Firecrawl Search (timeout 6 s) → `trust_score`, `verification_summary`, `verification_source`. Fallback heurístico: validación geográfica, integridad SHA-256, precisión GPS y coherencia de la descripción. |
| `POST /api/voice` | Briefing en español (≤45 palabras) con las 3 alertas más severas → ElevenLabs TTS `eleven_multilingual_v2` (`audio/mpeg`). Sin key responde JSON y el cliente usa `speechSynthesis`. |
| `POST /api/wallet/challenge` | Emite un desafío de un uso con vencimiento de cinco minutos, ligado al origen, dirección, acción y reporte. Crear reportes, confirmar y pedir un anclaje patrocinado requiere la firma del desafío. |
| `POST /api/solana/anchor` | El dueño de un reporte ciudadano verificado con foto validada puede solicitar que la tesorería firme el SPL Memo y pague 0.005 SOL. Se registra una única transacción firmada antes de enviarla. Si el dueño decide pagar su propia comisión, el servidor comprueba en Devnet firma, memo y hash (sin recompensa). `GET` informa `configured` y `funded`. |

### Supabase

En un proyecto nuevo, aplicá [`supabase/schema.sql`](supabase/schema.sql) para la tabla y el bucket privado y después los archivos `supabase/20*.sql` en orden de nombre. En una instalación que ya aplicó el Bloque 1, aplicá [`20261212_operational_reports.sql`](supabase/20261212_operational_reports.sql) y [`20261213_private_report_rows.sql`](supabase/20261213_private_report_rows.sql) **antes** del despliegue. Las filas dejan de ser accesibles directamente a roles públicos y el navegador actualiza desde la API. Las confirmaciones ya se guardan atómicamente en Supabase. Un memo no verifica un incidente: reportes históricos con estado `anchored` pasan a verificación pendiente salvo si su firma coincide con un pago patrocinado finalizado, que conserva la verificación previa. La firma y la recompensa se conservan en ambos casos.

Si queda un pago reservado, reintentá desde la wallet del dueño para conciliar la firma existente. Si la transacción expiró o terminó con un error finalizado, se cierra la reserva sin emitir otro pago. Se conserva el intento en el registro de pagos. En un anclaje autofinanciado se guarda en el navegador la firma que devolvió el RPC para reintentar en la misma wallet y navegador sin enviar otra transacción. No borres el almacenamiento local hasta conciliarla.

Si ya aplicaste `20261213`, aplicá [`20261214_report_corroboration.sql`](supabase/20261214_report_corroboration.sql) y [`20261215_report_retention.sql`](supabase/20261215_report_retention.sql), en ese orden, **antes** de desplegar esta versión.

Después de `20261215`, aplicá [`20261216_report_table_privileges.sql`](supabase/20261216_report_table_privileges.sql) para retirar los permisos directos restantes de roles públicos sobre `reports`. La API de servidor conserva sus permisos.

Antes de desplegar la nueva API, aplicá [`20261217_global_api_quota.sql`](supabase/20261217_global_api_quota.sql). El listado y la ficha/foto tienen presupuestos separados. Fuera de Vercel, o cuando no hay una IP válida de su proxy, se aplica solo la cuota global por acción: no se confía en encabezados de IP de clientes.

## Correr localmente

```bash
nvm use                      # Node 22 (.nvmrc)
npm ci
ECOPULSE_DEMO_MODE=1 npm run dev  # http://localhost:3000
```

La demo explícita funciona sin credenciales y no usa Supabase, la tesorería, Firecrawl ni ElevenLabs aunque sus variables existan. Sus datos en memoria no son compartidos, y no alimentan las alertas operativas. Fuera de la demo, todo runtime de producción exige almacenamiento durable o devuelve HTTP 503; un fallo del servicio no produce un guardado en memoria.

`GET /api/health` no se cachea. En demo devuelve 200 y `storage: "memory", durableReachable: false`. En producción devuelve 200 con `storage: "supabase", durableReachable: true` si puede leer la tabla de reportes; devuelve 503 si falla la lectura o la configuración. Para monitorear un entorno durable, verificá tanto el HTTP 200 como `durableReachable: true`. Los errores HTTP 5xx se registran como JSON con evento, ruta fija y estado, sin contenido de solicitudes ni diagnósticos de proveedores.

### Variables de entorno

En [`.env.example`](.env.example): `ECOPULSE_DEMO_MODE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, los RPC de Devnet y las claves opcionales de la tesorería, Firecrawl y ElevenLabs. Ya no hace falta `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

> **Seguridad**: `.env`, `.env.local` y `.treasury-devnet.json` están en `.gitignore`. La service role key y las API keys se usan solo en el servidor. Usá la Treasury **solo en Devnet**.

## Preview con integraciones (Vercel)

1. Elegí Node 22 en Vercel. Usá un proyecto de Supabase separado de producción, aplicá las migraciones y comprobá el bucket.
2. Cargá la URL y service role de Supabase como variables de servidor. Para una preview sin integraciones, configurá solo `ECOPULSE_DEMO_MODE=1`.
3. Si necesitás probar recompensas, generá una tesorería exclusiva de Devnet (`npm run treasury:generate`), verificá que ambos RPC apunten a Devnet y financiá solo con SOL de prueba. Para rotar la clave, conciliá antes las reservas pendientes, configurá la nueva clave y dirección pública, y retiralas del entorno anterior. Revocá las demás claves rotadas en sus proveedores.

Las fotos individuales, descripciones y direcciones de wallet siguen siendo públicas; evitá incluir datos sensibles. El listado redondea todas las coordenadas sin modificar los registros históricos; los reportes nuevos guardan las coordenadas ya redondeadas y el JPEG publicado elimina metadatos. Las exportaciones omiten direcciones y enlaces de fotos.

### Retención y borrado

La ficha solicita la foto bajo demanda y recibe una URL firmada de hasta 60 segundos. La API deja de emitir enlaces al vencer los 90 días. Retirar la foto no elimina su hash ni su validación: un reporte verificado con evidencia validada sigue siendo elegible para un anclaje patrocinado. Para borrar los objetos del bucket, programá `npm run reports:clean-photos` al menos una vez al día en un entorno privado con las credenciales de Supabase del servidor. Si el trabajo falla, revisá el error y reintentá: la cola de objetos persiste hasta confirmar el borrado. Las fotos semilla se sirven desde la app y no vencen.

Al actualizar, aplicá `20261218_private_report_photos.sql` antes de desplegar esta versión. La migración vuelve privados el bucket predeterminado y los buckets referenciados por reportes o por la cola de borrado. Si usás un `SUPABASE_BUCKET` personalizado sin referencias todavía, configuralo como privado también. Usá un bucket dedicado, sin políticas de lectura para roles cliente. Los enlaces públicos antiguos dejan de autorizar nuevas descargas cuando se propaga el cambio; no se pueden revocar bytes ya descargados o respuestas aún cacheadas por terceros.

Desde la ficha, la wallet autora puede firmar «Borrar mi reporte». Si hay un pago patrocinado pendiente, primero hay que reintentar el anclaje para conciliarlo. Se permite borrar después de que el pago se confirme o la reserva se cierre por falla definitiva o vencimiento. Al aceptar el borrado, el reporte se retira inmediatamente de la API y se limpia la ubicación, el texto, la wallet autora y la lista de confirmaciones de su fila; su foto se encola para borrado. Se conserva un registro privado con ID, hash y datos de anclaje para evitar duplicados y pagos repetidos. No se retiran copias exportadas ni memos en Solana: en cadena queda el ID, categoría y hash, y la transacción puede vincularse con la wallet. En demo el borrado solo afecta a la memoria.

## Checks y trabajo sin conexión

`npm run lint`, `npm test`, `npm run build`, `npm run typecheck` y `npm run test:smoke` (después del build). CI usa Node 22, instala desde el lockfile y prueba también las migraciones con PostgreSQL desechable. El build usa tipografías del sistema y no descarga fuentes.

Para los flujos de navegador: `npx playwright install chromium` y, después del build, `npm run test:e2e`. Playwright inicia una instancia demo local y bloquea el acceso externo del navegador; no hace transacciones en Solana.

El service worker conserva la interfaz, no los reportes privados ni tiles de terceros. Si estás sin conexión, «Guardar borrador» conserva una foto, ubicación aproximada y campos del reporte en este navegador por hasta siete días, hasta publicarlo o descartarlo. No se guarda la wallet ni la firma en el borrador. Volvé a la pestaña Reportar con conexión y publicalo manualmente: solo entonces se pide la firma. No se envía nada al reconectar automáticamente.

En producción, la CSP bloquea scripts de otros orígenes, evaluación dinámica y manejadores de eventos HTML en línea. Aún permite el bootstrap en línea de Next.js para mantener el HTML estático y el funcionamiento offline. Una CSP que bloquee también scripts en línea requiere hashes de ese bootstrap por build o render dinámico con nonces; el SRI de Next.js cubre solo recursos externos.

Se conserva `@solana/web3.js` 1.x. El override acotado a su dependencia `jayson` usa la versión 5.1.0, que ya no depende de las versiones afectadas de `stream-json` y `uuid`.

## Créditos de fotos

Las fotos de los 8 reportes de ejemplo son de Wikimedia Commons, redimensionadas a 1280 px. Cada una tiene su propio SHA-256, calculado sobre el archivo publicado en `public/seed/photos/` y en el bucket `report-photos/seed/`.

| Reporte | Foto | Autor | Licencia |
|---|---|---|---|
| PN Calilegua | [Incendio en Parque Nacional Calilegua (Jujuy)](https://commons.wikimedia.org/wiki/File:Incendio_en_Parque_Nacional_Calilegua_(Jujuy).jpg) | Andrés Octavio Arias | CC BY-SA 4.0 |
| Volcán | [Alud de lodo](https://commons.wikimedia.org/wiki/File:Alud_de_lodo.jpg) | Fabiaguilar | CC BY-SA 4.0 |
| Abra Pampa | [Helada](https://commons.wikimedia.org/wiki/File:Helada.jpg) | RutsíAndante | CC BY-SA 4.0 |
| Laguna de Pozuelos | [Monumento Natural Laguna de los Pozuelos, Jujuy, Argentina - panoramio](https://commons.wikimedia.org/wiki/File:Monumento_Natural_Laguna_de_los_Pozuelos,_Jujuy,_Argentina_-_panoramio.jpg) | rodoluca | CC BY-SA 3.0 |
| Santa Victoria Este | [Cyclist on Flooded Street - Salta - Argentina](https://commons.wikimedia.org/wiki/File:Cyclist_on_Flooded_Street_-_Salta_-_Argentina.jpg) | Adam Jones Adam63 | CC BY-SA 3.0 |
| San Salvador de Jujuy | [Quema dos](https://commons.wikimedia.org/wiki/File:Quema_dos.jpg) | Danherwi | CC BY-SA 4.0 |
| Corumbá / Pantanal | [Incêndios Florestais no Pantanal](https://commons.wikimedia.org/wiki/File:Inc%C3%AAndios_Florestais_no_Pantanal.jpg) | Marcella Montenegro | CC BY-SA 4.0 |
| Puno | [Flora de Chucuito cubiertas de escarcha producto de la helada](https://commons.wikimedia.org/wiki/File:Flora_de_Chucuito_cubiertas_de_escarcha_producto_de_la_helada.jpg) | Lourdes Velarde Capaca | CC BY-SA 4.0 |
| Reporte de prueba de Judge Mode · Yuto | [Incendio en Yuto (Jujuy) 4](https://commons.wikimedia.org/wiki/File:Incendio_en_Yuto_(Jujuy)_4.jpg) | Andrés Octavio Arias | CC BY-SA 4.0 |
| Reporte de prueba de Judge Mode · Caimancito | [Incendio en Yuto, cercanías de Caimancito (Jujuy)](https://commons.wikimedia.org/wiki/File:Incendio_en_Yuto,_cercan%C3%ADas_de_Caimancito_(Jujuy).jpg) | Andrés Octavio Arias | CC BY-SA 4.0 |
| Reporte del video demo · Yuto | [Incendio en Yuto (Jujuy) 2](https://commons.wikimedia.org/wiki/File:Incendio_en_Yuto_(Jujuy)_2.jpg) | Andrés Octavio Arias | CC BY-SA 4.0 |

## Licencia

MIT
