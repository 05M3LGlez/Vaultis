# Registro de cambios

## 0.3.0 — 4 de diciembre de 2026

- Simplificación de la navegación a Inicio, Favoritos, Seguridad y Ajustes.
- Las categorías se conservan en el filtro de la bóveda.
- Persistencia local de la preferencia de bloqueo automático.
- Bloqueo inmediato sin esperar la respuesta del portapapeles.
- Análisis de seguridad limitado a credenciales de tipo Acceso para evitar falsos positivos en tarjetas y notas.
- Cobertura de pruebas para preferencias y análisis de credenciales.
- Nueva compilación Android y publicación automática de APK y sumas SHA-256 mediante GitHub Actions.

### Pendiente
- Autorrelleno Android nativo: se mantiene fuera de esta versión hasta completar la integración segura del servicio Autofill con la bóveda cifrada.
- Passkeys, TOTP, importación avanzada y recuperación independiente.
