import type {Metadata, Viewport} from 'next';
import type {ReactNode} from 'react';
import '../style.css';

export const metadata: Metadata = {
  title: 'Soléna Résidences — Visite 3D',
  description: 'Visitez un appartement de 148 m² et les jardins de Soléna Résidences en 3D au Domaine des Collines.',
};
export const viewport: Viewport = {viewportFit: 'cover'};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="fr"><body>{children}</body></html>;
}
