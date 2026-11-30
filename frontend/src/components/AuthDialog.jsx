import { useState } from "react";
import { API_BASE_URL, apiRequest } from "../api.js";

function getSafeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

export default function AuthDialog({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const usernameOrEmail = String(formData.get("usernameOrEmail") || "").trim();
    const password = String(formData.get("password") || "");
    const username = String(formData.get("username") || "").trim();
    const email = String(formData.get("email") || "").trim();

    try {
      const data =
        mode === "login"
          ? await apiRequest("/api/auth/login", {
              method: "POST",
              body: JSON.stringify({
                username: usernameOrEmail,
                email: usernameOrEmail,
                password,
              }),
            })
          : await apiRequest("/api/auth/register", {
              method: "POST",
              body: JSON.stringify({
                username,
                email,
                password,
              }),
            });

      onSuccess(getSafeUser(data.user));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  return (
    <div className="modal-layer" onMouseDown={onClose}>
      <section
        className="auth-dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        role="dialog"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          className="icon-button modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close sign in"
        >
          ×
        </button>
        <p className="eyebrow">{mode === "login" ? "WELCOME BACK" : "A GOOD PLACE TO START"}</p>
        <h2 id="auth-title">{mode === "login" ? "Sign in" : "Create your account"}</h2>
        <p className="auth-intro">
          {mode === "login"
            ? "Pick up right where you left off."
            : "Save your favorites and make room for the good stuff."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "login" ? (
            <label>
              Username or email
              <input
                autoComplete="username"
                name="usernameOrEmail"
                placeholder="you@example.com"
                required
              />
            </label>
          ) : (
            <>
              <label>
                Your name
                <input autoComplete="username" name="username" required />
              </label>
              <label>
                Email address
                <input autoComplete="email" name="email" type="email" required />
              </label>
            </>
          )}
          <label>
            Password
            <input
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength="6"
              name="password"
              type="password"
              required
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-dark auth-submit" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? "One moment…"
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
          <div className="auth-divider"><span>or</span></div>
          <button
            className="google-signin-button"
            onClick={() => window.location.assign(`${API_BASE_URL}/api/auth/google`)}
            type="button"
          >
            <span className="google-mark" aria-hidden="true">G</span>
            Continue with Google
          </button>
        </form>

        <p className="auth-switch">
          {mode === "login" ? "New around here?" : "Already have an account?"}{" "}
          <button
            className="text-button"
            onClick={() => switchMode(mode === "login" ? "register" : "login")}
            type="button"
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </section>
    </div>
  );
}
