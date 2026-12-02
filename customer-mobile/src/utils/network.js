import { Platform } from 'react-native';

const DEFAULT_CONNECTIVITY_TIMEOUT_MS = 4500;
const CONNECTIVITY_PROBE_URL = 'https://clients3.google.com/generate_204';

async function probeUrl(url, timeoutMs) {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    await fetch(url, {
      method: 'HEAD',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    return true;
  } catch {
    return false;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

export function isLikelyNetworkError(error) {
  if (!error) return false;
  if (typeof error.status === 'number' && error.status > 0) {
    return false;
  }

  const message = String(error.message || error || '').toLowerCase();
  return (
    error.name === 'AbortError' ||
    error.isTimeout === true ||
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('network error') ||
    message.includes('internet') ||
    message.includes('timed out')
  );
}

export async function checkInternetConnection(
  timeoutMs = DEFAULT_CONNECTIVITY_TIMEOUT_MS
) {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.onLine === 'boolean' &&
    navigator.onLine === false
  ) {
    return false;
  }

  if (Platform.OS === 'web') {
    return typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true;
  }

  const primaryReachable = await probeUrl(CONNECTIVITY_PROBE_URL, timeoutMs);
  if (primaryReachable) {
    return true;
  }

  const fallbackUrl =
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.EXPO_PUBLIC_API_URL_PRODUCTION;

  if (fallbackUrl) {
    return probeUrl(fallbackUrl, timeoutMs);
  }

  return false;
}
