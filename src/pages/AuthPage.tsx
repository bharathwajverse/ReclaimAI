import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/BrandMark';

export function AuthPage() {
  const { login, register, loginLocalDev, firebaseEnabled } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, displayName);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLocalSession(role: 'student' | 'finder' | 'staff') {
    if (role === 'student') {
      loginLocalDev('campus-student-1', 'student@aurora.edu', 'Ananya Sharma');
    } else if (role === 'finder') {
      loginLocalDev('campus-finder-2', 'finder@aurora.edu', 'Rohan Verma');
    } else {
      loginLocalDev('campus-staff-1', 'security@aurora.edu', 'Campus Security Desk');
    }
    navigate('/dashboard');
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F7F2] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link to="/" aria-label="Back to reclaim. landing page">
            <BrandMark />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#DDE2D8] bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#17251F]">
            {mode === 'login' ? 'Sign in to your workspace' : 'Create your campus account'}
          </h1>
          <p className="mt-1 text-sm text-[#617168]">
            {mode === 'login'
              ? 'Access your lost and found reports, matches, and recovery codes.'
              : 'Register to submit reports and verify item ownership securely.'}
          </p>

          <div className="mt-5 flex rounded-[10px] bg-[#F0F2EB] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-[#17251F]' : 'text-[#617168]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'register' ? 'bg-white text-[#17251F]' : 'text-[#617168]'
              }`}
            >
              Create account
            </button>
          </div>

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-[#F3C5C0] bg-[#FCE8E6] p-3 text-xs font-medium text-[#A83232]">
              {error}
            </div>
          )}

          {firebaseEnabled ? (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="displayName" className="block text-xs font-semibold text-[#17251F]">
                    Full name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    required
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm text-[#17251F]"
                  />
                </div>
              )}
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-[#17251F]">
                  Campus email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@aurora.edu"
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white px-3 text-sm text-[#17251F]"
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-[#17251F]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded-[8px] border border-[#DDE2D8] bg-white pl-3 pr-10 text-sm text-[#17251F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#617168] hover:text-[#17251F]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-[10px] bg-[#153F35] text-sm font-semibold text-white transition-colors hover:bg-[#0F3028] disabled:opacity-60"
              >
                {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-[#EED6A4] bg-[#FFF1D6] p-3.5 text-xs text-[#805716]">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Local Campus Evaluation Session</span>
                </div>
                <p className="mt-1">
                  Firebase Web SDK keys are not yet attached. Choose a campus persona below to evaluate the full workflow.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLocalSession('student')}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#153F35] text-sm font-semibold text-white hover:bg-[#0F3028]"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Continue as Student (Lost Owner)
              </button>
              <button
                type="button"
                onClick={() => handleLocalSession('finder')}
                className="flex h-11 w-full items-center justify-center rounded-[10px] border border-[#DDE2D8] bg-white text-sm font-semibold text-[#17251F] hover:bg-[#F0F2EB]"
              >
                Continue as Finder
              </button>
              <button
                type="button"
                onClick={() => handleLocalSession('staff')}
                className="flex h-11 w-full items-center justify-center rounded-[10px] border border-[#DDE2D8] bg-[#F0F2EB] text-sm font-semibold text-[#153F35] hover:bg-[#DDE7D5]"
              >
                Continue as Campus Security Staff
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
