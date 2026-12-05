# Registre AZ — frontend

Interface React 18 / TypeScript / Vite de l'API Django REST Framework.

## Développement

Prérequis : Node.js/npm et le backend accessible à `http://localhost:8000`.

```powershell
npm install
npm run dev
```

Le proxy Vite transmet les appels `/api` au backend local. Pour un autre environnement, configurez l'URL de l'API selon `src/api.ts` et autorisez l'origine frontend côté backend; les requêtes d'authentification doivent accepter les cookies credentials.

## Fonctionnalités

- Authentification avec access token conservé en mémoire, refresh cookie HttpOnly et prise en charge du TOTP.
- Consultation des dossiers accessibles, compartiments disponibles et membres actifs de l'unité.
- Demandes d'ouverture avec double contrôle indépendant, visa conformité et suivi des motifs de décision.
- Autorisations nominatives en trois temps (demande, approbation motivée, application technique), supervision Sécurité/Conformité et arbitrage de conservation.
- Consultation filtrée des journaux append-only et export JSON déclenché uniquement après consignation de la diffusion.
- Création et mise à jour des renseignements, avec citation de source, dépôt multi-pièces et vérification SHA-256.
- Consultation détaillée de l'historique des versions, file de revue avec aperçu et décisions distinctes d'acceptation, correction et rejet.
- Recherche et listes paginées; téléchargement des pièces avec conservation du nom de fichier d'origine.

L'API reste l'autorité pour l'authentification et toutes les décisions d'accès. Les dossiers de niveau 4 non explicitement autorisés restent bloqués côté serveur.

## Validation

```powershell
npm run build
```

Le projet n'a pas encore de suite de tests frontend automatisée; la compilation TypeScript et Vite est la validation disponible.
