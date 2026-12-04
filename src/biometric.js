import { Capacitor } from "@capacitor/core";
import { AccessControl, NativeBiometric } from "@capgo/capacitor-native-biometric";

const BIOMETRIC_SERVER = "vaultis://local-master-password";
const BIOMETRIC_USERNAME = "VAULTIS_MASTER";

export async function getBiometricStatus() {
  if (!Capacitor.isNativePlatform()) return { native: false, available: false, enabled: false };
  try {
    const [availability, saved] = await Promise.all([
      NativeBiometric.isAvailable({ useFallback: false }),
      NativeBiometric.isCredentialsSaved({ server: BIOMETRIC_SERVER })
    ]);
    return {
      native: true,
      available: Boolean(availability.isAvailable && availability.strongBiometryIsAvailable),
      enabled: Boolean(saved.isSaved)
    };
  } catch {
    return { native: true, available: false, enabled: false };
  }
}

export async function enableBiometricUnlock(masterPassword) {
  const status = await getBiometricStatus();
  if (!status.native || !status.available) {
    throw new Error("Este dispositivo no tiene biometría fuerte disponible para aplicaciones.");
  }
  if (typeof masterPassword !== "string" || masterPassword.length === 0) {
    throw new Error("Introduce tu contraseña maestra.");
  }

  await NativeBiometric.setCredentials({
    username: BIOMETRIC_USERNAME,
    password: masterPassword,
    server: BIOMETRIC_SERVER,
    accessControl: AccessControl.BIOMETRY_CURRENT_SET,
    authValidityDuration: 0
  });
}

export async function readBiometricMasterPassword() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("El desbloqueo biométrico solo está disponible en la aplicación nativa.");
  }

  const credentials = await NativeBiometric.getSecureCredentials({
    server: BIOMETRIC_SERVER,
    reason: "Desbloquear tu bóveda OrionGuard",
    title: "OrionGuard",
    subtitle: "Confirma con el rostro o la huella del dispositivo",
    negativeButtonText: "Cancelar"
  });

  if (
    !["VAULTIS_MASTER", "NERIVA_MASTER"].includes(credentials.username) ||
    typeof credentials.password !== "string" ||
    credentials.password.length === 0
  ) {
    throw new Error("No se encontró una credencial biométrica válida.");
  }
  return credentials.password;
}

export async function disableBiometricUnlock() {
  if (!Capacitor.isNativePlatform()) return;
  await NativeBiometric.deleteCredentials({ server: BIOMETRIC_SERVER });
}
