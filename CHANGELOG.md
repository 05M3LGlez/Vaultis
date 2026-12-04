# Changelog

## OrionGuard 0.8.0 — Carbon Premium y controles biométricos ampliados

- Rediseño del panel de ajustes con opciones persistentes de apariencia, acceso, privacidad y recuperación.
- Cinco temas: Carbon Premium, Obsidiana, Medianoche azul, Bosque profundo y Porcelana clara; incluye tema según el dispositivo.
- Paleta de acento configurable, fondo técnico de fibra de carbono, modo compacto y reducción de movimiento.
- Controles funcionales para bloqueo por inactividad, bloqueo en segundo plano, limpieza automática del portapapeles y confirmación de eliminaciones.
- Desbloqueo Android Clase 3 con credencial ligada a Android Keystore y modo ampliado Clase 2 cuando el dispositivo expone una modalidad compatible.
- La Clase 2 se marca explícitamente como menos resistente: la verificación de sistema precede a la lectura de una credencial cifrada en almacenamiento nativo, pero no queda vinculada criptográficamente a la clave de Keystore.
- La Clase 1 de conveniencia no se presenta como disponible para desbloqueo de aplicaciones; no se introduce reconocimiento facial por cámara propio.
- Se conserva el identificador de la aplicación, la bóveda local, Argon2id, AES-256-GCM y la política OFFLINE-FIRST.


## OrionGuard 0.7.0 — Carbon Green y operación offline prioritaria

- Establecido OFFLINE-FIRST como requisito obligatorio para Android y Windows.
- Android: APK local sin permiso INTERNET, con comprobación de la ausencia del permiso en CI.
- Windows: CSP local estricta para evitar dependencias de red desde la interfaz empaquetada.
- PWA: manifiesto generado en cada build con todos los recursos generados (incluidos JS/CSS/WASM); el Service Worker precarga el conjunto completo antes de activar el modo offline.
- Tema predeterminado Carbon Weave / Forest Green con textura discreta de fibra de carbono, tipografía de sistema refinada y contraste revisado; se conserva el tema claro opcional.
- Versiones package.json, Tauri, Cargo, APK y workflows armonizadas en 0.7.0.
- Se mantiene Argon2id, AES-256-GCM, los identificadores locales y la compatibilidad de restauración .tansoro, .neriva y .vaultis.
- Transferencia offline entre equipos mediante exportación/importación cifrada; la sincronización automática LAN/nube, Autofill, Passkeys y Windows Hello no se anuncian como implementadas.

## Historial anterior

## OrionGuard 0.6.0 — identidad y nueva experiencia

- Renombrado visual a OrionGuard, conservando identificadores de almacenamiento, biometría y Android para compatibilidad.
- Nueva paleta B azul grisáceo, azul profundo, marfil y acentos dorados.
- Temas claro, oscuro y automático.
- Inicio separado, botón circular para agregar y accesos recientes.
- Gesto horizontal para abrir el listado de cuentas.
- Favoritos mediante estrella en cada registro, preservando marcas anteriores.
- Primer cliente Windows Tauri con empaquetado MSI y NSIS x64.
- El icono suministrado se usa como origen de iconos Android, PWA y Windows.
- Se conserva el cifrado local y la compatibilidad con copias anteriores.
- Windows Hello y proveedores nativos de Passkeys quedan pendientes de integración y pruebas.
# Registro de cambios

## 0.5.0 — 4 de diciembre de 2026
- Nueva paleta cálida: marfil, verde bosque y acentos cobre discretos.
- Rediseño completo y unificado de la hoja de estilos; se eliminan capas duplicadas de estilos de versiones anteriores.
- Mejoras de legibilidad, jerarquía tipográfica, contraste, espacios, estados de foco y objetivos táctiles.
- Ajustes reorganizados en grupos de acceso, copias y zona de riesgo.
- Navegación con iconografía SVG coherente y adaptación más cuidada a móvil.
- Mismo motor criptográfico, almacenamiento, biometría e identificación Android; sin nuevas dependencias ni servicios externos.


## 0.4.0 — 4 de diciembre de 2026
- Rebranding de la aplicación: VAULTIS pasa a llamarse TANSORO.
- Nuevo icono vectorial de la app y recurso adaptativo para Android.
- Rediseño visual premium minimalista con grafito y verde esmeralda.
- Mejora de espaciado, jerarquía, contraste, tarjetas, navegación, foco y controles.
- Nombre de instalación TANSORO y exportaciones nuevas con extensión `.tansoro`.
- Restauración compatible con copias anteriores `.neriva` y `.vaultis`.
- Identificador Android, formato de bóveda, claves de almacenamiento y credenciales biométricas heredadas conservados.

## 0.3.0 — 4 de diciembre de 2026
- Simplificación de navegación a Inicio, Favoritos, Seguridad y Ajustes.
- Persistencia local del bloqueo automático.
- Bloqueo inmediato sin esperar la respuesta del portapapeles.
- Análisis limitado a credenciales de tipo Acceso para evitar falsos positivos.
- Pruebas automatizadas para preferencias y análisis de credenciales.

### Pendiente
- Autorrelleno Android nativo, passkeys, TOTP, importación avanzada y recuperación independiente.
