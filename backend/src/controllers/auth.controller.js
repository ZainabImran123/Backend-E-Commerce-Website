import userModel from "../models/users.model.js";
import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { adminEmail, jwtSecret } from "../config/auth.js";

const sessionCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
};

function clearSessionCookie(res) {
    const clearOptions = { ...sessionCookieOptions };
    delete clearOptions.maxAge;
    res.clearCookie("token", clearOptions);
    res.clearCookie("token", { ...clearOptions, path: "/api/auth" });
}

function setSessionCookie(res, user) {
    const token = jwt.sign({
        id: user._id,
        email: user.email,
        role: user.role
    }, jwtSecret, { expiresIn: "7d" });
    res.cookie("token", token, sessionCookieOptions);
}

function getRoleForEmail(email) {
    return email?.trim().toLowerCase() === adminEmail ? "admin" : "user";
}

function getSafeUser(user) {
    return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: getRoleForEmail(user.email),
        brandName: user.brandName || null
    };
}

async function registerUser(req, res) {
   try {
    const username = req.body.username?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const { password } = req.body;
    if (!username || !email || !password) {
        return res.status(400).json({ message: "Username, email, and password are required" });
    }

    const userAlreadyExists= await userModel.findOne({
        $or:[
            {username},
            {email}
        ]
    })

    if(userAlreadyExists){
        return res.status(409).json({
            message:"User Already Exists"
        })
    }

    const hash = await bcrypt.hash(password, 10);

    const user= await userModel.create({
        username,
        email,
        password: hash,
        role: getRoleForEmail(email),
    })
    setSessionCookie(res, user);

    res.status(201).json({
        message:"User created sucessfully",
        user: getSafeUser(user)
    })
   } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
    
   }
}

async function loginUser(req, res) {
    const {username, email, password } = req.body;
    const login = String(username || email || "").trim();
    const escapedLogin = login.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const user = await userModel.findOne(
        login.includes("@")
            ? { email: login.toLowerCase() }
            : { username: { $regex: `^${escapedLogin}$`, $options: "i" } }
    )

    if(!user || !password){
        return res.status(404).json({
            message:"User not found"
        })
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if(!isPasswordValid){
        return res.status(401).json({
            message:"Invalid password"
        })
    }

    const role = getRoleForEmail(user.email);
    if (user.role !== role) {
        user.role = role;
        await user.save();
    }
    setSessionCookie(res, user);

    res.status(200).json({
        message:"User logged in sucessfully",
        user: getSafeUser(user)
    })

}

async function getCurrentUser(req, res) {
    try {
        const user = await userModel.findById(req.user.id).select("username email role brandName");
        if (!user) {
            clearSessionCookie(res);
            return res.status(401).json({ message: "Session expired. Please sign in again." });
        }
        const role = getRoleForEmail(user.email);
        if (user.role !== role) {
            user.role = role;
            await user.save();
        }
        return res.status(200).json({ user: getSafeUser(user) });
    } catch (error) {
        console.error("Could not restore user session:", error);
        return res.status(500).json({ message: "Could not restore your session." });
    }
}

function logoutUser(req, res) {
    clearSessionCookie(res);
    return res.status(200).json({ message: "Signed out successfully" });
}

function completeGoogleLogin(req, res) {
    setSessionCookie(res, req.user);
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
    redirectUrl.searchParams.set("oauth", "success");
    return res.redirect(redirectUrl.toString());
}

export { registerUser, loginUser, getCurrentUser, logoutUser, completeGoogleLogin };