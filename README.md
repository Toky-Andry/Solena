# Soléna Résidences

Visite immobilière en 3D réalisée avec Three.js. Choisissez parmi 14 étages pour visiter l’appartement témoin ou explorez les jardins, le bassin et la pergola.

## Essayer la visite

Téléchargez [Solena.html](./Solena.html) avec le bouton **Download raw file** de GitHub puis ouvrez ce fichier dans Chrome ou Edge avec WebGL 2 activé. Les modèles, textures et scripts y sont intégrés pour une utilisation hors connexion.

Faites glisser la souris pour regarder autour de vous. Cliquez sur le sol pour avancer ou utilisez les flèches, ZQSD ou WASD. Sur mobile, maintenez la flèche à l’écran pour marcher.

## Développement

Depuis la racine du dépôt, installez les dépendances avec `npm ci`. Lancez un serveur local avec `python -m http.server 5178 --bind 127.0.0.1` puis ouvrez [la version de développement](http://127.0.0.1:5178/).

Après une modification, exécutez `node build.cjs` pour régénérer le fichier autonome. Les textures d’éclairage et de réflexion sont précalculées dans `assets/indirect.webp` et `assets/probes.webp`.

La V2 utilise GSAP pour synchroniser la caméra et les baies coulissantes. Pour régénérer le profil des balcons et les coussins du canapé, lancez `blender -b --factory-startup --python balcony.py` depuis la racine avec Blender 4.5. Une modification de la géométrie intérieure peut nécessiter de recalculer les textures d’éclairage avant de reconstruire le fichier autonome.

## Crédits

Certains modèles glTF et une partie des textures proviennent de [Poly Haven](https://polyhaven.com/license) sous licence CC0. Les noms des fichiers GLB reprennent les identifiants des modèles. Le moteur [Three.js](https://threejs.org/) est distribué sous [licence MIT](./THREE-LICENSE.txt).
