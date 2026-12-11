# EcoPulse · DePIN ambiental ciudadano sobre Solana Devnet

PWA mobile-first para reportar y verificar eventos ambientales (incendios, heladas, sequías, inundaciones) en el Noroeste Argentino, los Andes y LatAm. Cada reporte lleva foto, GPS y el SHA-256 del JPEG publicado, calculado en el servidor. Se contrasta con fuentes públicas mediante **Firecrawl** y puede anclarse en **Solana Devnet** con un SPL Memo. Los reportes verificados elegibles pueden recibir **0.005 SOL** de Devnet. El briefing de zona se escucha con voz IA de **ElevenLabs**.

> Proyecto para el **Dev3pack Global Hackathon**.
>
> **Demo pública:** https://ecopulse-solana.vercel.app (landing) · https://ecopulse-solana.vercel.app/app?judge=1 (app con Demo Wallet lista).

## Funcionalidades

| Pestaña | Qué hace |
| --- | --- |
| **Mapa** | Leaflet full-screen con tiles Esri (Dark Gray + etiquetas) y toggle a vista **Satélite** (World Imagery). Pines por categoría con íconos `lucide-react`; bottom-sheet con foto, Trust Score, verificación, "Confirmar evento", audio y link a Solana Explorer. Nuevos reportes aparecen en vivo vía **Supabase Realtime**. |
| **Reportar** | Cámara (`capture="environment"`), GPS automático con selector manual en mapa, categoría, severidad y descripción. Validación y SHA-256 de la foto publicada en el servidor. |
| **Alertas** | Feed ordenado por severidad + "Escuchar Briefing de Zona" (≤45 palabras, top 3 alertas) con onda animada. |
| **Impacto** | Saldo Devnet, historial, recompensas cobradas y exportación del dataset (GeoJSON / CSV). |

- **Judge Mode**: Demo Wallet Devnet en 1 clic (`Keypair.generate()` en `localStorage`) o Phantom / Solflare.
- Badge **Solana Devnet Live** en el header, que abre la Treasury en Explorer.
- Modo demo sin credenciales: cada integración tiene fallback (memoria, heurística, voz del navegador).

## Arquitectura

```
Next.js 14 (App Router) · TypeScript · Tailwind · Leaflet/react-leaflet · lucide-react
@solana/web3.js (Devnet, SPL Memo, sin Anchor/Rust) · @supabase/supabase-js
```

| Endpoint | Descripción |
| --- | --- |
| `GET/POST /api/reports` | Lista / crea reportes. Sube la foto al bucket `report-photos`, verifica y guarda en `public.reports` (fallback en memoria). |
| `POST /api/reports/[id]/confirm` | Confirmación ciudadana (sube el Trust Score). |
| `POST /api/verify` | `{ category, location_name, description, lat, lng }` → Firecrawl Search (timeout 6 s) → `trust_score`, `verification_summary`, `verification_source`. Fallback heurístico: validación geográfica, integridad SHA-256, precisión GPS y coherencia de la descripción. |
| `POST /api/voice` | Briefing en español (≤45 palabras) con las 3 alertas más severas → ElevenLabs TTS `eleven_multilingual_v2` (`audio/mpeg`). Sin key responde JSON y el cliente usa `speechSynthesis`. |
| `POST /api/wallet/challenge` | Emite un desafío de un uso con vencimiento de cinco minutos, ligado al origen, dirección, acción y reporte. Crear reportes, confirmar y pedir un anclaje patrocinado requiere la firma del desafío. |
| `POST /api/solana/anchor` | El dueño de un reporte ciudadano verificado con foto validada puede solicitar que la tesorería firme el SPL Memo y pague 0.005 SOL. Se registra una única transacción firmada antes de enviarla. Si el dueño decide pagar su propia comisión, el servidor comprueba en Devnet firma, memo y hash (sin recompensa). `GET` informa `configured` y `funded`. |

### Supabase

En un proyecto nuevo, aplicá [`supabase/schema.sql`](supabase/schema.sql) para la tabla, Realtime y el bucket público. En un proyecto nuevo o existente, aplicá después [`supabase/20261211_wallet_evidence_and_anchor.sql`](supabase/20261211_wallet_evidence_and_anchor.sql) **antes** de desplegar la app. La migración agrega las confirmaciones persistentes, la unicidad por hash para nuevas fotos verificadas, los desafíos/cuotas y el registro de pagos (acceso de servidor). No reescribe hashes ni firmas históricas: los reportes previos aparecen en el mapa, pero no habilitan un nuevo pago patrocinado.

Si queda un pago reservado, reintentá desde la wallet del dueño para conciliar la firma existente. Ante una transacción expirada o con error finalizado, el sistema conserva el intento para revisión operativa y no genera un segundo pago automáticamente.

## Correr localmente

```bash
npm ci                       # requiere Node 22 o superior
npm run dev                  # http://localhost:3000
```

La demo local funciona sin credenciales y no permite pagos patrocinados. Para habilitar pagos en una instalación persistente, configurá Supabase y, si no tenés una tesorería, ejecutá `npm run treasury:generate` con un RPC de Devnet. Si el faucet RPC está cerrado, fondeá la tesorería en https://faucet.solana.com.

### Variables de entorno

Documentadas en [`.env.example`](.env.example): `SOLANA_TREASURY_SECRET_KEY`, `SOLANA_RPC_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_BUCKET`, `FIRECRAWL_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`.

> **Seguridad**: `.env`, `.env.local` y `.treasury-devnet.json` están en `.gitignore`. La service role key y las API keys se usan solo en el servidor. Usá la Treasury **solo en Devnet**.

## Deploy en Vercel

1. Importá el repo en Vercel.
2. Cargá las variables de Supabase (URL y service role del lado servidor), después de aplicar la migración. Un despliegue de demostración aislado en Vercel Production puede usar `ECOPULSE_DEMO_MODE=1` sin Supabase ni tesorería; la memoria no se comparte entre instancias.
3. Deploy. La PWA (manifest + service worker) queda instalable desde el celular.

Las fotos, descripciones y direcciones de wallet siguen siendo públicas; evitá incluir datos sensibles. Los reportes ciudadanos nuevos guardan coordenadas redondeadas a dos decimales y el JPEG publicado no conserva los metadatos del original. El listado público de la API redondea todos los reportes, incluidos los históricos y de ejemplo, sin modificar sus registros originales en Supabase. Las exportaciones también redondean las coordenadas y omiten direcciones de wallet y enlaces de fotos; los anclajes de Solana siguen siendo públicos y pueden vincularse con la wallet.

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
