'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { useOperatorTheme } from '@/lib/theme/OperatorThemeContext';
import {
  IconBrandMark,
  IconUser,
  IconLock,
  IconAudit,
  IconInfo,
  IconSun,
  IconMoon,
} from '@/components/operator/OperatorIcons';

function OperatorLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading, login } = useOperatorAuth();
  const { isLight, toggleTheme } = useOperatorTheme();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = searchParams.get('from') || '/operator';

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(from);
    }
  }, [isAuthenticated, isLoading, router, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!username.trim() || !password) {
      setErrorMessage('Please enter both operator username and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(username.trim(), password);
      if (result.success) {
        router.replace(from);
      } else {
        setErrorMessage(result.error || 'Authentication failed. Please verify credentials.');
      }
    } catch (err) {
      setErrorMessage((err as Error).message || 'An unexpected authentication error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const themeClass = isLight ? 'operator-light' : 'dark';
  const themeLabel = isLight ? 'Switch to dark mode' : 'Switch to light mode';

  return (
    <div
      className={`operator-theme-root ${themeClass} relative min-h-screen bg-[#0A0A0A] text-[#FAFAFA] font-geist flex flex-col items-center justify-center p-4`}
    >
      <button
        aria-label={themeLabel}
        aria-pressed={isLight}
        className="absolute top-4 right-4 z-20 h-8 w-8 rounded-md bg-[#141414] border border-[#262626] hover:border-[#333333] hover:bg-[#1C1C1C] text-[#FAFAFA] flex items-center justify-center transition-colors cursor-pointer select-none focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40"
        data-testid="operator-theme-toggle"
        onClick={toggleTheme}
        title={themeLabel}
        type="button"
      >
        {isLight ? (
          <IconMoon className="w-4 h-4 text-[#A3A3A3]" />
        ) : (
          <IconSun className="w-4 h-4 text-[#FBBF24]" />
        )}
      </button>
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-[#141414] border border-[#262626] flex items-center justify-center mb-3 shadow-lg">
            <IconBrandMark className="w-6 h-6 text-[#2DD4BF]" />
          </div>
          <h1 className="text-xl font-semibold text-[#FAFAFA] tracking-tight">
            FloodRelay Command
          </h1>
          <p className="text-[11px] font-geist-mono text-[#8A8A8A] uppercase tracking-wider mt-1">
            DELHI NCR FLOOD OPERATIONS · OPERATOR PORTAL
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#FAFAFA]">Operator Sign In</h2>
            <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
              Authenticate with authorized responder credentials to access Delhi NCR dispatch and
              distress management.
            </p>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-lg bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] text-xs flex items-start gap-2.5">
              <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-semibold block">Authentication Error</span>
                <span className="text-[#FAFAFA]/90">{errorMessage}</span>
              </div>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label
                className="block text-xs font-medium text-[#A3A3A3] mb-1.5"
                htmlFor="operator-username"
              >
                Operator Username
              </label>
              <div className="relative">
                <IconUser className="w-4 h-4 absolute left-3 top-2.5 text-[#8A8A8A]" />
                <input
                  autoCapitalize="none"
                  autoComplete="username"
                  autoFocus
                  className="w-full pl-9 pr-3 py-2 bg-[#1C1C1C] border border-[#262626] rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/50 transition-colors font-geist-mono"
                  id="operator-username"
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. operator or commander"
                  required
                  type="text"
                  value={username}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-medium text-[#A3A3A3] mb-1.5"
                htmlFor="operator-password"
              >
                Passphrase
              </label>
              <div className="relative">
                <IconLock className="w-4 h-4 absolute left-3 top-2.5 text-[#8A8A8A]" />
                <input
                  autoComplete="current-password"
                  className="w-full pl-9 pr-3 py-2 bg-[#1C1C1C] border border-[#262626] rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/50 transition-colors font-geist-mono"
                  id="operator-password"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  type="password"
                  value={password}
                />
              </div>
            </div>

            <button
              className="w-full py-2.5 px-4 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] font-semibold text-xs tracking-wide transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                  <span>Verifying Session...</span>
                </>
              ) : (
                <span>Sign In to Command Center</span>
              )}
            </button>
          </form>

          {/* Security Notice */}
          <div className="pt-4 border-t border-[#262626] flex items-start gap-2 text-[11px] text-[#8A8A8A] leading-relaxed">
            <IconAudit className="w-4 h-4 shrink-0 mt-0.5 text-[#2DD4BF]" />
            <span>
              Authorized Emergency Personnel Only. All session access is verified and recorded in
              the operator audit log.
            </span>
          </div>
        </div>

        <div className="text-center mt-6 text-[11px] text-[#8A8A8A] font-geist-mono">
          FloodRelay Decision Support · Delhi NCR
        </div>
      </div>
    </div>
  );
}

export default function OperatorLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="operator-theme-root dark min-h-screen bg-[#0A0A0A] flex items-center justify-center text-[#8A8A8A] font-geist-mono text-xs">
          Loading Operator Portal...
        </div>
      }
    >
      <OperatorLoginForm />
    </Suspense>
  );
}
