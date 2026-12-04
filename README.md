<div align="center">

# ♠ Blackjack — Laboratoire de probabilités ♥

**Une application web pédagogique pour explorer les probabilités, le hasard et la prise de décision.**

![Version](https://img.shields.io/badge/version-0.2.0-18794e)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Dépendances](https://img.shields.io/badge/dépendances-0-blue)

_Des cartes, des probabilités et des décisions — sans argent réel._

[Présentation](#présentation) · [Fonctionnalités](#fonctionnalités) · [Installation](#installation-locale) · [Déploiement](#déploiement-sur-render) · [Données](#stockage-et-sauvegarde)

</div>

---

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

| Règle                   | Version 0.2                                                                                                               |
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
$env:TEACHER_PASSWORD = "test123"
npm.cmd start
```

Ouvrir **[http://localhost:3000](http://localhost:3000)**. Arrêter le serveur avec `Ctrl+C`.

### Développement avec VS Code

Créer localement `.vscode/launch.json` :

```json
{
    "version": "0.2.0",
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
                "TEACHER_PASSWORD": "test123",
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
5. L'enseignant clique sur **Actualiser**, consulte les résultats et choisit **Exporter CSV**.

Pour reprendre une session étudiante, conserver les données du navigateur et éviter de cliquer sur **Changer de session**.

## Exportation CSV

Le portail enseignant génère un fichier nommé `<code>.csv`, encodé en UTF-8 avec BOM et utilisant le point-virgule comme séparateur. Une ligne correspond à une main terminée ou à une sous-main après séparation.

| Colonnes                              | Contenu                             |
| ------------------------------------- | ----------------------------------- |
| Étudiant, Main, Sous-main             | Identification de la main           |
| Cartes, Croupier                      | Cartes finales                      |
| RC initial, TC initial, Jeux restants | État du comptage avant distribution |
| Mise, Gain, Solde                     | Résultats financiers fictifs        |
| Décisions                             | Actions effectuées                  |

Le fichier peut être importé dans Excel ou analysé avec Python ou R. Actualiser le portail avant l'exportation pour récupérer les derniers résultats.

## Déploiement sur Render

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

La version 0.2 utilise un fichier JSON local. **Supabase n'est pas requis.**

| Variable           | Description             | Valeur par défaut      |
| ------------------ | ----------------------- | ---------------------- |
| `TEACHER_PASSWORD` | Mot de passe enseignant | Obligatoire            |
| `PORT`             | Port HTTP               | `3000`                 |
| `DATA_DIR`         | Dossier de stockage     | `./data` (hors Docker) |

Le fichier `db.json` conserve les activités, les joueurs, les sabots, les mains en cours et les historiques. Les sessions d'authentification enseignant sont conservées en mémoire et ne survivent pas au redémarrage du serveur.

> [!WARNING]
> Sur Render, sans disque persistant, les données peuvent être perdues lors d'un redémarrage ou d'un redéploiement. Exporter les résultats CSV avant chaque mise à jour. Un CSV conserve les résultats des mains terminées, mais ne permet pas de restaurer les sessions complètes.

Pour une conservation durable, utiliser un volume persistant si l'offre d'hébergement le permet, définir `DATA_DIR` vers son point de montage et sauvegarder régulièrement `db.json`. Ne faire fonctionner qu'un seul processus serveur par fichier de données.

Ne jamais publier les fichiers `.env`, `.vscode/launch.json` contenant un secret, `data/` ou les exportations CSV étudiantes sur GitHub.

## Structure du projet

```text
blackjack-labo/
├── public/
│   ├── index.html       # Structure de l'interface
│   ├── style.css        # Apparence de l'application
│   └── app.js           # Portails et exportation CSV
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
| **0.2** | Mises variables, séparation des paires, gestion des sous-mains et export CSV enrichi           |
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
