import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        unique: true,
        required: true,
        default: function () {
            // Automatically generate a unique username from email or random string if missing
            if (this.email) {
                return this.email.split('@')[0] + "_" + Math.floor(Math.random() * 10000);
            }
            return "user_" + Math.random().toString(36).substring(2, 9);
        }
    },
    brandName: {
        type: String,
        trim: true,
    },
    email: {
        type: String,
        unique: true,
        required: true
    },
    password: {
        type: String,
        required: function () {
            return !this.googleId; // Password optional for Google users
        }
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    avatar: {
        type: String
    },
    role: {
        type: String,
        default: "user",
        enum: ["user", "admin"]
    },
    cart: [{
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "product",
            required: true
        },
        quantity: {
            type: Number,
            required: true,
            min: 1,
            default: 1
        }
    }]
});

const userModel = mongoose.model("user", userSchema);
export default userModel;