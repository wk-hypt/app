import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = (email: string) => `reset-code:${email.trim().toLowerCase()}`;
const FIVE_MINUTES = 5 * 60 * 1000;

export async function issueResetCode(email: string) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await AsyncStorage.setItem(KEY(email), JSON.stringify({ code, expires: Date.now() + FIVE_MINUTES }));
  return code;
}

export async function consumeResetCode(email: string, code: string) {
  const raw = await AsyncStorage.getItem(KEY(email));
  if (!raw) throw new Error('Request a new code.');
  const saved = JSON.parse(raw) as { code: string; expires: number };
  if (Date.now() > saved.expires) {
    await AsyncStorage.removeItem(KEY(email));
    throw new Error('This code has expired. Request a new one.');
  }
  if (saved.code !== code.trim()) throw new Error('The code does not match.');
  await AsyncStorage.removeItem(KEY(email));
}
