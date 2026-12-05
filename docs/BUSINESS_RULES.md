# Règles métier — GEST-TICKET

## 1. Nature des tickets
Les tickets sont des coupons Wi-Fi physiques préimprimés. GEST-TICKET ne crée, ne modifie et ne distribue aucun identifiant ou mot de passe Wi-Fi. L'application suit uniquement les stocks et les opérations commerciales.

## 2. Circuit logistique
Fournisseur → Réceptionnaire → Vendeur.

Chaque mouvement référence un lot, une quantité, un acteur source, un acteur destinataire, un auteur, une date et une pièce justificative éventuelle.

Les transferts entre réceptionnaires et vendeurs doivent être pris en charge sans contourner le journal de stock. Un transfert n'affecte les soldes qu'après validation.

## 3. Ventes
Une vente comporte un vendeur, un lot, une quantité, un prix unitaire, une date et un statut. Seules les ventes validées sont prises en compte dans les rapports et calculs de commissions.

Le montant brut est calculé par quantité × prix unitaire. Les corrections sont historisées.

## 4. Reversements
Le vendeur reverse au réceptionnaire. Le réceptionnaire reverse ensuite au fournisseur. Ces deux flux sont distincts et doivent avoir leurs propres références, moyens de paiement, validations et justificatifs.

Un paiement partiel reste un paiement partiel ; il ne doit pas être assimilé à un règlement complet.

## 5. Commissions
- Vendeur : montant des ventes validées × taux vendeur applicable à la date de vente.
- Réceptionnaire : montant des reversements vendeurs validés × taux réceptionnaire applicable à la date du reversement.
- Le règlement de la commission du réceptionnaire est dû séparément par le fournisseur.
- Les taux sont historisés par période d'effet. Une modification de taux ne recalcule pas rétroactivement les opérations validées.
- Les règlements partiels diminuent le solde dû sans le rendre négatif.

## 6. Séparation des soldes
Ne jamais confondre :
- quantité physique en stock ;
- valeur commerciale des ventes ;
- argent effectivement encaissé ;
- reversements reçus et transmis ;
- commissions calculées et commissions payées.

## 7. Permissions
- Super administrateur : configuration et supervision globale.
- Administrateur : gestion opérationnelle autorisée.
- Fournisseur : consultation de ses lots, transferts entrants/sortants, reversements reçus et commissions à payer.
- Réceptionnaire : données de son périmètre, vendeurs affectés, stocks, reversements et commissions.
- Vendeur : uniquement son stock, ses ventes, ses reversements et ses commissions.
- Comptable : lecture financière et rapprochements selon autorisation.
- Lecteur : consultation seule.

Toutes les autorisations sont appliquées côté serveur. Le masquage d'un menu ne constitue jamais un contrôle de sécurité.

## 8. Audit
Les opérations validées ne sont pas supprimées. Les annulations, corrections, ajustements de stock et changements de taux produisent une trace d'audit avec auteur, date, ancienne valeur et nouvelle valeur.
