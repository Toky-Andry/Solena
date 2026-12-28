import type {Metadata, Viewport} from 'next';
import type {ReactNode} from 'react';
import '../style.css';

export const metadata: Metadata = {
  title: 'Soléna Résidences — Visite 3D',
  description: 'Visitez les studios, appartements familiaux, duplex, penthouse et jardins de Soléna Résidences en 3D, de jour comme de nuit.',
};
export const viewport: Viewport = {viewportFit: 'cover'};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="fr"><body>{children}</body></html>;
}
