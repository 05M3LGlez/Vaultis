# TANSORO — modelo de seguridad

## Alcance
TANSORO funciona localmente. El manifiesto Android generado elimina el permiso INTERNET. La aplicación web usa una Content Security Policy restrictiva y no realiza solicitudes de analítica, telemetría ni nube.

## Criptografía
- Derivación de clave: Argon2id v1.3, 64 MiB, 3 iteraciones, paralelismo 1, salida de 32 bytes.
- Cifrado: AES-256-GCM con nonces aleatorios de 96 bits y etiquetas de 128 bits.
- Se genera una clave de cifrado de datos aleatoria de 256 bits para cada bóveda.
- La contraseña maestra deriva una clave que protege la clave de datos.
- La clave de datos se importa como clave Web Crypto no extraíble.
- AAD vincula cada propósito cifrado al identificador de la bóveda y a la versión del formato.
- La validación del sobre exige parámetros KDF exactos para evitar agotamiento de recursos controlado por datos hostiles.

Los búferes de claves se ponen a cero como mejor esfuerzo. Los runtimes JavaScript no garantizan el borrado seguro de memoria.

## Desbloqueo biométrico
- Android guarda la credencial maestra únicamente mediante el almacén protegido del plugin biométrico nativo.
- Android Keystore protege la clave que descifra la credencial; cada lectura requiere autenticación biométrica reciente (`authValidityDuration: 0`).
- La credencial está vinculada al conjunto de biometrías enroladas. Añadir o quitar una huella la invalida y exige contraseña maestra y nuevo enrolamiento.
- La biometría es una capa opcional de comodidad, no sustituye la contraseña maestra. Se requieren biometrías fuertes; el PIN del dispositivo no sirve para activar esta función.
- La versión navegador/PWA no simula ni afirma tener autenticación biométrica real.

## Recuperación
Las copias contienen el sobre cifrado y se restauran con la misma contraseña maestra. No existe una clave de recuperación independiente en esta preview. Perder la contraseña maestra y todas las sesiones desbloqueadas hace irrecuperable la bóveda. Conserva copias cifradas y comprueba su restauración.

## Endurecimiento Android
- FLAG_SECURE bloquea capturas y grabaciones de pantalla Android.
- Android Auto Backup está deshabilitado.
- El tráfico cleartext está deshabilitado.
- El permiso INTERNET está eliminado.
- SDK mínimo 24 y SDK objetivo 36.

## Contraseña maestra
La contraseña maestra no puede estar vacía, pero TANSORO no impone un mínimo ni máximo artificial de caracteres. Se recomiendan frases de contraseña largas y únicas. Argon2id usa parámetros fijos y validados para impedir que el sobre de copia solicite recursos KDF arbitrarios.

## Firma y actualizaciones Android
El APK debug de CI usa una clave efímera y no constituye una identidad de actualización persistente. Para distribución con actualizaciones in-place, el propietario debe crear y conservar un keystore privado y configurarlo como GitHub Actions Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). El workflow firma el APK release con esa clave cuando los cuatro secretos existen; con ninguno genera una preview debug; con una configuración parcial falla. Nunca publiques el keystore ni sus contraseñas en el repositorio. La pérdida del keystore impide firmar futuras actualizaciones compatibles.

## Limitaciones
Esta es una preview técnica, no un gestor de contraseñas auditado independientemente. Autorrelleno, passkeys, TOTP, recuperación de emergencia, múltiples bóvedas, adjuntos y certificación mediante pruebas de penetración no están implementados. El compromiso del sistema operativo mientras la bóveda está desbloqueada queda fuera del límite de protección.

Nunca abras un issue público con contraseñas, archivos de bóveda o material de recuperación. Comunica vulnerabilidades de forma privada al mantenedor del repositorio.
