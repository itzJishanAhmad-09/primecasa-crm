'use client';
import { useEffect, useState } from 'react';
import '../login/login.css';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') || '');
  }, []);

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not reset password');
      setMessage(result.message);
      setComplete(true);
    } catch (reason) {
      setError(reason.message || 'Could not reset password. Request a new link and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-left">
        <div style={{ fontWeight: 600, fontSize: '1.2rem' }}>Prime Casa CRM</div>
        <div>
          <h1>Choose a new password.</h1>
          <p>Use a password you haven’t used for another account.</p>
        </div>
        <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>Reset links can only be used once</div>
      </div>
      <div className="auth-right">
        <div className="auth-form-box">
          <h2>Set new password</h2>
          <p className="sub">Choose at least 8 characters.</p>
          {error && <div role="alert" style={{ color: '#b31b1b', background: '#fde8ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{error}</div>}
          {message && <div role="status" style={{ color: '#146c43', background: '#e3f6ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{message}</div>}
          {!complete && (
            <form onSubmit={submit}>
              <label>New password</label>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
                maxLength={72}
              />
              <label>Confirm new password</label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={8}
                maxLength={72}
              />
              <button type="submit" disabled={loading || !token}>
                {loading ? 'Updating...' : 'Update password'}
              </button>
              {!token && <p role="alert" className="sub">Reset token is missing. Request a new reset link.</p>}
            </form>
          )}
          {complete && <div className="login-link"><a href="/login">Go to sign in</a></div>}
          {!complete && <div className="login-link"><a href="/forgot-password">Request a new link</a></div>}
        </div>
      </div>
    </div>
  );
}
