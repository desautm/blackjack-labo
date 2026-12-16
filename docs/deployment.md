# Installation et déploiement de Blackjack Labo

## En local sous Windows

Depuis le dossier contenant `package.json`, utiliser Node.js 20 ou plus récent. Le projet utilise les modules natifs de Node.

```powershell
node --version
$env:TEACHER_PASSWORD = (Get-Credential -UserName enseignant -Message "Mot de passe du portail").GetNetworkCredential().Password
npm.cmd start
```

Ouvrir [le portail](http://localhost:3000), choisir Enseignant et saisir le même mot de passe. Cette variable reste dans le terminal courant. Si elle est déjà définie, seule la commande de démarrage est requise. Arrêter avec Ctrl+C.

| Variable | Usage |
| --- | --- |
| TEACHER_PASSWORD | Secret obligatoire. Utiliser un mot de passe distinct pour le serveur public. |
| PORT | Port HTTP, 3000 par défaut. Sur Render laisser le service le fournir. |
| DATA_DIR | Chemin vers le dossier accessible en écriture, par défaut ./data ou /data dans Docker. |

## Docker

```powershell
docker build -t blackjack-labo .
docker run --rm -p 3000:3000 -e TEACHER_PASSWORD -v blackjack-data:/data blackjack-labo
```

Le volume nommé conserve le fichier après l’arrêt du conteneur. Le contexte de construction exclut les fichiers locaux de données et de secrets.

## Render

1. Après revue et publication volontaire de la branche, sélectionner le dépôt dans Render et importer le [Blueprint](https://render.com/docs/blueprint-spec) fourni dans `render.yaml`. Vérifier la branche choisie avant la création.
2. Vérifier le service Docker, le plan gratuit proposé, le contrôle de santé `/health` et le déclenchement automatique désactivé. Définir `TEACHER_PASSWORD` dans Render. Ne jamais l’inscrire dans le fichier YAML.
3. Décider avant utilisation si les données doivent survivre à un redémarrage. Le modèle n’attache aucun disque. Pour conserver les données, utiliser une offre compatible avec les [disques persistants](https://render.com/docs/disks), monter un disque en `/data` et conserver `DATA_DIR=/data`. Vérifier les frais avant de valider. Ne pas multiplier les instances.
4. Déclencher manuellement le déploiement souhaité. Contrôler que l’URL HTTPS suivie de `/health` répond `ok`. Cela valide la disponibilité HTTP, pas la persistance.
5. Créer une activité d’essai, rejoindre la même URL depuis deux navigateurs avec le code, jouer une main et changer les options. Vérifier les mises à jour et les fichiers CSV. Si le stockage est configuré, redémarrer le service et vérifier les soldes après reconnexion de l’enseignant.

## Exploitation

Le serveur garde la base en mémoire et remplace `db.json` après chaque mutation via un fichier temporaire. Les lectures et battements SSE ne provoquent aucune sauvegarde. Plusieurs processus concurrents pourraient écraser leurs versions du même fichier. Le temps de sauvegarde augmente avec l’historique.

Avant une mise à jour, interrompre les parties et sauvegarder le fichier complet dans un emplacement privé. Pour restaurer, arrêter le serveur, replacer la sauvegarde dans `DATA_DIR` sous le nom `db.json`, puis relancer une seule instance. Les exports CSV servent à l’analyse et ne restaurent pas les parties. Les sessions enseignantes doivent être renouvelées après redémarrage. Les étudiants doivent conserver le même navigateur et la même origine Web.

Utiliser des pseudonymes. Restreindre l’accès au dossier et aux sauvegardes qui contiennent notamment les jetons de reprise. Supprimer les copies inutiles conformément aux règles du cégep. Pour un serveur public, prévoir HTTPS et limiter les tentatives de connexion au niveau du proxy. Éviter de mettre les événements SSE en tampon.
