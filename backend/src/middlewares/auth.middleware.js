const tokenBlacklistModel = require("../models/blacklist.model");
const { verifyAccessToken } = require("../utils/tokens");

function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

  // Prefer Bearer header when explicitly sent, else fall back to HTTP-only cookies.
  return bearerToken || req.cookies?.accessToken || req.cookies?.token || null;
}

async function authUser(req, res, next) {
  try {
    const token = extractAccessToken(req);

    if (!token) {
      return res.status(401).json({
        message: "Token not provided",
      });
    }

    const isTokenBlacklisted = await tokenBlacklistModel.findOne({ token });
    if (isTokenBlacklisted) {
      return res.status(401).json({
        message: "Invalid token",
      });
    }

    const decoded = verifyAccessToken(token);
    req.user = decoded;
    return next();
  } catch (err) {
    const message =
      err?.name === "TokenExpiredError" ? "Access token expired" : "Invalid token";
    return res.status(401).json({ message });
  }
}

module.exports = { authUser, extractAccessToken };
