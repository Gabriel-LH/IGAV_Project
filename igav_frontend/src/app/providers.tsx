'use client';

import React, { useEffect } from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import { Toaster } from 'sonner';

function AtelierToaster() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const targetColor = resolvedTheme === 'light' ? '#F6F4EE' : '#121110';
    let meta = document.querySelector('meta[name="theme-color"]:not([media])') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = targetColor;
  }, [resolvedTheme]);

  return (
    <Toaster
      position="bottom-right"
      mobileOffset={{ bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))' }}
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
