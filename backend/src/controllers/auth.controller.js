const userModel = require("../models/user.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const tokenBlacklistModel = require("../models/blacklist.model");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getCookieOptions() {
    const isProd = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 24 * 60 * 60 * 1000,
    };
}

function signAuthToken(user) {
    return jwt.sign(
        { id: user._id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );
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

        const token = signAuthToken(user);
        res.cookie("token", token, getCookieOptions());

        return res.status(201).json({
            message: "User registered successfully",
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
            },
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

        const token = signAuthToken(user);
        res.cookie("token", token, getCookieOptions());

        return res.status(200).json({
            message: "User logged-in successfully",
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
            },
        });
    } catch (err) {
        console.error("Login error:", err);
        return res.status(500).json({
            message: "Failed to log in",
        });
    }
}

/**
 * @name logoutUserController
 * @description clear token from user cookie and add the token in the blacklist
 * @access Public
 */
async function logoutUserController(req, res) {
    try {
        const authHeader = req.headers.authorization;
        const bearerToken =
            authHeader && authHeader.startsWith("Bearer ")
                ? authHeader.slice(7).trim()
                : null;
        const token = req.cookies?.token || bearerToken;
        if (token) {
            await tokenBlacklistModel.create({ token }).catch(() => {});
        }

        const { maxAge, ...clearOptions } = getCookieOptions();
        res.clearCookie("token", clearOptions);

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
            const { maxAge, ...clearOptions } = getCookieOptions();
            res.clearCookie("token", clearOptions);
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "User details fetched successfully",
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
            },
        });
    } catch (err) {
        console.error("Get me error:", err);
        return res.status(500).json({
            message: "Failed to fetch user details",
        });
    }
}

module.exports = { registerUserController, loginUserController, logoutUserController, getMeController };
