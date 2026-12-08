# Commerce Suivi — Pilotage financier

Application web de pilotage financier pour un commerce général, avec une interface pensée en priorité pour ordinateur. Le projet est un MVP : il suit les recettes, les dépenses, la trésorerie estimée et le résultat attribué aux différents secteurs d’activité.

## Fonctionnalités actuelles

- **Vue financière** : trésorerie estimée, recettes, dépenses, résultat du mois et évolution sur six mois.
- **Transactions** : ajout et suppression d’opérations, classement en recettes/dépenses, catégorie, secteur, date et source.
- **Graphiques financiers** : évolution mensuelle, entrées d’argent par jour sur sept jours et recettes par secteur.
- **Rentabilité des secteurs** : comparaison des recettes et dépenses rattachées à chaque domaine afin d’identifier les secteurs qui performent dans les données enregistrées.
- **Agent financier** : résumé et réponses locales à des questions courantes à partir des transactions. Il s’agit d’un assistant à règles, pas d’un modèle d’IA distant.
- **Connexion en direct** : API webhook entrante, détection des doublons avec `externalId` et diffusion des nouvelles opérations au navigateur par Server-Sent Events (SSE).
- **Solde de départ** : paramétrage du solde initial utilisé pour estimer la trésorerie.
- **Notes** : carnet personnel avec création, modification et suppression de notes, enregistré dans le navigateur de l’appareil.
- **Export CSV** : export de l’historique des opérations.

## Démarrer sur ordinateur

Prérequis : Node.js 18 ou plus récent.

```bash
npm start
```

Ouvrez ensuite [http://localhost:3000](http://localhost:3000).

Au premier lancement, le serveur crée automatiquement `data/finance.json` avec des transactions fictives. Ce fichier est ignoré par Git afin de ne pas publier les données financières locales.

## Connexion d’un site ou d’un service externe

Le serveur expose un récepteur générique :

```
POST /api/webhook/financial
```

Pour l’activer :

1. Copiez `.env.example` vers un fichier local nommé `.env`.
2. Remplacez la valeur de `COMMERCE_WEBHOOK_SECRET` par une clé secrète longue et aléatoire.
3. Redémarrez le serveur.
4. Dans le tableau de bord, ouvrez **Connexion en direct** et copiez l’URL affichée.
5. Dans le service source, configurez l’envoi d’un évènement après confirmation d’un paiement ou enregistrement d’une dépense. Utilisez l’en-tête HTTP `Authorization: Bearer VOTRE_SECRET`.

Exemple de corps JSON accepté :

```json
{
  "externalId": "commande-2026-001",
  "type": "income",
  "amount": 129.90,
  "description": "Commande #1001 payée",
  "domain": "Accessoires",
  "category": "Ventes web",
  "occurredAt": "2026-12-08T10:30:00.000Z",
  "source": "Mon site e-commerce"
}
```

Les champs obligatoires sont `type`, `amount` et `description`. `type` accepte `income` ou `expense`. Le montant est exprimé en euros et doit être positif. `domain` sert à classer l’opération dans un secteur ; `category` sert à la catégoriser ; `externalId` empêche d’ajouter deux fois le même évènement lorsque le site source le renvoie.

Le récepteur accepte aussi un tableau d’opérations ou un objet contenant un tableau `transactions`. Après réception, le serveur diffuse l’évènement aux tableaux de bord ouverts : la page se met à jour sans rechargement.

### API disponible

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | État du serveur et statut de configuration du webhook |
| GET | `/api/transactions` | Liste des opérations et solde de départ |
| POST | `/api/transactions` | Ajouter une opération depuis l’application |
| DELETE | `/api/transactions/:id` | Supprimer une opération |
| POST | `/api/settings` | Mettre à jour le solde de départ |
| GET | `/api/events` | Flux temps réel SSE |
| POST | `/api/webhook/financial` | Recevoir des opérations externes (secret obligatoire) |

## Intégration réelle : ce qui reste à choisir

Le récepteur est générique, mais **aucun site externe n’est encore connecté**. Pour terminer le branchement, il faudra connaître le service utilisé : par exemple une boutique WooCommerce ou Shopify, une solution de caisse, un outil de facturation ou un prestataire de paiement. Chaque plateforme a ses propres évènements, formats, règles d’accès et conditions tarifaires ; un petit adaptateur peut être nécessaire pour convertir ses données vers le format ci-dessus.

Ne transmettez jamais de mot de passe bancaire ou de données de carte. Il faut privilégier les API officielles et les webhooks du fournisseur, avec des autorisations limitées et révocables.

## Limites et sécurité

- Les données de démonstration sont fictives et doivent être remplacées par les opérations réelles.
- La trésorerie est une estimation : solde de départ + recettes enregistrées − dépenses enregistrées. Les opérations manquantes, frais non classés, remboursements et délais de règlement peuvent fausser le résultat.
- La rentabilité par secteur est calculée uniquement sur les montants que vous associez à ce secteur. Elle ne constitue pas une étude de marché ni une prévision de rentabilité.
- L’agent intégré applique des règles locales ; aucune IA distante n’est encore connectée.
- Le MVP n’intègre pas encore de compte utilisateur ni de gestion des rôles. **Ne l’exposez pas sur Internet en l’état et ne l’utilisez pas pour stocker des identifiants bancaires.** Avant un déploiement public, il faut ajouter une authentification, des permissions, HTTPS, une validation/signature propre au fournisseur, une journalisation sécurisée et des sauvegardes.
- Les notes restent dans le stockage local du navigateur : elles ne sont pas synchronisées entre appareils et sont supprimées si les données du navigateur sont effacées.
- Le fichier `.env` et `data/finance.json` sont exclus du dépôt. Ne publiez jamais votre secret ni vos transactions réelles.

## Inspirations fonctionnelles

Cette version reprend des idées d’organisation et de gestion commerciale des projets suivants, sans copier leurs fichiers sources :

- [MesStocks — Garcia-Christophe](https://github.com/Garcia-Christophe/MesStocks)
- [GestionDeVente — Younessboumlik](https://github.com/Younessboumlik/GestionDeVente)
- [application-gestion-commerciale-electron — techiediaries](https://github.com/techiediaries/application-gestion-commerciale-electron)
- [Gestion-Commerciale-avec-Spring.Boot — abdev2019](https://github.com/abdev2019/Gestion-Commerciale-avec-Spring.Boot)

## Prochaines étapes recommandées

1. Choisir la plateforme source à connecter et implémenter son adaptateur officiel.
2. Ajouter l’authentification et les rôles utilisateur avant tout hébergement public.
3. Ajouter la gestion des remboursements, rapprochement et rapprochement bancaire via un fournisseur agréé si nécessaire.
4. Ajouter des rapports par période, exports comptables et sauvegardes.

## Licence

À définir avant redistribution. Vérifiez les licences des projets d’inspiration avant toute réutilisation de leur code.
