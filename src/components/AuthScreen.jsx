import React, { useEffect, useState } from "react";
import { Aperture, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function AuthScreen({ onComplete, authClient = supabase, allowSignups = true }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!allowSignups) setMode("signin");
  }, [allowSignups]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "reset") {
        const { error: resetError } = await authClient.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin
        });
        if (resetError) throw resetError;
        setMessage("If an account exists for that email, a reset link will be sent when email delivery is configured.");
      } else if (mode === "signup") {
        const { data, error: signupError } = await authClient.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: username.trim(), display_name: displayName.trim() }
          }
        });
        if (signupError) throw signupError;
        if (data.session) {
          onComplete?.(data.session);
          setMessage("Your account is ready.");
        } else {
          setMessage("Account created, but email confirmation is enabled in authentication settings.");
        }
      } else {
        const { error: signInError } = await authClient.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (signInError) throw signInError;
        const { data: sessionData } = await authClient.auth.getSession();
        onComplete?.(sessionData.session);
      }
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const heading =
    mode === "signup"
      ? "Create your account"
      : mode === "reset"
        ? "Reset your password"
        : "Sign in to LumenLists";

  const subtext =
    mode === "signup"
      ? "Track anime, manga, TV shows, movies, and books in one place."
      : mode === "reset"
        ? "Enter your email address to request a password reset link."
        : "Pick up where you left off across all your lists.";

  return (
    <main className="auth-screen">
      <div className="glass-card auth-card">
        <a className="brand auth-brand" href="/" onClick={(e) => e.preventDefault()}>
          <span className="brand-mark">
            <Aperture size={19} strokeWidth={1.8} />
          </span>
          <span className="brand-word">
            lumen<span>lists</span>
          </span>
        </a>

        <div className="auth-header">
          <h1>{heading}</h1>
          <p>{subtext}</p>
        </div>

        {mode !== "reset" && (
          <div className="segmented-tabs auth-mode-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={mode === "signin" ? "active" : ""}
              onClick={() => {
                setMode("signin");
                setError("");
                setMessage("");
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={mode === "signup" ? "active" : ""}
              disabled={!allowSignups}
              onClick={() => {
                if (!allowSignups) return;
                setMode("signup");
                setError("");
                setMessage("");
              }}
            >
              Create account
            </button>
          </div>
        )}

        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" && (
            <div className="auth-two-col">
              <div className="auth-field-group">
                <label className="field-label" htmlFor="auth-username">
                  Username
                </label>
                <div className="input-with-icon">
                  <UserRound size={16} />
                  <input
                    id="auth-username"
                    required
                    minLength={3}
                    maxLength={24}
                    pattern="[A-Za-z0-9_]+"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username"
                  />
                </div>
              </div>
              <div className="auth-field-group">
                <label className="field-label" htmlFor="auth-display">
                  Display name
                </label>
                <div className="input-with-icon">
                  <UserRound size={16} />
                  <input
                    id="auth-display"
                    maxLength={40}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="auth-field-group">
            <label className="field-label" htmlFor="auth-email">
              Email address
            </label>
            <div className="input-with-icon">
              <Mail size={16} />
              <input
                id="auth-email"
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          </div>

          {mode !== "reset" && (
            <div className="auth-field-group">
              <div className="auth-label-row">
                <label className="field-label" htmlFor="auth-password">
                  Password
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => {
                      setMode("reset");
                      setError("");
                      setMessage("");
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="input-with-icon">
                <LockKeyhole size={16} />
                <input
                  id="auth-password"
                  required
                  minLength={8}
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  className="input-visibility-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {error && <div className="auth-alert auth-alert-error">{error}</div>}
          {message && <div className="auth-alert auth-alert-info">{message}</div>}

          <button className="btn-primary auth-submit" disabled={busy}>
            <span>
              {busy
                ? "Please wait…"
                : mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send reset link"
                    : "Sign in"}
            </span>
            <ArrowRight size={16} />
          </button>
        </form>

        {mode === "signin" && (
          <button
            type="button"
            className="btn-ghost auth-google"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const { error: oauthError } = await authClient.auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: window.location.origin }
              });
              if (oauthError) {
                setError(oauthError.message);
                setBusy(false);
              }
            }}
          >
            Continue with Google
          </button>
        )}

        {mode === "reset" && (
          <button
            type="button"
            className="auth-inline-link auth-back-signin"
            onClick={() => {
              setMode("signin");
              setError("");
              setMessage("");
            }}
          >
            Back to sign in
          </button>
        )}

        {!allowSignups && mode === "signin" && (
          <p className="auth-note">New account registrations are currently closed.</p>
        )}
      </div>
    </main>
  );
}
