import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface LoginErrors {
  email?: string;
  password?: string;
  form?: string;
}

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Log in | AFTERHOURS';
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  function validateField(field: 'email' | 'password', value: string): string | undefined {
    if (field === 'email') {
      if (!value.trim()) return 'Email address is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return 'Enter a valid email address.';
      }
    }
    if (field === 'password' && !value) {
      return 'Password is required.';
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const emailErr = validateField('email', email);
    const passwordErr = validateField('password', password);
    if (emailErr || passwordErr) {
      setErrors({ email: emailErr, password: passwordErr });
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const user = await login(email.trim(), password);
      showToast(`Welcome back, ${user.name}`, 'success');
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setErrors({ form: getApiErrorMessage(err, 'Invalid email or password.') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-3xl border border-white/10 bg-surface p-10 min-h-[500px]">
        <BrandMark />
        <div className="space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
            Member Access
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-warmwhite">
            Your front-row pass to live rooms across the city.
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Sign in to reserve seats instantly, access your digital ticket stubs, and manage
            upcoming nights out.
          </p>
        </div>
        <p className="font-mono text-xs text-subtle">AFTERHOURS · LIVE CULTURE, CURATED</p>
      </div>

      <div className="lg:col-span-6 mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-surface p-7 sm:p-9">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Sign In</p>
          <h2 className="font-display text-2xl font-bold text-warmwhite">
            Welcome back to AFTERHOURS
          </h2>
          <p className="text-sm text-muted">
            New here?{' '}
            <Link
              to={
                redirectTarget !== '/'
                  ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
                  : '/register'
              }
              className="font-medium text-accent hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>

        {errors.form && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {errors.form}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-warmwhite mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              onBlur={() => {
                if (email) {
                  setErrors((prev) => ({ ...prev, email: validateField('email', email) }));
                }
              }}
              placeholder="you@example.com"
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-canvas px-4 text-base text-warmwhite placeholder:text-subtle"
            />
            {errors.email && (
              <p id="login-email-error" className="mt-1.5 text-xs text-danger">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-warmwhite mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Enter your password"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-canvas pl-4 pr-12 text-base text-warmwhite placeholder:text-subtle"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-describedby="login-password-visibility-note"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-warmwhite"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <span id="login-password-visibility-note" className="visually-hidden">
                Warning: showing your password will display it on screen.
              </span>
            </div>
            {errors.password && (
              <p id="login-password-error" className="mt-1.5 text-xs text-danger">
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-full bg-accent px-6 py-3 text-sm font-bold text-canvas hover:bg-accent-hover transition-colors disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
