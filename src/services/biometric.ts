import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const keyFor = (userId: string) => `biometric-payment-${userId}`;

async function prompt(message: string) {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: message,
    cancelLabel: 'Cancel',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  });
  if (result.success) return true;
  if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') return false;
  if (result.error === 'not_enrolled' || result.error === 'passcode_not_set') {
    throw new Error('Add a fingerprint in your phone settings, then try again.');
  }
  if (result.error === 'not_available') {
    throw new Error('This phone cannot use fingerprint confirmation.');
  }
  throw new Error('Fingerprint was not recognized.');
}

export async function registerBiometric(userId: string) {
  if (Platform.OS === 'web') return 'skipped' as const;
  const hardware = await LocalAuthentication.hasHardwareAsync();
  if (!hardware) return 'unsupported' as const;
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) return 'missing' as const;
  const saved = await SecureStore.getItemAsync(keyFor(userId));
  if (saved === '1') return 'already' as const;
  const ok = await prompt('Register your fingerprint for payments');
  if (!ok) return 'cancelled' as const;
  await SecureStore.setItemAsync(keyFor(userId), '1');
  return 'registered' as const;
}

export async function confirmPaymentBiometric(userId: string) {
  if (Platform.OS === 'web') return;
  const hardware = await LocalAuthentication.hasHardwareAsync();
  if (!hardware) throw new Error('This phone has no fingerprint sensor, so the payment cannot be confirmed.');
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) throw new Error('Add a fingerprint in your phone settings before paying.');
  const saved = await SecureStore.getItemAsync(keyFor(userId));
  if (saved !== '1') {
    const status = await registerBiometric(userId);
    if (status !== 'registered' && status !== 'already') throw new Error('Register your fingerprint before paying.');
  }
  const ok = await prompt('Confirm this payment with your fingerprint');
  if (!ok) throw new Error('Payment cancelled.');
}
