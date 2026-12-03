import axios from "axios";

const ACCESS_TOKEN_KEY = "careerlens_access_token";
const REFRESH_TOKEN_KEY = "careerlens_refresh_token";
const LEGACY_TOKEN_KEY = "careerlens_token";

let inMemoryAccessToken = null;
let inMemoryRefreshToken = null;
let refreshPromise = null;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function getStoredAccessToken() {
  if (inMemoryAccessToken) return inMemoryAccessToken;
  const token = readStorage(ACCESS_TOKEN_KEY);
  if (token) inMemoryAccessToken = token;
  return token;
}

export function getStoredRefreshToken() {
  if (inMemoryRefreshToken) return inMemoryRefreshToken;
  const token = readStorage(REFRESH_TOKEN_KEY);
  if (token) inMemoryRefreshToken = token;
  return token;
}

export function setStoredTokens({ accessToken, refreshToken } = {}) {
  if (accessToken !== undefined) {
    inMemoryAccessToken = accessToken || null;
    writeStorage(ACCESS_TOKEN_KEY, inMemoryAccessToken);
  }
  if (refreshToken !== undefined) {
    inMemoryRefreshToken = refreshToken || null;
    writeStorage(REFRESH_TOKEN_KEY, inMemoryRefreshToken);
  }
  writeStorage(LEGACY_TOKEN_KEY, null);
}

export function clearStoredTokens() {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
  writeStorage(ACCESS_TOKEN_KEY, null);
  writeStorage(REFRESH_TOKEN_KEY, null);
  writeStorage(LEGACY_TOKEN_KEY, null);
}

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

const refreshClient = axios.create({
  baseURL,
  withCredentials: true,
});

const api = axios.create({
  baseURL,
  withCredentials: true,
});

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const storedRefreshToken = getStoredRefreshToken();
    const response = await refreshClient.post(
      "/api/auth/refresh",
      storedRefreshToken ? { refreshToken: storedRefreshToken } : {}
    );
    const { accessToken, refreshToken } = response.data || {};
    setStoredTokens({ accessToken, refreshToken });
    return accessToken || null;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

api.interceptors.request.use((config) => {
  const url = config?.url || "";
  if (
    url.includes("/api/auth/login") ||
    url.includes("/api/auth/register") ||
    url.includes("/api/auth/refresh")
  ) {
    return config;
  }

  const accessToken = getStoredAccessToken();
  if (accessToken) {
    config.headers = config.headers || {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const originalRequest = error?.config;
    const requestUrl = originalRequest?.url || "";

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      requestUrl.includes("/api/auth/login") ||
      requestUrl.includes("/api/auth/register") ||
      requestUrl.includes("/api/auth/refresh") ||
      requestUrl.includes("/api/auth/logout")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const nextAccessToken = await refreshAccessToken();
      if (nextAccessToken) {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
      }
      return api(originalRequest);
    } catch (refreshError) {
      clearStoredTokens();
      if (!requestUrl.includes("/api/auth/get-me")) {
        window.dispatchEvent(new Event("careerlens:unauthorized"));
      }
      return Promise.reject(refreshError);
    }
  }
);

export default api;
