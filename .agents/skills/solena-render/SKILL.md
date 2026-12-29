---
name: solena-render
description: Améliorer ou diagnostiquer la visite immobilière 3D de ClickHouse, ses cartes Blender Cycles, les shaders Three.js, la végétation instanciée et la cadence de rendu. À utiliser pour les changements de scène ou de performance de ce dépôt.
---

# Rendu de ClickHouse

Travailler à la racine du dépôt. Vérifier le point de vue, l’étage, l’heure et la résolution avant de comparer deux rendus. Conserver la navigation 3D et les accès directs par les baies.

## Choisir le bon fichier

- Régler les teintes et les formes des arbres dans `trees.js`. Garder les transformations du tronc et du feuillage identiques. Pour les massifs, intervenir dans `garden.js`. Vérifier les limites de déplacement et les reflets du bassin.
- Régler la répartition par distance dans `plant-detail.js`. Les plantes partagent les buffers GPU par modèle. Vérifier les changements de détail en avançant et en reculant.
- Pour le grain et les pores, utiliser `microfinish.js` avec `library.js` et `lighting.js`. Les textures de couleur sont en sRGB. Les normales et cartes ARM restent linéaires. Conserver les UV des cartes de lumière sur le canal 1.
- Pour la lumière indirecte, suivre le bloc de commandes Blender du README. Après une modification de géométrie avant `unwrap`, régénérer les données de cuisson. Si seuls les luminaires d’accent changent et que les caches de la géométrie correspondante sont disponibles, exécuter `architecture/cycles.py` avec `-- --accent`, puis `compose.py` et `lightmap.cjs` pour le jour et la nuit. Ne pas cumuler deux fois le soleil dynamique.
- Régénérer `ClickHouse.html` avec `npm run offline`. Pour la version Next.js, lancer `npm run build` puis `npm run typecheck`. Les fichiers publics sont synchronisés pendant la compilation.

## Contrôler le résultat

Utiliser Chrome et les dépendances de test dans `.tools` décrites dans le README. À défaut de serveur, les tests navigateur utilisent le fichier hors ligne.

1. Lancer `node architecture/circulation.cjs` et examiner les captures `.tools/suiteavenue.jpg`, `suitepoolnight.jpg` et `suitehome.jpg`. Vérifier les couleurs, les ombres et les erreurs WebGL.
2. Exécuter `node architecture/benchmark.cjs --gpu --walk --all --floor=6` deux fois sur la même machine. Relever la largeur réelle du rendu, les intervalles au 90e centile et les moyennes. Distinguer les compteurs WebGL du temps GPU.
3. Pour un changement de lumière ou de visibilité, vérifier aussi les duplex et le penthouse avec `node architecture/visit-plans.cjs`. Pour la caméra, ajouter `node architecture/flights.mjs` et `node architecture/transitions.cjs`.
4. Rapporter les mesures, leurs conditions et les éventuelles baisses de résolution. Une cadence constatée sur un trajet ne garantit pas celle de toutes les machines.
