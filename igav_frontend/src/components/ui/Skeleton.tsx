'use client';

import React from 'react';
import type { TabType } from '../Sidebar';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => (
  <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />
);

const SkeletonHeader: React.FC<{ withAction?: boolean }> = ({ withAction = true }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[var(--border-subtle)]">
    <div className="space-y-2.5 flex-1">
      <div className="flex items-center gap-2">
        <Skeleton className="w-1.5 h-1.5 rounded-full" />
        <Skeleton className="h-3 w-40" />
      </div>
      <Skeleton className="h-8 w-64 sm:w-80" />
      <Skeleton className="h-3.5 w-full max-w-lg" />
    </div>
    {withAction && <Skeleton className="h-10 w-44 shrink-0" />}
  </div>
);

const DashboardSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    {/* Hero Banner */}
    <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="space-y-3 flex-1">
        <Skeleton className="h-3 w-44" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="flex gap-3 shrink-0">
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-10 w-44" />
      </div>
    </div>

    {/* 4 KPI Cards */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-3">
          <div className="flex justify-between items-start">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="w-8 h-8" />
          </div>
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </div>

    {/* Split 2/3 Garments + 1/3 Recent Orders */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-[var(--border-subtle)]">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3.5 w-24" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] overflow-hidden">
              <Skeleton className="aspect-[3/4] w-full" />
              <div className="p-4 space-y-2.5">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-4 w-4/5" />
                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-3 w-14" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-[var(--border-subtle)]">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-3.5 w-16" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="flex justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-36" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const GarmentsSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="flex flex-wrap gap-2">
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-8 w-32" />
      ))}
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] overflow-hidden">
          <Skeleton className="aspect-[3/4] w-full" />
          <div className="p-4 space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-3 w-1/2" />
            <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between items-center">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const OrdersSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="flex flex-col sm:flex-row gap-4 justify-between">
      <Skeleton className="h-10 w-full max-w-md" />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-28" />
      </div>
    </div>
    <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] grid grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-3 w-20" />
        ))}
      </div>
      {[1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="px-5 py-4 border-b border-[var(--border-subtle)] last:border-b-0 grid grid-cols-5 gap-4 items-center">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-20" />
          <div className="flex justify-end gap-2">
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-7 w-16" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

const CustomersSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-2.5">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-8 w-14" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
    <div className="flex flex-col sm:flex-row gap-4 justify-between">
      <Skeleton className="h-9 w-full max-w-md" />
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-8 w-24" />
        ))}
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3.5 w-48" />
            <Skeleton className="h-3.5 w-40" />
          </div>
          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

const UsersSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="flex flex-col md:flex-row gap-4 justify-between">
      <Skeleton className="h-9 w-full max-w-md" />
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-8 w-24" />
        ))}
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 shrink-0" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-3.5 w-36" />
          </div>
          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between items-center">
            <Skeleton className="h-3 w-24" />
            <div className="flex gap-1.5">
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-6 w-16" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const TailoringSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="grid grid-cols-5 gap-2 p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            {[1, 2, 3, 4, 5].map((m) => (
              <div key={m} className="space-y-1.5 flex flex-col items-center">
                <Skeleton className="h-2.5 w-10" />
                <Skeleton className="h-4 w-8" />
              </div>
            ))}
          </div>
          <Skeleton className="h-14 w-full" />
          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between items-center">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-8 w-32" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

const CareCardsSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader withAction={false} />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-start gap-4">
            <Skeleton className="w-16 h-20 shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  </div>
);

const StoresSkeleton: React.FC = () => (
  <div className="space-y-8 max-w-7xl mx-auto">
    <SkeletonHeader />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
          <div className="flex justify-between items-start">
            <Skeleton className="w-10 h-10" />
            <Skeleton className="h-6 w-24" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-36" />
          </div>
          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <Skeleton className="h-3.5 w-52" />
            <Skeleton className="h-3.5 w-32" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const TabSkeleton: React.FC<{ tab: TabType }> = ({ tab }) => {
  const content = (() => {
    switch (tab) {
      case 'dashboard':
        return <DashboardSkeleton />;
      case 'garments':
        return <GarmentsSkeleton />;
      case 'orders':
      case 'calendar':
        return <OrdersSkeleton />;
      case 'customers':
        return <CustomersSkeleton />;
      case 'users':
        return <UsersSkeleton />;
      case 'tailoring':
        return <TailoringSkeleton />;
      case 'laundry':
      case 'alerts':
        return <CareCardsSkeleton />;
      case 'stores':
      case 'whatsapp':
        return <StoresSkeleton />;
    }
  })();

  return (
    <div role="status" aria-busy="true" aria-label="Cargando contenido">
      {content}
    </div>
  );
};

export const AppShellSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Iniciando aplicación I.G.A.V."
    className="min-h-dvh bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col"
  >
    {/* Navbar Skeleton */}
    <header className="sticky top-0 z-40 w-full bg-[var(--surface-card)] border-b border-[var(--border-subtle)]">
      <div className="w-full px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Skeleton className="w-9 h-9 shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-2.5 w-48 hidden sm:block" />
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-36 hidden md:block" />
          <Skeleton className="h-8 w-24 hidden sm:block" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-28 hidden sm:block" />
        </div>
      </div>
    </header>

    {/* Sidebar + Main Shell */}
    <div className="flex-1 flex w-full items-start">
      <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface-card)] min-h-[calc(100vh-61px)] p-4 space-y-6">
        <div className="p-3 border border-[var(--border-subtle)] space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="space-y-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((item) => (
            <Skeleton key={item} className="h-9 w-full" />
          ))}
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 w-full">
        <DashboardSkeleton />
      </main>
    </div>
  </div>
);
