# Commerce Suivi

Application web de gestion commerciale légère, en français, pensée pour suivre les produits, les niveaux de stock, les mouvements et les notes du quotidien.

## Fonctionnalités

- **Vue d'ensemble** : indicateurs du catalogue, quantité en stock, alertes et valeur estimée du stock.
- **Produits & stocks** : création et modification des références, catégories, prix, quantités et seuils d'alerte.
- **Recherche** : recherche par nom, référence ou catégorie.
- **Actions & mouvements** : entrées et sorties de stock avec historique ; une sortie supérieure au stock disponible est refusée.
- **Notes** : création, modification et suppression de rappels.
- **Assistant** : aide intégrée avec réponses locales pour expliquer les principales opérations.

## Démarrer

Aucune installation ni compilation n'est nécessaire : ouvrez simplement `index.html` dans un navigateur récent. Pour travailler en local avec un petit serveur HTTP :

```bash
python -m http.server 8000
```

Puis ouvrez http://localhost:8000.

## Données

Les données de démonstration et les modifications sont enregistrées dans le stockage local du navigateur (`localStorage`). Elles restent sur l'appareil et le navigateur utilisés. Il n'y a pas encore de compte utilisateur, de synchronisation cloud ni de sauvegarde serveur. Pensez à exporter/sauvegarder vos données avant de vider les données du navigateur.

## Inspirations et attribution

Cette première version reprend des idées fonctionnelles et d'ergonomie décrites dans les projets suivants, sans copier leurs fichiers sources :

- [MesStocks — Garcia-Christophe](https://github.com/Garcia-Christophe/MesStocks) : recherche, seuils d'alerte, historique des entrées/sorties, récapitulatif.
- [GestionDeVente — Younessboumlik](https://github.com/Younessboumlik/GestionDeVente) : gestion des produits, commandes/ventes et exports comme pistes d'évolution.
- [application-gestion-commerciale-electron — techiediaries](https://github.com/techiediaries/application-gestion-commerciale-electron) : périmètre de gestion commerciale (stock, factures, livraisons, achats et ventes).
- [Gestion-Commerciale-avec-Spring.Boot — abdev2019](https://github.com/abdev2019/Gestion-Commerciale-avec-Spring.Boot) : séparation des domaines clients, fournisseurs, produits, commandes et sécurité.

Les dépôts d'origine utilisent des technologies différentes (React Native/Firestore, JavaFX, Electron/AngularJS et Spring Boot/Thymeleaf). Cette version est un socle web autonome et léger ; elle ne prétend pas intégrer leurs bases de données ou leur code serveur.

## Prochaines étapes possibles

1. Base de données et authentification multi-utilisateur.
2. Gestion des clients, fournisseurs, ventes, achats, commandes et factures.
3. Exports CSV/PDF et sauvegardes.
4. Connexion à un service externe de commerce/comptabilité après choix du fournisseur et vérification de ses conditions tarifaires.
5. Tests automatisés et déploiement.

## Licence

À définir avant redistribution. Les projets d'inspiration ont leurs propres licences : vérifiez-les avant toute réutilisation de leur code.
