import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

const KEY = 'capsy.passcode';
const TRIES = 'capsy.tries';
const native = Platform.OS !== 'web';
const memory = new Map<string, string>();
const get = async (k: string) => (native ? SecureStore.getItemAsync(k) : (memory.get(k) ?? null));
const put = async (k: string, v: string) => (native ? SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }) : void memory.set(k, v));

export const useLock = create<{ locked: boolean; paused: boolean }>()(() => ({ locked: false, paused: false }));

/** Opening the camera, a file or a permission question sends the app to the background, and should not lock it. */
export const withoutLocking = async <R>(work: () => Promise<R>) => {
  useLock.setState({ paused: true });
  try {
    return await work();
  } finally {
    setTimeout(() => useLock.setState({ paused: false }), 800);
  }
};

const hash = (salt: string, code: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${code}`);
export const setPasscode = async (code: string) => {
  const salt = Crypto.randomUUID();
  await put(KEY, `${salt}:${await hash(salt, code)}`);
  await put(TRIES, '0');
};

/** After five wrong tries there is a wait, which doubles each time. */
export const waitLeft = async () => {
  const [n, at] = ((await get(TRIES)) ?? '0').split(':').map(Number);
  if (n < 5) return 0;
  return Math.max(0, Math.ceil((at + 30000 * 2 ** Math.min(n - 5, 7) - Date.now()) / 1000));
};
export const checkPasscode = async (code: string) => {
  const [salt, want] = ((await get(KEY)) ?? '').split(':');
  if (!want) return false;
  if ((await hash(salt, code)) === want) {
    await put(TRIES, '0');
    return true;
  }
  const n = Number(((await get(TRIES)) ?? '0').split(':')[0]) + 1;
  await put(TRIES, `${n}:${Date.now()}`);
  return false;
};

export const biometricName = async () => {
  if (!native || !(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return null;
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (Platform.OS === 'ios') return types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'Touch ID';
  return types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT) ? 'fingerprint' : 'face unlock';
};
export const scanFace = () => withoutLocking(async () => (await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Capsy', cancelLabel: 'Use passcode', disableDeviceFallback: true })).success);
/** Used when the passcode is forgotten: the phone's own lock proves it is the owner. */
export const provePhoneOwner = () =>
  withoutLocking(async () => {
    if (!native || (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return null;
    return (await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm it is you', disableDeviceFallback: false })).success;
  });
