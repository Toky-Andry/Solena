import type {Metadata, Viewport} from 'next';
import type {ReactNode} from 'react';
import '../style.css';

export const metadata: Metadata = {
  title: 'ClickHouse Résidences — Visite 3D',
  description: 'Visitez les studios, appartements familiaux, duplex, penthouse et jardins de ClickHouse Résidences en 3D, de jour comme de nuit.',
};
export const viewport: Viewport = {viewportFit: 'cover'};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="fr"><head>
    <link rel="preload" href="/assets/arrival.jpg" as="image" fetchPriority="high" />
    {['architecture','canopy','shrub_02','anthurium_botany_01'].map(name=>
      <link key={name} rel="preload" href={'/assets/'+name+'.glb'} as="fetch" crossOrigin="anonymous" />
    )}
  </head><body>{children}</body></html>;
}
