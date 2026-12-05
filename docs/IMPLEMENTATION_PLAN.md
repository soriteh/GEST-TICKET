# Plan de reconstruction

## Phase 1 — Socle
- [x] Dépôt neuf et structure React/TypeScript/Vite
- [x] Première interface responsive et navigation des modules
- [x] Première version du schéma PostgreSQL
- [x] Documentation des règles métier et variables d'environnement
- [ ] Configurer Neon Auth et la vérification des JWT côté serveur
- [ ] Ajouter les migrations de sécurité, contraintes métier et fonctions transactionnelles
- [ ] CI build + contrôle TypeScript

## Phase 2 — Référentiels et accès
- [ ] Connexion, déconnexion, session et expiration
- [ ] Utilisateurs, rôles, permissions et périmètres d'acteurs
- [ ] Fournisseurs, réceptionnaires, vendeurs
- [ ] Forfaits, lots et tarifs

## Phase 3 — Exploitation
- [ ] Réceptions de lots
- [ ] Transferts fournisseur → réceptionnaire → vendeur
- [ ] Calcul du stock disponible et prévention des stocks négatifs
- [ ] Ventes et validation
- [ ] Retours, pertes et ajustements audités

## Phase 4 — Finances
- [ ] Reversements vendeurs → réceptionnaires
- [ ] Reversements réceptionnaires → fournisseurs
- [ ] Historique des taux de commissions
- [ ] Calcul et règlement des commissions
- [ ] Rapprochements et écarts

## Phase 5 — Pilotage et livraison
- [ ] Dashboard alimenté par les données réelles
- [ ] Rapports par période, acteur et forfait
- [ ] Exports CSV et impressions PDF
- [ ] Tests unitaires, intégration et sécurité des rôles
- [ ] Déploiement Vercel preview puis production
- [ ] Exécution contrôlée des migrations Neon

Aucune donnée métier ne doit être stockée dans localStorage ou en cache local comme source de vérité. Toute lecture/écriture métier passe par l'API et PostgreSQL.
