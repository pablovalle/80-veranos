# La vuelta al mundo en 80 veranos juntos

Web estática (HTML/CSS/JS vanilla, sin build ni backend) para guardar vuestras historias y fotos de viaje. Se publica en **GitHub Pages** y las historias se sincronizan en un **GitHub Gist secreto** usando un **Classic PAT con solo scope `gist`**, cifrado en el navegador con **PBKDF2-HMAC-SHA256 + AES-256-GCM**.

## Estructura

```
80-veranos/
├── config.js                  # gistId, token cifrado y textos de la pareja
├── data/places.js             # Lugares, plantillas y próximo verano
├── js/crypto.js               # Web Crypto (cifrado/descifrado del token)
├── js/storage.js              # Modo local (demo) y sincronización con Gist
├── scripts/encrypt-token.mjs  # Utilidad Node 20+ para cifrar el PAT
├── index.html / styles.css / js/app.js
├── billete-embarque.html      # Billete imprimible con QR
└── assets/                    # Fotos y QR estático
```

## 1. Despliegue hoy en GitHub Pages

1. Crea un repositorio (puede ser público o privado) y sube el contenido de `80-veranos/` a la raíz de la rama `main`. El archivo `.nojekyll` evita que Jekyll procese la web.
2. En GitHub: **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: `main` / `/ (root)`
   - Guarda y espera 1–2 minutos.
3. Abre `https://<tu-usuario>.github.io/<repo>/`. Mientras no configures el Gist verás el **modo vista previa local** (con una historia de ejemplo y los datos guardados solo en tu navegador).

## 2. Crear el Gist secreto

1. Entra en <https://gist.github.com> → **Create new secret gist** (debe ser **Secret**, no público).
2. Nombre de archivo: `historias.json`.
3. Contenido inicial:

   ```json
   {
     "version": 1,
     "stories": []
   }
   ```

4. Crea el Gist y copia el **ID** que aparece al final de la URL:
   `https://gist.github.com/<usuario>/<GIST_ID>`.

## 3. Crear el Classic PAT (solo `gist`, sin caducidad)

1. Ve a **GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token (classic)**.
2. Descripción: por ejemplo `80 veranos - Gist`.
3. Expiration: **No expiration**.
4. Marca **únicamente** el scope **`gist`** (desmarca todo lo demás).
5. Genera y copia el token (`ghp_…`). No lo guardes en el repo ni lo pegues en `config.js` en claro.

## 4. Cifrar el token y pegarlo en `config.js`

Requisito: Node 20+ (sin dependencias npm).

```bash
cd 80-veranos
node scripts/encrypt-token.mjs --self-test   # comprueba compatibilidad con Web Crypto
node scripts/encrypt-token.mjs               # modo interactivo
```

El script pide el PAT, la contraseña que usaréis en la web (elige una frase larga) y el ID del Gist. También admite flags para automatizar:

```bash
node scripts/encrypt-token.mjs \
  --token "ghp_xxx" \
  --passphrase "vuestra frase secreta" \
  --gist-id "GIST_ID" \
  --iterations 600000
```

Copia el bloque que imprime en `config.js`, dentro de `CONFIG`, sustituyendo `gistId` y `encryptedToken`:

```js
export const CONFIG = {
  gistId: 'GIST_ID',
  gistFilename: 'historias.json',
  encryptedToken: {
    salt: '…',
    iv: '…',
    ciphertext: '…',
    iterations: 600000,
  },
  // …resto de CONFIG sin cambios
};
```

Haz commit y push. Al abrir la web con el Gist configurado, introducir la contraseña descifra el PAT en memoria y valida el acceso al Gist. Si marcas «recordar en este dispositivo», el token descifrado se guarda en `localStorage`; si no, en `sessionStorage`. El botón de bloquear borra ambos.

> Seguridad: `config.js` solo contiene el token cifrado. Si el token se comprometiera, revócalo en GitHub, genera otro y vuelve a cifrarlo. No pierdas la contraseña: sin ella no se puede recuperar el token.

## 5. Generar el QR estático

1. Publica primero la web y anota su URL (por ejemplo `https://<tu-usuario>.github.io/<repo>/`).
2. Genera un PNG del QR con esa URL con cualquier generador offline o con una herramienta puntual, por ejemplo:

   ```bash
   npx qrcode "<URL_DE_TU_WEB>" -o assets/qr.png
   ```

   (No es una dependencia del proyecto: solo se usa una vez para crear la imagen.)
3. Guarda el PNG en `assets/` (por ejemplo `assets/qr.png`) y comprueba que el HTML del billete apunta a ese archivo. Prueba a escanearlo con el móvil.

## 6. Imprimir `billete-embarque.html`

1. Abre `billete-embarque.html` en el navegador (en local o en la URL de GitHub Pages).
2. Comprueba que se ven los datos, pega la URL final de GitHub Pages en el panel superior (oculto al imprimir) y carga tu QR (`assets/qr.png` o arrastrándolo desde tu ordenador). Si quieres cambiar algún texto del billete, edítalo directamente en `billete-embarque.html`.
3. Pulsa **Imprimir** (Ctrl/Cmd + P), elige tamaño A4 o el que use el diseño, activa «Gráficos de fondo» si quieres conservar colores y guarda como PDF o imprímelo en papel.

## Personalización

- **Lugares y fotos**: edita `data/places.js`. Cambia nombres entre corchetes (`[Ciudad de Italia]`, `[Ciudad de España]`), fechas (`dateLabel`), textos (`memory`, `message`) y añade rutas de fotos en `photos` (por ejemplo `assets/fotos/paris-1.jpg`).
- **Textos de la pareja / cabecera**: edita `couple` en `config.js`.
- **Sincronización**: `js/storage.js` fusiona por `id` con estrategia last-write-wins (`updatedAt`); los borrados son lógicos (`deleted: true`) para que no resuciten al fusionar.
- **Exportar**: `store.exportJson()` devuelve el estado actual formateado para copia de seguridad.

## Solución de problemas

- **«Modo vista previa local»**: falta `gistId` o `encryptedToken` en `config.js`. El modo local usa `localStorage` y no sincroniza.
- **«Contraseña incorrecta»**: revisa mayúsculas/acentos de la frase o vuelve a cifrar el token.
- **«GitHub rechazó el token»**: comprueba que es un Classic PAT con scope `gist` y que no ha caducado.
- **«No se encontró el Gist»**: el `gistId` debe ser el del Gist secreto de tu cuenta.
- **Sin conexión**: si ya había una copia en caché local, la web muestra las últimas historias cargadas; para guardar necesitas conexión.
