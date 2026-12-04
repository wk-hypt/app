import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Keyboard, Platform } from 'react-native';

const keyFor = (userId: string) => `biometric-payment-${userId}`;

async function biometricName() {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  const finger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
  if (Platform.OS === 'ios' && face) return 'Face ID';
  if (Platform.OS === 'ios' && finger) return 'Touch ID';
  if (face && !finger) return 'face recognition';
  return 'fingerprint';
}

async function prompt(message: string) {
  Keyboard.dismiss();
  if (Platform.OS === 'ios') await new Promise((resolve) => setTimeout(resolve, 400));
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: message,
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
    ...(Platform.OS === 'android' ? { biometricsSecurityLevel: 'strong' as const } : {}),
  });
  if (result.success) return true;
  const name = await biometricName();
  if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') return false;
  if (result.error === 'not_enrolled' || result.error === 'passcode_not_set') {
    throw new Error(`Add ${name} in your phone settings, then try again.`);
  }
  if (result.error === 'not_available') {
    throw new Error(`Allow ${name} for this app in Settings, then try again.`);
  }
  if (String(result.error) === 'missing_usage_description') return true;
  throw new Error(`${name} was not recognized.`);
}

export async function registerBiometric(userId: string) {
  if (Platform.OS === 'web') return 'skipped' as const;
  const hardware = await LocalAuthentication.hasHardwareAsync();
  if (!hardware) return 'unsupported' as const;
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) return 'missing' as const;
  const saved = await SecureStore.getItemAsync(keyFor(userId));
  if (saved === '1') return 'already' as const;
  const name = await biometricName();
  const ok = await prompt(`Register ${name} for payments`);
  if (!ok) return 'cancelled' as const;
  await SecureStore.setItemAsync(keyFor(userId), '1');
  return 'registered' as const;
}

export async function confirmPaymentBiometric(userId: string) {
  if (Platform.OS === 'web') return;
  const hardware = await LocalAuthentication.hasHardwareAsync();
  const name = await biometricName();
  if (!hardware) throw new Error('This phone cannot confirm payment.');
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) throw new Error(`Add ${name} in your phone settings before paying.`);
  const saved = await SecureStore.getItemAsync(keyFor(userId));
  if (saved !== '1') {
    const status = await registerBiometric(userId);
    if (status === 'unsupported') return;
    if (status !== 'registered' && status !== 'already') throw new Error(`Register ${name} before paying.`);
    return;
  }
  const ok = await prompt(`Confirm this payment with ${name}`);
  if (!ok) throw new Error('Payment cancelled.');
}
