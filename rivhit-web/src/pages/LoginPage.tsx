import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getCurrentUser, login } from '../api/authApi';
import { statusOf } from '../api/http';
import { Brand } from '../components/Brand';
import { FeedbackMessage } from '../components/FeedbackMessage';
import { Icon } from '../components/Icon';
import type { CurrentUser } from '../types/auth';

export type LoginNotice = 'sessionExpired' | null;

type LoginError = 'invalid' | 'network' | null;

interface LoginPageProps {
  /** Shown once after a 401 from any authenticated request (state 4). */
  notice: LoginNotice;
  onSignedIn: (user: CurrentUser) => void;
}

/** Sign-in screen (states 1–5). There is no registration; accounts are created by the backend. */
export function LoginPage({ notice, onSignedIn }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<LoginError>(null);
  const [showNotice, setShowNotice] = useState(notice !== null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // State 3: after rejected credentials the password is cleared and focused.
  // Runs after re-render, when the field is enabled again.
  useEffect(() => {
    if (error === 'invalid') passwordRef.current?.focus();
  }, [error]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setShowNotice(false);
    try {
      await login(email, password);
      const user = await getCurrentUser();
      onSignedIn(user);
    } catch (loginError) {
      const status = statusOf(loginError);
      if (status === 401 || status === 400) {
        // 401: wrong email or password (or a locked account – the API does not say which).
        // 400: the request was rejected as malformed. Neither reveals which field was wrong.
        setError('invalid');
        setPassword('');
      } else {
        console.error('Sign-in failed', loginError);
        setError('network');
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <main className="login">
        <Brand variant="login" />
        <form className="login__card" onSubmit={handleSubmit}>
          <div className="login__intro">
            <h1>Sign in</h1>
            <p>Use your work account to clock in and out.</p>
          </div>

          {error === 'invalid' && <FeedbackMessage tone="error" icon="circle-alert" title="Email or password is incorrect." text="Check both and try again." />}
          {error === 'network' && (
            <FeedbackMessage tone="error" icon="triangle-alert" title="We couldn't reach the server." text="Check your connection and try again." />
          )}
          {error === null && showNotice && (
            <FeedbackMessage tone="info" icon="clock" title="Your session has expired." text="Sign in again to continue." />
          )}

          <div className="login__fields">
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                className="input"
                type="email"
                inputMode="email"
                autoComplete="username"
                placeholder="name@company.com"
                required
                value={email}
                disabled={submitting}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="field__control">
                <input
                  id="login-password"
                  ref={passwordRef}
                  className="input input--with-button"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  disabled={submitting}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="button button--ghost field__toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  disabled={submitting}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} className="icon--18" />
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={submitting ? 'button button--primary button--submit is-busy' : 'button button--primary button--submit'}
            disabled={submitting}
            aria-busy={submitting || undefined}
          >
            {submitting && <span className="spinner" aria-hidden="true" />}
            {submitting ? 'Signing in…' : error === 'network' ? 'Try again' : 'Sign In'}
          </button>
        </form>
        <p className="login__help">Trouble signing in? Contact your company administrator.</p>
      </main>
    </div>
  );
}
