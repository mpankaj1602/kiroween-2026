import type { HTMLAttributes, ReactNode } from 'react';
import { COPY, GHOST } from '../copy';
import { PapelPicado } from './Visual/PapelPicado';

/** Owner screens: playful, spooky, with the ghost. */
export function OwnerShell({ children, banners }: { children: ReactNode; banners?: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <PapelPicado />
      {banners}
      <header className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-4">
        <span aria-hidden="true" className="text-2xl">
          {GHOST}
        </span>
        <span className="text-lg font-semibold tracking-tight">{COPY.app.name}</span>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-24">{children}</main>
    </div>
  );
}

/** Trusted-contact and release screens: calm, plain, no ghost, no Halloween imagery. */
export function CalmShell({ children, banners }: { children: ReactNode; banners?: ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {banners}
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">{children}</main>
    </div>
  );
}

export function Card({
  children,
  className = '',
  id,
  ...aria
}: { children: ReactNode; className?: string; id?: string } & Pick<HTMLAttributes<HTMLElement>, 'role' | 'aria-label'>) {
  return (
    <section id={id} {...aria} className={`rounded-xl border border-slate-800 bg-slate-900 p-5 ${className}`}>
      {children}
    </section>
  );
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400';
export const buttonClass = `rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50 ${focusRing}`;
export const ghostButtonClass = `rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50 ${focusRing}`;
export const inputClass = `w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 ${focusRing}`;

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-rose-300">
      {children}
    </p>
  );
}
