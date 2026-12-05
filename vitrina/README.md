# Talle Fino — guía paso a paso

Marketplace de tiendas reales de accesorios para hombre, con mapa, catálogo, pagos por Mercado Pago (10 % de comisión), roles y panel de administración.

**Cómo está armado (sin comprar ningún servidor):**

| Parte | Dónde vive | Costo |
|---|---|---|
| La web (HTML/CSS/JS) | GitHub Pages | Gratis |
| Base de datos, login, archivos | Supabase | Plan gratuito |
| Mapa | Leaflet + OpenStreetMap | Gratis |
| Pagos y comisión | Mercado Pago (Marketplace) | Solo comisión de MP por cobro |

```
vitrina/
├── index.html
├── css/styles.css
├── js/config.js        ← acá pegás tus claves PÚBLICAS
├── js/app.js
└── supabase/
    ├── schema.sql          ← tablas + seguridad
    ├── seed_pruebas.sql    ← 4 cuentas de prueba
    ├── borrar_pruebas.sql  ← las borra
    └── functions/          ← pagos (corren en Supabase, no en GitHub)
```

Hacelo en este orden. **Los pasos 1 a 5 ya te dejan la web funcionando y probable** (login, roles, tiendas, mapa, catálogo). Los pagos (paso 7) los dejás para el final.

---

## Paso 1 · Crear el proyecto en Supabase

1. Entrá a https://supabase.com y creá una cuenta.
2. **New project** → poné un nombre, una contraseña de base de datos fuerte (guardala en un gestor de contraseñas) y elegí la región más cercana (por ejemplo *South America (São Paulo)*).
3. Esperá a que termine de crearse.

## Paso 2 · Crear las tablas y la seguridad

1. En Supabase: **SQL Editor → New query**.
2. Abrí `supabase/schema.sql`, copiá **todo** y pegalo. Tocá **Run**.
3. Debe decir *Success*. Si dice "already exists" es porque lo corriste dos veces; no pasa nada.

## Paso 3 · Ajustes de seguridad del login

En Supabase → **Authentication**:

- **Sign In / Providers → Email**: dejá activado *Confirm email* (así nadie se registra con emails ajenos). Subí *Minimum password length* a **10**.
- **Attack Protection**: activá **CAPTCHA** (Cloudflare Turnstile es gratis) para frenar bots.
- **URL Configuration**: en *Site URL* poné la dirección final de tu web (la de GitHub Pages del paso 6). Para probar en tu PC agregá también `http://localhost:8080` en *Redirect URLs*.

> Para las pruebas iniciales podés desactivar *Confirm email* un rato, pero **volvé a activarlo antes de publicar**.

## Paso 4 · Conectar la web con Supabase

1. En Supabase: **Project Settings → API**. Copiá la **Project URL** y la clave **anon public**.
2. Abrí `js/config.js` y reemplazá `SUPABASE_URL` y `SUPABASE_ANON_KEY`.

⚠️ Usá **solo** la clave *anon*. Nunca pegues la *service_role* en ningún archivo de la web: esa da control total.

## Paso 5 · Probar en tu computadora

El login y la política de seguridad no funcionan bien abriendo el archivo con doble clic; necesitás un servidor local. La forma más simple, con Python instalado:

```
cd vitrina
python -m http.server 8080
```

Abrí http://localhost:8080 (con XAMPP: copiá la carpeta a `htdocs` y abrí `http://localhost/vitrina/`; en ese caso agregá esa URL en *Redirect URLs* del paso 3).

### Crear tus cuentas de prueba (una por rol)

1. En Supabase → **SQL Editor**, pegá y ejecutá `supabase/seed_pruebas.sql`.
2. Ingresá con cualquiera de estas (contraseña de todas: `Prueba-2026-ok`):

| Email | Rol | Qué ver |
|---|---|---|
| `comprador@prueba.test` | Comprador | Mapa, catálogo, carrito, pedidos |
| `empresa@prueba.test` | Empresa | Panel de tienda, productos, pedidos |
| `independiente@prueba.test` | Emprendedor independiente | Igual que empresa |
| `admin@prueba.test` | Administrador | Aprobar tiendas, reportes, ventas |

Ya vienen dos tiendas de ejemplo aprobadas, con productos, en el mapa.

### Qué probar, en orden

1. Entrá como **comprador** → ves la guía de inicio, el mapa y las tiendas → abrí una tienda → agregá al carrito.
2. Cerrá sesión y **creá una cuenta nueva** como Empresa → leé los términos hasta el final (el botón de aceptar se habilita al llegar abajo) → completá el formulario de verificación con documentos de ejemplo.
3. Entrá como **admin** → pestaña *Tiendas* → ves la solicitud nueva con sus documentos → aprobala o rechazala.
4. Volvé a entrar como esa empresa → ya podés cargar productos.
5. Como cualquier usuario, enviá un **reporte** y mirá que aparece en el panel admin.

### Borrar las cuentas de prueba

Ejecutá `supabase/borrar_pruebas.sql` en el SQL Editor. Borra solo los usuarios `@prueba.test` y todo lo que dependa de ellos.

## Paso 6 · Subir a GitHub Pages

1. Creá un repositorio nuevo en GitHub (por ejemplo `vitrina`).
2. Subí **todo el contenido** de la carpeta `vitrina/`. Podés incluir la carpeta `supabase/`; no tiene secretos.
3. En el repositorio: **Settings → Pages → Source: Deploy from a branch → `main` / root → Save**.
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/vitrina/`.
5. Volvé a Supabase → *Authentication → URL Configuration* y poné esa dirección en *Site URL* (paso 3).

## Paso 7 · Convertirte en administrador real

1. En la web ya publicada, creá una cuenta con **tu email real** como comprador y confirmá el correo.
2. En Supabase → SQL Editor ejecutá (con tu email):

```sql
update public.profiles set role = 'admin' where email = 'TU_EMAIL@ejemplo.com';
```

3. Cerrá sesión y volvé a entrar: aparece el menú **Admin**. Para ver y editar **toda la base de datos** usá Supabase → **Table Editor**.

## Paso 8 · Activar los pagos con Mercado Pago (comisión 10 %)

Esto necesita una cuenta de Mercado Pago y la herramienta de línea de comandos de Supabase.

**8.1 Crear la aplicación en Mercado Pago**

1. Entrá a https://www.mercadopago.com.ar/developers → **Tus integraciones → Crear aplicación**.
2. Tipo de pago: *Pagos online*; producto: **Checkout Pro**; marcá que es un **marketplace** si te lo pregunta.
3. En la aplicación configurá la **Redirect URL** de OAuth: `https://TU-PROYECTO.supabase.co/functions/v1/mp-callback`
4. Anotá el **Client ID (App ID)** y el **Client Secret**.
5. Pegá el Client ID en `js/config.js` → `MP_CLIENT_ID`.
6. (Recomendado) En *Webhooks* generá la **clave secreta** de notificaciones y anotala.

> Mercado Pago puede pedirte validar tu cuenta y aprobar la aplicación como marketplace antes de operar con dinero real. Probá primero con **usuarios de prueba** de Mercado Pago.

**8.2 Instalar la CLI de Supabase y desplegar**

Con la CLI instalada (https://supabase.com/docs/guides/cli), desde la carpeta `vitrina/`:

```
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase secrets set SITE_URL=https://TU-USUARIO.github.io/vitrina
supabase secrets set MP_CLIENT_ID=TU_APP_ID MP_CLIENT_SECRET=TU_CLIENT_SECRET
supabase secrets set MP_WEBHOOK_SECRET=TU_CLAVE_WEBHOOK
supabase secrets set COMMISSION_PERCENT=10
supabase functions deploy crear-pago
supabase functions deploy mp-callback --no-verify-jwt
supabase functions deploy mp-webhook --no-verify-jwt
```

`TU_PROJECT_REF` es la parte inicial de la URL de tu proyecto (`https://ESTO.supabase.co`). Si querés probar pagos desde tu PC, agregá `supabase secrets set EXTRA_ORIGINS=http://localhost:8080`.

**8.3 Cómo funciona el cobro**

- El vendedor aprobado toca **Conectar Mercado Pago** en su panel y autoriza su cuenta.
- El comprador paga en Mercado Pago. El dinero va a la cuenta del vendedor y Mercado Pago le descuenta el 10 % para la tuya (la de la aplicación).
- El servidor recalcula precios y comisión, y solo marca “Pagado” después de **consultar a Mercado Pago** que el pago existe, está aprobado y coincide el monto.

---

## Seguridad: qué hace el proyecto y qué te toca a vos

**Ya incluido**

- Login obligatorio; nadie ve tiendas ni catálogo sin cuenta.
- Reglas de acceso (RLS) en todas las tablas: cada usuario solo toca lo suyo. El rol `admin` no se puede elegir desde la web.
- Un vendedor no puede aprobarse a sí mismo, ni cambiar su estado, ni conectar su cuenta de cobro a la tienda de otro.
- Documentos de verificación en un almacenamiento **privado**; solo los ve el admin (con enlaces que vencen a los 5 minutos). CUIT validado y único.
- Precios, stock y comisión se calculan en el servidor, no en el navegador.
- Todo texto de usuarios se escapa antes de mostrarse (anti-XSS) y hay política CSP.
- Nunca se guardan datos de tarjetas: los maneja Mercado Pago.
- Si una tienda cambia nombre o dirección, vuelve a revisión.

**Te toca a vos**

- Contraseña de Supabase y de tu cuenta de GitHub fuertes, con **verificación en dos pasos** activada en ambas.
- Revisar cada solicitud de tienda con calma antes de aprobarla (documentos, CUIT, que coincida con el DNI).
- No compartir nunca la *service_role key* ni el Client Secret de Mercado Pago.
- Activar CAPTCHA y confirmación de email (paso 3) antes de abrir al público.
- Ningún sitio es 100 % inhackeable. Esta base es sólida, pero conviene hacer pruebas reales con pocos usuarios antes de lanzar.

**Sobre los términos y condiciones:** el texto incluido es un punto de partida, no asesoramiento legal. En Argentina la ley de defensa del consumidor puede limitar cuánto te podés desligar como intermediario. Antes de cobrar a usuarios reales, hacelo revisar por un abogado, y consultá con un contador por el tratamiento impositivo de tu comisión.

## Para cambiar el nombre de la marca

Reemplazá “Talle Fino” en `index.html` (título, logo y pie) y en `js/app.js` (buscar `Talle Fino`).
