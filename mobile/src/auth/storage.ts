import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const ACCESS_TOKEN_KEY = "massar_access_token";
const VERIFIER_KEY = "massar_session_verifier";
const DEVICE_ID_KEY = "massar_device_id";

export type AuthTokens = { accessToken: string; sessionVerifier: string };

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
  await SecureStore.setItemAsync(VERIFIER_KEY, tokens.sessionVerifier);
}

export async function getTokens(): Promise<AuthTokens | null> {
  const accessToken = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  const sessionVerifier = await SecureStore.getItemAsync(VERIFIER_KEY);
  if (!accessToken || !sessionVerifier) return null;
  return { accessToken, sessionVerifier };
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(VERIFIER_KEY);
}

/**
 * Stable per-install device id, sent as X-Device-Id on every request. Matches the
 * web app's __device_id and feeds the backend's 3-device-limit policy.
 * Stored in AsyncStorage (non-sensitive, must survive even if SecureStore is wiped).
 */
export async function getDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = Crypto.randomUUID().toUpperCase();
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}
