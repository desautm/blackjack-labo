# Rapport de livraison — Blackjack Labo 0.3.0

La branche locale `feature/v0.3` contient la version de travail. Aucun commit, envoi GitHub, déploiement ni abonnement n’a été effectué.

## Fonctionnalités et choix techniques

Le capital proposé est de 100 $ et la mise de 10 $. Les deux paramètres sont modifiables et les anciennes activités conservent leurs valeurs. Le portail étudiant affiche les cartes, les indicateurs de sabot autorisés et un historique individuel repliable. Les tableaux colorés comportent une lettre, trois onglets, deux stratégies et un mode comparaison. Les autorisations sont vérifiées par le serveur. L’affichage local est mémorisé.

Le portail enseignant présente les indicateurs du groupe, un tableau filtrable et triable, les détails individuels et quatre graphiques natifs. Un contact dans les 60 dernières secondes définit un étudiant actif. Le flux SSE authentifié transmet les avis de changement. Les clients rechargent les ajouts aux historiques, puis l’état complet en cas de reconnexion. Le mécanisme de repli interroge le serveur périodiquement. Deux fichiers CSV UTF-8 avec BOM séparent résumé et événements. Les décisions incluent les comptes observés avant l’action et les résultats connus après règlement. Les lignes de résultat sont celles à agréger.

Le code conserve Node.js et le stockage JSON à instance unique. Les lectures ne déclenchent pas de sauvegarde. Les opérations de jeu sont sérialisées par joueur et les calculs sont mis en cache. Deux workers séparent tableaux et décisions urgentes. Les requêtes identiques partagent leur calcul.

## Méthode et limites

La stratégie de base retire les cartes publiques de la situation étudiée du sabot initial. La stratégie dynamique tient aussi compte des observations depuis le mélange. Le calcul sans remise conditionne les tirages sur l’absence de blackjack du croupier. Il regroupe les séquences du croupier ayant les mêmes effectifs et maximise les gains nets espérés par récursion avec mémoïsation. Voir [les équations et exemples vérifiables](strategy.md).

La séparation est estimée en optimisant deux mains symétriques sans exploiter les cartes de l’autre main. La conformité exclut les décisions impliquant cette estimation ou sans résultat fiable. La tolérance sur les espérances est de 10⁻⁸ unité. La visibilité rapportée par le navigateur ne prouve pas la consultation. Aucune note n’est attribuée.

Les tableaux sont représentatifs. Une case impossible, automatique à 21 ou hors budget est grise. Le calcul courant utilise les cartes exactes. Les résultats des anciennes activités ne contiennent pas les observations qui n’étaient pas enregistrées en 0.2.

## Vérifications

Sous Windows, Node.js 26.14.0 a exécuté les neuf tests avec succès en 9,85 s. Ils couvrent les cinq tailles de sabot, la reconstitution des observations, les mains dures et souples, les naturels, les paires et les as, les lois sur petits sabots, les autorisations, la reconnexion SSE, le mélange, les historiques, les exports et la conservation des données après redémarrage. Huit espérances de quatre situations à six paquets concordent à six décimales avec [les colonnes comparables de Wizard of Odds](https://wizardofodds.com/games/blackjack/appendix/9/6ds17r4/). Les règles de séparation n’y sont pas identiques.

Dans Edge sans fenêtre, les largeurs de 375, 768 et 1 440 pixels ont été vérifiées, avec les deux portails, la comparaison, la création des CSV et l’historique. Le retrait de la stratégie via SSE a été observé sans reconnexion. Ces essais utilisent une émulation de largeur. Aucun appareil mobile physique, logiciel Excel, conteneur Docker ou service Render n’a été testé.

## Charge locale

La commande `npm.cmd run benchmark` lance un serveur isolé, un enseignant connecté en SSE et 40 étudiants dans la même activité à six paquets. Chacun joue cinq distributions à 5 $, suit les recommandations dynamiques et demande une fois le tableau dynamique des mains dures après sa première distribution. Les joueurs progressent simultanément sans délai de réflexion. Les mesures incluent la réponse HTTP locale et son décodage JSON. Les cartes sont mélangées aléatoirement.

Le premier essai a laissé 651 cases attendues sans résultat, avec 22,32 s pour jouer les mains. La capacité de la file a été augmentée, les calculs urgents isolés et les dépassements du croupier calculés par complément lorsque le sabot le permet. Le second essai a produit les 6 800 cases attendues, hors ligne automatique à 21. Les 200 distributions ont pris 4,87 s, puis les derniers tableaux ont porté le temps total à 31,89 s.

| Opération | Nombre | Médiane (ms) | 95e centile (ms) | Maximum (ms) |
| --- | ---: | ---: | ---: | ---: |
| Rejoindre | 40 | 75,2 | 194,9 | 271,6 |
| Distribuer | 200 | 43,0 | 259,1 | 378,0 |
| Conseil dynamique | 273 | 110,7 | 953,0 | 998,3 |
| Tirer | 128 | 89,8 | 152,5 | 1 071,4 |
| Rester | 142 | 84,7 | 442,1 | 1 271,8 |
| Séparer | 3 | 108,2 | 122,5 | 122,5 |
| Tableau complet | 40 | 15 912,6 | 28 693,1 | 30 003,1 |

Les tableaux dynamiques complets constituent la principale attente. Le test ne reproduit ni 40 navigateurs qui redemandent tous les tableaux à chaque action ni les ressources d’un hébergeur distant. Les trois séparations ne suffisent pas à estimer une latence habituelle. Les écritures synchrones du JSON complet peuvent également ralentir une activité longue. Le serveur reste un prototype pédagogique à instance unique, sans audit de sécurité externe.

## Inventaire par rapport à la version 0.2

**Créés** — `.dockerignore`, `CHANGELOG.md`, `benchmark.mjs`, `blackjack.test.mjs`, `docs/deployment.md`, `docs/strategy.md`, `docs/rapport-v0.3.md`, `lib/advice.mjs`, `lib/live.mjs`, `lib/strategy.mjs`, `lib/worker.mjs`, `public/dashboard.js`, `public/live.js`, `public/strategy.js`, `render.yaml`.

**Modifiés** — `Dockerfile`, `README.html`, `README.md`, `package.json`, `public/app.js`, `public/style.css`, `server.mjs`.

## Commandes et publication

Dans PowerShell, depuis le projet, exécuter les commandes voulues. Le mot de passe peut être omis de cette procédure si la variable est déjà définie.

```powershell
npm.cmd test
npm.cmd run benchmark
$env:TEACHER_PASSWORD = (Get-Credential -UserName enseignant -Message "Mot de passe local").GetNetworkCredential().Password
npm.cmd start
```

Ouvrir [le portail local](http://localhost:3000). Les commandes Git suivantes sont proposées pour une publication ultérieure après validation.

```powershell
git status --short --branch
git diff --check
git add .dockerignore CHANGELOG.md Dockerfile README.html README.md package.json server.mjs benchmark.mjs blackjack.test.mjs docs lib public render.yaml
git diff --cached --stat
git diff --cached --check
git commit -m "Blackjack Labo 0.3.0 - stratégies et suivi en direct"
git push -u origin feature/v0.3
```

Pour Render, importer le modèle du dépôt publié, sélectionner la branche validée, renseigner `TEACHER_PASSWORD`, vérifier le coût et le stockage, puis déclencher manuellement le déploiement. Le modèle ne provisionne aucun disque. Pour conserver les données, monter un disque persistant compatible sur `/data`. Vérifier `/health`, faire une partie test et contrôler la reprise après redémarrage. Voir le [guide de déploiement et de sauvegarde](deployment.md).
