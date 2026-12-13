# Direction — après revue

Ce document consigne la relecture demandée : ce que j'ai regardé, ce que je
retiens de la version actuelle, et le brief que je me suis imposé avant
d'arranger le site. Il sert de contrat de travail, pas de communiqué.

## 1. Références consultées

- **Awwwards, mesures live 2026** (dappasol, Utsubo, Perlink) : les sites
  récompensés ne sont pas les plus chargés. Ce qui revient : *un concept unique*
  tenu sur toute l'expérience, des transitions maîtrisées, une typographie qui
  porte l'idée, et des performances mesurées (Lando Norris 5,5 Mo à l'ouverture,
  5 appels de dessin par frame chez Why Zero). « Le 3D est optionnel » : quatre
  sites primés n'utilisent aucun WebGL.
- **Bruno Simon** (portfolio-island) : la navigation est un déplacement, pas une
  liste de pages. Le contenu se découvre en marchant.
- **Jérôme Reynet — *Where Worlds Take Shape*** (Awwwards SOTD, mai 2026) :
  abandon total du scroll, monde WebGL contrôlé souris/clavier/tactile,
  parcours non linéaire. C'est le modèle le plus proche de ce que le brief
  original demandait.
- **Why Zero** (SOTD sept. 2026) : progression *gated*, interaction
  « maintenir pour avancer », compteur discret. La contrainte crée le rythme.
- **Lusion / Immersive Garden** : un studio qui montre sa grammaire 3D sur son
  propre site ; l'authenticité vient de la cohérence système, pas de l'effet.

## 2. Autocritique de la version précédente

Honnêtement, trois choses :

1. **Le système visuel n'avait pas de hiérarchie.** Cinq accents
   (`--acid`, `--signal`, `--cyan`, `--violet`, `--amber`) pouvaient apparaître
   dans le même écran. Résultat : tout brille, rien ne commande l'œil.
2. **La chrome parlait plus fort que le contenu.** Rail de folio vertical,
   bandeau de progression, vignette, grain, curseur, compteurs de langue : six
   couches fixes autour d'un contenu déjà dense. La lisibilité perdait.
3. **La typographie était petite et uniformisée.** Titres et paragraphes
   tournaient autour de 15–17 px avec un mono partout ; les écrans 1440×900
   n'avaient ni point d'entrée ni point d'arrivée.

Un quatrième point, fonctionnel : les listes longues (mur de builds, grille de
la galerie, liste logicielle) débordaient d'un écran complet en mode spatial,
donc une partie du contenu était inatteignable.

## 3. Brief auto-imposé

> Un portfolio de builder et développeur Minecraft, pensé comme un seul
> éditorial graphique : noir profond, off-white chaud, **un seul accent
> acide**. La typographie est l'image. Chaque station a sa propre
> signature rythmique — index numéroté pour le mur, registre dense pour la
> liste logicielle, mise en page magazine pour l'article, portrait pour l'about,
> cri graphique pour le contact. La chrome se retire : pas de rail latéral,
> pas de bascule de langue, une seule ligne de progression. Le 3D est un
> fond de scène, jamais un décor qui masque le texte.

## 4. Décisions appliquées

- **Français uniquement** : langue de référence `fr`, aucune variante en/es
  générée, switcher retiré. Les anciens liens `/fr/*` restent résolus par le
  router (le préfixe est ignoré), mais ne produisent plus de page en double.
- **Palette réduite** : noir `#07080b`, off-white `#ece8df`, accent acide
  `#d8ff45`. Les couleurs de lumière (cyan/violet) restent réservées au rendu
  WebGL, pas à l'interface.
- **Chrome allégé** : plus de rail de folio, plus de sélecteur de langue,
  footer réduit à une ligne de progression + label de section.
- **Mise à l'échelle** : hero jusqu'à 300 px, titres de section jusqu'à
  150 px, corps à 17 px ; les index de lignes passent en chiffres
  affichés (22–34 px) pour créer le rythme.
- **Accessibilité du contenu long** : `.section-inner` devient défilable en
  mode spatial, et grilles/listes marquées `data-no-nav` pour que le
  molette/le doigt fasse défiler la liste au lieu de sauter de station.

## 5. Limite assumée

Aucun moteur de rendu ni navigateur n'est disponible dans ce bac à sable :
la vérification visuelle réelle (pixel-perfect, FPS, rendu WebGL) ne peut pas
être faite ici. Les contrôles automatisés couvrent la structure, les liens,
les erreurs JS en repli DOM et la cohérence des schémas.

## 6. Le fil — pivot de forme

Après revue, la forme retenue n'est plus la grille de sections mais une
**séquence verticale d'images pleines écran**, sur le modèle du défilement
réciproque : on ne choisit pas une page, on fait défiler.

- `/reels/` : une couverture typographique, puis les projets dans l'ordre
  curatorial, chacun sur son image principale avec sa légende, le film iProf
  en lecteur natif, puis une fin de fil.
- Navigation : glisser (souris, doigt), molette, ↑/↓, Home/End, boutons
  latéraux. Pas d'autoplay : le film ne se charge qu'à la demande.
- Le lecteur est défilable à l'intérieur (les cadres ne captent plus la
  molette), `?index=N` ouvre le cadre N.
- Le stage 3D n'est plus la couche principale de cette page : il reste en
  arrière-plan, le contenu porte l'expérience.
