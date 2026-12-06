'use client';

import React from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import { Toaster } from 'sonner';

function AtelierToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="bottom-right"
      theme={(resolvedTheme as 'light' | 'dark') || 'dark'}
      richColors
      closeButton
      toastOptions={{
        style: {
          borderRadius: '0px',
          fontFamily: 'var(--font-sans)',
        },
      }}
    />
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="dark"
      enableSystem={false}
      themes={['light', 'dark']}
    >
      {children}
      <AtelierToaster />
    </NextThemesProvider>
  );
}
