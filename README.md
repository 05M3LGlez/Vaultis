# VAULTIS

**Bóveda privada de contraseñas · Android nativo + web offline · Versión 0.3.0**

VAULTIS cifra localmente la información de la bóveda. No utiliza cuenta, servidor, sincronización en nube, telemetría ni publicidad. La misma interfaz se empaqueta dentro de una aplicación Android nativa mediante Capacitor.

## Incluye en esta versión

- Bóveda local: alta, edición, búsqueda, categorías y favoritos.
- Argon2id v1.3 para derivación de clave: 64 MiB, 3 iteraciones, paralelismo 1.
- Clave de datos aleatoria de 256 bits, separada de la contraseña maestra y envuelta con AES-256-GCM.
- Datos cifrados con AES-256-GCM, nonces aleatorios y AAD ligado al identificador de la bóveda.
- Cambio de contraseña maestra sin volver a cifrar todas las entradas.
- Generador criptográfico de contraseñas.
- Copia de seguridad cifrada y restauración.
- Bloqueo manual y por inactividad.
- Desbloqueo biométrico nativo: huella fuerte protegida por Android Keystore; la contraseña maestra sigue siendo el método de respaldo.
- Contraseña maestra sin límites artificiales de longitud (se exige que no esté vacía).
- PWA web offline e instalador Android nativo generado por GitHub Actions.

## Cambios 0.3.0

- Navegación principal reducida a Inicio, Favoritos, Seguridad y Ajustes; las categorías permanecen disponibles desde el filtro.
- Preferencia de bloqueo automático persistente en el dispositivo.
- El bloqueo de la bóveda ya no espera a que Android responda por el portapapeles.
- El Centro de seguridad analiza solo entradas de tipo Acceso; tarjetas y notas no se clasifican erróneamente como contraseñas.
- Pruebas unitarias añadidas para preferencias y análisis de contraseñas.

El autorrelleno nativo de Android sigue pendiente: requiere un servicio Autofill y un puente seguro con el almacén cifrado; no se habilita hasta diseñar esa integración sin duplicar secretos en almacenamiento plano.

## Instalador Android

Cada push a main ejecuta .github/workflows/android.yml. El flujo:
1. Resuelve dependencias fijadas y ejecuta pruebas.
2. Construye la aplicación web.
3. Genera el proyecto Android con Capacitor.
4. Retira el permiso INTERNET del manifiesto.
5. Deshabilita Android Auto Backup y activa FLAG_SECURE.
6. Compila APK para Android 7.0+ (API 24) y target API 36.
7. Verifica paquete, target SDK y permisos.
8. Publica el APK en Actions y en GitHub Releases como pre-release.

Descargas: https://github.com/05M3LGlez/Vaultis/releases

## Desarrollo local

Requisitos: Node.js 22.12+, JDK 21, Android SDK API 36.

    npm install
    npm test
    npm run dev

Para compilar Android:

    npm run build
    npm run android:add
    node scripts/prepare-android.mjs
    npx cap sync android
    cd android
    ./gradlew assembleDebug

El APK queda en android/app/build/outputs/apk/debug/app-debug.apk.

## Advertencias de seguridad

Lee SECURITY.md antes de utilizar la aplicación. Esta es una preview técnica, no una certificación de seguridad ni una auditoría independiente. No hay clave de recuperación separada: si pierdes la contraseña maestra y no queda una sesión abierta, la bóveda no se puede recuperar. Guarda copias cifradas y prueba su restauración.

El flujo CI compila un APK firmado con la clave debug efímera del runner. Es instalable, pero no es una firma de distribución estable. Las próximas previews pueden requerir desinstalar la anterior, lo que elimina sus datos locales. Para publicar actualizaciones sin reinstalación se debe configurar un keystore privado y sus credenciales en GitHub Actions Secrets.

Funciones pendientes: Autofill Android, passkeys, TOTP, emergencia/recuperación, multi-bóveda, adjuntos cifrados, historial y auditoría externa independiente.
