import api, {
  clearStoredTokens,
  getStoredRefreshToken,
  setStoredTokens,
} from "../../../lib/api";

export async function register({ username, email, password }) {
  const response = await api.post("/api/auth/register", {
    username,
    email,
    password,
  });
  setStoredTokens({
    accessToken: response.data?.accessToken,
    refreshToken: response.data?.refreshToken,
  });
  return response.data;
}

export async function login({ email, password }) {
  const response = await api.post("/api/auth/login", {
    email,
    password,
  });
  setStoredTokens({
    accessToken: response.data?.accessToken,
    refreshToken: response.data?.refreshToken,
  });
  return response.data;
}

export async function logout() {
  try {
    const refreshToken = getStoredRefreshToken();
    const response = await api.post(
      "/api/auth/logout",
      refreshToken ? { refreshToken } : {}
    );
    return response.data;
  } finally {
    clearStoredTokens();
  }
}

export async function getMe() {
  const response = await api.get("/api/auth/get-me");
  return response.data;
}
