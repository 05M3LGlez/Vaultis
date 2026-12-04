# OrionGuard — Política OFFLINE-FIRST

**Versión:** 0.7.0  
**Estado:** requisito de producto obligatorio para Android y Windows.

## Objetivo

Las operaciones sobre la bóveda deben funcionar sin conexión a Internet de forma indefinida. Internet es opcional y no puede ser una dependencia oculta de las funciones locales.

## Operaciones que deben funcionar sin red

- Crear y desbloquear la bóveda.
- Cifrar y descifrar credenciales localmente.
- Crear, editar, buscar, ordenar, marcar favoritos y eliminar entradas.
- Generar contraseñas y auditar localmente contraseñas cortas/reutilizadas.
- Bloquear y desbloquear mediante contraseña maestra.
- Biometría nativa Android si el sistema la admite y está configurada.
- Exportar e importar copias cifradas mediante archivos locales.
- Mantener el contenido cifrado persistido en el almacenamiento local.

## Diferencias por plataforma

- **Android nativo:** la interfaz, JavaScript, bibliotecas y WASM se empaquetan en el APK. La compilación elimina `android.permission.INTERNET` y la verificación del APK rechaza el permiso si reaparece.
- **Windows:** los recursos se empaquetan con Tauri. La CSP limita scripts, estilos, fuentes, imágenes y conexiones al origen local.
- **PWA:** la primera instalación/actualización requiere cargar desde HTTPS. El Service Worker descarga el manifiesto offline y precarga todos los recursos producidos en `dist`; solo entonces considera instalado el shell completo. Después, la aplicación puede abrirse sin red.

## Intercambio de datos sin Internet

0.7.0 permite transferir una copia cifrada entre dispositivos mediante un medio local (USB, SD, Bluetooth u otro método de transferencia de archivos del sistema). No incluye sincronización automática por Wi-Fi/LAN ni sincronización por nube.

## Límites que deben comunicarse

- Los servicios web de terceros requieren su propia conectividad.
- Autofill/Credential Manager de Android, proveedor Passkeys de Windows y Windows Hello todavía no están integrados.
- La biometría Android depende de que el dispositivo exponga biometría fuerte al sistema.
- La pérdida de contraseña maestra y de todas las sesiones desbloqueadas puede volver irrecuperable la bóveda; conservar y probar copias cifradas es obligatorio.

## Criterios de aceptación

1. La compilación Android no contiene permiso INTERNET.
2. APK instala y permite crear/desbloquear bóveda en modo avión.
3. En modo avión se pueden crear, editar, buscar, generar, auditar y eliminar credenciales.
4. Los datos permanecen después de cerrar y volver a abrir la aplicación.
5. Se puede exportar e importar una copia sin red.
6. El instalador Windows abre y permite las operaciones locales con el equipo desconectado.
7. En PWA, después de completar la instalación y el precache, el navegador puede abrir todas las vistas y recursos sin red.
8. No hay solicitudes a fuentes, APIs, analíticas, telemetría ni CDN externos durante el uso local.

La sincronización automática entre dispositivos se considerará una capacidad adicional y no puede comprometer la disponibilidad local ni ser una condición para acceder a la bóveda.
