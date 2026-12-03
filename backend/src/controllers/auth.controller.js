const userModel = require("../models/user.model");
const bcrypt = require("bcryptjs");
const tokenBlacklistModel = require("../models/blacklist.model");
const refreshTokenModel = require("../models/refreshToken.model");
const {
  ACCESS_TOKEN_MAX_AGE_MS,
  REFRESH_TOKEN_MAX_AGE_MS,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require("../utils/tokens");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getBaseCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  };
}

function clearAuthCookies(res) {
  const clearOptions = getBaseCookieOptions();
  res.clearCookie("accessToken", clearOptions);
  res.clearCookie("refreshToken", clearOptions);
  res.clearCookie("token", clearOptions);
}

async function issueSessionTokens(res, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await refreshTokenModel.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
  });

  const baseCookie = getBaseCookieOptions();
  res.cookie("accessToken", accessToken, {
    ...baseCookie,
    maxAge: ACCESS_TOKEN_MAX_AGE_MS,
  });
  res.cookie("refreshToken", refreshToken, {
    ...baseCookie,
    maxAge: REFRESH_TOKEN_MAX_AGE_MS,
  });
  res.clearCookie("token", baseCookie);

  return { accessToken, refreshToken };
}

function extractRefreshToken(req) {
  const headerToken = req.headers["x-refresh-token"];
  return (
    req.cookies?.refreshToken ||
    (typeof req.body?.refreshToken === "string" ? req.body.refreshToken.trim() : null) ||
    (typeof headerToken === "string" ? headerToken.trim() : null) ||
    null
  );
}

function formatUserPayload(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
  };
}

/**
 * @name registerUserController
 * @description register a new user, expects username, email and password in request body
 * @access Public
 */
async function registerUserController(req, res) {
  try {
    const username = req.body?.username?.trim();
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!username || !email || !password) {
      return res.status(400).json({
        message: "Please provide username, email and password",
      });
    }

    if (username.length < 2) {
      return res.status(400).json({
        message: "Username must be at least 2 characters long",
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        message: "Please provide a valid email address",
      });
    }

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const isUserAlreadyExists = await userModel.findOne({
      $or: [{ username }, { email }],
    });

    if (isUserAlreadyExists) {
      return res.status(400).json({
        message: "Account already exists with this email or username",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const user = await userModel.create({
      username,
      email,
      password: hash,
    });

    const { accessToken, refreshToken } = await issueSessionTokens(res, user);

    return res.status(201).json({
      message: "User registered successfully",
      accessToken,
      refreshToken,
      user: formatUserPayload(user),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(400).json({
        message: "Account already exists with this email or username",
      });
    }
    console.error("Register error:", err);
    return res.status(500).json({
      message: "Failed to register user",
    });
  }
}

/**
 * @name loginUserController
 * @description login a user, expects email and password in the request body
 * @access Public
 */
async function loginUserController(req, res) {
  try {
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
      return res.status(400).json({
        message: "Please provide email and password",
      });
    }

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const { accessToken, refreshToken } = await issueSessionTokens(res, user);

    return res.status(200).json({
      message: "User logged-in successfully",
      accessToken,
      refreshToken,
      user: formatUserPayload(user),
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({
      message: "Failed to log in",
    });
  }
}

/**
 * @name refreshTokenController
 * @description rotate refresh token and issue a fresh 15-minute access token + 7-day refresh token
 * @access Public
 */
async function refreshTokenController(req, res) {
  try {
    const refreshToken = extractRefreshToken(req);

    if (!refreshToken) {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "Refresh token not provided",
      });
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({ token: refreshToken });
    if (isBlacklisted) {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "Invalid refresh token",
      });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "Invalid or expired refresh token",
      });
    }

    const tokenHash = hashToken(refreshToken);
    const storedToken = await refreshTokenModel.findOneAndDelete({
      tokenHash,
      user: decoded.id,
    });

    if (!storedToken) {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "Refresh token revoked or already used",
      });
    }

    const user = await userModel.findById(decoded.id).select("-password");
    if (!user) {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "User not found",
      });
    }

    const { accessToken, refreshToken: nextRefreshToken } = await issueSessionTokens(res, user);

    return res.status(200).json({
      message: "Tokens refreshed successfully",
      accessToken,
      refreshToken: nextRefreshToken,
      user: formatUserPayload(user),
    });
  } catch (err) {
    console.error("Refresh token error:", err);
    clearAuthCookies(res);
    return res.status(500).json({
      message: "Failed to refresh token",
    });
  }
}

/**
 * @name logoutUserController
 * @description clear auth cookies, revoke refresh token, and blacklist access/refresh tokens
 * @access Public
 */
async function logoutUserController(req, res) {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;
    const accessToken = bearerToken || req.cookies?.accessToken || req.cookies?.token;
    const refreshToken = extractRefreshToken(req);

    if (accessToken) {
      await tokenBlacklistModel.create({ token: accessToken }).catch(() => {});
    }

    if (refreshToken) {
      await refreshTokenModel.deleteOne({ tokenHash: hashToken(refreshToken) }).catch(() => {});
      await tokenBlacklistModel.create({ token: refreshToken }).catch(() => {});
    }

    clearAuthCookies(res);

    return res.status(200).json({
      message: "User logged out successfully",
    });
  } catch (err) {
    console.error("Logout error:", err);
    return res.status(500).json({
      message: "Failed to log out",
    });
  }
}

/**
 * @name getMeController
 * @description get the current logged in user details
 * @access Private
 */
async function getMeController(req, res) {
  try {
    const user = await userModel.findById(req.user.id).select("-password");

    if (!user) {
      clearAuthCookies(res);
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.status(200).json({
      message: "User details fetched successfully",
      user: formatUserPayload(user),
    });
  } catch (err) {
    console.error("Get me error:", err);
    return res.status(500).json({
      message: "Failed to fetch user details",
    });
  }
}

module.exports = {
  registerUserController,
  loginUserController,
  refreshTokenController,
  logoutUserController,
  getMeController,
};
