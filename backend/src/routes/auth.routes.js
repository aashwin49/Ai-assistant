const { Router } = require("express");
const authController = require("../controllers/auth.controller");
const authMiddleware = require("../middlewares/auth.middleware");

const authRouter = Router();

/**
 * @route POST /api/auth/register
 * @description Register a new user
 * @access Public
 */
authRouter.post("/register", authController.registerUserController);

/**
 * @route POST /api/auth/login
 * @description Login user with email and password
 * @access Public
 */
authRouter.post("/login", authController.loginUserController);

/**
 * @route POST /api/auth/refresh
 * @description Rotate refresh token and issue a fresh access token (15m) and refresh token (7d)
 * @access Public
 */
authRouter.post("/refresh", authController.refreshTokenController);

/**
 * @route GET|POST /api/auth/logout
 * @description Clear auth cookies, revoke refresh token, and blacklist tokens
 * @access Public
 */
authRouter.get("/logout", authController.logoutUserController);
authRouter.post("/logout", authController.logoutUserController);

/**
 * @route GET /api/auth/get-me
 * @description Get the current logged in user details
 * @access Private
 */
authRouter.get("/get-me", authMiddleware.authUser, authController.getMeController);

module.exports = authRouter;
