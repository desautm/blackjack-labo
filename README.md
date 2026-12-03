# Blackjack — Laboratoire de probabilités (0.1)
Node.js 20+; aucune dépendance externe. Dans PowerShell :

```powershell
$env:TEACHER_PASSWORD = 'choisir-un-mot-de-passe-long'
npm start
```
Ouvrir http://localhost:3000. Enseignant : créer une activité, communiquer son code. Étudiant : entrer le code et un pseudonyme. Le navigateur conserve le jeton étudiant. Ne pas effacer les données du navigateur pour reprendre la session.

## Hébergement
Déployer le Dockerfile sur un hébergeur acceptant un service Node/Docker, HTTPS et un volume persistant monté sur /data. Définir TEACHER_PASSWORD dans les secrets et DATA_DIR=/data. Ne pas publier le fichier data/db.json. Un seul processus serveur. Les offres gratuites ne garantissent pas un disque persistant. Sauvegarder régulièrement db.json. Avant utilisation réelle : ajouter limitation des tentatives, récupération des sessions, authentification institutionnelle si requise et valider la confidentialité avec le cégep.

## Règles
Mise fixe, blackjack 3:2, croupier reste sur 17 souple, tirer/rester, pas de split/double/assurance. Sabot indépendant par étudiant, mélange avant une main si moins de 25 % ou 20 cartes restent. Hi-Lo : 2–6 +1, 7–9 0, 10–A -1. Carte cachée non comptée avant révélation. TC = RC / (cartes non distribuées / 52). Le TC initial est enregistré avant distribution. Solde virtuel uniquement. Actualisation manuelle du portail. Pas de compte étudiant nominatif obligatoire. Prototype non audité.

## Version 0.2
Mise virtuelle entière modifiable avant chaque distribution (1 au solde disponible). Une séparation par distribution, uniquement deux cartes de même rang, avec mise identique sur chaque sous-main. As séparés : une carte chacun. Un 21 après séparation est payé 1:1. Historique : une ligne par sous-main, même compte initial. Stockage local inchangé.
