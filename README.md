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


---

## Novedades de la versión 2 (diseño y secciones)

- **Mapa** ahora está en su propia sección (`#/mapa`).
- **Tiendas** (`#/tiendas`): búsqueda manual por nombre, rubro o producto, filtro de precio (desde / hasta) y orden por nombre o precio. Se puede ver por *Tiendas* o por *Productos*.
- **Barberías** (`#/barberias`): lista las tiendas con rubro "Barbería" y sus servicios con precios. Los barberos cargan sus servicios como productos (el stock = cupos o turnos).
- **Modo claro y oscuro**: botón arriba a la derecha; se recuerda la elección.
- Botones y campos más grandes, barra de navegación inferior en celulares y diseño renovado.

### Cómo actualizar tu web en GitHub (archivos que cambiaron)

Subí estos archivos reemplazando los anteriores (en GitHub: entrá a la carpeta, **Add file → Upload files**, arrastrá y **Commit changes**):

1. `index.html`
2. `css/styles.css`
3. `js/app.js`
4. `js/theme.js` (archivo **nuevo**, va dentro de la carpeta `js`)
5. `js/config.js` (ya viene con tus datos de Supabase)

Opcional para probar barberías: ejecutá `supabase/seed_barberia.sql` en el SQL Editor (crea `barberia@prueba.test`, misma contraseña).

Si las cuentas de prueba no te dejan entrar, volvé a ejecutar `supabase/seed_pruebas.sql` completo: ahora borra las cuentas viejas y las crea de nuevo.

---

## Versión 3 (novedades) y cómo instalarla

**Novedades:** catálogo en página aparte con búsqueda y filtro de precio · volver atrás te deja donde estabas · logo · ranking (más buscadas, más solicitadas, las que más venden, producto más vendido) · Instagram del sitio configurable desde Admin · publicidad paga para tiendas destacadas · íconos de contacto por tienda (Instagram, web, WhatsApp, llamar) · talles argentinos en ropa, calzado y anillos · turnos de barbería con agenda para el dueño · horarios de atención y marca abierto/cerrado en tiendas y mapa.

### Orden de instalación

1. **Base de datos:** SQL Editor → pegar y ejecutar `supabase/migracion_v3.sql`. No borra nada.
2. **Archivos a GitHub** (reemplazar y subir los nuevos): `index.html`, `css/styles.css`, `js/app.js`, `js/lib.js` (nuevo), `js/views.js` (nuevo), `js/panel.js` (nuevo), `img/logo.svg` (nuevo, carpeta `img`). `js/config.js` y `js/theme.js` no cambian.
3. **Funciones de pago** (Supabase → Edge Functions): actualizar `crear-pago` y `mp-webhook`, y crear `crear-promo` (ver más abajo).
4. **Admin → Ajustes y promos:** pegar el Instagram de Talle Fino y revisar la tarifa de publicidad.

### Conectar Mercado Pago (arregla "Esta aplicación no está funcionando")

Ese cartel aparece porque en `js/config.js` el valor `MP_CLIENT_ID` sigue siendo `TU_MP_APP_ID`: todavía no hay una aplicación de Mercado Pago creada.

1. https://www.mercadopago.com.ar/developers → **Tus integraciones → Crear aplicación**. Producto: **Checkout Pro**. Marcá que es un marketplace si te lo pregunta.
2. En la aplicación → **Configuración / Redirect URL**, agregá exactamente:
   `https://zthqafprzesloivaaxvh.supabase.co/functions/v1/mp-callback`
3. Anotá el **Client ID (App ID)**, el **Client Secret** y el **Access Token de producción**.
4. Pegá el Client ID en `js/config.js` → `MP_CLIENT_ID`.
5. En Supabase → **Edge Functions → Secrets**, creá estos secretos:

| Nombre | Valor |
|---|---|
| `SITE_URL` | `https://lagj37.github.io/Talle-fino` (sin barra final) |
| `MP_CLIENT_ID` | el Client ID |
| `MP_CLIENT_SECRET` | el Client Secret |
| `MP_PLATFORM_TOKEN` | tu Access Token de producción (cobra la publicidad a tu cuenta) |
| `MP_WEBHOOK_SECRET` | la clave secreta de Webhooks (opcional, recomendada) |
| `COMMISSION_PERCENT` | `10` |

6. Desplegá las 4 funciones. Sin instalar nada: Supabase → **Edge Functions → Deploy a new function → Via Editor**, nombre igual a la carpeta (`crear-pago`, `crear-promo`, `mp-callback`, `mp-webhook`), pegá el contenido de su `index.ts` y desplegá. En `mp-callback` y `mp-webhook` **desactivá "Verify JWT"** (en la configuración de cada función).
7. En Mercado Pago → Webhooks, no hace falta configurar nada: cada pago ya indica su propia URL de aviso.

Para probar sin dinero real usá las **cuentas de prueba** de Mercado Pago (vendedor y comprador de prueba).

### Notas de uso

- **Turnos:** el servicio se paga en el local (no pasa por Mercado Pago y no cobra comisión). El barbero carga cada servicio con su duración en *Mi tienda → Servicios y productos*.
- **Talles:** al cargar un producto de Ropa o Calzado se activan los talles; el stock se carga por talle.
- **Horario:** cada tienda lo carga al registrarse y lo edita en *Horario y contacto*. Sin horario cargado se muestra "Horario no informado".
- **Publicidad:** el precio se calcula en el servidor: el mayor entre el mínimo y (% de las ventas de 30 días + % del valor del stock). Los porcentajes se cambian en Admin.

---

## Versión 4: imágenes, animaciones y acabado profesional

- **Imágenes originales** (carpeta `img/`): ilustración animada de portada, una imagen por rubro (`img/cat/`), banner para vendedores, ilustración de "sin resultados", logo, íconos de la app y la imagen que se ve al compartir el link por WhatsApp o redes (`og.png`). Los productos sin foto muestran la imagen de su rubro.
- **Animaciones:** portada con ilustración flotante, secciones que aparecen al hacer scroll, números que suben (tiendas, productos, rubros), tarjetas con zoom y elevación, botones con brillo, pines abiertos que laten en el mapa, insignia del carrito que rebota, preguntas frecuentes desplegables. Todo se desactiva solo si la persona tiene activada la opción "reducir movimiento".
- **Nueva página de Ayuda** (`#/ayuda`) con preguntas frecuentes y cómo vender.
- **Pie de página completo**, barra de confianza, banner para vendedores y portada de cada tienda con la imagen de su rubro.
- **App instalable:** `manifest.webmanifest` + íconos, así se puede "agregar a la pantalla de inicio" en el celular.
- Si cambiás el usuario de GitHub o el nombre del repositorio, actualizá la dirección de `og:image` en `index.html`.

Para regenerar las ilustraciones: `python3 gen_img.py` (viene en la carpeta `_fuentes` del zip si querés editarlas).

---

## Versión 5: más fácil de usar

- **Buscador grande en el inicio** con atajos ("campera", "zapatillas", "cartas", "corte"): lleva directo a Tiendas con la búsqueda hecha.
- **Bienvenida de 3 pasos** la primera vez que alguien entra (se muestra una sola vez).
- **Botón "Agregar al carrito"** que confirma con un "✓ Agregado"; insignia del carrito que rebota.
- **Botón para volver arriba** en páginas largas.
- **Imágenes con fundido**, avisos que entran deslizando y botones con respuesta al tocar.
- Probado de punta a punta con 58 pruebas automáticas (compra con talle, filtros, volver atrás, turnos, registro con términos, alta de tienda, panel de vendedor, admin y celular).
