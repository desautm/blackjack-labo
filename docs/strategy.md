# Stratégie du blackjack — notes pour le cours

## Quelle information le joueur possède-t-il ?

On distingue dix valeurs. Un paquet contient quatre exemplaires de chaque valeur de 1 à 9 et seize cartes valant 10. L’as vaut 1, avec un bonus de 10 si la somme reste au plus 21. Ce bonus ne peut être ajouté qu’une fois. Par exemple A, A, 5 vaut 17 souple. Avec un dix de plus, cette main vaut 17 dur.

La stratégie de base part des paquets initiaux. La stratégie dynamique retire aussi les observations des distributions précédentes depuis le mélange. Dans les deux cas on retire les cartes de la main considérée et la carte visible du croupier. En cours de jeu, le calcul dynamique retire aussi les cartes visibles des autres sous-mains. Le moteur ne reçoit ni le sabot ordonné ni la carte cachée.

Les cases des tableaux remplacent les cartes de la distribution en cours par un exemple représentatif. Pour une main dure de 16, la référence est 8 et 8 sans séparation. La ligne des paires examine séparément 8 et 8 avec possibilité de séparation si le capital suffit. Le conseil individuel tient compte des rangs réels, des tirages et de la disponibilité des actions, ce qui explique un écart possible avec la case encadrée.

## Pourquoi la carte cachée change-t-elle les probabilités ?

Soit cᵢ le nombre inconnu de cartes de valeur i. N = Σ cᵢ inclut la carte cachée. Quand le joueur peut agir, le serveur a déjà exclu un blackjack naturel du croupier. Derrière un as, un dix est donc impossible. Derrière un dix, un as est impossible. Posons aᵢ = 1 si la valeur i est admissible comme carte cachée et 0 sinon. E = Σ aᵢ cᵢ.

La probabilité que la carte cachée H vaille i est aᵢ cᵢ / E. Parmi les N − 1 cartes à tirer, on compte cᵢ exemplaires de i, moins un si H vaut i. En prenant la moyenne sur H, on obtient

```text
P(X = i) = (cᵢ − P(H = i)) / (N − 1)
         = cᵢ (E − aᵢ) / [E (N − 1)].
```

La somme vaut 1 puisque Σ cᵢ(E − aᵢ) = NE − E. Si toutes les valeurs sont admissibles, on retrouve cᵢ / N. Après observation de X, on enlève cet exemplaire et on recommence avec les nouveaux effectifs.

**Exercice vérifiable à la main.** Le joueur a 20 et le croupier montre 10. Il reste A, 7, 8 parmi les cartes inconnues. La carte cachée vaut 7 ou 8 avec la même probabilité. Rester rapporte donc +1. Tirer donne l’as avec probabilité 1/2 et chacune des autres cartes avec probabilité 1/4. Le joueur gagne avec l’as et perd autrement. L’espérance de tirer vaut 0. Ces petits sabots artificiels servent à tester le moteur en dehors des seuils de mélange du jeu.

## Loi du croupier et espérance

Le croupier tire sous 17 et reste sur tout 17 souple. La première carte inconnue suit la loi de H. Ensuite, chaque tirage utilise la proportion courante sans remise. Une suite admissible de k cartes ayant mᵢ occurrences de i a pour probabilité

```text
∏ᵢ (cᵢ)↓mᵢ / [ E × (N − 1)↓(k − 1) ],
où (x)↓m = x(x − 1)…(x − m + 1) et (x)↓0 = 1.
```

Seuls les ordres respectant l’exclusion initiale et l’arrêt sur 17 sont admissibles. Le moteur regroupe ces ordres par effectifs et multiplie la probabilité commune par leur nombre. Il mémorise les préfixes de produits partagés. Pour N ≥ 12, la probabilité de dépasser 21 se déduit par complément. Même une suite de petites cartes doit alors terminer la main du croupier, car les as font passer la main à un total souple. Pour les petits sabots le moteur énumère aussi les dépassements et rejette une loi incomplète.

Soit Dⱼ la probabilité finale du total j et B celle du dépassement. Pour une main ordinaire de total t ≤ 21, en unités de mise initiale,

```text
R(t,c) = B + Σⱼ Dⱼ signe(t − j), pour j de 17 à 21
T(h,c) = Σᵢ P(X = i) V(h avec i, c privé de i)
V(h,c) = max(R,T) si les deux actions sont légales.
```

Une main brûlée vaut −1. À 21, le joueur s’arrête. Le joueur ne connaît pas H lorsqu’il optimise ses choix futurs. Il faut donc moyenner sur les cartes cachées avant de choisir une action. Le calcul récursif mémorise les états déjà visités. Un naturel initial est réglé avant les décisions, à +1,5 contre une main ordinaire et à 0 contre un autre naturel.

## Séparer et mesurer la conformité

Il faut deux cartes de même rang, deux mises disponibles, deux cartes à distribuer et aucune séparation antérieure. Deux figures différentes de valeur dix ne suffisent pas. Le jeu distribue une seule carte à chaque as séparé. Un 21 séparé rapporte +1 en cas de victoire.

L’espérance de séparation est **approximative**. Pour une paire de valeur v, le moteur évalue deux fois la moyenne de V([v,i], c privé de i). Pour les as, V est remplacée par R. Le facteur deux tient compte des deux mises. La linéarité de l’espérance ne requiert aucune indépendance. L’approximation vient de l’omission des informations acquises sur l’autre sous-main lors de l’optimisation. Les gains restent corrélés par le croupier commun.

Pour chaque stratégie, le dénominateur de conformité compte les décisions évaluables sans estimation de séparation. Le numérateur compte celles dont l’écart avec le maximum est au plus 10⁻⁸ unité. Les calculs utilisent les valeurs non arrondies. Le mode affiché est déclaré par le navigateur. Il ne prouve pas que l’étudiant a lu le conseil. Ces mesures servent à discuter les stratégies en classe.

## Vérification indépendante

Les tests comparent huit espérances à six décimales pour quatre mains sans séparation dans [l’annexe 9 de Wizard of Odds, six paquets et arrêt sur 17 souple](https://wizardofodds.com/games/blackjack/appendix/9/6ds17r4/). On retient les colonnes rester et tirer après exclusion du blackjack. Le doublement initial publié est ignoré. Les règles de séparation de cette référence diffèrent, donc elle ne valide pas nos estimations de séparation. Les autres tests incluent des sabots artificiels, les cinq nombres de paquets et la confidentialité des observations.
