# LA VEILLÉE — Loup-Garou 3D

Un jeu de Loup-Garou 3D jouable en solo dans un navigateur. Les autres habitants sont pilotés par **La Veilleuse**, une IA de jeu locale créée pour cette expérience.

## Jouer

Aucune installation Node n'est nécessaire pour lancer la version du dépôt. Prérequis : Python 3 et une connexion Internet pour charger Three.js depuis jsDelivr.

1. Télécharge le dépôt et ouvre un terminal dans son dossier.
2. Lance `python -m http.server 4173` (ou double-clique sur `start.bat` sous Windows).
3. Ouvre http://localhost:4173.

Avec Node.js 18+, tu peux aussi lancer `npm install`, puis `npm run dev`.

## Fonctionnalités

- Village 3D procédural construit avec Three.js : place centrale, maisons, forêt, puits, lune, brume, particules, feu et éclairage jour/nuit.
- Caméra orbitale : glisser pour tourner, molette pour zoomer, cliquer sur un personnage pour le sélectionner.
- Parties de 8, 10 ou 12 habitants avec distribution secrète des rôles.
- Cycle de partie : nuit, pouvoirs, attaque des loups, aube, débat, vote, élimination, révélation du rôle et victoire.
- Rôles : loup-garou, voyante, sorcière, garde, chasseur et villageois.
- Pouvoirs interactifs : vision, protection, potions, choix de victime et vote.
- Personnages IA avec personnalités, souvenirs de partie, niveaux de difficulté, soupçons et décisions de vote.
- Interface responsive, chronologie du village, rôle privé et ambiance sonore optionnelle.

## La Veilleuse

La Veilleuse est une IA de jeu heuristique écrite spécialement pour le projet et exécutée dans le navigateur. Les habitants reçoivent des personnalités, mémorisent des événements, ajustent leurs soupçons et choisissent leurs actions selon leur rôle et la difficulté.

**Transparence :** elle n'appelle pas Claude, Grok ou ChatGPT et n'utilise aucun modèle distant. Aucune clé API n'est nécessaire. Sa mémoire est limitée à la partie en cours.

## Technique et limites

- Le dépôt contient la version statique compacte : `boot.js` décompresse les modules gzip de `public/` à l'ouverture.
- L'archive source complète fournie avec le projet contient les sources lisibles dans `src/`, la feuille de style, les tests unitaires et les scripts de lancement.
- Three.js et les polices sont chargés depuis des CDN : une connexion Internet est nécessaire.
- Le jeu est solo local ; il n'y a pas encore de multijoueur en ligne ni de sauvegarde entre sessions.
- Les personnages utilisent des modèles 3D procéduraux simples, sans motion-capture.

## Contrôles

Glisser dans la scène pour tourner la caméra, utiliser la molette pour zoomer et cliquer sur un habitant pour le sélectionner. Les actions disponibles s'affichent selon le rôle et la phase de la partie.
