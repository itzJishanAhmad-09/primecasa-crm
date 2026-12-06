'use client';
import { useState } from 'react';
import './login.css';

export default function Login() {
  const [f, setF] = useState({ email: '', password: '' });
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState('password');
  const [remember, setRemember] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  async function requestOtp() {
    setErr('');
    setInfo('');
    setLoading(true);
    try {
      const r = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(d.error || 'Could not request a verification code');
        return;
      }
      setInfo(d.message || 'If an active account uses this number, a verification code will arrive shortly.');
      setMode('code');
    } catch {
      setErr('Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (mode === 'phone') {
      await requestOtp();
      return;
    }

    setErr('');
    setInfo('');
    setLoading(true);
    const endpoint = mode === 'password' ? '/api/auth/login' : '/api/auth/otp/verify';
    const body = mode === 'password' ? f : { phone, code };
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        window.location.href = '/crm';
      } else {
        setErr(d.error || 'Sign in failed');
      }
    } catch {
      setErr('Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-left">
        <div style={{ fontWeight: 600, fontSize: '1.2rem' }}>Prime Casa CRM</div>
        <div>
          <h1>Welcome back to your pipeline.</h1>
          <p>Call leads, follow up and book site visits from one place.</p>
        </div>
        <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>Built for real estate sales teams</div>
      </div>

      <div className="auth-right">
        <div className="auth-form-box">
          <h2>Sign in</h2>
          <p className="sub">Welcome back. Sign in with your email and password or a phone verification code.</p>

          {err && <div role="alert" style={{ color: '#b31b1b', background: '#fde8ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{err}</div>}
          {info && <div role="status" style={{ color: '#275c37', background: '#e8f5ec', padding: 10, borderRadius: 6, marginBottom: 15, fontSize: '0.9rem' }}>{info}</div>}

          <form onSubmit={submit}>
            {mode === 'password' && (
              <>
                <label htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="you@company.com"
                  value={f.email}
                  onChange={(e) => setF({ ...f, email: e.target.value })}
                  autoComplete="email"
                  required
                />

                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  placeholder="Password"
                  value={f.password}
                  onChange={(e) => setF({ ...f, password: e.target.value })}
                  autoComplete="current-password"
                  required
                />

                <div className="row-between">
                  <label className="checkbox-row" style={{ margin: 0, fontWeight: 'normal' }}>
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    Remember me
                  </label>
                  <a href="/forgot-password" className="forgot-link">
                    Forgot password?
                  </a>
                </div>
              </>
            )}

            {mode === 'phone' && (
              <>
                <label htmlFor="login-phone">Indian phone number</label>
                <input
                  id="login-phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  required
                />
                <p className="otp-note">Carrier SMS charges may apply.</p>
              </>
            )}

            {mode === 'code' && (
              <>
                <label htmlFor="login-code">Verification code</label>
                <input
                  id="login-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter your code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={6}
                  required
                />
              </>
            )}

            <button type="submit" disabled={loading}>
              {loading ? 'Please wait...' : mode === 'password' ? 'Sign in' : mode === 'phone' ? 'Send verification code' : 'Verify and sign in'}
            </button>
          </form>

          {mode === 'password' && (
            <button type="button" className="otp-btn" onClick={() => { setErr(''); setInfo(''); setMode('phone'); }}>
              Sign in with phone OTP
            </button>
          )}
          {mode === 'phone' && (
            <button type="button" className="otp-btn" onClick={() => { setErr(''); setInfo(''); setMode('password'); }}>
              Sign in with email and password
            </button>
          )}
          {mode === 'code' && (
            <div className="otp-actions">
              <button type="button" className="otp-btn" onClick={() => { setErr(''); setInfo(''); setMode('phone'); }}>
                Change phone number
              </button>
              <button type="button" className="otp-btn" onClick={requestOtp} disabled={loading}>
                Resend code
              </button>
            </div>
          )}

          <div className="bottom-link">
            New here? <a href="/register">Create an account</a>
          </div>
        </div>
      </div>
    </div>
  );
}