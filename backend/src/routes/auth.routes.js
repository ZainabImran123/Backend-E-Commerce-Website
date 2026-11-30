import express from "express";
import passport from "passport";
import {
    completeGoogleLogin,
    getCurrentUser,
    loginUser,
    logoutUser,
    registerUser
} from "../controllers/auth.controller.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";
import { isGoogleOAuthConfigured } from "../config/passport.js";
const router = express.Router();

function redirectToFrontend(res, oauthError) {
    const defaultFrontendOrigin = "http://localhost:5173";
    let frontendOrigin = defaultFrontendOrigin;

    try {
        const configuredOrigin = new URL(process.env.FRONTEND_ORIGIN || defaultFrontendOrigin);
        if (configuredOrigin.protocol === "http:" || configuredOrigin.protocol === "https:") {
            frontendOrigin = configuredOrigin.origin;
        }
    } catch {
        // Use the local frontend URL when the configured URL is malformed.
    }

    const redirectUrl = new URL("/", frontendOrigin);
    redirectUrl.searchParams.set("oauthError", oauthError);
    return res.redirect(redirectUrl.toString());
}

// /api/auth/register
router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/google", (req, res, next) => {
    if (!isGoogleOAuthConfigured) {
        return redirectToFrontend(res, "not-configured");
    }
    return passport.authenticate("google", {
        scope: ["profile", "email"],
        state: true
    })(req, res, next);
});
router.get("/google/callback", (req, res, next) => {
    if (!isGoogleOAuthConfigured) {
        return redirectToFrontend(res, "not-configured");
    }
    return passport.authenticate("google", (error, user) => {
        if (error) {
            console.error("Google sign-in failed:", error.message || error.name || "Unknown error");
            return redirectToFrontend(res, "failed");
        }
        if (!user) {
            return redirectToFrontend(res, "failed");
        }
        return req.logIn(user, (loginError) => {
            if (loginError) {
                console.error("Google session creation failed:", loginError.message || loginError.name);
                return redirectToFrontend(res, "failed");
            }
            return completeGoogleLogin(req, res);
        });
    })(req, res, next);
});
router.get("/me", authenticateToken, getCurrentUser);
router.post("/logout", logoutUser);

export default router;