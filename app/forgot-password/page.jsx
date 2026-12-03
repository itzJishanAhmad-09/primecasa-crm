'use client';
import { useState } from 'react';
import '../login/login.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/password/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not request a reset link');
      setMessage(`${result.message} Check your inbox and spam folder.`);
    } catch (reason) {
      setError(reason.message || 'Could not request a reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-left">
        <div style={{ fontWeight: 600, fontSize: '1.2rem' }}>Prime Casa CRM</div>
        <div>
          <h1>Reset your password.</h1>
          <p>We’ll send a secure, one-time reset link to your account email.</p>
        </div>
        <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>The link expires after 60 minutes</div>
      </div>
      <div className="auth-right">
        <div className="auth-form-box">
          <h2>Forgot password?</h2>
          <p className="sub">Enter the email address associated with your account.</p>
          {error && <div role="alert" style={{ color: '#b31b1b', background: '#fde8ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{error}</div>}
          {message && <div role="status" style={{ color: '#146c43', background: '#e3f6ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{message}</div>}
          <form onSubmit={submit}>
            <label>Work email</label>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
            />
            <button type="submit" disabled={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
          <div className="login-link"><a href="/login">Back to sign in</a></div>
        </div>
      </div>
    </div>
  );
}
