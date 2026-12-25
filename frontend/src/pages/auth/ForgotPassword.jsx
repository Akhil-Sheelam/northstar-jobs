import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../api";
import { Field, Notice } from "../../components";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await api.post("/accounts/password-reset/", { email });
      setMessage(response.data.detail);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-panel">
        <Link className="brand auth-brand" to="/">
          <span className="brand-mark">N</span> Northstar
          <span className="brand-accent">Jobs</span>
        </Link>
        <p className="eyebrow">Account recovery</p>
        <h1>Forgot your password?</h1>
        <p>Enter your account email and we will send a secure reset link.</p>
        {message && <Notice message={message} type="success" />}
        {error && <Notice message={error} type="error" />}
        <form className="auth-form" onSubmit={submit}>
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button className="button full" disabled={busy}>
            {busy ? "Sending..." : "Send reset link"}
          </button>
        </form>
        <p className="auth-foot">
          Remembered it? <Link to="/login">Sign in</Link>
        </p>
      </div>
      <div className="auth-art">
        <h2>
          Keep moving
          <br />
          <em>forward.</em>
        </h2>
      </div>
    </main>
  );
}
