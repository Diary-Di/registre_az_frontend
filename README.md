# Registre AZ — Frontend

Interface web de Registre AZ, développée avec **React 18**, **TypeScript**, **Vite** et **Tailwind CSS**. Elle permet aux utilisateurs autorisés de consulter les dossiers, soumettre des renseignements et suivre leur traitement par l’intermédiaire de l’API Django REST Framework.

## Prérequis

- Node.js et npm
- L’API backend accessible à `http://localhost:8000`

## Installation et lancement

Dans le répertoire `frontend` :

```bash
npm install
npm run dev
```

Le serveur Vite démarre en mode développement. Configurez son proxy pour que les requêtes vers `/api` soient transmises à `http://localhost:8000`.

## Fonctionnalités prises en charge

- Authentification et récupération du profil utilisateur
- Consultation des dossiers affectés, compartiments et unités
- Soumission de renseignements avec une pièce jointe
- Consultation et validation des renseignements
- Recherche plein texte et téléchargement de pièces

## Contrat API

Les routes attendues par le frontend sont décrites ci-dessous. Vérifiez les formats et la disponibilité des endpoints avec l’équipe backend.

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login/` | Authentification. Corps : `{ "identifiant": "…", "password": "…" }`. Réponse : `{ "access": "…", "user": { "id": 1, "identifiant": "…", "roles": [], "niveau_max": "…" } }`. |
| `GET` | `/api/auth/me/` | Récupère l’utilisateur authentifié. |
| `GET`, `POST` | `/api/dossiers/` | Consulte ou crée un dossier. Le `GET` retourne uniquement les dossiers affectés à l’utilisateur. |
| `GET` | `/api/compartiments/` | Liste les compartiments. |
| `GET` | `/api/unites/` | Liste les unités. |
| `POST` | `/api/renseignements/` | Crée un renseignement en `multipart/form-data`. Le fichier est envoyé dans le champ `piece`. |
| `GET` | `/api/renseignements/?statut=Soumis` | Liste les renseignements soumis. |
| `GET` | `/api/renseignements/:id/` | Récupère le détail d’un renseignement. |
| `POST` | `/api/renseignements/:id/valider/` | Valide un renseignement. Corps : `{ "decision": "accepte", "commentaire": "…" }`. Décisions possibles : `accepte`, `correction`, `rejet`. |
| `GET` | `/api/recherche/?q=…` | Recherche plein texte PostgreSQL ; les résultats sont déjà filtrés par l’API. |
| `GET` | `/api/pieces/:id/telecharger/` | Télécharge une pièce (réponse binaire/blob). |

## Rôles et autorisations

Les rôles utilisés sont `reviseur`, `chef_cellule` et `directeur`. L’API est l’unique autorité en matière d’accès : le frontend ne remplace pas ses contrôles. Un réviseur ne peut pas valider son propre renseignement. En cas de réponse `403`, afficher le message neutre **« Accès refusé »**.
