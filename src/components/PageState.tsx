import React from 'react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#17251F] sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-[#526259]">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function LoadingState({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-2xl border border-[#DDE2D8] bg-white p-8 text-center"
    >
      <div className="mx-auto h-3 w-40 animate-pulse rounded-full bg-[#DDE2D8]" />
      <p className="text-sm text-[#526259]">{message}</p>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-sm font-medium text-[#A83232]"
    >
      {message}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#DDE2D8] bg-white p-10 text-center">
      <p className="font-display text-base font-bold text-[#17251F]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-[#526259]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
