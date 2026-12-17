<div align="center">

# ♠ Blackjack — Laboratoire de probabilités ♥

**Une application web pédagogique pour explorer les probabilités, le hasard et la prise de décision.**

![Version](https://img.shields.io/badge/version-0.3.0-18794e)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Dépendances](https://img.shields.io/badge/dépendances-0-blue)

_Des cartes, des probabilités et des décisions — sans argent réel._

[Présentation](#présentation) · [Fonctionnalités](#fonctionnalités) · [Installation](#installation-locale) · [Déploiement](#déploiement-sur-render) · [Données](#stockage-et-sauvegarde)

</div>

---

## Nouveautés de la version 0.3

La classe peut comparer deux stratégies, examiner les espérances et suivre les capitaux en direct. Chaque étudiant peut déplier son historique par pages de 25 mains. Sur grand écran, le jeu et la stratégie simple se placent côte à côte.

[Historique des versions](CHANGELOG.md) · [Calculs et exercices](docs/strategy.md) · [Déploiement et sauvegardes](docs/deployment.md) · [Rapport de livraison et performances](docs/rapport-v0.3.md)

## Présentation

Blackjack — Laboratoire de probabilités est une application destinée à l'enseignement des mathématiques au collégial, notamment dans le cours **Énigmes, logique et jeux**.

Elle permet aux étudiants d'expérimenter le blackjack dans un environnement contrôlé, puis à l'enseignant d'exploiter les résultats pour étudier les probabilités, l'espérance de gain, la variabilité des résultats et le comptage des cartes.

## Fonctionnalités

### Portail étudiant

- Rejoindre une activité à l'aide d'un code de classe et d'un pseudonyme.
- Choisir une mise virtuelle avant chaque distribution.
- Tirer une carte, rester ou séparer une paire lorsque les conditions le permettent.
- Consulter son solde, ses cartes et ses résultats.
- Visualiser le compte courant et le compte réel lorsque l'enseignant les autorise.
- Reprendre sa session dans le même navigateur tant que le jeton et les données du serveur sont conservés.

### Portail enseignant

| Paramètre             | Description                                  |
| --------------------- | -------------------------------------------- |
| Nom de l'activité     | Identifier une expérience ou un groupe       |
| Capital initial       | Solde virtuel de chaque étudiant             |
| Mise proposée         | Mise de référence, modifiable par l'étudiant |
| Nombre de jeux        | 1, 2, 4, 6 ou 8 jeux de 52 cartes            |
| Affichage des comptes | Activable ou désactivable pendant l'activité |
| Code de classe        | Généré automatiquement à la création         |

L'enseignant peut actualiser les résultats, consulter les soldes, les comptes réels actuels et l'historique des mains terminées, puis exporter les données en CSV.

## Règles du jeu

| Règle                   | Version 0.3                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Mise                    | Entière, de 1 au solde disponible                                                                                         |
| Blackjack naturel       | Gain net de 3:2                                                                                                           |
| Victoire ordinaire      | Gain net de 1:1                                                                                                           |
| Égalité                 | Aucun gain ni perte                                                                                                       |
| Croupier                | Tire sous 17 et reste sur 17, même souple                                                                                 |
| Séparation (_split_)    | Une fois par distribution, deux cartes de même rang et solde suffisant pour deux mises                                    |
| As séparés              | Une seule carte supplémentaire par as                                                                                     |
| 21 après séparation     | Victoire ordinaire, sans prime de blackjack                                                                               |
| Doublement et assurance | Non disponibles                                                                                                           |
| Sabot                   | Indépendant pour chaque étudiant                                                                                          |
| Mélange                 | Avant une distribution si le nombre de cartes restantes est inférieur au maximum de 20 cartes et de 25 % du sabot initial |

## Comptage des cartes — Hi-Lo

|     Cartes     | Valeur Hi-Lo |
| :------------: | :----------: |
| 2, 3, 4, 5, 6  |      +1      |
|    7, 8, 9     |      0       |
| 10, V, D, R, A |      −1      |

Le **compte courant** (_running count_, RC) est la somme des valeurs des cartes révélées depuis le dernier mélange. La carte cachée du croupier n'est comptée qu'à sa révélation.

Le **compte réel** (_true count_, TC) normalise le compte courant selon le nombre de jeux restants :

$$
TC = \frac{RC}{\text{nombre de cartes non distribuées}/52}
$$

Par exemple, un compte courant de +6 avec 104 cartes non distribuées donne un compte réel de +3. Les comptes initiaux sont enregistrés avant la distribution; les sous-mains issues d'une séparation partagent les mêmes comptes initiaux.

## Installation locale

### Prérequis

- Node.js 20 ou une version ultérieure.
- Un navigateur web moderne.
- VS Code (facultatif, recommandé pour le développement).

Aucune dépendance npm externe ni base de données distante n'est nécessaire.

### Démarrage sous Windows (PowerShell)

Ouvrir le dossier du projet dans VS Code, puis son terminal intégré. Si Node.js est installé en version portable, adapter le chemin suivant :

```powershell
$env:Path = "C:\Outils\nodejs;$env:Path"
node --version
```

Définir un mot de passe de développement et démarrer le serveur :

```powershell
$env:TEACHER_PASSWORD = (Get-Credential -UserName enseignant -Message "Mot de passe local").GetNetworkCredential().Password
npm.cmd start
```

Ouvrir **[http://localhost:3000](http://localhost:3000)**. Arrêter le serveur avec `Ctrl+C`.

### Développement avec VS Code

Créer localement `.vscode/launch.json` :

```json
{
    "version": "0.2.0",
    "inputs": [{"id":"password","type":"promptString","description":"Mot de passe local","password":true}],
    "configurations": [
        {
            "type": "node",
            "request": "launch",
            "name": "Blackjack - Développement",
            "runtimeExecutable": "C:\\Outils\\nodejs\\node.exe",
            "runtimeArgs": ["--watch"],
            "program": "${workspaceFolder}/server.mjs",
            "cwd": "${workspaceFolder}",
            "console": "integratedTerminal",
            "env": {
                "TEACHER_PASSWORD": "${input:password}",
                "PORT": "3000"
            },
            "skipFiles": ["<node_internals>/**"]
        }
    ]
}
```

Adapter le chemin de Node.js au besoin. Appuyer sur `F5` pour démarrer, `Shift+F5` pour arrêter. Actualiser le navigateur après une modification de l'interface. Prettier permet de formater le code avec `Shift+Alt+F`.

## Utilisation en classe

1. L'enseignant ouvre le portail enseignant et saisit son mot de passe.
2. Il crée une activité et communique le code généré aux étudiants.
3. Les étudiants ouvrent la même adresse web, saisissent le code et un pseudonyme.
4. Ils jouent avec leur capital virtuel selon les consignes de l'activité.
5. L’enseignant suit les résultats en direct et peut télécharger **CSV résumé** ou **CSV historique**.

Pour reprendre une session étudiante, conserver les données du navigateur et éviter de cliquer sur **Changer de session**.

## Stratégie et observations en classe

Le capital proposé est de **100 $** et la mise de référence de **10 $**. Ces deux montants restent modifiables à la création. Les activités antérieures gardent leurs montants et leurs comptes. Leur stratégie est désactivée tant que l’enseignant ne l’autorise pas.

### Conseiller stratégique

Dans **Options étudiantes**, cocher **Afficher la stratégie** et **Stratégie de base** pour donner accès aux tableaux. Cocher aussi **Recommandation et mise en évidence** pour activer **Révéler le conseil** sous le plateau et encadrer la case de la sous-main active. Après chaque action ou distribution, le conseil et les tableaux se referment.

Le module `public/strategie.js` adapte les tableaux du simulateur aux sabots de un, deux ou plusieurs paquets. Un as vaut 11 si le total le permet, sinon 1. Le doublement se replie sur Tirer ou Rester selon la case. Le conseiller propose Séparer uniquement si le serveur l’autorise. Un valet et une dame donnent un 20 dur. Après séparation, une nouvelle paire se joue selon son total.

Quand les comptes sont visibles, **Ajuster selon le compte réel** permet de comparer la base à une approximation Hi-Lo. La case est décochée au départ. Par exemple, avec 16 dur contre 10, le tableau passe de Tirer à Rester si le compte réel est strictement positif. Les seuils dépendent des règles et ne garantissent aucun gain. Si les comptes sont masqués, le navigateur ne reçoit aucun compte et seule la base est accessible.

### Analyse par espérance

Ce panneau distinct conserve les calculs de la version 0.3. Il peut donner une autre réponse que le conseiller, car il utilise la composition des cartes. Les indicateurs de conformité restent fondés sur ces calculs. Le mode dynamique exige aussi l’affichage des comptes. La comparaison exige les deux modes et son autorisation propre.

- **Base** utilise le sabot initial moins les cartes de la main considérée et la carte visible du croupier.
- **Dynamique** déduit toutes les cartes révélées depuis le dernier mélange. Pour une partie ancienne, le serveur reconstitue ces observations à partir des mains terminées et des cartes visibles. La carte cachée reste dans l’ensemble inconnu. Les figures valent dix, mais seule une paire de même rang peut être séparée dans le jeu.
- **Tableaux**. Chaque case simule une main représentative au début de la distribution. Les mains dures utilisent deux valeurs aussi proches que possible. L’onglet Paires suppose une paire de même rang et vérifie la capacité de couvrir la deuxième mise. Avant la distribution, il utilise la mise de référence. Les cases à 21 sont grises puisque le serveur termine la main. Le cadre suit la situation réelle, dont la composition peut donner une recommandation différente. L’orange signale une différence entre les deux références.
- **Espérance**. Un gain net de 1 correspond à une mise gagnée. Une égalité vaut 0 et une perte vaut −1. Un naturel vaut +1,5 si le croupier n’a pas de naturel. Le serveur règle immédiatement les naturels, y compris leur égalité. Une stratégie optimale peut avoir une espérance négative.

### Méthode de calcul

Le moteur reçoit uniquement des effectifs par valeur et des cartes publiques. Si N cartes sont inconnues, dont E admissibles comme carte cachée après exclusion du blackjack, la probabilité de tirer la valeur i est `cᵢ × (E − aᵢ) / (E × (N − 1))`. Ici cᵢ désigne son effectif et aᵢ vaut 1 si cette valeur est admissible, 0 sinon. À chaque tirage, on recalcule les effectifs sans remise. Le calcul compare récursivement rester et tirer, en maximisant l’espérance aux étapes suivantes. Le croupier reste sur 17 souple. Les séquences admissibles de même composition sont regroupées pour accélérer le calcul.

**Séparer ≈** estime deux fois l’espérance d’une sous-main optimisée sans exploiter les observations de l’autre. Les deux mises sont incluses. Chaque as ne reçoit qu’une carte et un 21 séparé paie 1 pour 1. Les conseils après séparation utilisent les cartes réellement visibles en mode dynamique. Toute décision où la séparation a été évaluée est exclue des taux de conformité, de même que les résultats indisponibles. Les autres décisions sont conformes à 10⁻⁸ unité près. Ces indicateurs ne constituent pas une note.

Deux workers Node traitent des lots de quatre calculs. L’un est réservé aux décisions et aux recommandations courantes, l’autre aux tableaux. Le serveur mutualise les requêtes identiques et borne les caches, les files et le budget de calcul. Une case impossible ou non calculée affiche un tiret. Les tableaux dynamiques peuvent prendre plus de temps avec plusieurs étudiants.

### Suivi en direct

Le serveur considère comme actif un étudiant ayant communiqué dans les 60 dernières secondes. Un onglet ouvert consulte son état toutes les 15 secondes. Le flux SSE authentifié par en-tête signale les changements, avec un battement toutes les 15 secondes. La reconnexion recharge l’état complet. Le portail enseignant demande les ajouts aux historiques et se resynchronise aussi toutes les 8 secondes. Si un proxy est utilisé, laisser passer les réponses SSE sans les mettre en tampon.

Choisir le nom d’un étudiant pour examiner sa main, son historique et son capital. Les sous-mains comptent séparément. La moyenne à la main n porte sur les étudiants ayant terminé au moins n mains. La ligne pointillée marque le capital initial. Les pourcentages de conformité du groupe pondèrent chaque décision admissible de la même façon.

## Exportation CSV

Deux fichiers UTF-8 avec BOM et séparateur point-virgule sont proposés.

- `<code>-resume.csv` contient les capitaux, le gain, le rendement en pourcentage, les résultats et les deux taux de conformité par étudiant.
- `<code>-historique.csv` contient une ligne par décision ou résultat, avec horodatage UTC, main et sous-main, cartes publiques, mise, gain, solde, comptes initiaux ou comptes à la décision, actions, recommandations, espérances et affichage déclaré par le navigateur. Les observations absentes des anciennes versions restent vides. Pour une séparation, la ligne de décision cumule le gain des deux mains. Pour sommer les gains ou les mises, filtrer sur les événements **Résultat**.

## Tests et Docker

Exécuter `npm test` (ou `npm.cmd test` sous Windows). Les tests créent une activité fictive dans un dossier temporaire et redémarrent le serveur sur un port éphémère.

La commande `npm.cmd run benchmark` simule 40 étudiants, 200 distributions et 40 tableaux dynamiques dans un dossier temporaire distinct. Les colonnes donnent le nombre de requêtes, puis la médiane, le 95e centile et le maximum en millisecondes.

Après avoir défini `TEACHER_PASSWORD` dans l’environnement, exécuter les commandes suivantes.

```sh
docker build -t blackjack-labo .
docker run --rm -p 3000:3000 -e TEACHER_PASSWORD -v blackjack-data:/data blackjack-labo
```

La route publique `GET /health` répond `ok` lorsque le serveur HTTP est disponible. Elle ne vérifie pas l’écriture sur disque.

## Déploiement sur Render

Le [modèle Render](https://render.com/docs/blueprint-spec) fourni dans `render.yaml` utilise Docker, le plan gratuit et un déploiement manuel. Il faut fournir le secret dans Render. Le chemin `/data` seul ne rend pas le stockage persistant. Pour conserver les activités, monter un disque sur ce chemin avec une offre compatible. Vérifier les coûts avant toute création de service.

Pour configurer manuellement un service Node, suivre ces étapes.

1. Publier le code dans un dépôt GitHub, de préférence privé.
2. Dans [Render](https://dashboard.render.com/), créer un **Web Service** associé au dépôt.
3. Choisir l'environnement Node.js et configurer les paramètres suivants.

| Paramètre            | Valeur                                                                      |
| -------------------- | --------------------------------------------------------------------------- |
| Branch               | `main` (ou la branche utilisée)                                             |
| Build Command        | `npm install`                                                               |
| Start Command        | `npm start`                                                                 |
| Environment variable | `TEACHER_PASSWORD` : mot de passe robuste et distinct du mot de passe local |

Render fournit le port via la variable `PORT`. Utiliser l'adresse HTTPS fournie après le déploiement. Si le déploiement automatique est activé, un push sur la branche associée déclenche une mise à jour.

Le Dockerfile fourni permet également un déploiement dans un environnement Docker. Il utilise Node.js 22 et le dossier `/data` pour le stockage.

## Stockage et sauvegarde

La version 0.3 utilise un fichier JSON local. **Supabase n'est pas requis.**

| Variable           | Description             | Valeur par défaut      |
| ------------------ | ----------------------- | ---------------------- |
| `TEACHER_PASSWORD` | Mot de passe enseignant | Obligatoire            |
| `PORT`             | Port HTTP               | `3000`                 |
| `DATA_DIR`         | Dossier de stockage     | `./data` (hors Docker) |

Le fichier `db.json` conserve les activités, les joueurs, les sabots, les mains en cours et les historiques. Les sessions d'authentification enseignant sont conservées en mémoire et ne survivent pas au redémarrage du serveur.

> [!WARNING]
> Sur Render, sans disque persistant, les données peuvent être perdues lors d'un redémarrage ou d'un redéploiement. Exporter les résultats CSV avant chaque mise à jour. Un CSV conserve les résultats des mains terminées, mais ne permet pas de restaurer les sessions complètes.

Pour une conservation durable, utiliser un volume persistant si l'offre d'hébergement le permet, définir `DATA_DIR` vers son point de montage et sauvegarder régulièrement `db.json`. Ne faire fonctionner qu’un seul processus serveur par fichier de données. Chaque mutation réécrit le JSON complet via un fichier temporaire. Les lectures et les signaux de présence ne déclenchent aucune écriture. Plusieurs instances auraient des copies divergentes en mémoire et risqueraient d’écraser leurs modifications. Les historiques volumineux augmentent le coût de chaque sauvegarde.

Utiliser HTTPS, des pseudonymes et un mot de passe distinct. Protéger le fichier JSON comme un secret car il contient les jetons des étudiants. Limiter l’accès aux sauvegardes et supprimer les données devenues inutiles.

Ne jamais publier les fichiers `.env`, `.vscode/launch.json` contenant un secret, `data/` ou les exportations CSV étudiantes sur GitHub.

## Structure du projet

```text
blackjack-labo/
├── public/
│   ├── index.html       # Structure de l'interface
│   ├── style.css        # Apparence de l'application
│   ├── app.js           # Portails
│   └── dashboard.js, strategy.js, live.js
├── lib/                 # Calcul, worker, observations et flux SSE
├── blackjack.test.mjs   # Tests Node
├── render.yaml          # Modèle de déploiement
├── server.mjs           # API, règles et stockage JSON
├── package.json         # Configuration Node.js
├── Dockerfile           # Déploiement Docker
├── README.md            # Documentation
├── .gitignore           # Exclusions Git (à configurer localement)
└── data/                # Créé au démarrage, hors Git
    └── db.json
```

## Historique des versions

| Version | Évolutions                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------- |
| **0.3** | Stratégies, espérances, portail en direct, graphiques et deux exports CSV |
| 0.2 | Mises variables, séparation des paires, gestion des sous-mains et export CSV enrichi           |
| 0.1     | Portails étudiant et enseignant, activités, sabot individuel, comptage Hi-Lo et stockage local |

## Limites et pistes de développement

- Ajouter le doublement de la mise et d'autres variantes des règles.
- Améliorer les statistiques et les graphiques pédagogiques.
- Ajouter une procédure de récupération des sessions et une protection contre les tentatives répétées de connexion.
- Envisager une base de données persistante dans une version ultérieure.
- Valider la confidentialité et les exigences institutionnelles avant toute utilisation avec des données étudiantes réelles.

Ce projet est un prototype pédagogique non audité. Aucune licence de redistribution n'est spécifiée dans l'archive originale.

---

<div align="center">

**♣ Développé pour l'enseignement des mathématiques au collégial ♦**

</div>
