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
- Interfaz marfil, verde bosque y matices cobre, con contraste suave, tipografía editorial y controles de lectura cómoda.
- Navegación y ajustes reorganizados para reducir ruido visual; paneles más planos y jerarquía consistente en móvil y escritorio.
- Identidad visual e iconos PWA y nativos para Android.
- Extensión de copia `.tansoro`; restauración compatible con archivos `.neriva` y `.vaultis` anteriores.
- Identificador Android `com.vaultis.app`, formato criptográfico e identificadores internos de almacenamiento/biometría conservados.
- Sin cambios a algoritmos criptográficos, datos ni flujo biométrico.

## Firma Android persistente

El workflow admite una clave privada de distribución almacenada exclusivamente en GitHub Actions Secrets. Configura estos cuatro secretos en la configuración del repositorio:

- `ANDROID_KEYSTORE_BASE64`: archivo JKS/PKCS12 codificado en Base64.
- `ANDROID_KEYSTORE_PASSWORD`: contraseña del almacén.
- `ANDROID_KEY_ALIAS`: alias de la clave.
- `ANDROID_KEY_PASSWORD`: contraseña de la clave privada.

Si están configurados los cuatro, el workflow construye un APK release sin depuración y lo firma con esa clave. Si no hay ninguno, genera una preview debug. Si falta alguno, el workflow falla deliberadamente para no publicar accidentalmente una APK con una firma distinta.

### Crear el keystore una sola vez

En un equipo de confianza con JDK instalado:

    keytool -genkeypair -v -keystore tansoro-release.jks -alias tansoro -keyalg RSA -keysize 3072 -validity 10000

Guarda el archivo `tansoro-release.jks` y sus contraseñas en dos ubicaciones seguras independientes. No lo subas al repositorio, no lo envíes por chat y no lo pierdas: futuras actualizaciones Android deben firmarse con la misma clave.

En PowerShell, convierte el archivo a Base64:

    [Convert]::ToBase64String([IO.File]::ReadAllBytes("tansoro-release.jks"))

Copia el resultado directamente al secreto `ANDROID_KEYSTORE_BASE64`; crea los otros tres secretos con los valores correspondientes. No introduzcas esos valores en código, Issues, commits ni conversaciones.

El workflow valida el almacén y el alias antes de compilar. El archivo APK resultante se verifica con `apksigner`, se comprueba el identificador, nombre, SDK y permisos, y se publica junto con SHA-256.

**Importante:** la clave debe generarse y conservarse por el propietario. No es posible convertir una APK ya firmada con una clave debug en una actualización compatible con esa firma. Antes de migrar desde una instalación preview, exporta y verifica una copia cifrada. La firma persistente solo protege las actualizaciones futuras desde la primera instalación hecha con esa misma clave.

## Instalador Android y desarrollo
El workflow ejecuta pruebas, construye la web, genera recursos nativos, compila Android, verifica el APK y publica el artefacto y checksum. Requisitos locales: Node.js 22.12+, JDK 21 y Android SDK API 36.

    npm install
    npm run check
    npm test
    npm run dev

Para Android:

    npm run build
    npm run android:add
    node scripts/prepare-android.mjs
    npx cap sync android
    cd android
    ./gradlew assembleDebug

Descargas: https://github.com/05M3LGlez/Vaultis/releases

## Seguridad y limitaciones
Lee [SECURITY.md](SECURITY.md). Esta versión sigue siendo una preview técnica, no una certificación ni una auditoría independiente. No existe una clave de recuperación separada: si pierdes la contraseña maestra y no queda una sesión abierta, la bóveda no se puede recuperar. Exporta copias cifradas y prueba su restauración.

Pendiente: autorrelleno Android, passkeys, TOTP, importación avanzada, recuperación independiente, multi-bóveda, adjuntos cifrados, historial y auditoría externa.
