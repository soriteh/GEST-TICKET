# Base de données Neon

## Pré-requis
1. Créer une branche Neon dédiée au développement.
2. Activer Neon Auth sur cette branche.
3. Créer une branche de préproduction séparée de la production.
4. Récupérer la chaîne de connexion PostgreSQL depuis Neon.

## Migration initiale
La migration `migrations/001_initial_schema.sql` crée le modèle métier de base : utilisateurs applicatifs, acteurs, lots, mouvements, transferts, ventes, reversements, commissions et audit.

L'exécuter d'abord sur une branche de développement, puis vérifier :
- absence d'erreur SQL ;
- vues `stock_balances` et `commission_payment_balances` ;
- cohérence des clés étrangères et contraintes ;
- résultats de tests de stock et de commissions.

Ne jamais exécuter une migration non testée directement sur la base de production.

## Principes d'intégrité
- Un mouvement de stock validé est immuable.
- Les transferts et ventes doivent être validés dans une transaction SQL.
- Les quantités disponibles sont calculées depuis le journal des mouvements.
- Une annulation est une opération compensatrice auditée, pas une suppression.
- Les montants sont stockés en GNF entiers (bigint).
- Les identifiants Neon Auth sont conservés comme texte dans `app_users.auth_subject`.

## Sécurité
La connexion PostgreSQL reste exclusivement côté serveur. Ne jamais exposer `DATABASE_URL` dans le bundle navigateur. L'API devra vérifier le JWT Neon Auth et recharger le rôle applicatif depuis `app_users` à chaque requête sensible.
