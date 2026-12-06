import { useState } from "react";
import { logIn, signUp } from "../../api.js";
import "./AuthPage.css";

export default function AuthPage({ mode }) {
  const isSignup = mode === "signup";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const values = new FormData(event.currentTarget);
    try {
      const credentials = {
        email: values.get("email"),
        password: values.get("password"),
        ...(isSignup ? { username: values.get("username") } : {}),
      };
      if (isSignup) await signUp(credentials);
      else await logIn(credentials);
      window.location.assign("/demo");
    } catch (error) {
      setMessage(error.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="auth-brand" href="/">Andesite</a>
        <h3 id="auth-title">{isSignup ? "Create your account" : "Welcome back"}</h3>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignup && (
            <label>
              Name
              <input name="username" autoComplete="username" maxLength={80} required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
          <input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={isSignup ? 8 : undefined} required />
          </label>
          <button type="submit" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}</button>
        </form>

        <p className="auth-status" role="status">{message}</p>
        <p className="auth-switch">
          {isSignup ? "Already have an account?" : "New to Andesite?"}{" "}
          <a href={isSignup ? "/login" : "/signup"}>{isSignup ? "Log in" : "Sign up"}</a>
        </p>
        {!isSignup && <a className="auth-demo" href="/demo">Demo</a>}

      </section>
    </main>
  );
}
