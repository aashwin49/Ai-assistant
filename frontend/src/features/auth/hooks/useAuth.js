import { useContext } from "react";
import { AuthContext } from "../authContext";
import { login, register, logout } from "../services/auth.api";

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  const { user, setUser, loading } = context;

  const handleLogin = async ({ email, password }) => {
    const data = await login({ email, password });
    setUser(data.user);
    return data;
  };

  const handleRegister = async ({ username, email, password }) => {
    const data = await register({ username, email, password });

    if (!data?.user) {
      throw new Error("Register response does not contain user");
    }

    setUser(data.user);
    return data;
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setUser(null);
    }
  };

  return {
    user,
    loading,
    handleLogin,
    handleRegister,
    handleLogout,
  };
};
