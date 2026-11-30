import "dotenv/config";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import app from "./src/app.js";
import connectDB from "./src/db/db.js";
import User from "./src/models/users.model.js"; // Adjust path to your User model if needed

const PORT = process.env.PORT || 3000;

// 1. Session Middleware (Required for Passport)
app.use(
  session({
    secret: process.env.OAUTH_SESSION_SECRET || "keyboard cat",
    resave: false,
    saveUninitialized: false,
  })
);

// 2. Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// 3. Passport Serialization
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// 4. Configure Google Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "http://localhost:3000/api/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findOne({ googleId: profile.id });

        if (!user) {
          user = await User.create({
            googleId: profile.id,
            name: profile.displayName,
            email: profile.emails[0].value,
            avatar: profile.photos[0].value,
          });
        }

        return done(null, user);
      } catch (err) {
        console.error("Google Strategy DB Error:", err); // Added error logging here
        return done(err, null);
      }
    }
  )
);

// 5. Auth Routes
app.get(
  "/api/auth/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

app.get(
  "/api/auth/google/callback",
  passport.authenticate("google", {
    failureRedirect: "http://localhost:5173/login?error=google_failed",
  }),
  (req, res) => {
    // Redirect to frontend Vite client dashboard upon successful login/signup
    res.redirect("http://localhost:5173/dashboard");
  }
);

// 6. Start Server and Connect DB
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

connectDB().catch((error) => {
  console.error("Database connection failed:", error.message);
});