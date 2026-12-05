# GEST-TICKET

Application web de gestion des tickets Wi-Fi physiques pour Soritech Innov Business (SIB).

## Objectif
Reconstruction complète sur une base neuve. Le système gère le cycle commercial et logistique des tickets physiques préimprimés. **L'application ne génère pas les identifiants Wi-Fi** : elle suit les lots, les stocks, les transferts, les ventes, les reversements et les commissions.

## Architecture cible
- Frontend : React + TypeScript + Vite
- API : fonctions serveur Vercel (Node.js)
- Base de données : Neon PostgreSQL
- Authentification : Neon Auth, avec vérification serveur des sessions/JWT
- Source de vérité : PostgreSQL uniquement ; aucun mode hors ligne ni stockage métier dans localStorage.

## Modules
1. Tableau de bord et rapports
2. Utilisateurs, rôles et permissions
3. Fournisseurs et réceptionnaires
4. Vendeurs
5. Références et forfaits de tickets
6. Réceptions et stock initial
7. Affectations et transferts de stock
8. Ventes et déclarations
9. Reversements et paiements
10. Commissions et règlements
11. Retours, pertes et corrections auditées
12. Historique et exports

## Règles métier essentielles
- Circuit : fournisseur → réceptionnaire → vendeur.
- Les transferts et mouvements de stock doivent être traçables.
- Commission vendeur : ventes validées × taux vendeur applicable.
- Commission réceptionnaire : chiffre d’affaires mensuel validé des vendeurs affectés × taux global du réceptionnaire. Le taux est figé sur chaque vente et les périodes couvrent le mois civil.
- Les commissions du réceptionnaire sont réglées séparément par le fournisseur ; les paiements partiels sont imputés au prorata.
- Les taux sont historisés par période d'effet ; les opérations passées conservent leur taux.
- Une opération validée ne se supprime pas : toute correction doit être compensée et auditée.
- Les stocks, ventes, trésorerie et commissions sont des notions distinctes.

## Sécurité et intégrité
- Contrôle d'accès côté API, jamais uniquement dans l'interface.
- Isolation des données selon le rôle et le périmètre affecté.
- Transactions SQL pour les opérations multi-écritures.
- Contraintes et index PostgreSQL pour prévenir les doublons et incohérences.
- Journal d'audit des opérations sensibles.
- Secrets uniquement dans les variables d'environnement du serveur.

## Variables d’environnement

Configurer côté Vercel (et dans `.env.local` en développement) :

- `DATABASE_URL` : chaîne de connexion PostgreSQL Neon pour `neondb` sur la branche `main`.
- `NEON_AUTH_BASE_URL` : URL Neon Auth de la branche, terminée par `/neondb/auth`.
- `VITE_NEON_AUTH_BASE_URL` : même URL, exposée au client uniquement pour les appels publics de connexion/inscription (ne jamais y placer de secret).

Les routes API valident le cookie de session via Neon Auth avant toute lecture SQL. Les requêtes métier passent par le serveur ; aucune donnée métier n’est stockée dans `localStorage`.

## Démarrage local
Les instructions détaillées seront complétées avec les variables d'environnement et la migration Neon après validation des endpoints Neon Auth du projet.

```bash
npm install
npm run dev
```

## Déploiement
Cible : Vercel. Exécuter les migrations SQL sur une base Neon de test avant toute application en production.


## Intégration en cours

Le tableau de bord interroge `/api/dashboard` avec une session Neon Auth active. Les routes de gestion (CRUD, transactions de stock, ventes, reversements et règlements de commissions) restent à finaliser avant mise en production. Le schéma opérationnel est conservé dans Neon ; toute évolution doit être ajoutée sous forme de migration SQL versionnée.
