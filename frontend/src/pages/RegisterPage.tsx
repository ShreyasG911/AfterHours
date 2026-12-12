import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
  form?: string;
}

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Create Account | AFTERHOURS';
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  function validateField(field: 'name' | 'email' | 'password', value: string): string | undefined {
    if (field === 'name') {
      if (value.trim().length < 2) return 'Full name must be at least 2 characters.';
    }
    if (field === 'email') {
      if (!value.trim()) return 'Email address is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return 'Enter a valid email address.';
      }
    }
    if (field === 'password') {
      if (value.length < 8) return 'Password must be at least 8 characters.';
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const nameErr = validateField('name', name);
    const emailErr = validateField('email', email);
    const passwordErr = validateField('password', password);
    if (nameErr || emailErr || passwordErr) {
      setErrors({ name: nameErr, email: emailErr, password: passwordErr });
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const user = await register(name.trim(), email.trim(), password);
      showToast(`Account created. Welcome, ${user.name}!`, 'success');
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setErrors({ form: getApiErrorMessage(err, 'Unable to create your account.') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-3xl border border-white/10 bg-surface p-10 min-h-[520px]">
        <BrandMark />
        <div className="space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
            Join the Guestlist
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-warmwhite">
            Discover indie gigs, late sets, and creative sessions first.
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Zero hidden surprises. Instant digital booking passes and one-click pre-show
            cancellations when plans shift.
          </p>
        </div>
        <p className="font-mono text-xs text-subtle">AFTERHOURS · LIVE CULTURE, CURATED</p>
      </div>

      <div className="lg:col-span-6 mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-surface p-7 sm:p-9">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Register</p>
          <h2 className="font-display text-2xl font-bold text-warmwhite">
            Create your AFTERHOURS account
          </h2>
          <p className="text-sm text-muted">
            Already have an account?{' '}
            <Link
              to={
                redirectTarget !== '/'
                  ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                  : '/login'
              }
              className="font-medium text-accent hover:underline"
            >
              Log in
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
            <label htmlFor="register-name" className="block text-sm font-medium text-warmwhite mb-1.5">
              Full name
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'register-name-error' : undefined}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              onBlur={() => {
                if (name) {
                  setErrors((prev) => ({ ...prev, name: validateField('name', name) }));
                }
              }}
              placeholder="Aarav Kulkarni"
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-canvas px-4 text-base text-warmwhite placeholder:text-subtle"
            />
            {errors.name && (
              <p id="register-name-error" className="mt-1.5 text-xs text-danger">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-email" className="block text-sm font-medium text-warmwhite mb-1.5">
              Email address
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'register-email-error' : undefined}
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
              <p id="register-email-error" className="mt-1.5 text-xs text-danger">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium text-warmwhite mb-1.5">
              Password
            </label>
            <span id="register-password-hint" className="block text-xs text-subtle mb-1.5">
              Minimum 8 characters.
            </span>
            <div className="relative">
              <input
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'register-password-error register-password-hint' : 'register-password-hint'
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                onBlur={() => {
                  if (password) {
                    setErrors((prev) => ({ ...prev, password: validateField('password', password) }));
                  }
                }}
                placeholder="At least 8 characters"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-canvas pl-4 pr-12 text-base text-warmwhite placeholder:text-subtle"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-describedby="register-password-visibility-note"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-warmwhite"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <span id="register-password-visibility-note" className="visually-hidden">
                Warning: showing your password will display it on screen.
              </span>
            </div>
            {errors.password && (
              <p id="register-password-error" className="mt-1.5 text-xs text-danger">
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-full bg-accent px-6 py-3 text-sm font-bold text-canvas hover:bg-accent-hover transition-colors disabled:opacity-60"
          >
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
