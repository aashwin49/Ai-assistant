import axios from "axios";

const TOKEN_STORAGE_KEY = "careerlens_token";
let inMemoryToken = null;

export function getStoredToken() {
  if (inMemoryToken) return inMemoryToken;
  try {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) inMemoryToken = token;
    return token;
  } catch {
    return inMemoryToken;
  }
}

export function setStoredToken(token) {
  inMemoryToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearStoredToken() {
  setStoredToken(null);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3000",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers || {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const requestUrl = error?.config?.url || "";
      if (!requestUrl.includes("/login") && !requestUrl.includes("/register")) {
        clearStoredToken();
        if (!requestUrl.includes("/get-me")) {
          window.dispatchEvent(new Event("careerlens:unauthorized"));
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
