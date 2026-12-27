# Soléna Résidences

La V3 utilise Next.js, React et TypeScript. Three.js affiche la résidence en temps réel et GSAP synchronise la caméra avec les baies coulissantes. Choisissez parmi 14 étages pour visiter l’appartement témoin ou explorez les jardins, le bassin et la pergola.

## Essayer la visite

Téléchargez [Solena.html](./Solena.html) avec le bouton **Download raw file** de GitHub puis ouvrez ce fichier dans Chrome ou Edge avec WebGL 2 activé. Les modèles, textures et scripts y sont intégrés pour une utilisation hors connexion.

Faites glisser la souris pour regarder autour de vous. Cliquez sur le sol pour avancer ou utilisez les flèches, ZQSD ou WASD. Sur mobile, maintenez la flèche à l’écran pour marcher.

## Développement

La V3 a été testée avec Node.js 24 et npm. Depuis la racine du dépôt, lancez ces commandes.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3014
```

Ouvrez [Soléna en local](http://127.0.0.1:3014/). Si le port est occupé par une autre instance, arrêtez-la ou choisissez un autre port.

| Commande | Rôle |
| --- | --- |
| `npm run typecheck` | Vérifier le code TypeScript |
| `npm run build` | Compiler le site Next.js |
| `npm run start -- --hostname 127.0.0.1 --port 3014` | Servir la compilation de production |
| `npm run offline` | Reconstruire Solena.html avec toutes ses ressources |

L’interface dans `app/Visit.tsx` est partagée entre Next.js et l’export hors connexion. Le moteur JavaScript dans `app.js` se charge dans le navigateur après le montage du composant. Le mobilier paramétrique dans `furniture.ts` utilise TypeScript.

Le démarrage en développement et la compilation copient les modèles et textures de `assets/` vers `public/assets/`. Si vous changez un fichier pendant le développement, exécutez `node sync-assets.cjs` puis rechargez la page. Les textures d’éclairage et de réflexion sont précalculées dans `assets/indirect.webp` et `assets/probes.webp`.

Pour régénérer le profil des balcons et les coussins du canapé, lancez `blender -b --factory-startup --python balcony.py` depuis la racine avec Blender 4.5. Une modification de la géométrie intérieure peut nécessiter de recalculer les textures d’éclairage avant de reconstruire le fichier autonome.

## Crédits

Certains modèles glTF et une partie des textures proviennent de [Poly Haven](https://polyhaven.com/license) sous licence CC0. Les nouveaux modèles sont le [fauteuil](https://polyhaven.com/a/mid_century_lounge_chair), la [table d’appoint](https://polyhaven.com/a/side_table_01), les [suspensions](https://polyhaven.com/a/modern_ceiling_lamp_01), le [canapé](https://polyhaven.com/a/sofa_03) et la [plante en pot](https://polyhaven.com/a/potted_plant_02). Les textures ont été compressées et le gravier de la plante a été remplacé par une surface simple. Le moteur [Three.js](https://threejs.org/) est distribué sous [licence MIT](./THREE-LICENSE.txt).
