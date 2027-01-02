# ClickHouse Résidences

La V3 utilise Next.js, React et TypeScript. Three.js affiche la résidence en temps réel et GSAP synchronise la caméra avec les baies coulissantes. Choisissez parmi 14 étages pour visiter l’appartement témoin ou explorez les jardins, le bassin et la pergola.

## Essayer la visite

Téléchargez [ClickHouse.html](./ClickHouse.html) avec le bouton **Download raw file** de GitHub puis ouvrez ce fichier dans Chrome ou Edge avec WebGL 2 activé. Les modèles, textures et scripts y sont intégrés pour une utilisation hors connexion.

**Windows avec deux cartes graphiques.** Placez [ClickHouse-3D.cmd](./ClickHouse-3D.cmd) à côté de `ClickHouse.html` et double-cliquez sur le lanceur. Il ouvre la visite hors ligne dans Chrome avec `--force-high-performance-gpu`. Chrome crée un profil local distinct sous `%LOCALAPPDATA%\ClickHouse\Chrome-3D` pour que la session habituelle reste inchangée. La carte utilisée dépend du pilote et des préférences de la machine.

Faites glisser la souris pour regarder autour de vous. Cliquez sur le sol pour avancer ou utilisez les flèches, ZQSD ou WASD. Sur mobile, maintenez la flèche à l’écran pour marcher.

Les boutons **Jour**, **Crépuscule** et **Nuit** restent disponibles dans la tour et pendant la visite, y compris dans les jardins. Sur mobile, touchez le soleil ou la lune. Le changement conserve la position et l’étage. La scène démarre de jour après un rechargement.

Le mode nuit utilise une lumière ambiante froide, un ciel étoilé, des vitrages aux intensités variables et des halos regroupés par zone dans `evening.js`. Les surfaces fixes de l’étage type basculent entre deux cartes Cycles de 2 048 × 2 048 pixels. Le calcul nocturne de Blender utilise un ciel froid, les neuf sources de l’étage et cinq panneaux lumineux supplémentaires. Les vitres, écrans et surfaces polies utilisent cinq captures par ambiance. Les reflets restent approximatifs pour le mobilier propre à chaque étage. Le mobilier des niveaux 10 à 14 et les marches disposent en plus de leurs propres cartes Cycles. Le jardin est écarté du rendu lorsque la projection de ses limites tient dans la dalle sous la caméra.

## Réserver un séjour de démonstration

Sélectionnez un étage et cliquez sur **Réserver** dans l’en-tête ou sur le tarif de la fiche. Vous pouvez également ouvrir la réservation depuis une pièce. Choisissez le logement, l’arrivée, le départ et le nombre de voyageurs. Le tarif et la disponibilité se mettent à jour avant la confirmation. Si le logement est occupé, une suggestion permet de décaler le séjour en conservant sa durée. Ouvrez **Mes réservations** dans le même navigateur pour retrouver ou annuler le séjour. La visite reprend au même endroit quand vous fermez la fenêtre.

La résidence est fictive. Ces tarifs servent à la démonstration. Le site ne débite aucune carte, ne demande aucune coordonnée et n’envoie aucun courriel.

| Logement | Étages | Capacité | Prix par nuit |
| --- | --- | ---: | ---: |
| Studio | 1 à 3 | 2 | 145 € |
| Familial | 4 à 9 | 4 | 235 € |
| Duplex | 10–11 et 12–13 | 4 | 365 € |
| Penthouse | 14 | 2 | 520 € |

Les 14 étages correspondent à 12 logements. Chaque duplex partage un calendrier entre ses deux niveaux. Une arrivée est possible le jour du départ d’un autre séjour. Les tarifs et capacités se règlent dans `lib/stay.ts`.

- **Avec Next.js**, l’API `/api/reservations` recalcule le total et vérifie les chevauchements dans une transaction SQLite. Utilisez Node.js 24 avec un répertoire `.data/` persistant et accessible en écriture sur un seul serveur. La base `.data/reservations.sqlite` est exclue de Git. Les références privées sont conservées dans le stockage local du navigateur. Les effacer retire l’accès aux séjours sans les annuler.
- **Dans ClickHouse.html**, le calendrier reste dans le navigateur qui a ouvert le fichier. Il est indépendant du serveur et des autres profils.

Pour tester le parcours sur une base locale de développement, lancez `node architecture/reservations.cjs http://127.0.0.1:3014/`. Sans l’adresse, le test ouvre la version hors ligne. Pour actualiser les quatre illustrations de la fiche à partir des pièces 3D, reconstruisez la visite hors ligne, lancez `node architecture/stay-covers.cjs` puis relancez `npm run offline` et `npm run build`.

## Version portfolio et hébergement

Pour une visite publique sans serveur applicatif, utilisez Node.js 24 à la racine du projet.

```sh
npm ci
npm run portfolio
npm run preview:portfolio
```

Ouvrez [la démo](http://127.0.0.1:3015/) ou [la démo sous un chemin de dépôt](http://127.0.0.1:3015/Solena/). Les deux versions utilisent les mêmes modèles, textures et commandes que la visite Next.js. Les séjours de démonstration sont enregistrés dans le navigateur pour chaque chemin. Ils ne bloquent aucune date pour les autres visiteurs. Aucun paiement ni appel à l’API de réservation.

- **[Démo en ligne sur Cloudflare Workers](https://clickhouse.oneclic.workers.dev/)**. Le [workflow de publication](.github/workflows/portfolio.yml) exécute `npm run portfolio` après un push sur `main`. Il publie `dist-portfolio/` sur le Worker `clickhouse` puis compare la page et le moteur en ligne aux fichiers produits. Pour relancer une publication sans modifier le code, ouvrez **Actions → Publier ClickHouse → Run workflow** sur `main`. Évitez de connecter en parallèle le dépôt à Workers Builds pour ne pas publier deux fois.
- Les secrets GitHub Actions `CLOUDFLARE_ACCOUNT_ID` et `CLOUDFLARE_API_TOKEN` sont réservés à l’étape de publication. Le jeton doit être limité à l’édition du seul Worker `clickhouse`. Ne le placez ni dans le code ni dans le navigateur des visiteurs. Voir les [droits par Worker](https://developers.cloudflare.com/workers/authorization/workers/) et le [guide de publication Cloudflare](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
- Sur téléphone, la démo utilise les variantes de `assets/mobile/` générées avec Sharp et gzip. Les textures sont redimensionnées et les images intégrées aux modèles utilisent WebP lorsque cela réduit leur poids. Les arbres conservent leurs points de contrôle et leurs teintes. La visite reconstruit les feuilles à partir de ces données, ce qui évite de transférer leurs normales et indices inutilisés. Le navigateur décompresse les modèles avec `DecompressionStream`. En son absence, la visite utilise les fichiers classiques. La sélection se fait au chargement, même si le téléphone est ensuite tourné. Les adresses des fichiers mobiles incluent une empreinte de leur contenu pour le cache.
- **Cloudflare Pages par envoi direct.** Glissez `dist-portfolio/` ou son contenu compressé avec `index.html` à la racine du ZIP. La [documentation de l’envoi direct](https://developers.cloudflare.com/pages/get-started/direct-upload/) précise les limites de 1 000 fichiers et de 25 Mio par fichier pour le glisser-déposer. Le script contrôle ces seuils. Passer ensuite à une intégration Git requiert un nouveau projet Pages.
- **Autres hébergeurs statiques.** Pour une démonstration, utilisez `dist-portfolio/` comme répertoire de publication sur GitHub Pages ou Firebase Hosting.

Seul `dist-portfolio/` doit être public. Gardez le projet Blender, la base SQLite, les sources et `ClickHouse.html` en local. Ce dernier regroupe toutes les ressources dans un seul fichier de plus de 60 Mio et sert aux démonstrations hors ligne.

Pour contrôler les réservations sans serveur, laissez la prévisualisation ouverte, puis exécutez `node architecture/reservations.cjs http://127.0.0.1:3015/Solena/ --portfolio`. Ce test vérifie le total, les conflits de dates, la persistance au rechargement, l’annulation, les écrans mobiles et l’absence de requêtes vers l’API.

## Développement

La V3 a été testée avec Node.js 24 et npm. Depuis la racine du dépôt, lancez ces commandes.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3014
```

Ouvrez [ClickHouse en local](http://127.0.0.1:3014/). Si le port est occupé par une autre instance, arrêtez-la ou choisissez un autre port.

| Commande | Rôle |
| --- | --- |
| `npm run typecheck` | Vérifier le code TypeScript |
| `npm run build` | Compiler le site Next.js |
| `npm run start -- --hostname 127.0.0.1 --port 3014` | Servir la compilation de production |
| `npm run offline` | Reconstruire ClickHouse.html avec toutes ses ressources |

L’interface dans `app/Visit.tsx` est partagée entre Next.js et l’export hors connexion. Le moteur JavaScript dans `app.js` se charge dans le navigateur après le montage du composant. Le mobilier paramétrique dans `furniture.ts` utilise TypeScript.

Le démarrage en développement et la compilation copient les modèles et textures de `assets/` vers `public/assets/`. Si vous changez un fichier pendant le développement, exécutez `node sync-assets.cjs` puis rechargez la page. Les textures d’éclairage et de réflexion sont précalculées dans `assets/indirect.webp` et `assets/probes.webp`.

Le bouquet du salon utilise un maillage à couleurs par sommet pour les neuf tulipes et leurs feuilles. La commande `blender -b --factory-startup --python-exit-code 1 -P architecture/tulips.py` génère `assets/tulips.glb`. Les volumes simplifiés occupent leurs emplacements d’origine dans l’atlas de lumière et sont remplacés après le dépliage UV.

Le profil du balcon comprend une gorge en bronze et un éclairage en retrait sous la pierre. Pour modifier uniquement cette section, utilisez `blender -b --factory-startup --python-exit-code 1 -P balcony.py -- --balcony-only`. Pour les appuis, les montants, les brise-soleil, les rails courbes, les cadres des spots et l’habillage de la gaine ouest, utilisez `blender -b --factory-startup --python-exit-code 1 -P architecture/residence.py -- --facade-only`. Ces modèles sont répétés sur les quatorze niveaux dans le navigateur.

Pour régénérer le profil des balcons et les coussins du canapé, lancez `blender -b --factory-startup --python balcony.py` depuis la racine avec Blender 4.5. Une modification de la géométrie intérieure peut nécessiter de recalculer les textures d’éclairage avant de reconstruire le fichier autonome.

## Chambres par étage

Le sélecteur affiche le nom de l’ambiance de la suite. Les niveaux 1 à 3 sont des studios avec coin nuit ouvert, les niveaux 4 à 9 des logements familiaux. Les deux duplex occupent les paires 10–11 et 12–13. Le niveau 14 accueille un penthouse avec salle de réception. Les surfaces affichées sont des estimations de la maquette. Les variantes dans `plans.js` partagent une structure de base et modifient les cloisons, les zones meublées, les obstacles et les destinations. Chaque duplex a un escalier. Sélectionnez Escalier ou Palier puis le bouton de montée ou descente, ou avancez face aux marches. Ces aménagements sont propres à la visite WebGL, le fichier Blender conserve l’étage type. `interiors.js` modifie les têtes de lit, le linge de lit, les luminaires et les tableaux. La chambre secondaire utilise une autre palette de la même collection. Les surfaces conservées réutilisent deux cartes de lumière indirecte calculées avec Cycles (40 échantillons de jour, 20 de nuit et jusqu’à six rebonds diffus), ainsi que les reflets précalculés au dixième étage. Les variantes de décoration sont appliquées dans le navigateur.

## Domaine des Collines

Le ciel utilise la radiance HDR d’Alps Field en 4K. Pour régénérer la texture et les couleurs des deux hémisphères, placer la source Radiance dans `.tools/alps_field.hdr` et lancer `node architecture/sky.mjs` avec Sharp dans `.tools`. Le fichier `assets/alps.webp` contient des valeurs logarithmiques décodées dans `model.js`. Le disque solaire est rendu séparément pour déplacer les ombres et les reflets. Les boutons Jour, Crépuscule et Nuit animent aussi les cartes de lumière Cycles. Le réglage de réduction des animations permet de basculer instantanément.

Les pins parasols et les cyprès de `conifers.js` partagent leurs géométries entre les plantations. Trois niveaux de détail réduisent la densité des rameaux à distance.

Le relief, la route et les places de stationnement sont modélisés dans `estate.js`. Le fond montagneux utilise [Alps Field](https://polyhaven.com/a/alps_field). Dans un rayon de 68 m autour de la tour, `assets/orchard.glb` fournit trois formes de feuillus et un sapin. Le tronc et les rameaux partagent la même transformation. Les rameaux gardent leur orientation en 3D et utilisent des textures découpées. Deux niveaux de détail sont choisis arbre par arbre selon la distance à la caméra et la taille du houppier. La sonde du paysage garde six faces de 512 pixels.

Au-delà de 68 m, le navigateur utilise trois rendus obliques de groupes de 10 à 13 arbres calculés dans Cycles. Les groupes mélangent [Tree Small 02](https://polyhaven.com/a/tree_small_02) et des sapins à branches étagées. La hauteur des arbres, la proportion de sapins et les couleurs du sol varient suivant les zones. Le nombre de groupes affichés dépend de l’altitude. Les deux ressources Poly Haven sont sous licence CC0.

Pour régénérer les quatre arbres, lancez `blender -b --factory-startup --python-exit-code 1 -P architecture/orchard.py`. Pour recalculer les trois bosquets et la texture du rameau de sapin, placez le glTF de Tree Small 02 et ses dépendances dans `.tools/raw` puis exécutez `blender -b --factory-startup --python-exit-code 1 -P architecture/woodland.py`. L’option `-- --gpu` active OptiX sur une carte compatible.

Le script `architecture/olea.py` génère le tronc, les rameaux et une plaque d’herbe dans `assets/olea.glb`. Les 240 rameaux utilisent le même maillage. Le navigateur réutilise une plaque de 24 touffes et réduit progressivement leur hauteur entre 8 et 14 m de la caméra. La carte PBR reste visible à toute distance. Pour réexporter uniquement les façades et le portique avec les piliers du parvis, lancez `blender -b --factory-startup --python-exit-code 1 -P architecture/residence.py -- --exterior-only`.

### Écorce, gazon et ombres de contact

Les ressources optimisées sont incluses dans le dépôt. Pour refaire l’export du jardin, installez les outils de la section Blender et préparez ces sources sous licence CC0.

1. Extrayez les fichiers 1K JPG d’[écorce Bark 015](https://ambientcg.com/view?id=Bark015) dans `.tools/scans/Bark015/` et de [sol végétal Ground 037](https://ambientcg.com/view?id=Ground037) dans `.tools/scans/Ground037/`. Ces deux surfaces sont issues de photogrammétrie. Blender déplace les sommets du tronc de l’olivier à partir du relief mesuré. Ses branches et ses feuilles restent modélisées.
2. Placez `grass_bermuda_01_1k.gltf` et `grass_bermuda_01.bin` de [Grass Bermuda 01](https://polyhaven.com/a/grass_bermuda_01) dans `.tools/scans/`. Conservez le dossier `textures/` de ce modèle avec les JPG et ajoutez-y la carte séparée `grass_bermuda_01_alpha_1k.png`.
3. Lancez `node architecture/scans.cjs` pour préparer les WebP. Les textures de couleur sont en sRGB. Les normales, l’occlusion et la rugosité restent linéaires. Reprenez ensuite la séquence de génération à `architecture/olea.py`.

Le script `architecture/groundshade.py` calcule dans Cycles la visibilité du ciel sur 72 m de côté. Une seule carte de 2 048 pixels par côté module la lumière indirecte sur le gazon, les allées et les terrasses en bois. Recalculez-la après un changement d’implantation des plantations ou des pergolas. Le soleil reste géré dans Three.js. L’option `-- --cpu` force le calcul sur processeur.

La commande `node architecture/furniture.cjs --garden` prépare la scène Blender avec des arbres en volume, y compris au loin. Dans Cycles, les rameaux laissent passer une partie de la lumière. La brume sur les troncs et les houppiers dépend de la distance à la caméra et ne teinte pas l’éclairage indirect. L’export limite à 512 pixels les textures des jardins dans le fichier de travail. Les textures du navigateur conservent leur résolution d’origine.

Dans le jardin, vingt arbres en volume utilisent des troncs et des branches simplifiés à partir de Tree Small 02 et un feuillage géométrique réparti selon le modèle original. Pour régénérer `assets/canopy.glb`, placez les fichiers source 1K `tree_small_02.gltf` et `tree_small_02.bin` dans `.tools/raw/` et lancez `node architecture/tree.mjs`. Les trois niveaux de détail utilisent 7 300, 3 100 et 1 160 feuilles. De près, chaque feuille est pliée le long de sa nervure et utilise les textures du modèle source. Les arbres partagent leurs maillages par instanciation.

Pour régénérer les cartes de texture, placez les images JPG Poly Haven 1K de Tree Small 02, Stone Pavers, Leafy Grass, Wood Floor Deck et Rough Linen dans `.tools/raw/` puis lancez `node architecture/foliage-maps.cjs` avec Sharp installé dans `.tools`. Les fichiers `*rough.webp` de ces quatre surfaces regroupent désormais l’occlusion ambiante dans le canal rouge et la rugosité dans le vert.

Les textures de couleur et de normales du [lin](https://polyhaven.com/a/rough_linen), des [pavés](https://polyhaven.com/a/stone_pavers) et du [bois de terrasse](https://polyhaven.com/a/wood_floor_deck) proviennent de Poly Haven en 2K, sous licence CC0.

Les palmes sont construites foliole par foliole. Le navigateur réutilise la carte des ombres pendant les déplacements et la recalcule quand la zone éclairée change. Dans chaque massif, le moteur conserve le maillage original à moins de quatre mètres et utilise deux niveaux simplifiés au-delà de quatre et douze mètres. Ces ajustements de rendu concernent le navigateur et la version hors connexion.

## Crédits

La simplification utilise meshoptimizer inclus dans Three.js, sous [licence MIT](./MESHOPT-LICENSE.txt).

Certains modèles glTF et une partie des textures proviennent de [Poly Haven](https://polyhaven.com/license) sous licence CC0. Les nouveaux modèles sont le [fauteuil](https://polyhaven.com/a/mid_century_lounge_chair), la [table d’appoint](https://polyhaven.com/a/side_table_01), les [suspensions](https://polyhaven.com/a/modern_ceiling_lamp_01), le [canapé](https://polyhaven.com/a/sofa_03) et la [plante en pot](https://polyhaven.com/a/potted_plant_02). Les textures ont été compressées et le gravier de la plante a été remplacé par une surface simple. Le moteur [Three.js](https://threejs.org/) est distribué sous [licence MIT](./THREE-LICENSE.txt).

## Du jardin au penthouse

Pour voir l’entrée paysagère, ouvrez **Explorer les jardins** puis **Parvis**. Le chemin contourne l’îlot de l’olivier. On peut marcher sur le gazon, revenir vers le hall et changer la lumière à tout moment. Au crépuscule, les lanternes, les fenêtres et le tronc de l’olivier reçoivent une lumière chaude.

Choisissez « Explorer les jardins », puis « Hall » et « Ascenseurs ». Les deux cabines desservent le rez-de-jardin et les quatorze étages. Sur le palier, cliquez sur la porte ou sur « Entrer dans le logement ». Le bouton « Palier » permet de repartir depuis un appartement. Vous pouvez aussi rejoindre les portes à pied. Les commandes de l’ascenseur sont accessibles en cliquant sur une cabine.

La galerie ouest du hall mène aux deux cabines. Leur gaine est visible sur le côté de la tour. Le hall et le palier partagent les coordonnées de `lift-layout.js`. Le palier reste une scène 3D distincte, raccordée aux cabines portes fermées. À l’ouverture de la porte, deux caméras alignées montrent le salon à travers le seuil. Quand la cabine s’immobilise portes fermées, le moteur prépare la carte d’ombres de l’étage choisi à partir d’une vue hors écran de 16 × 10 pixels. La résolution de la visite reste inchangée. Dans le salon, approchez-vous de la porte derrière le canapé pour revenir au palier. Ces ajouts sont modélisés dans Three.js. Le fichier Blender d’origine reste inchangé.

Testez les deux cabines, le retour au jardin et les accès directs en lançant `node architecture/circulation.cjs` après l’export hors ligne ou en ajoutant l’adresse du serveur local en argument.

Pour suivre les transitions en mouvement, utilisez `node architecture/transitions.cjs`. Le test relève la cadence et vérifie que le canevas reste opaque. `node architecture/flights.mjs` vérifie les trajectoires aller-retour indépendamment du navigateur.

## Jardins et éclairage

Le calcul Cycles `--accent` éclaire indirectement les plafonds et les boiseries. La passe Cycles `--contact` échantillonne l’occlusion à 31 cm avec 48 rayons par texel. La composition la combine avec les ombres existantes sur les cartes de jour et de nuit de l’appartement type, sans passe supplémentaire à chaque image. Les fibres du canapé modulent la normale et la rugosité au fil des plis. Les veines et l’angle du regard modulent le reflet précalculé du marbre. Le fichier Blender source et les bandes de mobilier particulières aux duplex et au penthouse restent indépendants de cette passe.

`microfinish.js` crée trois petites textures de relief répétables pour le bois, la pierre et le lin. Leur intensité diminue avec la distance. La variation des massifs et la forme des arbres dépendent de leur position pour conserver les mêmes silhouettes après rechargement.

Chaque espèce est répartie par niveau de détail selon la distance à la caméra. Les instances hors champ sont écartées individuellement et seuls les groupes modifiés sont renvoyés au GPU. Le bassin dispose de sa propre sélection de plantes pour les reflets. Les feuilles réagissent au vent et leur éclairage varie selon la hauteur au-dessus du sol. Depuis le jardin, la caméra limite les étages affichés en tenant compte des ombres et des reflets.

Les ascenseurs partagent la carte de lumière `assets/liftbounce.webp`. La commande `blender -b --factory-startup -P architecture/cabin.py` calcule les six faces de la cabine avec Cycles. Après une modification des dimensions, adapter aussi les coordonnées locales de `cabinFinish` dans `circulation.js`. La même géométrie se déplace entre le hall et les paliers.

Les vitres extérieures combinent le ciel HDR et une capture cubique du domaine, corrigée en fonction de la position et de l’angle de chaque vitre. La capture est faite au démarrage. Les vitres visibles depuis les appartements conservent leur réflexion planaire.

Les bassins et les portes métalliques partagent une capture planaire de 448 × 288 pixels, recalculée selon la position du visiteur. Elle reste fixe lorsque seule la direction du regard change. Les faisceaux sous les luminaires du hall, des cabines, des paliers et des pergolas utilisent huit échantillons dans un volume local. `optics.js` extrait les hautes lumières à un cinquième de la résolution sur chaque axe, puis combine le halo, la correction des couleurs et le vignettage.

## Déplacements et détails de rendu

Un clic sur un étage lance la visite depuis l’angle actuel. À l’arrière, visez la fenêtre de la pièce souhaitée ou utilisez les trois accès directs du sélecteur. Les boutons + et − permettent de changer la sélection sans entrer. Sur mobile, maintenez la flèche pour avancer ou glissez depuis son centre pour vous déplacer dans une autre direction. Un clic près du bord d’un meuble cherche un point libre en revenant vers la caméra sur 1,30 m au maximum. Les murs, les meubles et les jardinières conservent leurs collisions. Dans les duplex, vous pouvez sélectionner les marches depuis la zone de l’escalier ou utiliser la commande de changement de niveau.

Après le calcul des UV d’éclairage, `geometry.js` regroupe les sommets aux attributs identiques. Une fois dans le logement, le moteur écarte les meubles entièrement cachés par les cloisons. La façade utilise des plages de triangles par étage quand les dalles masquent les autres niveaux. Le rendu WebGL désactive le multisampling pour réduire le coût à chaque image, au prix de contours plus crénelés sur les détails fins. Les bacs, les feuilles retombantes et le plaid sont modélisés dans le navigateur. Les cartes Cycles restent celles du bâti et du mobilier principal.

## Tour de la résidence et crépuscule

Faites glisser la vue extérieure pour tourner autour de la tour et changer de hauteur. La molette rapproche ou éloigne la caméra. Les flèches gauche et droite changent l’angle de 22,5°. Le bouton Vue 360° lance ou suspend la rotation automatique. La trajectoire vers un logement part du point de vue actuel. Depuis un pignon opaque, la caméra contourne l’angle pour passer par une baie vitrée.

Le mode Crépuscule utilise le calcul diffus de jour avec une correction chaude, un soleil rasant et des ombres directionnelles. Les vitrages des appartements utilisent une caméra de réflexion décentrée lorsque la baie est visible depuis la pièce. La capture de 960 × 192 pixels est réutilisée tant que la position de l’observateur et l’ambiance restent stables. Pendant la marche, le reflet est reprojeté à partir de la dernière position de capture. Les vues rasantes passent progressivement aux captures précalculées. Les vitres s’effacent à proximité immédiate de la caméra sans modifier la netteté du reste de la scène. Les voilages et les rideaux se déforment sous le vent, sauf si la réduction des animations est activée.

Les modèles [Dining Chair 02](https://polyhaven.com/a/dining_chair_02) et [Gallinera Chair](https://polyhaven.com/a/gallinera_chair) de Poly Haven sont utilisés sous licence CC0. Les chaises sont instanciées par pièce et utilisent des ombres de contact. Elles restent séparées des cartes de lumière des meubles fixes.

Pour tester la rotation puis la visite au crépuscule, lancez `node architecture/benchmark.cjs --orbit --walk --sunset --suites --floor=14`.

## Matériaux et vent

Les textures de couleur, de normales et de rugosité du [marbre](https://polyhaven.com/a/marble_01) et du [placage de noyer américain](https://polyhaven.com/a/american_walnut_veneer) proviennent de Poly Haven sous licence CC0. Les trois cartes de chaque matériau sont compressées en WebP 2K. Les plans de travail et le sol du séjour partagent le marbre. Le parquet, les rangements et le mobilier utilisent le noyer.

Les arbres proches et la forêt utilisent un vent commun dans `wind.js`. Les branches fléchissent davantage en hauteur. Le feuillage frémit plus vite. Le mouvement s’arrête avec le réglage système de réduction des animations. Les ombres des arbres restent précalculées pour limiter le coût par image.

## Architecture Blender et éclairage

### Lumière naturelle et mobilier

Le fichier `assets/joinery.glb` contient les façades du meuble bas, les poignées, les céramiques tournées et les albums. Les formes simples conservent les emplacements de la carte de lumière. Après dépliage, `architecture/joinery.js` projette les détails sur les faces correspondantes. Pour mettre à jour le mobilier dans Blender, régénérez le GLB, puis le mobilier et enfin la scène avec la commande `assemble` ci-dessous.

La passe `--daylight` utilise `.tools/alps_field.hdr`, le panorama HDR de la visite. Le traitement réduit la contribution du disque solaire car le soleil du navigateur projette déjà les ombres directes. Six sources étendues reproduisent le ciel diffus aux baies et le rebond de la dalle ensoleillée. Cycles calcule 32 échantillons au maximum et jusqu’à cinq rebonds diffus. La composition dans `assets/indirect.webp` conserve la taille de 2 048 × 2 048 pixels et le nombre de textures chargées à chaque image. La carte de nuit reste indépendante.

Avec un GPU NVIDIA compatible, ajoutez `--gpu` après `--daylight` dans la commande Blender pour utiliser OptiX. Pour contrôler le résultat, comparez le salon en mode Jour au même étage, à la même position et à la même résolution. Vérifiez également le crépuscule et la nuit.

Le [fichier Blender](architecture/ClickHouse.blend) inclut la tour, le hall, les jardins, le mobilier et huit caméras, dont **Parvis** à hauteur de marche et **Jardin haut** en surplomb. Ouvrez la scène **Résidence** pour le rendu Cycles. La scène **Étage type • édition** donne accès aux objets de l’appartement à l’échelle métrique. La tour utilise des collections liées. Seul le dixième étage affiche son mobilier dans la vue de travail pour alléger la scène.

Le site charge les éléments Blender dans `assets/architecture.glb`, `assets/facade.glb` et `assets/portico.glb`. Il conserve le changement d’étage, les baies animées, les meubles et les jardins interactifs dans Three.js. Pour le web, Cycles calcule une carte de lumière diffuse sur les triangles de la visite. Embree complète cette carte avec deux rebonds diffus, les sources d’appoint et les ombres de contact. Le navigateur réutilise la texture composée et cinq captures de réflexion par ambiance. Le soleil reste dynamique. La taille du rendu est déterminée au redimensionnement de la fenêtre, avec un plafond de 1,6 pixel physique par pixel CSS et de 1 900 pixels de large. Il n’est pas nécessaire d’installer Blender pour visiter le site.

### Régénérer le modèle et les textures

La géométrie paramétrique est définie dans `architecture/residence.py`. Une modification manuelle du fichier Blender n’est pas répercutée automatiquement dans le navigateur. Les commandes suivantes reconstruisent les fichiers générés, y compris le fichier Blender. Conservez séparément vos modifications manuelles avant de les lancer.

Depuis la racine, avec Blender 4.5, Chrome et les dépendances du projet installées, préparez les outils de calcul.

```sh
npm install --prefix .tools playwright@1.66.1 sharp@0.35.6
python -m pip install --target .tools/bake numpy scipy embreex
```

Lancez ensuite ces étapes dans l’ordre. La première exporte les murs et leurs limites de déplacement à partir des mêmes dimensions.

```sh
blender -b --factory-startup --python-exit-code 1 -P balcony.py -- --balcony-only
blender -b --factory-startup --python-exit-code 1 -P architecture/joinery.py
blender -b --factory-startup --python-exit-code 1 --python architecture/residence.py
node architecture/export.cjs
python architecture/bake.py
node architecture/furniture.cjs
node architecture/scans.cjs
blender -b --factory-startup --python-exit-code 1 -P architecture/olea.py
node architecture/furniture.cjs --garden
blender -b --factory-startup --python-exit-code 1 --python architecture/residence.py -- assemble
blender -b architecture/ClickHouse.blend --python-exit-code 1 -P architecture/groundshade.py
blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py
blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py -- --accent
blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py -- --contact
blender -b architecture/ClickHouse.blend --python-exit-code 1 -P architecture/cycles.py -- --daylight
python architecture/compose.py --accent --contact --daylight
node architecture/lightmap.cjs
blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py -- --night
python architecture/compose.py --night --accent --contact
node architecture/lightmap.cjs --night
node architecture/export.cjs --plans
for floor in 10 11 12 13 14; do
  blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py -- --floor "$floor"
  blender -b architecture/ClickHouse.blend --python-exit-code 1 --python architecture/cycles.py -- --floor "$floor" --night
done
python architecture/packplans.py
node architecture/lightmap.cjs --plans
node architecture/probes.cjs
node architecture/probes.cjs --night
npm run offline
npm run build
```

Pour les duplex et le penthouse, Blender calcule le mobilier propre à chaque niveau avec une enveloppe simplifiée des murs et des dalles. Le modèle des escaliers est rattaché au niveau inférieur. Les bandes de chaque niveau sont regroupées dans `suitesday.webp` et `suitesnight.webp`. Les surfaces fixes conservent les cartes de l’étage type. Les cartes de réflexion restent communes. Pour mesurer les deux pièces spécifiques, le salon, la terrasse et le jardin, utilisez `node architecture/benchmark.cjs --walk --suites --floor=14`.

Testez le parcours des quatorze étages et les quatre changements de niveau avec `node architecture/visit-plans.cjs` après l’export hors connexion. Le test de performance utilise le 6e étage par défaut et accepte par exemple `--floor=14`. Utilisez `--night` pour la nuit, et `--living` pour limiter le parcours à la terrasse et au salon.

Pour comparer la terrasse, l’allée, la pergola et le bassin, lancez `node architecture/benchmark.cjs --gpu --walk --landscape --floor=6 ClickHouse.html`. L’option `--gpu` compte les appels WebGL et les triangles soumis par image, y compris les passes de réflexion. La cadence mesure les intervalles entre images du navigateur. Ces compteurs ne mesurent pas directement le temps d’exécution du GPU.

Les vols, la marche, la rotation de la tour et les transitions lumineuses gardent la résolution initiale. Au palier, le rendu du salon est limité à l’ouverture de la porte et le battant reste visible jusqu’à son dépassement. Les cartes de lumière et les textures des pièces sont transférées progressivement au GPU. Le test `node architecture/transitions.cjs` contrôle la taille du rendu pendant les trajets et indique les temps de trame au 95e centile ainsi que le maximum. Son option `--desktop` répète le parcours en 1 440 × 810 pixels. Les scripts `transitions.cjs`, `orbit.cjs`, `outlook.cjs` et `benchmark.cjs` acceptent aussi `--high-performance` pour reproduire le choix graphique du lanceur Windows. Pour contrôler la vue du treizième étage et le chargement, lancer `node architecture/outlook.cjs http://127.0.0.1:3014/`. L’option `--cover` régénère l’aperçu de démarrage à partir de la scène 3D. Relancer ensuite les compilations Next.js et hors ligne.

### Vérifier la première entrée à 1 440 × 810

Le duplex initial utilise une découpe pour sa trémie. Le penthouse et les appartements familiaux utilisent des dalles pleines. Le moteur prépare au démarrage les programmes WebGL des deux variantes, ainsi que les finitions communes présentes au 7e étage. Cette préparation ajoute du travail au chargement pour éviter de le faire au moment où la porte s’ouvre.

Avec le serveur local sur le port 3014, chaque commande lance une nouvelle session Chrome. Le test échoue si WebGL doit lier un nouveau programme pendant le passage du palier au salon ou si le rendu change de résolution. L’option `--entry-only` saute le trajet de l’ascenseur et garde l’entrée animée.

```sh
node architecture/transitions.cjs --desktop --high-performance --floor=14 http://127.0.0.1:3014/
node architecture/transitions.cjs --desktop --high-performance --entry-only --floor=6 http://127.0.0.1:3014/
node architecture/benchmark.cjs --desktop --high-performance --gpu --walk --all --floor=6 http://127.0.0.1:3014/
node architecture/outlook.cjs --high-performance --forest http://127.0.0.1:3014/
node architecture/court.cjs --high-performance --walk http://127.0.0.1:3014/
```

Comparer le temps maximal du premier passage à celui du deuxième. À 60 images par seconde, une image dure environ 16,7 ms. Les résultats dépendent aussi du GPU indiqué par Chrome, de la fréquence de l’écran et du mode d’alimentation.

Le test du parvis vérifie le trajet depuis les jardins, le retour par le hall et les rotations de la caméra sous trois éclairages. L’option `--forest` mesure un balayage de la lisière depuis la terrasse du 13ᵉ étage en journée, au crépuscule et de nuit. Elle contrôle les deux dimensions du rendu à chaque image et enregistre les trois vues dans `.tools`.

Pour mesurer un tour complet, lancer `node architecture/orbit.cjs http://127.0.0.1:3014/`. Ce test vérifie la largeur du canevas à chaque image, la visibilité des commandes sur mobile et la fréquence moyenne sur une rotation. Pour vérifier les neuf étapes d’un trajet vers le penthouse, lancer `node architecture/cabin.cjs http://127.0.0.1:3014/`.

Pour mesurer la rotation dans le salon et les jardins, exécutez `node architecture/benchmark.cjs ClickHouse.html`. Ce test Chrome chronomètre 120 intervalles après 15 images de chauffe, à 960 × 600 pixels sans résolution adaptative. Vous pouvez passer plusieurs fichiers HTML en arguments pour comparer les versions sur la même machine. Ajoutez `--walk` pour mesurer la marche à résolution fixe. L’option `--all` inclut les neuf destinations. Le rapport indique la largeur finale du rendu et le 90e centile des intervalles entre images. Une commande de test sur le serveur local est `node architecture/benchmark.cjs --walk --all http://127.0.0.1:3014/`.
