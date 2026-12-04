# OrionGuard

**Gestor privado de credenciales · Android + Windows · Versión 0.8.0 · Offline-first**

OrionGuard es una bóveda local cifrada. Las funciones que operan sobre la bóveda están diseñadas para ejecutarse sin Internet, sin cuenta, sin telemetría y sin publicidad. La conexión no es necesaria para crear, desbloquear, consultar o modificar los datos locales.

## Funciones locales incluidas

- Alta, edición, búsqueda, categorías, favoritos y eliminación de credenciales.
- Argon2id v1.3 para derivación de clave (64 MiB, 3 iteraciones, paralelismo 1).
- Clave de datos aleatoria de 256 bits, separada de la contraseña maestra y envuelta con AES-256-GCM.
- Cifrado autenticado AES-256-GCM con nonce aleatorio y AAD ligado al identificador de la bóveda.
- Generador criptográfico de contraseñas.
- Análisis local de contraseñas cortas y reutilizadas; el análisis no consulta servicios de filtraciones externas.
- Bloqueo manual y por inactividad.
- Desbloqueo biométrico Android con Clase 3 (fuerte, vinculada a Android Keystore) y modo ampliado Clase 2 para equipos compatibles; contraseña maestra como alternativa.
- Exportación y restauración de copias cifradas compatibles con extensiones `.tansoro`, `.neriva` y `.vaultis`.
- Interfaz premium con fondo de fibra de carbono, cinco temas (Carbon, Obsidiana, Medianoche, Bosque y Porcelana), acentos configurables, modo compacto y reducción de movimiento.

## Requisito OFFLINE-FIRST

### Android
La aplicación nativa empaqueta la interfaz, el código, las dependencias y el módulo Argon2id/WASM dentro del APK. El workflow elimina y verifica la ausencia del permiso `android.permission.INTERNET`. Por tanto, el funcionamiento local de la bóveda no depende de un servidor.

### Windows
Los instaladores Tauri empaquetan la interfaz y las dependencias con la aplicación. La política CSP restringe recursos y conexiones al origen local. La bóveda se conserva en el perfil local del WebView2 de ese equipo.

### PWA instalada
En la primera instalación o actualización, el navegador debe descargar la aplicación desde un origen HTTPS. Durante la instalación, el Service Worker precarga todos los archivos construidos por Vite (HTML, JavaScript, CSS, WASM, iconos, fuentes y demás recursos locales). Cuando la instalación y el precache terminan, la aplicación puede abrirse y utilizarse sin conexión.

### Transferencia entre Android y Windows
Las copias cifradas pueden exportarse en un dispositivo y transferirse físicamente (USB, tarjeta SD, Bluetooth u otro medio local disponible) para restaurarlas en el otro, sin nube. La sincronización automática por LAN o por servidor remoto **no está incluida en 0.8.0**.

## Lo que requiere conexión o integración adicional

- Iniciar sesión en páginas o servicios de terceros sigue dependiendo de la red de esos servicios.
- Sincronización automática entre dispositivos y sincronización remota no están habilitadas en esta versión.
- La integración como proveedor Android Autofill/Credential Manager y el proveedor de Passkeys de Windows siguen pendientes.
- Windows Hello no está conectado todavía a la bóveda. El desbloqueo biométrico facial y por otras modalidades descrito aquí corresponde a Android; depende de los sensores y de las clases de autenticación expuestas por el sistema.
- La restauración desde una copia cifrada requiere la contraseña maestra correcta.

## Seguridad y recuperación

La bóveda local no envía contraseñas al servidor. Mantén al menos una copia cifrada en un medio separado y comprueba periódicamente que puedes restaurarla. No existe una clave maestra de recuperación independiente en 0.8.0: perder la contraseña maestra y todas las sesiones desbloqueadas puede hacer irrecuperables los datos.

Esta versión es una entrega técnica; no equivale a una auditoría criptográfica independiente ni a una certificación de seguridad.

## Ajustes de aplicación\n\nLos ajustes se guardan localmente e incluyen temas, acento, textura de fibra de carbono, densidad, reducción de animación, bloqueo por inactividad y segundo plano, limpieza del portapapeles, confirmación de eliminaciones y nivel biométrico. El modo Clase 2 es una opción de conveniencia menos resistente que Clase 3; Android no expone la Clase 1 como autenticador de aplicaciones.\n\n## Desarrollo y pruebas

Requisitos: Node.js 22.12 o superior, JDK 21 y Android SDK API 36 para Android; Rust estable y herramientas de Windows para instaladores MSI/NSIS.

```bash
npm install
npm run check
npm test
npm run build
```

El build genera automáticamente `dist/offline-assets.json` con todos los recursos incluidos y verifica que cada ruta esté empaquetada. El Service Worker utiliza ese manifiesto para precargar el conjunto completo antes de activar el modo offline.

Para Android, GitHub Actions genera el proyecto Capacitor, elimina el permiso INTERNET, comprueba el manifiesto final del APK y publica el artefacto. Para actualizaciones estables, configura los cuatro secretos de firma `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. Debe conservarse exactamente el mismo keystore para futuras actualizaciones instalables sobre la versión anterior. Si no hay secretos, CI produce una preview firmada con clave debug, que no puede actualizar de forma directa una instalación release firmada con otra clave.

Para Windows, GitHub Actions publica instaladores MSI y NSIS EXE x64. No están firmados con certificado comercial de editor.

Descargas: https://github.com/05M3LGlez/Vaultis/releases

## Alcance posterior

Autofill nativo, Passkeys/proveedor de credenciales del sistema, Windows Hello, sincronización directa Android–Windows por red local, sincronización remota cifrada, recuperación independiente de la contraseña maestra, TOTP, adjuntos cifrados y auditoría externa quedan como hitos separados. No se presentan como funciones disponibles en 0.8.0.
