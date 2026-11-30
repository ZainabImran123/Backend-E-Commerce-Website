import jwt from "jsonwebtoken";
import userModel from "../models/users.model.js";
import { adminEmail, jwtSecret } from "../config/auth.js";

export function authenticateToken(req,res,next){
    const token = req.cookies.token;

    if(!token) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    try{
        req.user = jwt.verify(token, jwtSecret)
        next()
    }catch(err){
        res.status(401).json({
            message:"Invalid Token",
            err: err.message
        })
    }

}
export async function requireAdmin(req,res,next){
    try {
        const user = await userModel.findById(req.user.id).select("email role");
        if (
            !user ||
            user.email?.trim().toLowerCase() !== adminEmail ||
            user.role !== "admin"
        ) {
            return res.status(403).json({ message:"Forbidden" });
        }
        return next();
    } catch (error) {
        return next(error);
    }
}
