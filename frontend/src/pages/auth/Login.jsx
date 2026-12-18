import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setCredentials } from '../../store/slices/authSlice.js';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, Package, ScanLine, AlertCircle, Eye, EyeOff } from 'lucide-react';
import api from '../../api/api.js';

import BrandMark from '../../components/layout/BrandMark.jsx';
import './Login.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [validationField, setValidationField] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { error: reduxError } = useSelector((state) => state.auth);
  const displayError = localError || reduxError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    setValidationField(null);
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
      setValidationField('email');
      setLocalError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setValidationField('password');
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);

    try {
      const response = await api.post('/auth/login', { email: normalizedEmail, password, rememberMe });
      const { accessToken, refreshToken, user } = response.data.data;

      dispatch(setCredentials({ user, accessToken, refreshToken }));
      navigate('/dashboard');
    } catch (err) {
      setSubmitting(false);
      setLocalError(err.response?.data?.message || 'Login failed. Please verify your credentials.');
    }
  };

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="signin-heading">
        <header className="login-brand">
          <BrandMark />
          <div>HQ BEG &amp; Centre<small>Roorkee &middot; IMS</small></div>
        </header>
        <div className="login-content">
          <span className="login-eyebrow">Welcome back</span>
          <h1 id="signin-heading">Sign in to your console</h1>
          <p>Enter your authorized email address and password to continue.</p>
          {displayError && (
            <div className="login-error" id="login-error-message" role="alert">
              <AlertCircle size={15} />
              {displayError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form" noValidate>
            <div className="login-field">
              <label className="login-label" htmlFor="login-email">
                Email address
              </label>
              <div className="login-input-wrap">
                <Mail size={18} className="login-input-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="login-input"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setLocalError(null);
                    setValidationField(null);
                  }}
                  required
                  autoComplete="username"
                  aria-invalid={validationField === 'email'}
                  aria-describedby={displayError ? 'login-error-message' : undefined}
                />
              </div>
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="login-password">
                Password
              </label>
              <div className="login-input-wrap">
                <Lock size={18} className="login-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="login-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
                    setValidationField(null);
                  }}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  aria-invalid={validationField === 'password'}
                  aria-describedby={displayError ? 'login-error-message' : undefined}
                />
                <button
                  className="login-password-toggle"
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="login-remember">
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <label htmlFor="remember">Keep me signed in</label>
            </div>

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? 'Verifying credentials...' : 'Access Console'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>
      <aside className="login-brief">
        <div className="login-eyebrow">Military Inventory Platform</div>
        <div>
          <h2>Effortless stores management, one console.</h2>
          <p>Track depot equipment, reconcile issue vouchers, and audit stores accounting across every unit from a single place.</p>
          <ul className="login-features">
            <li><Package size={16} />Live stock ledger</li>
            <li><ScanLine size={16} />Equipment tracking</li>
            <li><ShieldCheck size={16} />Stores accounting</li>
          </ul>
        </div>
      </aside>
    </main>
  );
};

export default Login;
