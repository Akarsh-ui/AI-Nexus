import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  NexusHeroMascot,
  NexusLogoMark,
} from '../components/characters/BotArtwork.tsx';
import { ConfigBanner } from '../components/layout/ConfigBanner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';

const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

const signupFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'Please accept the Terms and Conditions',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type LoginFormValues = z.infer<typeof loginFormSchema>;
type SignupFormValues = z.infer<typeof signupFormSchema>;

function evaluatePasswordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = [
    'bg-slate-400',
    'bg-rose-500',
    'bg-amber-500',
    'bg-cyan-500',
    'bg-emerald-500',
  ];

  return {
    score,
    label: pw ? labels[score] : 'Enter password',
    color: colors[score],
  };
}

interface AuthPageProps {
  initialMode: 'login' | 'signup';
  onBackHome: () => void;
  onSuccess: () => void;
}

export function AuthPage({
  initialMode,
  onBackHome,
  onSuccess,
}: AuthPageProps) {
  const { loginSuccess } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState(false);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const signupForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const watchedPassword = signupForm.watch('password') || '';
  const strength = evaluatePasswordStrength(watchedPassword);

  const handleLogin = async (values: LoginFormValues) => {
    setServerError(null);
    setForgotNotice(false);
    try {
      const res = await api.login({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      loginSuccess(res.user, res.token);
      onSuccess();
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in. Please check your connection.'
      );
    }
  };

  const handleSignup = async (values: SignupFormValues) => {
    setServerError(null);
    try {
      const res = await api.register({
        name: values.name,
        email: values.email,
        password: values.password,
        acceptTerms: true,
      });
      loginSuccess(res.user, res.token);
      onSuccess();
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to create account. Please check your connection.'
      );
    }
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col text-slate-900 dark:text-white">
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-violet-200 hover:text-violet-600 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
        <div className="flex items-center gap-2 font-display font-bold text-base">
          <NexusLogoMark className="w-7 h-7" />
          <span>AI Nexus</span>
        </div>
      </div>

      <ConfigBanner />

      <div className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left: Auth Card */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 rounded-3xl p-6 sm:p-8 bg-white/80 dark:bg-[#171034]/80 backdrop-blur-2xl border border-indigo-950/10 dark:border-white/15 shadow-[0_24px_60px_rgba(88,28,135,0.28)]"
        >
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setServerError(null);
              }}
              className={`py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-violet-200/75 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setServerError(null);
                setForgotNotice(false);
              }}
              className={`py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-violet-200/75 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          <div className="mb-6">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              {mode === 'login' ? 'Welcome Back, Explorer' : 'Create Your Explorer Account'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
              {mode === 'login'
                ? 'Sign in to access your specialized AI companions and saved history.'
                : 'Join AI Nexus to start chatting with five specialized AI experts.'}
            </p>
          </div>

          {serverError && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{serverError}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' ? (
              <motion.form
                key="login"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                onSubmit={loginForm.handleSubmit(handleLogin)}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-violet-200">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...loginForm.register('email')}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                  </div>
                  {loginForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-500">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-violet-200">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotNotice((v) => !v)}
                      className="text-xs text-violet-600 dark:text-violet-300 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      {...loginForm.register('password')}
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-500">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                {forgotNotice && (
                  <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/25 text-xs text-slate-700 dark:text-violet-200">
                    Password reset emails require an outbound SMTP service. In local development, register a new account or update the user record directly in your configured database.
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-violet-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    {...loginForm.register('rememberMe')}
                    className="rounded border-violet-400 text-violet-600 focus:ring-violet-500"
                  />
                  <span>Remember me for 7 days</span>
                </label>

                <button
                  type="submit"
                  disabled={loginForm.formState.isSubmitting}
                  className="w-full py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 shadow-[0_8px_25px_rgba(249,115,22,0.35)] hover:brightness-110 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loginForm.formState.isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Login to AI Nexus</span>
                  )}
                </button>
              </motion.form>
            ) : (
              <motion.form
                key="signup"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                onSubmit={signupForm.handleSubmit(handleSignup)}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-violet-200">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      {...signupForm.register('name')}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                  </div>
                  {signupForm.formState.errors.name && (
                    <p className="mt-1 text-xs text-rose-500">
                      {signupForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-violet-200">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...signupForm.register('email')}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                  </div>
                  {signupForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-500">
                      {signupForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-violet-200">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      {...signupForm.register('password')}
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {/* Password Strength Meter */}
                  <div className="mt-2">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full transition-colors ${
                            strength.score >= step
                              ? strength.color
                              : 'bg-slate-300/40 dark:bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-violet-200/70">
                      Strength: <span className="font-semibold">{strength.label}</span>
                    </p>
                  </div>
                  {signupForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-500">
                      {signupForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-violet-200">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      {...signupForm.register('confirmPassword')}
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/70 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 text-sm transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {signupForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-500">
                      {signupForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-violet-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    {...signupForm.register('acceptTerms')}
                    className="mt-0.5 rounded border-violet-400 text-violet-600 focus:ring-violet-500"
                  />
                  <span>
                    I agree to the AI Nexus Terms of Service and understand that each AI expert responds strictly within its specialization.
                  </span>
                </label>
                {signupForm.formState.errors.acceptTerms && (
                  <p className="text-xs text-rose-500">
                    {signupForm.formState.errors.acceptTerms.message}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signupForm.formState.isSubmitting}
                  className="w-full py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 shadow-[0_8px_25px_rgba(249,115,22,0.35)] hover:brightness-110 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {signupForm.formState.isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <span>Create Account</span>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Right: Cosmic Character Showcase */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-6 flex flex-col items-center text-center space-y-5"
        >
          <NexusHeroMascot className="w-full max-w-[340px]" />
          <div className="max-w-md space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Step Into Your AI Expert Universe
            </h2>
            <p className="text-sm text-slate-600 dark:text-violet-200/75 leading-relaxed">
              StudySphere, CodeCraft, CareerPilot, IdeaForge, and LinguaLeap are ready to guide you—with saved conversations synced to your account.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs font-medium text-slate-600 dark:text-violet-200/80">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Encrypted Passwords
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Persistent Chat History
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Real-Time Gemini Streaming
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
