# Registre AZ — Frontend (React 18 + TypeScript + Vite + Tailwind)
    npm install && npm run dev   # proxy /api -> http://localhost:8000 (Django DRF)

## Contrat API attendu (à aligner avec les étudiants 1 & 2)
- POST /api/auth/login/ {identifiant,password} -> {access, user:{id,identifiant,roles[],niveau_max}} ; GET /api/auth/me/
- GET|POST /api/dossiers/ (GET = uniquement les dossiers affectés) ; GET /api/compartiments/ ; GET /api/unites/
- POST /api/renseignements/ (multipart, champ fichier `piece`) ; GET /api/renseignements/?statut=Soumis ; GET /api/renseignements/:id/
- POST /api/renseignements/:id/valider/ {decision: accepte|correction|rejet, commentaire} (403 si réviseur = auteur)
- GET /api/recherche/?q= (PostgreSQL FTS, résultats déjà filtrés) ; GET /api/pieces/:id/telecharger/ (blob)
Rôles utilisés : reviseur, chef_cellule, directeur. L'API est la seule autorité d'accès ; 403 = « Accès refusé » neutre.
