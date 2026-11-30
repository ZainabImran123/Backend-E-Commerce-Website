import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import userModel from "../models/users.model.js";
import { adminEmail } from "./auth.js";

const backendOrigin = (
    process.env.BACKEND_ORIGIN || `http://localhost:${process.env.PORT || 5000}`
).replace(/\/+$/, "");

function getGoogleCallbackUrl() {
    const callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${backendOrigin}/api/auth/google/callback`;

    try {
        const parsedUrl = new URL(callbackUrl);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
            return null;
        }
        return parsedUrl.toString();
    } catch {
        return null;
    }
}

const googleCallbackUrl = getGoogleCallbackUrl();

export const isGoogleOAuthConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
    process.env.GOOGLE_CLIENT_SECRET?.trim() &&
    process.env.OAUTH_SESSION_SECRET?.trim() &&
    googleCallbackUrl
);

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await userModel.findById(id);
        done(null, user || false);
    } catch (error) {
        done(error);
    }
});

function getRoleForEmail(email) {
    return email.toLowerCase() === adminEmail ? "admin" : "user";
}

async function findOrCreateGoogleUser(profile, email) {
    let user = await userModel.findOne({ email });
    if (user) {
        return user;
    }

    const baseUsername = String(profile.displayName || email.split("@")[0])
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "")
        .slice(0, 40) || "buyer";
    const password = await bcrypt.hash(randomBytes(32).toString("hex"), 10);

    for (let attempt = 0; attempt < 3; attempt += 1) {
        const suffix = attempt === 0 ? "" : `-${randomBytes(4).toString("hex")}`;
        const username = `${baseUsername.slice(0, 40 - suffix.length)}${suffix}`;

        if (await userModel.exists({ username })) {
            continue;
        }

        try {
            return await userModel.create({
                username,
                email,
                password,
                role: getRoleForEmail(email)
            });
        } catch (error) {
            if (error?.code !== 11000) {
                throw error;
            }

            user = await userModel.findOne({ email });
            if (user) {
                return user;
            }
        }
    }

    throw new Error("Could not create a Google account after username conflicts.");
}

if (isGoogleOAuthConfigured) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID.trim(),
        clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        callbackURL: googleCallbackUrl
    }, async (_accessToken, _refreshToken, profile, done) => {
        try {
            const email = profile.emails?.[0]?.value?.trim().toLowerCase();
            const verified = profile._json?.email_verified === true ||
                profile._json?.email_verified === "true" ||
                profile.emails?.[0]?.verified === true;

            if (!email || !verified) {
                return done(null, false);
            }

            const user = await findOrCreateGoogleUser(profile, email);
            const role = getRoleForEmail(email);
            if (user.role !== role) {
                user.role = role;
                await user.save();
            }

            return done(null, user);
        } catch (error) {
            return done(error);
        }
    }));
}
