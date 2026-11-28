import type { ReactNode } from 'react';

export default function LegalLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-3xl space-y-5 px-5 py-12 leading-7 text-[#173b2b] [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_a]:underline">{children}</main>;
}
