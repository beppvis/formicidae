import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const enterLocalMode = useAuthStore((s) => s.enterLocalMode);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password);
      }
      navigate('/');
    } catch {
      // error is displayed from store
    }
  };

  return (
    <div className="min-h-screen milanote-dot-grid flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-[8px] border border-[#e1e1e1] shadow-card p-6">
        <div className="flex items-center gap-2.5 mb-5">
          <span className="w-7 h-7 rounded-md bg-[#1a1a1a] text-white text-sm font-bold flex items-center justify-center">
            F
          </span>
          <div>
            <h1 className="text-base font-semibold text-[#111827]">Formicidae</h1>
            <p className="text-xs text-[#6b7280]">
              {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm rounded-[5px] border border-gray-200 outline-none focus:border-[#1a73e8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm rounded-[5px] border border-gray-200 outline-none focus:border-[#1a73e8]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full py-2 rounded-[5px] bg-[#1a1a1a] text-white text-sm font-medium hover:bg-[#333] disabled:opacity-50 transition-colors"
          >
            {loading
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-2.5 text-center">
          <button
            type="button"
            onClick={() => {
              enterLocalMode();
              navigate('/');
            }}
            className="w-full py-2 rounded-[5px] border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Continue in Offline / Local Mode
          </button>

          <p className="text-xs text-gray-500">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <Link to="/register" className="text-[#1a73e8] hover:underline">
                  Register
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="text-[#1a73e8] hover:underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
