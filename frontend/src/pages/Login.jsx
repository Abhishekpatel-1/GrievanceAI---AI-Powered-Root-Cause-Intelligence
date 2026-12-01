import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, Lock, User, Eye, EyeOff, AlertCircle, Shield, ArrowRight } from 'lucide-react';
import { login } from '../api';

export default function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login(username.trim(), password);
      localStorage.setItem('token', result.token);
      localStorage.setItem('user', JSON.stringify(result.user));
      onLoginSuccess(result.token, result.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoUser, demoPass) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy via-[#1a2c4e] to-royal p-4 sm:p-6">
      {/* Decorative subtle background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-teal/15 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-royal/25 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-white/20 overflow-hidden animate-fade-in">
        {/* Top Accent Banner */}
        <div className="bg-navy px-8 pt-8 pb-7 text-center border-b border-slate-100">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-royal to-teal flex items-center justify-center shadow-lg shadow-blue-950/50 mb-4">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">GrievanceAI</h1>
          <p className="mt-1.5 text-sm font-medium text-teal">
            AI-Powered Root Cause Intelligence
          </p>
        </div>

        {/* Form Body */}
        <div className="p-7 sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-navy">Sign in to Command Center</h2>
            <p className="text-xs text-slate-500 mt-1">
              Access citizen grievance analytics, clustering & preventive actions
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username (e.g. admin)"
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-gray-200 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 bg-royal text-white text-sm font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-royal/40 disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200 shadow-md shadow-blue-600/20"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Credentials Hint */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy">
                  <Shield className="w-3.5 h-3.5 text-teal" />
                  Demo Credentials
                </span>
                <span className="text-[11px] font-mono text-slate-500">admin / admin123</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Admin', u: 'admin', p: 'admin123' },
                  { label: 'Officer', u: 'officer', p: 'officer123' },
                  { label: 'Analyst', u: 'analyst', p: 'analyst123' },
                ].map((cred) => (
                  <button
                    key={cred.u}
                    type="button"
                    onClick={() => fillDemo(cred.u, cred.p)}
                    className="px-2 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-royal hover:text-royal text-xs font-medium text-slate-700 transition-all duration-150"
                  >
                    {cred.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
