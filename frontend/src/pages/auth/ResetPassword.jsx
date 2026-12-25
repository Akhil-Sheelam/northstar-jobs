import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../../api";
import { Field, Notice } from "../../components";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({ password: "", password_confirm: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(
    params.get("uid") && params.get("token") ? "" : "This reset link is incomplete."
  );

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await api.post("/accounts/password-reset-confirm/", {
        uid: params.get("uid"),
        token: params.get("token"),
        ...form,
      });
      setMessage(response.data.detail);
      setForm({ password: "", password_confirm: "" });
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
        <h1>Choose a new password</h1>
        <p>Use a strong password you do not use on another service.</p>
        {message && <Notice message={message} type="success" />}
        {error && <Notice message={error} type="error" />}
        <form className="auth-form" onSubmit={submit}>
          <Field
            label="New password"
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
            disabled={!params.get("uid") || !params.get("token") || Boolean(message)}
          />
          <Field
            label="Confirm new password"
            type="password"
            value={form.password_confirm}
            onChange={(event) =>
              setForm({ ...form, password_confirm: event.target.value })
            }
            required
            disabled={!params.get("uid") || !params.get("token") || Boolean(message)}
          />
          <button
            className="button full"
            disabled={busy || !params.get("uid") || !params.get("token") || Boolean(message)}
          >
            {busy ? "Resetting..." : "Reset password"}
          </button>
        </form>
        {message && (
          <p className="auth-foot">
            <Link to="/login">Return to sign in</Link>
          </p>
        )}
      </div>
      <div className="auth-art">
        <h2>
          A fresh start
          <br />
          <em>is close.</em>
        </h2>
      </div>
    </main>
  );
}
