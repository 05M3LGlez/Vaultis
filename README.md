# TANSORO

**Gestor privado de contraseñas · Android nativo + web offline · Versión 0.5.0**

TANSORO es una bóveda local para credenciales, notas, tarjetas e identidades. Los datos se cifran en este dispositivo. No requiere cuenta, servidor, sincronización en nube, telemetría ni publicidad.

## Incluye
- Alta, edición, búsqueda, categorías y favoritos.
- Argon2id v1.3 para derivación de clave: 64 MiB, 3 iteraciones, paralelismo 1.
- Clave de datos aleatoria de 256 bits, separada de la contraseña maestra y protegida con AES-256-GCM.
- Cifrado AES-256-GCM, nonces aleatorios y AAD ligado al identificador de la bóveda.
- Cambio de contraseña maestra sin volver a cifrar todas las entradas.
- Generador criptográfico de contraseñas.
- Copia cifrada y restauración.
- Bloqueo manual y por inactividad.
- Desbloqueo biométrico nativo mediante Android Keystore; la contraseña maestra sigue disponible como respaldo.
- Contraseña maestra sin límites artificiales de longitud; únicamente se exige que no esté vacía.
- PWA offline e instalador Android generado por GitHub Actions.

## TANSORO 0.5.0
- Nueva interfaz de tonos marfil, verde bosque y matices cobre, con contraste suave, tipografía editorial y controles de lectura cómoda.
- Navegación y ajustes reorganizados para reducir ruido visual; paneles más planos y jerarquía consistente en móvil y escritorio.
- Nueva identidad visual e iconos PWA y nativos para Android.
- Nueva marca en pantalla, ajustes, desbloqueo biométrico y exportaciones.
- Nueva extensión de copia `.tansoro`; la restauración sigue admitiendo archivos `.neriva` y `.vaultis` anteriores.
- El identificador Android `com.vaultis.app`, el formato criptográfico histórico y los identificadores internos de almacenamiento/biometría se conservan para proteger compatibilidad con instalaciones y bóvedas existentes. No se modificaron algoritmos criptográficos, datos ni flujo biométrico.
- Navegación, biometría, modo offline y lógica criptográfica se mantienen.

## Firma estable de Android

Para activar actualizaciones firmadas con la misma identidad, configura en GitHub Actions Secrets los cuatro valores privados:
- `ANDROID_KEYSTORE_BASE64`: keystore JKS/PKCS12 codificado en Base64.
- `ANDROID_KEYSTORE_PASSWORD`: contraseña del almacén.
- `ANDROID_KEY_ALIAS`: alias de la clave.
- `ANDROID_KEY_PASSWORD`: contraseña de la clave.

El workflow valida el keystore sin imprimir sus contraseñas y utiliza la misma clave en cada compilación release. No regeneres ni reemplaces el keystore después de publicar la primera versión estable. Si los secretos no están configurados, el flujo publica una preview debug y lo identifica como tal.

## Instalador Android
Cada push a `main` ejecuta `.github/workflows/android.yml`:
1. Comprueba sintaxis JavaScript y ejecuta pruebas automatizadas.
2. Construye la interfaz web y genera el proyecto Android con Capacitor.
3. Aplica permisos mínimos, deshabilita Android Auto Backup y activa FLAG_SECURE.
4. Genera iconos adaptativos y de compatibilidad para el lanzador.
5. Compila APK para Android 7.0+ (API 24) y target API 36.
6. Verifica identificador, nombre de aplicación, SDK y permisos.
7. Publica APK y SHA-256 en GitHub Actions y como pre-release.

Descargas: https://github.com/05M3LGlez/Vaultis/releases

## Desarrollo
Requisitos: Node.js 22.12+, JDK 21 y Android SDK API 36.

    npm install
    npm run check
    npm test
    npm run dev

Para compilar Android:

    npm run build
    npm run android:add
    node scripts/prepare-android.mjs
    npx cap sync android
    cd android
    ./gradlew assembleDebug

## Seguridad y limitaciones
Lee [SECURITY.md](SECURITY.md). Esta versión es una preview técnica, no una certificación ni una auditoría independiente. No existe una clave de recuperación separada: si pierdes la contraseña maestra y no queda una sesión abierta, la bóveda no se puede recuperar. Exporta copias cifradas y prueba su restauración.

El workflow admite dos modos. Si están configurados los cuatro secretos privados de firma Android, genera un APK release firmado de forma estable; si no, mantiene el APK preview con clave debug temporal. No instales una build firmada con otra clave encima de una instalación existente. Conserva el keystore privado y sus contraseñas fuera del repositorio y de los chats: perderlos impide firmar futuras actualizaciones compatibles.

Pendiente: autorrelleno Android, passkeys, TOTP, importación avanzada, recuperación independiente, multi-bóveda, adjuntos cifrados, historial y auditoría externa.
