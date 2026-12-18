import type { Metadata } from 'next';
import './globals.css';
import { Navigation } from '@/components/ui/Navigation';
import { ToastProvider } from '@/components/ui/Toast';
import { DemoModeProvider } from '@/components/DemoModeProvider';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  title: 'Precedent — On-Call Memory-Backed Incident Response',
  description:
    'On-call incident response agent that recalls previous outages, surfaces verified fixes, and warns against repeat failure modes.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="min-h-full antialiased font-sans">
      <body className="min-h-screen bg-bg text-text font-sans selection:bg-primary-soft selection:text-primary">
        <AuthProvider>
          <DemoModeProvider>
            <ToastProvider>
              <Navigation>{children}</Navigation>
            </ToastProvider>
          </DemoModeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
