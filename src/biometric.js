import { Capacitor } from "@capacitor/core";
import {
  AccessControl,
  AuthenticationStrength,
  BiometryType,
  NativeBiometric
} from "@capgo/capacitor-native-biometric";

const STRONG_SERVER = "vaultis://local-master-password";
const EXTENDED_SERVER = "vaultis://local-master-password-extended";
const BIOMETRIC_USERNAME = "VAULTIS_MASTER";
const LEGACY_USERNAMES = ["VAULTIS_MASTER", "NERIVA_MASTER"];

function unavailableStatus(native = false) {
  return {
    native,
    available: false,
    strongAvailable: false,
    extendedAvailable: false,
    enabled: false,
    enabledLevel: null,
    authenticationStrength: AuthenticationStrength.NONE,
    biometryType: BiometryType.NONE,
    deviceIsSecure: false,
    faceAvailable: false
  };
}

export async function getBiometricStatus() {
  if (!Capacitor.isNativePlatform()) return unavailableStatus(false);

  try {
    const [availability, strongSaved, extendedSaved] = await Promise.all([
      NativeBiometric.isAvailable({ useFallback: false, preferMultipleBiometryType: true }),
      NativeBiometric.isCredentialsSaved({ server: STRONG_SERVER }),
      NativeBiometric.isCredentialsSaved({ server: EXTENDED_SERVER })
    ]);
    const biometryType = Number(availability.biometryType ?? BiometryType.NONE);
    const strongAvailable = Boolean(availability.isAvailable && availability.strongBiometryIsAvailable);
    const faceAvailable = biometryType === BiometryType.FACE_AUTHENTICATION || biometryType === BiometryType.MULTIPLE;
    const extendedAvailable = Boolean(
      availability.isAvailable &&
      (Number(availability.authenticationStrength) === AuthenticationStrength.WEAK || faceAvailable)
    );
    const enabledLevel = extendedSaved.isSaved ? "extended" : strongSaved.isSaved ? "strong" : null;

    return {
      native: true,
      available: Boolean(availability.isAvailable),
      strongAvailable,
      extendedAvailable,
      enabled: Boolean(strongSaved.isSaved || extendedSaved.isSaved),
      enabledLevel,
      authenticationStrength: Number(availability.authenticationStrength ?? AuthenticationStrength.NONE),
      biometryType,
      deviceIsSecure: Boolean(availability.deviceIsSecure),
      faceAvailable
    };
  } catch {
    return unavailableStatus(true);
  }
}

export async function enableBiometricUnlock(masterPassword, level = "strong") {
  const status = await getBiometricStatus();
  if (!status.native || !status.available) {
    throw new Error("Este dispositivo no ofrece autenticación biométrica compatible con aplicaciones.");
  }
  if (typeof masterPassword !== "string" || masterPassword.length === 0) {
    throw new Error("Introduce tu contraseña maestra.");
  }

  if (level === "extended") {
    if (!status.extendedAvailable || !status.deviceIsSecure) {
      throw new Error("El dispositivo no ofrece reconocimiento facial débil compatible con un bloqueo de pantalla seguro.");
    }

    await NativeBiometric.verifyIdentity({
      title: "Activar desbloqueo ampliado",
      subtitle: "Confirma tu identidad con la biometría del dispositivo",
      negativeButtonText: "Cancelar",
      maxAttempts: 3
    });
    await NativeBiometric.setCredentials({
      username: BIOMETRIC_USERNAME,
      password: masterPassword,
      server: EXTENDED_SERVER
    });
    await NativeBiometric.deleteCredentials({ server: STRONG_SERVER }).catch(() => {});
    return;
  }

  if (!status.strongAvailable) {
    throw new Error("La biometría fuerte de Clase 3 no está disponible. Puedes elegir compatibilidad ampliada, que ofrece menor protección.");
  }

  await NativeBiometric.setCredentials({
    username: BIOMETRIC_USERNAME,
    password: masterPassword,
    server: STRONG_SERVER,
    accessControl: AccessControl.BIOMETRY_CURRENT_SET,
    authValidityDuration: 0,
    title: "Activar desbloqueo seguro",
    negativeButtonText: "Cancelar",
    maxAttempts: 3
  });
  await NativeBiometric.deleteCredentials({ server: EXTENDED_SERVER }).catch(() => {});
}

export async function readBiometricMasterPassword(level = "strong") {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("El desbloqueo biométrico solo está disponible en la aplicación nativa.");
  }

  let credentials;
  if (level === "extended") {
    await NativeBiometric.verifyIdentity({
      title: "Desbloquear OrionGuard",
      subtitle: "Confirma tu identidad con el rostro o la biometría registrada",
      negativeButtonText: "Cancelar",
      maxAttempts: 3
    });
    credentials = await NativeBiometric.getCredentials({ server: EXTENDED_SERVER });
  } else {
    credentials = await NativeBiometric.getSecureCredentials({
      server: STRONG_SERVER,
      reason: "Desbloquear tu bóveda OrionGuard",
      title: "OrionGuard",
      subtitle: "Confirma con la biometría fuerte del dispositivo",
      negativeButtonText: "Cancelar",
      maxAttempts: 3
    });
  }

  if (
    !LEGACY_USERNAMES.includes(credentials.username) ||
    typeof credentials.password !== "string" ||
    credentials.password.length === 0
  ) {
    throw new Error("No se encontró una credencial biométrica válida.");
  }
  return credentials.password;
}

export async function disableBiometricUnlock() {
  if (!Capacitor.isNativePlatform()) return;
  await Promise.all([
    NativeBiometric.deleteCredentials({ server: STRONG_SERVER }).catch(() => {}),
    NativeBiometric.deleteCredentials({ server: EXTENDED_SERVER }).catch(() => {})
  ]);
}
