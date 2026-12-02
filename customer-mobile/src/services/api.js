import { supabase } from '../lib/supabase';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL_PRODUCTION;
console.log("AUMVEDA API BASE URL:", API_BASE_URL);
export async function apiRequest(endpoint, options = {}) {
  const baseUrl = API_BASE_URL?.replace(/\/+$/, '');

  if (!baseUrl) {
    throw new Error(
      'API URL is not configured. Check EXPO_PUBLIC_API_URL_LOCAL and EXPO_PUBLIC_API_URL_PRODUCTION in .env'
    );
  }

  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${path}`;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const accessToken = session?.access_token;

  const {
    responseType,
    token: _token,
    timeoutMs,
    ...requestOptions
  } = options;

  const controller =
    typeof AbortController !== 'undefined' &&
    typeof timeoutMs === 'number' &&
    timeoutMs > 0 &&
    !requestOptions.signal
      ? new AbortController()
      : null;

  let timeoutId = null;
  if (controller) {
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  }

  let response;
  try {
    response = await fetch(url, {
      ...requestOptions,
      ...(controller ? { signal: controller.signal } : {}),
      body:
        requestOptions.body !== undefined &&
        requestOptions.body !== null
          ? typeof requestOptions.body === 'string'
            ? requestOptions.body
            : JSON.stringify(requestOptions.body)
          : undefined,
      headers: {
        ...(requestOptions.body !== undefined &&
        requestOptions.body !== null
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : {}),
        ...(requestOptions.headers || {}),
      },
    });
  } catch (cause) {
    if (cause?.name === 'AbortError') {
      const timeoutError = new Error('Request timed out. Please try again.');
      timeoutError.isTimeout = true;
      throw timeoutError;
    }
    throw cause;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }

  if (!response.ok) {
    const text = await response.text();

    const error = new Error(
      `API ${response.status}: ${text || response.statusText}`
    );
    error.status = response.status;

    throw error;
  }

  if (responseType === 'blob') {
    return response.blob();
  }

  if (responseType === 'arrayBuffer') {
    return response.arrayBuffer();
  }

  return response.json();
}