import type { HTMLAttributes, ReactNode } from 'react';
import { Mark } from './Frame/Mark';
import { ui } from './ui';
import { PapelPicado } from './Visual/PapelPicado';

/** Owner screens outside the owner layout (sign-in). Spec 4 task 9 replaces it. */
export function OwnerShell({ children, banners }: { children: ReactNode; banners?: ReactNode }) {
  return (
    <div className="owner-frame">
      <PapelPicado />
      {banners}
      <header className="mx-auto w-full max-w-3xl px-4 py-2">
        <Mark size={22} />
      </header>
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-24">{children}</main>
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
    <section id={id} {...aria} className={`${ui.panel} p-5 ${className}`}>
      {children}
    </section>
  );
}

export const buttonClass = ui.primary;
export const ghostButtonClass = ui.outline;
export const inputClass = ui.input;

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={ui.error}>
      {children}
    </p>
  );
}
