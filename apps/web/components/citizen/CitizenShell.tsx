'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { CitizenHeader } from './CitizenHeader';
import { CitizenFooter } from './CitizenFooter';
import { EmergencyBanner } from './EmergencyBanner';

export function CitizenShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLandingPage = pathname === '/citizen' || pathname === '/citizen/';

  if (isLandingPage) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface font-public-sans antialiased">
      <EmergencyBanner />
      <CitizenHeader />
      <div className="flex-1 flex flex-col">{children}</div>
      <CitizenFooter />
    </div>
  );
}
