import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, KeyRound, Mail, User } from 'lucide-react';
import { InkspireLogo } from '../components/Brand/InkspireLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../api/services';

export function AuthPage({ initialMode = 'login' }) {
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get('mode') || initialMode;
  const resetTokenParam = searchParams.get('token') || '';

  const [mode, setMode] = useState(resetTokenParam ? 'reset' : modeParam);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(resetTokenParam);
  const [devResetUrl, setDevResetUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (resetTokenParam) {
      setMode('reset');
      setResetToken(resetTokenParam);
    } else if (searchParams.get('mode')) {
      setMode(searchParams.get('mode'));
    }
  }, [searchParams, resetTokenParam]);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
        showToast('Welcome back to Inkspire.', 'success');
        navigate('/');
      } else if (mode === 'register') {
        await register({ fullName, username, email, password });
        showToast('Your Inkspire account is ready!', 'success');
        navigate('/');
      } else if (mode === 'forgot') {
        const res = await authApi.forgotPassword(email);
        showToast(res.message, 'success');
        if (res.data?.devResetToken) {
          setDevResetUrl(`/reset-password?token=${res.data.devResetToken}`);
          setResetToken(res.data.devResetToken);
        }
      } else if (mode === 'reset') {
        await authApi.resetPassword({ token: resetToken, password });
        showToast('Password updated. You can now sign in.', 'success');
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Authentication failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] grid lg:grid-cols-2">
      {/* Editorial Left Column */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#1A1816] text-[#FAF8F5]">
        <Link to="/">
          <div className="inline-flex items-center gap-2.5">
            <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-9 h-9" aria-hidden="true">
              <rect x="2" y="2" width="36" height="36" rx="9" fill="#FAF8F5" />
              <path d="M20 8.5L28.5 21.5L23.5 31.5H16.5L11.5 21.5L20 8.5Z" stroke="#1A1816" strokeWidth="2.1" strokeLinejoin="round" />
              <path d="M20 8.5V20.5" stroke="#1A1816" strokeWidth="1.9" strokeLinecap="round" />
              <circle cx="20" cy="22.5" r="2.4" fill="#B84A2F" />
            </svg>
            <span className="font-serif text-2xl font-semibold">Inkspire</span>
          </div>
        </Link>

        <div className="max-w-lg space-y-6">
          <p className="text-xs uppercase tracking-[0.2em] text-[#B84A2F] font-semibold">
            Where Every Story Finds Its Voice
          </p>
          <h1 className="font-serif text-4xl xl:text-5xl leading-tight font-medium">
            A modern home where ideas become stories and stories inspire the world.
          </h1>
          <p className="text-[#B7B0A8] text-lg leading-relaxed">
            Publish distraction-free stories, curate independent publications, highlight passages in the margin, and connect with thoughtful readers.
          </p>
        </div>

        <p className="text-xs text-[#8A837C]">
          Inkspire Editorial Network · Warm typography & real reader dialogue
        </p>
      </div>

      {/* Form Column */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden">
            <Link to="/">
              <InkspireLogo size="md" />
            </Link>
          </div>

          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1A1816]">
              {mode === 'login' && 'Welcome back'}
              {mode === 'register' && 'Create your Inkspire desk'}
              {mode === 'forgot' && 'Reset your password'}
              {mode === 'reset' && 'Choose a new password'}
            </h2>
            <p className="mt-2 text-sm text-[#5C5752]">
              {mode === 'login' && 'Sign in with your email or username.'}
              {mode === 'register' && 'Start writing essays, curating lists, and following authors.'}
              {mode === 'forgot' && 'Enter your email to receive a password reset link.'}
              {mode === 'reset' && 'Paste your reset token and enter a new password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8A837C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Vance"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="elena_vance"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8A837C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === 'login' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                  Email or Username
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@domain.com or username"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm"
                />
              </div>
            )}

            {mode === 'forgot' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                  Account Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                  Reset Token
                </label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm font-mono"
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752]">
                    {mode === 'reset' ? 'New Password' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-xs text-[#B84A2F] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8A837C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-sm"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5] font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                  ? 'Create account'
                  : mode === 'forgot'
                  ? 'Send reset link'
                  : 'Update password'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {devResetUrl && (
            <div className="p-4 rounded-xl bg-[#FDF0C4]/60 border border-[#E5B94C] text-xs space-y-1.5">
              <p className="font-semibold text-[#1A1816]">Development Password Reset Link:</p>
              <button
                type="button"
                onClick={() => setMode('reset')}
                className="text-[#B84A2F] underline font-medium"
              >
                Continue to Reset Password form
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-[#E6DFD5] text-center text-sm text-[#5C5752]">
            {mode === 'login' ? (
              <>
                New to Inkspire?{' '}
                <button type="button" onClick={() => setMode('register')} className="text-[#B84A2F] font-semibold hover:underline">
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => setMode('login')} className="text-[#B84A2F] font-semibold hover:underline">
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
