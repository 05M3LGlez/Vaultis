export function shouldAutoUnlockBiometric({
  hasVault = false,
  enabled = false,
  available = false,
  unlocked = false,
  attempted = false,
  inProgress = false
} = {}) {
  return Boolean(hasVault && enabled && available && !unlocked && !attempted && !inProgress);
}
