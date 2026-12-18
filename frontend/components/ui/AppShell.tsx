'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Navigation } from '@/components/ui/Navigation';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const isLanding = pathname === '/';

  if (isLanding) {
    return <>{children}</>;
  }

  return (
    <>
      <Navigation />
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-6">
        {children}
      </main>
    </>
  );
};
