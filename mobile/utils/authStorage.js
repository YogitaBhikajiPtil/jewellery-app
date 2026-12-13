import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'staff_jwt_token';
const USERNAME_KEY = 'staff_username';

export async function saveAuthSession(token, username) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  if (username) {
    await SecureStore.setItemAsync(USERNAME_KEY, username);
  }
}

export async function getAuthSession() {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) {
    return { token: null, username: '' };
  }
  const username = (await SecureStore.getItemAsync(USERNAME_KEY)) || '';
  return { token, username };
}

export async function clearAuthSession() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USERNAME_KEY);
}
