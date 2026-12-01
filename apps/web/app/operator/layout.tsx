'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { OperatorAuthProvider, useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { OperatorThemeProvider, useOperatorTheme } from '@/lib/theme/OperatorThemeContext';
import { OperatorTopNav } from '@/components/operator/OperatorTopNav';

function OperatorLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useOperatorAuth();
  const { isLight } = useOperatorTheme();

  const isLoginPage = pathname === '/operator/login';
  const themeClass = isLight ? 'operator-light' : 'dark';

  useEffect(() => {
    if (!isLoginPage && !isLoading && !isAuthenticated) {
      const targetPath = pathname || '/operator';
      const destination = encodeURIComponent(targetPath);
      router.replace(`/operator/login?from=${destination}`);
    }
  }, [isLoginPage, isLoading, isAuthenticated, pathname, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div
        className={`operator-theme-root ${themeClass} min-h-screen bg-[#0A0A0A] text-[#FAFAFA] font-geist flex flex-col items-center justify-center p-6`}
      >
        <div className="w-9 h-9 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin mb-4" />
        <div className="text-xs font-geist-mono font-medium tracking-wider text-[#FAFAFA]">
          VERIFYING COMMAND SESSION...
        </div>
        <div className="text-[11px] text-[#8A8A8A] font-geist-mono mt-1">
          Checking session credentials with FloodRelay Auth Gateway
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div
        className={`operator-theme-root ${themeClass} min-h-screen bg-[#0A0A0A] text-[#FAFAFA] font-geist flex flex-col items-center justify-center p-6`}
      >
        <div className="w-8 h-8 border-2 border-[#262626] border-t-[#8A8A8A] rounded-full animate-spin mb-3" />
        <div className="text-xs font-geist-mono font-medium tracking-wider text-[#FAFAFA]">
          AUTHENTICATION REQUIRED
        </div>
        <div className="text-[11px] text-[#8A8A8A] font-geist-mono mt-1">
          Redirecting to secure operator login...
        </div>
      </div>
    );
  }

  return (
    <div
      className={`operator-theme-root ${themeClass} min-h-screen bg-[#0A0A0A] text-[#FAFAFA] font-geist antialiased flex flex-col w-full overflow-x-hidden`}
    >
      <OperatorTopNav />
      <main className="flex-1 flex flex-col min-h-[calc(100vh-4rem)] w-full lg:pl-16">
        {children}
      </main>
    </div>
  );
}

export default function OperatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <OperatorThemeProvider>
      <OperatorAuthProvider>
        <OperatorLayoutContent>{children}</OperatorLayoutContent>
      </OperatorAuthProvider>
    </OperatorThemeProvider>
  );
}
