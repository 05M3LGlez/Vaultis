# OrionGuard

**Gestor privado de contraseñas · Android nativo + web offline · Versión 0.6.0**

OrionGuard es una bóveda local para credenciales, notas, tarjetas e identidades. Los datos se cifran en este dispositivo. No requiere cuenta, servidor, sincronización en nube, telemetría ni publicidad.

## Incluye
- Alta, edición, búsqueda, categorías y favoritos.
- Argon2id v1.3 para derivación de clave: 64 MiB, 3 iteraciones, paralelismo 1.
- Clave de datos aleatoria de 256 bits, separada de la contraseña maestra y protegida con AES-256-GCM.
- Cifrado AES-256-GCM, nonces aleatorios y AAD ligado al identificador de la bóveda.
- Cambio de contraseña maestra sin volver a cifrar todas las entradas.
- Generador criptográfico de contraseñas.
- Copia cifrada y restauración.
- Bloqueo manual y por inactividad.
- Desbloqueo biométrico nativo de Android mediante el autenticador seguro del dispositivo (rostro o huella, cuando esté disponible); la contraseña maestra sigue disponible como respaldo.
- Contraseña maestra sin límites artificiales de longitud; únicamente se exige que no esté vacía.
- PWA offline e instalador Android generado por GitHub Actions.

## OrionGuard 0.6.0
- Interfaz marfil, azul grisáceo, azul profundo y detalles dorados, con contraste suave, tipografía editorial y controles de lectura cómoda.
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


## OrionGuard 0.6.0 — escritorio y experiencia renovada

- Paleta B, tema claro/oscuro/automático, inicio independiente y botón circular para agregar.
- Navegación horizontal desde Inicio al listado de cuentas; favoritos con estrella por registro.
- Windows: compilación Tauri MSI y NSIS EXE x64. Las bóvedas Windows quedan en el perfil local de WebView2 y no sincronizan automáticamente con Android.
- Android: autenticación biométrica fuerte nativa de Android, según hardware y nivel de biometría disponible. No se solicita permiso de cámara ni se implementa reconocimiento facial propio.

### Integraciones nativas pendientes

Windows Hello aún no está conectado a la bóveda; en Windows se usa contraseña maestra. El proveedor Android Credential Manager/Autofill y el proveedor Passkeys de Windows necesitan servicios nativos independientes, activación del usuario y pruebas reales. No están habilitados en esta versión.

### Instaladores

La primera compilación genera Windows x64 MSI y NSIS EXE. No están firmados con un certificado comercial de editor, por lo que SmartScreen puede mostrar una advertencia.

La firma persistente de Android depende de los secretos `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. Sin ellos se crea una preview debug, no una actualización firmada estable.
