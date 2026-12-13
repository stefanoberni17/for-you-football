import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Pagine di prova (13/12): non nei motori di ricerca, non linkate dall'app
export const metadata: Metadata = {
  title: 'Prova · For You Football',
  robots: { index: false, follow: false },
};

export default function ProvaLayout({ children }: { children: ReactNode }) {
  return children;
}
