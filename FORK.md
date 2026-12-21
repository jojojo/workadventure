# Adaptations du fork Eoloa

Ce fichier explique les écarts avec WorkAdventure officiel pour faciliter les synchronisations et réduire
progressivement le code spécifique. Il complète l'historique Git et les consignes `AGENTS.md`.

**Principe : conserver les comportements nécessaires, pas les correctifs locaux à tout prix.** Lorsqu'une
amélioration du dépôt officiel couvre le besoin, adopter cette implémentation et retirer l'adaptation devenue
redondante, après vérification et migration éventuelle.

## Référence et états

- Dernière release officielle fusionnée : **`v1.36.1`** (`5f752fde8`), synchronisation et déploiement confirmés le 21 décembre 2026.
- Dernière fonctionnalité spécifique commitée à la création de cet inventaire : Google Meet, `80bf3c9e6`.
- Inventaire établi le **29 octobre 2026** à partir de `git diff v1.34.4 HEAD` et des changements locaux.
- La reprise de session Matrix et les salles Google Meet sont déployées depuis le 2 novembre 2026 ; leur validation avec un compte réel reste à confirmer.
- L'état du code ne prouve pas l'état de la production. Vérifier les images effectives et les sauvegardes
  lors d'un déploiement ; les fichiers Compose du dépôt peuvent différer de la stack en service.

Mettre cette référence et les états à jour après chaque fusion, remplacement ou commit concerné.

## Dernier déploiement confirmé — 21 décembre 2026, v1.36.1

- Code applicatif **`69b66bd84`**, release officielle **v1.36.1** fusionnée, commit propre et poussé.
- Play/Back du fork : `registry.eoloa.eu/workadventure-{play,back}:v1.36.1-69b66bd84`, construits depuis
  une archive Git pour linux/amd64, publiés et vérifiés par tag/digest. Map Storage officiel v1.36.1.
- Validation du déploiement : **289 tests Play et 40 tests Back réussis (2 ignorés)**, TypeScript Play/Back,
  Svelte sans erreur/avertissement et i18n réussis. Contrôles supplémentaires des parcours OpenID logout,
  du fournisseur Matrix et des validateurs réussis ; 50 tests Python d'outillage réussis.
- Réinstallation propre et application des patches SDK Matrix/Phaser vérifiées localement et dans le builder.
  Types i18n et API iframe reconstruits pour les hooks, tous réussis ; les déclarations générées ne sont pas commitées.
- Chrome : avatars 32/64/128, collisions, aperçus et zoom validés ; bulles WebGL et Canvas,
  affichage/masquage/verrouillage/destruction et nettoyage des textures validés sur le vrai Phaser.
- Production : six services sains, zéro redémarrage, images/paramètres/volumes/endpoints validés trois fois.
  Les 32 fichiers personnalisés sont identiques par SHA-256, les 31 PNG publics et `hall.wam` / `hall.tmj` répondent.
- Configuration MAS, synchronisation automatique du profil désactivée, droits `r-cto` et invitations conservés.
  Les API publiques Synapse et MAS répondent. L'avertissement administrateur `M_BAD_JSON` connu persiste
  (identifiants administrateur absents) ; aucune erreur fatale détectée dans les logs applicatifs.
- Parcours invité Chrome en production : prénom, entrée sans Cloudron, tags vides, édition refusée,
  jeton limité à l'onglet, autre carte refusée, carte affichée et WebSocket connecté. Révocation depuis un
  autre processus : connexion fermée et nouvel accès refusé (403). Invitation de contrôle révoquée.
- Reprise Matrix avec le compte réel et appels 3CX/Meet : validation utilisateur restante.
- Retour arrière privé : `/Users/johancappi/.local/state/workadventure/deployments/v1.36.1-69b66bd84-y8cq8y74`.
  Sauvegarde préliminaire et preuves navigateur :
  `/Users/johancappi/.local/state/workadventure/deployments/pre-v1.36.1-20261221`.

## Déploiement précédent — 15 décembre 2026, v1.35.7

- Code applicatif **`17f989461`**, release officielle **v1.35.7** (`5af4c0558`) fusionnée.
- Play/Back du fork : `registry.eoloa.eu/workadventure-{play,back}:v1.35.7-17f989461`, construits depuis
  une archive Git pour linux/amd64, publiés et vérifiés par tag/digest. Map Storage officiel v1.35.7.
- **284 tests Play et 33 tests Back réussis (2 ignorés), 30 tests Python de déploiement réussis**.
  TypeScript Play/Back, Svelte sans erreur/avertissement, i18n et hooks Git complets réussis.
- SDK Matrix 45.2 : perte du renouvellement reproduite avant adaptation, corrigée avec le patch versionné.
  Réinstallation propre et double contrôle de l'application des patches dans la construction Play vérifiés.
  Régressions sur rotation concurrente, reprise après erreur réseau, réouverture et révocation réussies.
- Chrome : avatars 32/64/128, collisions, aperçus et zoom validés ; rendu des bulles WebGL et Canvas,
  affichage/masquage/verrouillage/destruction et nettoyage des textures validés sur le vrai Phaser.
- Production : six services sains, zéro redémarrage, images/paramètres/volumes/endpoints vérifiés.
  Les 32 fichiers du catalogue personnalisé sont identiques par SHA-256 ; les 31 PNG publics et les
  fichiers `hall.wam` / `hall.tmj` sont accessibles et vérifiés.
- MAS `account.eoloa.eu`, synchronisation automatique du profil désactivée, droits `r-cto` et invitations
  temporaires conservés. API publiques Synapse et MAS fonctionnelles. L'avertissement administrateur
  `M_BAD_JSON` reste connu (identifiants admin non configurés).
- Parcours invité en production validé dans Chrome : prénom, entrée sans Cloudron, carte et WebSocket,
  autre carte refusée, édition interdite, jeton limité à l'onglet ; révocation depuis un autre processus
  ferme la connexion et empêche un nouvel accès (403). Invitation de contrôle révoquée.
- La reprise Matrix avec le compte réel et les appels 3CX/Meet restent des validations utilisateur.
- Retour arrière privé : `/Users/johancappi/.local/state/workadventure/deployments/v1.35.7-17f989461-bh9yi18h`.
  Sauvegarde préliminaire et preuves navigateur :
  `/Users/johancappi/.local/state/workadventure/deployments/pre-v1.35.7-20261215`.

## Déploiement précédent — 10 décembre 2026, MAS

- Play/Back `registry.eoloa.eu/workadventure-{play,back}:v1.35.3-b64c02654`, Map Storage officiel v1.35.3.
- Six services et endpoints validés ; configuration MAS et tests de renouvellement validés.
- L'utilisateur signale une connexion Matrix plus stable. Pas de changement des clés ni des appareils.
- Détails et retour arrière dans l'entrée MAS de l'inventaire ci-dessous.

## Déploiement précédent — 9 décembre 2026, invitations externes

- Release **v1.35.3**, code **`f26fd4a46`**, images Play/Back du fork
  `registry.eoloa.eu/workadventure-{play,back}:v1.35.3-f26fd4a46`, construites depuis une archive Git
  pour `linux/amd64`, publiées et vérifiées par tag et digest. Map Storage officiel inchangé.
- Invitations activées, origine publique explicite ; Play raccordé au Redis existant (`redis:6379`).
  Aucun nouveau service. Droits OIDC `r-cto` → `editor`, SSO ordinaire obligatoire et volumes conservés.
- Six services sains, zéro redémarrage ; images, paramètres et endpoints vérifiés à trois reprises.
- **248 tests Play et 33 tests Back réussis, 2 ignorés ; 29 tests Python de déploiement réussis**.
  TypeScript Play/Back, Svelte sans erreur ni avertissement, i18n et hooks Git complets réussis.
- Contrôle Chrome avec contexte vierge et médias simulés : lien ouvert, fragment retiré, prénom,
  accès `/me` sans Cloudron, tags vides, édition refusée, carte affichée et WebSocket connecté.
  Accès à une autre carte refusé (401). Révocation via Redis depuis un autre processus : connexion
  fermée et nouvelle utilisation du lien refusée (403). Invitation de contrôle révoquée ; aucun compte
  Cloudron ou Matrix créé. Preuves privées :
  `/Users/johancappi/.local/state/workadventure/deployments/guest-invite-smoke`.
- L'avertissement administrateur Matrix `M_INVALID_PARAM`, antérieur, persiste.
- Retour arrière : `/Users/johancappi/.local/state/workadventure/deployments/v1.35.3-f26fd4a46-apd7i8hx`.

## Déploiement précédent — 9 décembre 2026, droits OIDC

- Release **v1.35.3**, code **`3cd95387c`**, images Play/Back du fork
  `registry.eoloa.eu/workadventure-{play,back}:v1.35.3-3cd95387c`, construites depuis une archive Git
  pour `linux/amd64`, publiées et vérifiées par tag et digest. Map Storage officiel inchangé.
- Correspondance effective `groups` → `{"r-cto":["editor"]}`, scope `groups` demandé.
  Édition globale désactivée et liste nominative vide. Aucun autre groupe transmis comme tag.
- Six services sains, zéro redémarrage, configuration et volumes vérifiés ; trois contrôles successifs
  des endpoints réussis. Fichiers `hall.wam` et `hall.tmj` accessibles en HTTP 200.
- Simulation dans le code déployé via `AdminService` : groupe `r-cto` autorisé à éditer dans les deux
  formats de salle ; groupes `admin`/`editor`/`staff` non associés et absence de groupe refusés.
  Aucune identité ni session utilisateur créée pour ce contrôle.
- Validation du déploiement : **240 tests Play et 33 tests Back réussis, 2 ignorés**, **28 tests de
  déploiement Python réussis**, TypeScript Play/Back, Svelte, i18n et hooks Git complets.
- La transmission réelle des groupes Cloudron reste à confirmer par déconnexion/reconnexion d'un utilisateur.
  Une connexion ouverte n'est pas expulsée lors d'un changement d'appartenance ; recharger réévalue les tags.
- Avertissement administrateur Matrix `M_INVALID_PARAM` antérieur inchangé.
- Retour arrière : `/Users/johancappi/.local/state/workadventure/deployments/v1.35.3-3cd95387c-5_nd0m6e`.
  La sauvegarde contient les autorisations précédentes (édition globale) et les anciennes images.

## Déploiement précédent — 9 décembre 2026, release v1.35.3

- Release **v1.35.3**, code applicatif **`e0b3e8e64`**, fusionné, validé et poussé sur `origin/master`.
- Play/Back : `registry.eoloa.eu/workadventure-{play,back}:v1.35.3-e0b3e8e64`, construits depuis
  une archive Git pour `linux/amd64`, publiés et vérifiés par tag et digest.
- Map Storage officiel : `thecodingmachine/workadventure-map-storage:v1.35.3`.
- Six services sains, zéro redémarrage ; images, paramètres, ports et volumes vérifiés.
  Trois contrôles successifs de `/`, `/ping` et `/map-storage/ping` réussis.
- Carte `mon-bureau/hall.wam` et `hall.tmj` accessibles en HTTP 200. Catalogue personnalisé inchangé
  par SHA-256 : **32 fichiers**, dont **31 PNG publics** vérifiés après redéploiement.
- Validation : **368 tests applicatifs réussis, 2 ignorés**, **46 tests Python réussis**, TypeScript Play/Back,
  Svelte sans erreur ni avertissement, i18n et hooks Git complets. Contrôle navigateur des avatars
  32/64/128 px, découpage, collision, chargement, aperçus et rendu après zoom réussi.
- Docker Desktop a pu démarrer avec un environnement minimal ; aucune réinitialisation de ses données.
- L'avertissement administrateur Matrix `M_INVALID_PARAM`, déjà connu, persiste. Les parcours réels
  Matrix, 3CX et Meet restent à confirmer avec les comptes utilisateurs.
- Retour arrière : configuration effective et anciennes références sauvegardées dans
  `/Users/johancappi/.local/state/workadventure/deployments/v1.35.3-e0b3e8e64-9pxpmh5y`.
  Sauvegarde supplémentaire du catalogue :
  `/Users/johancappi/.local/state/workadventure/deployments/pre-v1.35.3-20261209-110217`.

## Déploiement précédent — 24 novembre 2026

- Release **v1.35.0**, code applicatif **`daeec7df7`**, fusionné, validé et poussé sur `origin/master`.
- Play/Back : `registry.eoloa.eu/workadventure-{play,back}:v1.35.0-daeec7df7`, construits depuis
  une archive Git pour `linux/amd64`, publiés et vérifiés par tag et digest.
- Map Storage officiel : `thecodingmachine/workadventure-map-storage:v1.35.0`.
- **Six services** : Play, Back, Map Storage, Coturn, Redis et Icon. Uploader et ses variables retirés ;
  aucune modification des autres images, paramètres, ports ou volumes. Aucun LiveKit dans cette stack.
- Trois contrôles successifs réussis : images et paramètres exacts, santé, zéro redémarrage,
  `/`, `/ping` et `/map-storage/ping` en HTTP 200. Deux scripts frontend également accessibles.
- Catalogue et fichiers personnalisés comparés par SHA-256 : **32 fichiers inchangés**, dont
  **31 PNG publics** vérifiés après redéploiement. Volume Woka/compagnons conservé.
- Validation du commit déployé : **244 tests applicatifs réussis, 2 ignorés**, TypeScript Play/Back,
  Svelte sans erreur ni avertissement et i18n. Hooks Git complets réussis. Tests navigateur des
  avatars et du zoom réussis. Outillage final : **26 tests de déploiement + 20 tests Woka Python réussis**.
- Particularité constatée : Portainer standalone a conservé l'ancien conteneur Uploader malgré
  `Prune=true`. Retrait ciblé effectué après contrôle du Compose, de l'identité, de l'image et des labels
  sauvegardés, sans suppression de volumes. Cette procédure est désormais intégrée et testée dans
  `retire_uploader` ; les mises à jour conservent `Prune=false` pour éviter un nettoyage global.
- L'avertissement administrateur Matrix `M_INVALID_PARAM`, déjà connu avant la migration, persiste.
  Les parcours réels Matrix, 3CX et Meet restent à confirmer avec les comptes utilisateurs.
- Retour arrière : configuration effective, inspection et anciennes images sauvegardées dans
  `/Users/johancappi/.local/state/workadventure/deployments/v1.35.0-daeec7df7-b96x_7_a`.
  La restauration recrée aussi Uploader depuis l'ancienne configuration et son image conservée.
- Sauvegarde supplémentaire du catalogue et des images personnalisées avant migration :
  `/Users/johancappi/.local/state/workadventure/deployments/pre-v1.35.0-20261124`.

## Déploiement précédent — 4 novembre 2026

- Release : **v1.34.5**, code applicatif **`db677a761`**, déployé avec
  `npm run prod:deploy -- --release v1.34.5` (avatars 64 pixels et stabilité du rendu après zoom).
- Play et Back : images du fork `registry.eoloa.eu/workadventure-{play,back}:v1.34.5-db677a761`,
  construites depuis une archive Git pour `linux/amd64`, publiées et vérifiées par digest.
- Map Storage et Uploader : images officielles `v1.34.5`.
- Validation : **209 tests applicatifs réussis**, 2 ignorés ; **38 tests Python réussis** ;
  TypeScript Play/Back, Svelte, i18n et lint ciblé réussis.
- Production : sept services démarrés sans redémarrage ; contrôles de santé disponibles au vert ; page,
  `/ping` et `/map-storage/ping` en HTTP 200. Volume Woka, paramètres, ports et autres images conservés.
- L'avertissement d'authentification administrateur Matrix `M_INVALID_PARAM`, antérieur au déploiement,
  reste présent. Les parcours Matrix et Meet avec un compte réel restent à valider.
- Configuration effective, anciennes références d'images et preuves de validation sauvegardées hors du dépôt.
- Sauvegarde du dernier déploiement :
  `/Users/johancappi/.local/state/workadventure/deployments/v1.34.5-db677a761-mv25sm7s`.
- Avatar `custom-adrien-64` (« Adrien 64 ») importé depuis la planche utilisateur de 192 × 256 pixels,
  PNG public identique, identifiant accepté et aucun redémarrage lors de l'import. Les entrées
  préexistantes du catalogue sont conservées. Sauvegarde privée :
  `/Users/johancappi/.local/state/workadventure/deployments/woka-imports/20261104-105630-d7637880`.
- Avatar `custom-johan-128` (« Johan 128 ») importé depuis la planche utilisateur de 384 × 512 pixels,
  PNG public identique, service de validation et absence de redémarrage vérifiés. Sauvegarde privée :
  `/Users/johancappi/.local/state/workadventure/deployments/woka-imports/20261104-102624-09c6ef1e`.
- Lors du déploiement compagnons du 2 novembre, catalogue persistant comparé avant/après redéploiement :
  inchangé, Johan et chiens intégrés disponibles. Chargement dynamique d'un compagnon validé sur une même instance du service déployé, avec un catalogue
  temporaire isolé puis supprimé ; aucun compagnon de test ajouté au catalogue utilisateur.
- Le premier essai d'installation du volume (`6c3797b2b`) a restauré les anciennes images après un écart
  entre les représentations Docker `Binds` et `Mounts`. Contrôle corrigé et testé, puis installation validée.
- Import de Johan par `npm run woka:add -- ... --name Johan --id eoloa-johan --replace` réussi :
  PNG public vérifié, identifiant accepté par le service, catalogue publié et aucun changement d'identifiant
  de conteneur ni de compteur de redémarrage pendant l'import. Sauvegarde privée :
  `/Users/johancappi/.local/state/workadventure/deployments/woka-imports/20261102-100713-9d6eda52`.

## Examen de la v1.36.1 — 21 décembre 2026

Référence figée : tag officiel `v1.36.1`, incluant v1.35.8 et v1.36.0.
Chaque adaptation a été comparée au code de cette release ; le master ultérieur n'est pas intégré.

| Adaptation | Décision après examen |
| --- | --- |
| Présence externe / 3CX | Conserver : aucun producteur équivalent ; transport externe et priorité média conservés. |
| Profil Matrix automatique / manuel | Conserver : aucune option officielle équivalente à `MATRIX_AUTO_SYNC` et à l'action manuelle ; médias officiels inchangés. |
| Reprise / renouvellement Matrix | Conserver : SDK toujours 45.2, sans callback de compatibilité natif ; patch et contrôle du propriétaire nécessaires. |
| Authentification MAS | Adapter le raccordement : conserver le routage séparé, combiner les URLs de callback officielles portant le compte attendu avec `matrixSsoRedirectUrl`. Le jeton administrateur officiel est disponible, mais ne remplace pas le routage utilisateur MAS. |
| Google Meet | Conserver : aucun module équivalent pour les zones existantes ; cycle de vie et isolation média conservés. |
| OpenID / locale | Adapter : adopter les nouvelles connexions/déconnexions officielles, garder le claim de nom et la locale calculée. Logout fournisseur reste désactivé par défaut. |
| Groupes OIDC / édition | Conserver : absence de correspondance configurable équivalente ; UserInfo réévalué, groupes non associés exclus. |
| Invitations externes | Conserver : aucun équivalent auto-hébergé avec TTL, portée carte et révocation ; interface Partager conservée avec les nouveaux conseils. |
| URL de cartes | Conserver : autorisation officielle toujours limitée à `~/` ; support local de `_/` nécessaire. |
| Types d'espace Back | Conserver : l'amont utilise encore `parse`, protection `safeParse` nécessaire. Adopter les optimisations de recherche des utilisateurs et le remplacement des couches Woka officiels. |
| Avatars HD, catalogue, compagnons et Johan | Conserver : aucune résolution variable ni catalogue dynamique équivalent. Adopter les optimisations officielles des sprites et des bulles ; ancien composant de tutoriel supprimé remplacé par le nouveau moteur officiel. |
| CI / construction / déploiement | Conserver : gardes du fork, Sentry optionnel, patches obligatoires et cache npm de construction. Le nouveau stage Brotli concerne l'image front séparée. Aucun ajout de service. |

Sauvegarde préliminaire privée de la configuration effective, des images et des 32 empreintes Woka :
`/Users/johancappi/.local/state/workadventure/deployments/pre-v1.36.1-20261221`.
Back et Map Storage n'ont pas d'adresse IPv6 dans les réseaux Docker effectifs ; les autres paramètres sont conservés.
Validation préparatoire : 305 tests Play et 40 tests Back réussis (2 ignorés), 50 tests Python réussis.
Réinstallation propre : patches Matrix 45.2 et Phaser 4.2 appliqués. Trois tests locaux nécessitant un navigateur
sont explicitement exécutés sous jsdom depuis la migration officielle des tests vers Node.
Chrome : avatars 32/64/128, collisions, aperçus et stabilité du zoom validés.
Contrôle MAS navigateur/desktop : le compte attendu est conservé dans le callback officiel via le routage MAS.
Construction, publication et déploiement réussis depuis `69b66bd84` ; voir le dernier déploiement confirmé.
Validation finale : 289 tests Play, 40 tests Back (2 ignorés), TypeScript/Svelte/i18n et hooks réussis.
Les types i18n et les déclarations iframe doivent être générés avant les hooks après installation propre.
Chrome WebGL/Canvas et parcours invité/révocation en production réussis, empreintes des 32 fichiers inchangées.

## Examen de la v1.35.7 — 15 décembre 2026

Référence figée : `v1.35.7` (`5af4c0558`), incluant v1.35.4, v1.35.5 et v1.35.6.
Le master postérieur (notamment le compte Matrix attendu au SSO) n'est pas intégré.
Un conflit résolu en adoptant le chargement officiel des médias authentifiés dans `WaMatrixProfileService`.

| Adaptation | Décision après examen de v1.35.3..v1.35.7 et du code officiel |
| --- | --- |
| Présence externe / 3CX | Conserver : aucun producteur équivalent ; raccordement `GameScene` et priorité téléphonique conservés malgré les ajouts calendriers. |
| Profil Matrix automatique / manuel | Conserver : aucune option officielle équivalente à `MATRIX_AUTO_SYNC` ou à la synchronisation manuelle d'avatar. Les nouveaux médias authentifiés s'appliquent aux deux parcours. |
| Authentification des images Woka Matrix | Remplacer par `fetchMediaBlob` officiel (#7126) : l'ancien ajout local du header Authorization devient redondant. |
| Reprise / renouvellement Matrix | Adapter : le SDK 45.2 a supprimé `tokenRefreshFunction`. Patch versionné rétablissant ce callback uniquement pour nos sessions de compatibilité, avec types et runtime ; gestion OAuth2 native inchangée. Single-flight et gestion d'expiration du SDK conservées. |
| Authentification MAS | Conserver : l'amont stable ne sépare pas les routes MAS et Synapse ; SSO navigateur/desktop, rotation et logout gardent le routage local. |
| Google Meet | Conserver : pas de module équivalent ; nouveaux paramètres calendrier ajoutés sans retirer Meet ni son isolation des médias. |
| OpenID / locale | Conserver : aucun remplacement de nos claims de nom, de locale ou de renouvellement OAuth. |
| Groupes OIDC / édition | Conserver : aucune correspondance configurable équivalente ; `r-cto` → `editor` reste le seul groupe autorisé. |
| Invitations externes | Conserver : pas d'équivalent auto-hébergé dans cette release ; accès limité à la carte, sans édition ou Matrix, et révocation inchangés. |
| URL de cartes | Conserver : le format `_/` reste absent de l'autorisation officielle. |
| Types d'espace Back | Conserver : l'amont utilise encore `parse`; notre `safeParse` et son test restent nécessaires. |
| Avatars HD, catalogue, compagnons et Johan | Conserver : pas de résolution variable ni catalogue dynamique équivalent. Vérification navigateur avec le rendu Phaser réel et empreintes des fichiers persistants. |
| CI / construction / déploiement | Conserver : gardes du fork, Sentry optionnel, archive Git et contrôles Portainer. Le patch SDK est appliqué par `npm ci` avant le bundling frontend ; pas de nouveau service ni de migration de données. |

Sauvegarde préliminaire privée de la stack effective, des images et des empreintes du catalogue :
`/Users/johancappi/.local/state/workadventure/deployments/pre-v1.35.7-20261215`.
Les 32 fichiers personnalisés sont présents avant mise à jour. Production précédente : v1.35.3-b64c02654.
Les premiers tests ont reproduit une perte de renouvellement sous SDK 45.2 ; les mêmes tests passent
avec le patch, y compris les nouvelles régressions concurrence et reprise après erreur réseau.
Le contrôle Chrome des avatars 32/64/128, collisions, aperçus et zoom est réussi. Le rendu réel des
bulles est vérifié en WebGL et Canvas : affichage, masquage, verrouillage, destruction et absence de
texture de rayon résiduelle. Réinstallation propre des dépendances avec application du patch SDK exigée
avant validation ; la construction Docker refuse explicitement un patch non applicable.

## Examen de la v1.35.3 — 9 décembre 2026

Référence figée : tag officiel `v1.35.3` (`8bac92e26`), incluant v1.35.1 et v1.35.2.
Fusion sans conflit depuis notre v1.35.0. Les changements ultérieurs de master, notamment
l'authentification administrateur Matrix par jeton, ne font pas partie de cette mise à jour.

| Adaptation | Décision après examen de v1.35.0..v1.35.3 et du code officiel |
| --- | --- |
| Présence externe / 3CX | Conserver : aucun producteur externe équivalent ; l'amont remplace `beforeunload` par `pagehide`, sans modifier notre priorité téléphonique ni le transport des événements. |
| Profil Matrix | Conserver : aucune option officielle équivalente à `MATRIX_AUTO_SYNC` ou à la synchronisation manuelle d'avatar. |
| Reprise / renouvellement Matrix | Conserver : wrapper et reprise SSO inchangés dans ces releases ; les changements officiels portent sur le dialogue de vérification et le retrait d'une méthode serveur inutilisée. |
| Google Meet | Conserver : pas de module auto-hébergé équivalent ; cycle de vie et isolation des médias préservés. La compatibilité desktop signalée le 26 novembre reste hors périmètre de cette release. |
| OpenID / locale | Conserver : claim de nom et protection de la locale inchangés en amont. |
| URL de cartes | Conserver : support `/_/` toujours absent de l'autorisation officielle. Utiliser une URL de fichier WAM, par exemple `/~/mon-bureau/hall.wam`, et non un dossier. |
| Types d'espace Back | Conserver : l'amont utilise encore `parse` ; notre protection Node 24 reste nécessaire. |
| Avatars haute résolution | Conserver : chargement/découpage et canvas spécifiques non remplacés par l'amont. Le patch Phaser officiel est actualisé pour corriger les premières colonnes de tuiles GPU. |
| Catalogue Woka / compagnons et avatar Johan | Conserver : aucun équivalent officiel ; données, volume, ressources et identifiants inchangés. |
| CI / construction / déploiement | Conserver : gardes de publication, construction sans secrets Sentry, cache npm et contrôles Portainer restent nécessaires. Pas de nouveau service ni de migration de données. |

Sauvegarde préliminaire de la stack effective, des références d'images et du catalogue personnalisé :
`/Users/johancappi/.local/state/workadventure/deployments/pre-v1.35.3-20261209-110217`.
La production relevée utilise six services et les images v1.35.0-déployées le 24 novembre.
Validation préliminaire : 83 tests Back, 41 tests frontend ciblés et 46 tests des outils Python passent. Le contrôle navigateur des avatars 32/64/128 px passe. Le patch Phaser officiel est appliqué par `npm ci`. Le setup Vitest fournit un stockage mémoire lorsque Node expose un `localStorage` indisponible, pour les nouveaux tests officiels. Les contrôles complets et le déploiement sont réussis (voir le dernier déploiement confirmé) ; les vérifications avec des comptes réels restent distinctes des tests automatisés.

## Examen de la v1.35.0 — 24 novembre 2026

Référence figée : tag officiel `v1.35.0` (`621f2bf29`). Le master amont postérieur à cette
release n'est pas intégré. La production relevée avant migration utilise Play/Back
`v1.34.5-00b17c25a`, Map Storage/Uploader `v1.34.5` et sept services. Aucun LiveKit n'est
configuré dans cette stack ; aucune mise à jour de LiveKit n'y est donc nécessaire.

| Adaptation | Décision après examen du code officiel v1.35.0 |
| --- | --- |
| Présence externe / 3CX | Conserver : pas de producteur externe équivalent. La priorité téléphone reste au-dessus du nouveau statut IDLE ; régression sur les contraintes réelles de capture et le retour IDLE en fin d'appel. |
| Profil Matrix | Conserver : pas de `MATRIX_AUTO_SYNC` officiel ni d'action manuelle équivalente. |
| Reprise et renouvellement Matrix | Conserver : le wrapper officiel ne reprend pas l'appareil après SSO et ne raccorde pas le renouvellement persistant. Correctif local sauvegardé dans `b3710f392` avant fusion. |
| Google Meet | Conserver : pas de module auto-hébergé équivalent ; cycle de vie des zones et suspension des médias conservés. |
| OpenID / locale | Conserver : choix du claim d'affichage et protection de la locale spécifiques. |
| URL de cartes | Conserver : l'autorisation officielle ne couvre encore que `/~/` ; le support `/_/` reste nécessaire. |
| Types d'espace Back | Conserver : validation officielle toujours par `parse`, protection Node 24 nécessaire. |
| Avatars haute résolution | Conserver : découpage officiel fixe ; adaptation du canvas préservée avec la nouvelle navigation. |
| Catalogue Woka et compagnons | Conserver : aucun catalogue persistant équivalent ; volume et identifiants existants préservés. |
| Avatar personnel Johan | Conserver : ressource absente de l'amont ; catalogue dynamique prioritaire inchangé. |
| CI du fork | Adapter : retrait du job Uploader, gardes de publication officielle conservées pour les quatre jobs restants. Options ESLint des tests unifiées pour que la configuration Electron soit reconnue quel que soit l’ordre des fichiers. |
| Docker / déploiement | Adapter : Dockerfile officiel toujours lié aux secrets Sentry ; exception locale conservée. Retrait contrôlé du service Uploader et de ses variables, conservation des volumes et retour arrière vers les sept anciens services. |

La configuration effective, les images et l'inspection initiale sont sauvegardées hors dépôt dans
`~/.local/state/workadventure/deployments/pre-v1.35.0-20261124`. Le script construit depuis
une archive Git, valide le Compose candidat, supprime explicitement le seul conteneur Uploader sauvegardé devenu orphelin
sans supprimer ses volumes, puis contrôle exactement les six services attendus.
Les fichiers Compose/Traefik locaux sont également nettoyés ; ils ne remplacent pas la stack effective.

Validation : TypeScript Play/Back, Svelte (0 erreur, 0 avertissement), i18n, 26 tests de
déploiement et 20 tests Woka Python réussis. Tests ciblés Matrix/Meet/présence/profil exécutés
(236 réussis au premier passage ; corrections des mocks de configuration et de stockage validées
par 42 tests ciblés, incluant le retour IDLE après un appel). Back : 33 tests réussis, 2 ignorés.
Avatars vérifiés dans Chrome/Phaser : poses 32/64/128, collisions, cache, aperçus et zoom.
Les vérifications applicatives avec des comptes réels restent nécessaires
pour Matrix, Meet, 3CX et les avatars ; les contrôles automatisés ne les remplacent pas.

## Examen de la v1.34.5 — 2 novembre 2026

La comparaison officielle `v1.34.4..v1.34.5` ne modifie que
`play/src/front/Chat/Components/Room/MessageInputBar.svelte` : la limite des transferts de fichiers ne bloque
plus les messages texte sans pièce jointe. Ce correctif officiel est adopté sans adaptation.

Chaque adaptation a été comparée à cette release et à son code auto-hébergé :

| Adaptation                 | Décision et vérification                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Présence externe / 3CX     | Conserver : aucune configuration ou implémentation officielle équivalente ajoutée.                                         |
| Contrôle du profil Matrix  | Conserver : l'amont ne fournit pas `MATRIX_AUTO_SYNC` et l'action manuelle attendue.                                       |
| Reprise de session Matrix  | Conserver : le parcours officiel échange toujours le token SSO sans le contrôle de reprise ajouté dans `4fc1d8768`.        |
| Salles Google Meet         | Conserver : absence du module de zones `googleMeet` dans le code officiel auto-hébergé.                                    |
| Nom et locale OpenID       | Conserver : la sélection du claim d'affichage et la protection de la locale restent spécifiques.                           |
| URL des cartes             | Conserver : l'autorisation d'édition officielle reste limitée au motif `/~/`, sans le format `/_/` requis.                 |
| Types d'espace Back        | Conserver : l'amont utilise encore `parse`, sans conversion de l'erreur pour Node 24.                                      |
| Construction / déploiement | Conserver : le Dockerfile officiel lit encore les secrets Sentry obligatoires ; la stack effective reste externe au dépôt. |

Aucune adaptation n'est devenue redondante dans cette release ; aucune migration de configuration ou de
cartes n'est nécessaire. La validation fonctionnelle avec un compte réel pour la reprise Matrix et Meet reste
à effectuer après déploiement.

## Inventaire à réexaminer à chaque synchronisation

### Avatars en poses de 64 et 128 pixels — déployés, essai en jeu à confirmer

- Planches 192 × 256 ou 384 × 512 pixels, trois colonnes et quatre directions, reconnues après décodage de l'image par
  `WokaSpriteSheetFile`. Les 297 textures intégrées de 96 × 128 restent découpées en poses de 32 pixels.
- `SuperLoaderPlugin.wokaSpritesheet` couvre le chargement à la demande, les joueurs distants et le cache.
  `createWokaSprite` garde la taille logique de 32 pixels dans le monde et les vignettes de profil ;
  l'aperçu Svelte découpe les poses selon les dimensions réelles. Aucun changement de protocole réseau.
- Commande `woka:add` : avatars 32, 64 ou 128 pixels par pose, contrôle préalable du support serveur pour
  les avatars 64/128. Les compagnons restent en 32 pixels. [Documentation](docs/others/self-hosting/custom-wokas.md).
- `WaScaleManager` garde un canvas natif dès qu'un avatar 64/128 est chargé. L'ancien retour à un
  canvas réduit en fin de zoom écrasait les détails. Le zoom reste effectué par la caméra et les
  sessions sans avatar détaillé conservent le mode réduit. Les événements de chargement sont nettoyés
  lors du remplacement ou de la destruction du jeu. Les appels sans caméra utilisent la caméra active.
- Validation : test réel dans Chrome/Phaser en Canvas puis WebGL, 12 poses par résolution, taille affichée
  32 × 32, corps de collision 16 × 16, animation, chargement à la demande/cache et 12 aperçus Svelte.
  Reproduction : `node contrib/tools/test-woka-resolution.mjs`. Tests Python de grille et d'import HD.
- Test WebGL répété avec la planche utilisateur, comparaison exacte des pixels des quatre aperçus aux
  poses source ; import « Johan 128 » réalisé après le déploiement du 4 novembre 2026. L'ancien avatar
  Johan reste disponible. Un rechargement complet des clients est nécessaire pour utiliser le nouveau
  découpage ; le choix et la marche dans une carte réelle restent à confirmer par l'utilisateur.
- Essai 64 : planche Adrien fournie par l'utilisateur, validée en WebGL aux DPR 1 et 2. Le test
  reproduit le canvas réduit des avatars 32, puis vérifie le passage au natif au chargement du 64 et
  sa stabilité en fin de zoom et lors d'un appel sans caméra. Extension et correctif déployés puis
  « Adrien 64 » importé le 4 novembre 2026 ; la confirmation visuelle dans une carte réelle reste à faire.
- **Retrait possible :** résolution variable officiellement supportée dans tous ces parcours ; conserver
  la compatibilité avec les sprites 128 déjà importés et leur taille dans les cartes.

### Workflows GitHub de publication officielle — adaptés au fork

- `build-test-and-deploy.yml` et `release-chart.yml` sont réservés au dépôt
  `workadventure/workadventure` : registres officiels, Kubernetes et chart Helm ne correspondent pas au
  déploiement Eoloa. Leurs jobs dépendants sont ignorés sur le fork ; `continuous_integration.yml`
  reste actif pour les constructions, vérifications et tests du code. Les E2E Docker/Kubernetes de
  cette chaîne officielle ne tournent donc pas sur le fork.
- Les cinq appels de construction déclarent `contents: read` et `packages: write`, conformément aux
  permissions demandées par le workflow imbriqué, pour éviter son rejet avant le démarrage des jobs.
- Diagnostic du 2 novembre 2026 : CI du commit `bee0c081b` réussie ; workflow Docker rejeté avec
  « requesting 'packages: write', but is only allowed 'packages: read' » ; publication Helm échouée.
- Le déploiement Eoloa reste assuré par `npm run prod:deploy`, sans modification de la production lors
  de l'adaptation des workflows. Vérifier ces gardes à chaque synchronisation amont.
- **Retrait possible :** workflows officiels adaptés aux forks, sans publication ni secrets de
  l'infrastructure WorkAdventure, et validation compatible avec la procédure Eoloa.

### Catalogue Woka persistant — déployé le 2 novembre 2026

- Commande : `npm run woka:add -- fichier.png --name "Nom"`, avec `--id` et `--replace` pour conserver
  un identifiant lors d'une modification. [Procédure](docs/others/self-hosting/custom-wokas.md).
- Extension compagnons : `--type companion` ajoute un animal qui suit le joueur dans le sélecteur des
  compagnons. Catalogue `companions` facultatif, compatible avec les données Woka existantes ; extension
  déployée le 2 novembre 2026, avec conservation du volume et du catalogue de Johan.
- Code : `CustomWokaCatalog.ts`, `CustomWokaController.ts`, `LocalWokaService.ts` et
  `contrib/tools/woka-add.py`. Les Woka personnels complètent le catalogue local, sans API admin externe.
- Données hors image Docker : volume externe `workadventure_custom-wokas`, monté dans
  `/var/lib/workadventure/wokas`. Installation initiale par `prod:deploy -- --enable-custom-wokas` ;
  déploiements suivants sans cette option. Aucun redémarrage lors des imports.
- Import : validation PNG, sauvegardes privées, verrou distant, noms de fichiers par hash et publication
  atomique du catalogue après vérification HTTP du PNG. Les couches intégrées restent protégées.
- Validation : 16 tests Python d'import, 18 tests de déploiement et 13 tests de catalogue/routes Play,
  incluant les compagnons, les remplacements et la préservation des avatars existants.
  Import de Johan validé en production sans changement de conteneur ni redémarrage.
- L'installation vérifie la représentation Docker des volumes nommés via `HostConfig.Mounts`, avec
  `Binds` inchangé ; ce cas a été corrigé et couvert après le premier essai d'installation.
- **Retrait possible :** catalogue dynamique officiel disponible en auto-hébergement avec import en ligne
  de commande et persistance. Migrer les données et conserver les identifiants déjà sélectionnés.

### Woka personnel Johan — déployé le 2 novembre 2026

- Personnage complet `eoloa-johan` (nom affiché : `Johan`) désormais importé dans la collection persistante
  **Eoloa**. Son entrée intégrée dans `play/src/pusher/data/woka.json` reste en secours pour le retour arrière ;
  le catalogue dynamique la remplace sans doublon et conserve l'identifiant des sélections existantes.
- Ressource : `play/public/resources/characters/pipoya/bonhomme-chauve-barbe-lunettes-v2.png`.
- Validation : PNG transparent de 96 × 128 pixels, grille de 3 × 4 cases de 32 pixels ; ordre visuel
  bas, gauche, droite, haut conforme aux animations. Déclaration JSON et unicité de l'identifiant vérifiées.
- Conserver cette ressource et sa déclaration lors des synchronisations ; le catalogue officiel ne fournit
  pas cet avatar personnel. La sélection et la marche en jeu restent à valider après déploiement de Play.

### Présence externe et téléphonie 3CX — actif

**Besoin :** synchroniser la disponibilité avec les appels 3CX via le producteur WebSocket n8n.

- Depuis la migration du 6 novembre 2026 : module `external-presence` sur l'API existante
  `POST /external-module/event`, secret dédié `EXTERNAL_PRESENCE_API_TOKEN`. Routage par identité
  dans `ExternalPresenceService.ts` et `PusherRoom.ts`, transport `externalModuleMessage` existant.
- Front : `ExternalPresenceSync.ts`, `ExternalPhoneStore.ts`, `MediaStore.ts`, `RoomConnection.ts`.
  Présence téléphonique prioritaire sur les statuts orange et les autres disponibilités,
  transitoire, sans écraser ni enregistrer le statut manuel ; retour à la situation courante
  en fin d'appel. Régressions BUSY/AWAY et activité externe testées. Libellé français
  `BACK_IN_A_MOMENT` conservé : « 📞 Au téléphone ».
- Construction Play : réutilisation temporaire du cache de tarballs du builder pour l'installation
  npm de production, à la suite d'un timeout réseau de construction ; dépendances amd64 réinstallées.
- Polling navigateur, GET de présence, client 3CX direct et anciennes variables retirés.
  n8n reste seul consommateur 3CX ; snapshots périodiques du producteur pour contrôle de fraîcheur.
- Cache ciblé, état à l'entrée dans une salle, séquences monotones et rejet des doublons/retards.
  Expiration locale après 120 s : UNKNOWN conservateur. Aucun secret téléphonique côté navigateur.
- Correctif producteur n8n du 12 novembre 2026 : omission des UNKNOWN frais dus
  seulement à DISCONNECTED/RESYNC, sans renouveler le délai du cache Play.
  Les lots UNKNOWN des 74 postes à 11 h 33 et 11 h 37 CET correspondaient à des
  réouvertures du micro 728/807 ms après : ils étaient interprétés comme une
  occupation téléphonique et interrompaient les bulles. Seul le SELECT de
  correspondance n8n change ; appels réels et expiration 120 s préservés.
  Tests SQL, module 3CX et cache Play réussis ; conversation réelle après
  publication restant à confirmer. Aucun redéploiement Play/Back.
- [Contrat, configuration, limites et retour arrière](docs/others/self-hosting/external-presence.md).
  Une seule instance Play requise tant qu'aucun bus partagé n'est raccordé.
- Validation : tests du service, de l'authentification et de la disponibilité dérivée réelle ;
  SQL n8n sur MariaDB isolée. Un appel réel reste nécessaire après déploiement pour valider
  l'ensemble 3CX → n8n → WorkAdventure.
- **Retrait possible :** intégration officielle disponible en auto-hébergement couvrant le même
  producteur et les règles d'identité, de disponibilité et de fraîcheur.

### Contrôle du profil Matrix — actif

**Besoin :** conserver la possibilité de désactiver la synchronisation automatique du nom/avatar WOKA
vers Matrix, tout en permettant une synchronisation manuelle de l'avatar.

- Code : `play/src/front/Chat/Connection/Matrix/MatrixChatConnection.ts`,
  `services/WaMatrixProfileService.ts`, `play/src/front/Chat/Connection/ChatConnection.ts`,
  composants `play/src/front/Components/Woka/` et configuration `MATRIX_AUTO_SYNC`.
- Origine de l'option : `6e94e15b9`, adaptée lors des fusions ultérieures.
- Documentation : [intégration Matrix](docs/others/self-hosting/matrix.md).
- Validation : avec `MATRIX_AUTO_SYNC=false`, absence de modification automatique du profil ; synchronisation
  manuelle toujours utilisable ; avec l'option active, synchronisation normale ; une erreur de profil ne doit
  pas empêcher l'ouverture du chat. Tests dans `MatrixChatConnection.test.ts`.
- **Retrait possible :** contrôles officiels équivalents, incluant l'action manuelle et le comportement en cas
  d'erreur. Prévoir la compatibilité ou la migration de `MATRIX_AUTO_SYNC` avant de supprimer l'option locale.
- Particularité de déploiement à conserver : `MATRIX_API_URI` désigne la racine du serveur, sans suffixe
  `/_matrix`, puisque WorkAdventure ajoute le chemin API.

### Reprise de session Matrix après SSO — déployée, validation utilisateur restante

**Besoin :** éviter qu'une réauthentification WorkAdventure crée systématiquement un nouvel appareil Matrix
et impose une nouvelle vérification dans Element.

- Code : `MatrixClientWrapper.resumeSessionOrExchangeLoginToken()` et appel dans
  `play/src/front/Phaser/Game/GameManager.ts`.
- Une session n'est reprise que si son propriétaire correspond à l'utilisateur WorkAdventure authentifié,
  si ses identifiants sont présents, si aucun nettoyage des stores n'est requis et si `/account/whoami`
  confirme l'utilisateur Matrix et l'appareil enregistrés.
- Une session révoquée est remplacée ; un incident réseau ou une limitation temporaire ne crée pas de nouvel
  appareil. Une déconnexion explicite reste une vraie déconnexion Matrix. La première vérification, un nouveau
  navigateur ou l'effacement des données peuvent toujours nécessiter une vérification.
- Correctif local du 13 novembre 2026, déployé et vérifié le 10 décembre 2026 : demande de jetons renouvelables au login et
  raccordement de `tokenRefreshFunction` au SDK, pour le chat et le contrôle `/account/whoami` du retour SSO.
  Les jetons renouvelés sont enregistrés avant leur utilisation pour permettre la réouverture suivante.
  Une erreur réseau, une limitation ou une erreur serveur pendant le renouvellement ne déconnecte pas le client ;
  une réponse tardive ne peut pas écraser une session dont le propriétaire ou les identifiants ont changé.
  Les sessions déjà ouvertes sans jeton de renouvellement nécessiteront une nouvelle connexion pour en obtenir un.
  Tests avec le vrai SDK et un serveur HTTP simulé : expiration, rotation puis réouverture, retour SSO,
  panne réseau, limitation, erreur serveur, révocation et changement de propriétaire.
  Ce défaut reproduit est une cause possible du signalement utilisateur de reconnexion après fermeture ;
  la cause exacte dans le navigateur et la validation en production restent à confirmer.
- Validation actualisée le 2 novembre 2026 : **163 tests Matrix et Google Meet réussis**, TypeScript et Svelte sans erreur ni avertissement. Tests de reprise,
  changement de compte, données incomplètes, révocation et erreur réseau dans `MatrixClientWrapper.test.ts`.
  Le comportement avec un compte réel reste à confirmer après déploiement.
- **Retrait possible :** reprise officielle préservant l'appareil et ses clés, avec contrôle du propriétaire
  sur navigateur partagé et gestion des sessions invalides. Conserver ou adapter ces tests de comportement
  pour l'implémentation officielle, plutôt que maintenir deux parcours de connexion.

### Salles Google Meet — déployées, validation utilisateur restante

**Besoin :** représenter une réunion Meet dans WorkAdventure, ouvrir Meet dans un onglet et suspendre les
médias WorkAdventure pendant la participation déclarée.

- Commit : `80bf3c9e6`.
- Code : `play/src/front/ExternalModule/GoogleMeet/`, `Stores/ExternalMeetingStore.ts`, raccordement dans
  `GameScene.ts`, cycle des extensions, contraintes de capture/partage et lecture audio.
- Propriété de zone : `type: "extensionModule"`, `subtype: "googleMeet"`, données `{ title, url }`.
- Documentation et limites : [salles Google Meet](docs/map-building/google-meet.md).
- **Limite importante :** liens renseignés à l'avance. Aucune création automatique de Meet, aucune intégration
  OAuth Google, aucune observation des participants réels ni du raccrochage dans Meet. L'isolation de sessions
  confidentielles avec comptes rendus IA n'est pas assurée par ce module à lien fixe.
- Validation : tests `GoogleMeetSession`, `GoogleMeetPanel`, `GoogleMeetMedia`, règles de zones et analytics ;
  panneaux ordinateur/mobile, blocage de fenêtre, sortie de zone et restitution des préférences médias.
- **Retrait possible :** équivalent officiel disponible dans le code auto-hébergé, et pas seulement dans
  l'offre SaaS. Préserver ou migrer les zones déjà enregistrées avant de supprimer le module et ses raccordements.

### OpenID, noms affichés et langue — actif

- `play/src/pusher/services/OpenIDClient.ts` utilise `OPID_DISPLAY_NAME_CLAIM` pour le nom affiché.
- `play/src/pusher/controllers/AuthenticateController.ts` empêche les données brutes du fournisseur de
  réécrire la locale déjà calculée pour la réponse `/me`.
- Configuration et tests : validateurs front/pusher, `play/tests/pusher/AuthenticateControllerMe.test.ts`,
  `OpenIDClientRefresh.test.ts`, `EnvironmentVariable.test.ts`.
- Repères : `0fb490232` et fusions `cf6383b97`, `ebe200704`, `8adc90949`.
- **Retrait possible :** même sélection du nom affiché et de la locale dans l'amont. Vérifier les claims
  réellement utilisés et les sessions renouvelées avant de retirer les adaptations ; ne pas recopier un
  correctif de refresh token déjà présent dans la release officielle.

### Groupes OIDC vers tags — configuration r-cto

- `OPENID_TAGS_MAPPING` définit un objet JSON de correspondance groupe → liste de tags.
  Lorsqu'il est configuré, seuls les tags explicitement associés sont transmis ; les groupes non associés,
  y compris des noms `admin` ou `editor`, ne donnent aucun droit. Sans configuration, les tags directs sont conservés.
- Production confirmée le 9 décembre 2026 (`3cd95387c`) : claim `groups`, scope `groups` ajouté, correspondance `{"r-cto":["editor"]}`.
  `MAP_EDITOR_ALLOW_ALL_USERS=false` et `MAP_EDITOR_ALLOWED_USERS` vide retirent les autorisations globales
  et nominatives. Les membres du groupe exact `r-cto` peuvent éditer ; les autres restent visiteurs.
- Les claims invalides ne donnent aucun tag ; une configuration JSON invalide empêche le démarrage.
  `/me` réévalue les tags depuis UserInfo même sans renouvellement OAuth et renouvelle le JWT si les droits changent.
  Une connexion déjà ouverte n'est pas expulsée : recharger la page pour réévaluer les droits.
- Validation ciblée : correspondances, groupes non autorisés, claims invalides, retrait d'un groupe,
  login et renouvellement, autorisation LocalAdmin pour les URLs `~/` et `_/`, migration Compose et retour arrière.
- Déploiement et simulation dans le code serveur réussis ; l'appartenance réelle doit être vérifiée par une nouvelle connexion Cloudron.
- **Retrait possible :** correspondance officielle configurable avec exclusion des groupes non associés,
  validation et actualisation des tags au contrôle de session dans l'édition auto-hébergée.

### Invitations externes temporaires — actif

- `GUEST_INVITES_ENABLED` active un accès invité distinct du SSO obligatoire ; désactivé par défaut.
  `GUEST_INVITES_ORIGIN` fournit l’origine publique lorsque `FRONT_URL` est relatif. Play est raccordé au Redis existant.
  Les membres OIDC actuellement porteurs du tag `editor` (groupe `r-cto`) créent et révoquent leurs propres liens
  dans le panneau Partager. Choix de durée : 1 h, 8 h, 24 h ou 7 jours ; une invitation peut accueillir plusieurs personnes.
- Liens avec secret aléatoire 256 bits dans le fragment URL ; seul le hash est stocké dans Redis, avec TTL.
  Portée exacte : une carte WAM `~/` de l'origine Play. Les formats `_/` ne sont pas pris en charge pour créer des invitations.
- Page `/guest` : prénom puis entrée sans Cloudron. JWT invité distinct, sans jeton OAuth/Matrix ni tags,
  expiration bornée par celle du lien. Contrôle du lien dans `/me`, `/map`, la vérification JWT et l'ouverture WebSocket.
  Édition, enregistrement et gestion d'invitations explicitement refusés aux invités, même si les autorisations
  générales changent. Le chat Matrix authentifié n'est pas fourni aux invités.
- Révocation locale immédiate des connexions suivies ; expiration et révocation depuis un autre processus
  contrôlées toutes les 15 secondes. Redis indisponible : accès refusé, aucun repli sur un accès anonyme global.
- JWT invité en `sessionStorage` ; jeton Cloudron existant préservé en `localStorage`. Liens affichés lors de
  leur création seulement ; la liste permet la révocation sans restituer le secret.
- Tests : cycle de vie, TTL, révocation, propriétaire, origine/carte, JWT sans privilèges, parcours HTTP complet,
  anonymat global toujours interdit, accès inter-carte refusé, absence d'édition et isolation du stockage navigateur.
- Déployé le 9 décembre 2026 depuis `f26fd4a46`. Parcours invité et révocation validés dans Chrome en production.
- **Retrait possible :** invitations officielles disponibles dans l'édition auto-hébergée avec les mêmes garanties,
  compatibles avec le SSO Cloudron et les restrictions de groupes.

### Formats d'URL des cartes en auto-hébergement — actif

- `play/src/pusher/services/LocalAdmin.ts` accepte les chemins `~/…` et `_/…` pour déterminer les droits
  d'édition ; origine `11ba04bbc`.
- Validation : tester les deux formats avec les droits d'un éditeur et ceux d'un utilisateur sans ces droits.
- **Retrait possible :** gestion officielle des deux formats avec les mêmes décisions d'autorisation.
  Vérifier les groupes capturés et les indices utilisés si une expression régulière est remplacée.

### Validation des types d'espace Back — actif

- `back/src/Model/Space.ts` transforme un type d'espace invalide en erreur standard après `safeParse`,
  afin d'éviter le problème de journalisation observé avec Node 24 ; conservé dans `ebe200704` et `8adc90949`.
- Test : `back/tests/Space.test.ts`.
- **Retrait possible :** l'amont refuse correctement ces valeurs et son traitement/journalisation de
  l'erreur fonctionne avec la version Node utilisée. Ne pas supprimer la validation avec le contournement.

### Construction et fichiers de déploiement — actifs, à distinguer de la production

- `play/Dockerfile` permet la construction sans les secrets Sentry obligatoires de l'ancienne étape ;
  origine `036fac52c`. L'ancien réglage de mémoire `7b6692f55` doit être réévalué sur le Dockerfile courant,
  pas réappliqué mécaniquement.
- `prod-docker-compose.yml` et `prod-traefik.yml` sont des configurations propres au déploiement.
  Ils ne sont pas la source de vérité de la stack effective et ne doivent pas recevoir de secrets.
- `contrib/tools/deploy-production.py` automatise le déploiement et le retour arrière, avec les accès
  Portainer locaux et le trousseau Docker. Commandes `npm run prod:check`, `prod:deploy` et `prod:rollback` ;
  [procédure et prérequis](docs/others/self-hosting/eoloa-deployment.md). Les jetons restent nécessaires à
  l'authentification mais ne sont plus recopiés à chaque exécution. Tests de protection des secrets,
  préservation des paramètres et refus d'un retour arrière sur une stack modifiée dans
  `contrib/tools/test_deploy_production.py` (16 tests réussis). Le contrôle distingue les variables Docker
  sans valeur, vides et absentes ; correction issue du premier essai de déploiement avec la commande.
  `prod:check` vérifié avec les accès existants.
- Validation : construction depuis une archive du commit, pour `linux/amd64`, puis procédure de déploiement
  et contrôles décrits dans les consignes locales. Garder les références d'images de retour arrière hors du dépôt.
- **Retrait possible :** construction officielle utilisable dans notre environnement sans secrets de
  télémétrie obligatoires. Migrer les paramètres de déploiement avant de retirer leurs fichiers locaux.

### Authentification Matrix déléguée à MAS — correctif du 10 décembre 2026

**Besoin :** après la migration Cloudron Synapse 2.0.0, les routes `login` sur `matrix.eoloa.eu`
renvoient `M_UNRECOGNIZED`, tandis que MAS les expose sur `account.eoloa.eu`.

- Ajout optionnel `MATRIX_AUTHENTICATION_URI` : SSO navigateur/desktop, échange du jeton,
  renouvellement et déconnexion passent par l'API de compatibilité MAS. Le login administrateur
  utilise la même adresse ; les autres API Synapse gardent leur URL initiale.
- Routage limité aux chemins d'authentification du homeserver configuré ; pas de transfert
  des messages, médias ou jetons d'autres homeservers. Le choix du fournisseur est laissé à MAS.
- Sessions, appareils, clés, rotation des jetons et synchronisation manuelle/automatique du profil
  sont conservés. Le parcours Synapse classique reste disponible sans cette variable.
- Validation : tests avec le vrai SDK et deux serveurs HTTP distincts (login, rotation, identité,
  salles et logout), conservation des requêtes/signaux, callbacks navigateur/desktop,
  configuration de déploiement et tests Matrix existants. Connexion réelle avec un compte requise
  après déploiement. MAS est utilisé en mode de compatibilité, pas en OAuth Matrix natif.
- **Retrait possible :** routage corrigé dans Cloudron ou support officiel MAS couvrant ces parcours.
  Supprimer alors l'option de production après validation, sans effacer les stores de chiffrement.

- Déploiement Eoloa du 10 décembre 2026 : Play/Back du commit `b64c02654`,
  tags `v1.35.3-b64c02654`, Map Storage officiel `v1.35.3`. Six services, images,
  paramètres et endpoints validés ; `MATRIX_AUTHENTICATION_URI=https://account.eoloa.eu`
  exposée au navigateur, `MATRIX_AUTO_SYNC=false` conservée.
- Validation du déploiement : 257 tests Play et 33 tests Back réussis (2 ignorés), TypeScript,
  Svelte sans erreur/avertissement, i18n et 30 tests du script de déploiement réussis.
  CORS et accès à la page SSO MAS vérifiés avec Chrome. Connexion complète avec le compte
  utilisateur et échange de messages restant à confirmer.
- Diagnostic de l'ancien avertissement administrateur : `MATRIX_ADMIN_USER` et
  `MATRIX_ADMIN_PASSWORD` sont tous deux absents de la stack effective. MAS répond désormais
  `M_BAD_JSON` à cette tentative vide (auparavant `M_INVALID_PARAM` sur Synapse).
  Aucun identifiant n'a été ajouté ni inventé ; ce point est distinct du SSO utilisateur.
- Retour arrière privé :
  `/Users/johancappi/.local/state/workadventure/deployments/v1.35.3-b64c02654-8lnicb5c`.

## Procédure de synchronisation avec le dépôt officiel

1. Partir d'un état Git identifié et distinguer les changements non commités. Choisir une référence officielle
   précise. Mettre à jour les références distantes et lire les changements de la release.
2. Pour **chaque entrée** ci-dessus, examiner le code, les tests et la disponibilité auto-hébergée de l'amont.
   Un nom similaire, une annonce commerciale ou l'absence de conflit Git ne prouve pas l'équivalence.
3. Décider : **conserver**, **adapter**, **remplacer partiellement** ou **retirer**. En cas de remplacement,
   décrire la migration des variables, données de carte, sessions et usages existants.
4. Intégrer la release puis retirer les morceaux redondants : implémentation, raccordements, variables,
   traductions, documentation et tests qui ne servent que l'ancien code. Conserver les tests de comportement
   utiles, en les adaptant au code officiel. Ne pas réinitialiser les données pour contourner une migration.
5. Exécuter les tests ciblés, vérifications TypeScript/Svelte/i18n et constructions pertinents. Contrôler les
   parcours utilisateurs listés dans l'inventaire, notamment les options désactivées et les erreurs réseau.
6. Mettre à jour ce fichier : référence officielle, décision par adaptation, limites restantes et preuves de
   validation. Pour une adaptation retirée, ajouter une ligne à l'historique ci-dessous avec la référence
   officielle qui la remplace et le commit local de retrait.

Pour retrouver les écarts sans confondre historique officiel et adaptations locales :

```sh
git diff --name-status v1.36.1 HEAD
git diff --stat v1.36.1 HEAD
git log --first-parent --oneline
```

Remplacer `v1.36.1` par la référence mise à jour en tête de ce fichier. Examiner aussi `git diff` pour les
changements en cours. La comparaison est un outil d'inventaire : ne pas remettre en bloc tous les fichiers
à la version officielle, ni considérer chaque ancien commit comme un correctif encore nécessaire.

## Historique des adaptations retirées

15 décembre 2026 : chargement Woka Matrix avec ajout local du header Authorization remplacé par
`fetchMediaBlob` officiel, PR #7126 (`c57a692d1`), inclus dans v1.35.7. Retrait dans la fusion `17f989461`.
Aucune migration de données ou de configuration. Tests officiels des médias et tests du profil conservés.
Le contrôle automatique/manuel du profil reste une adaptation distincte et nécessaire.

Format à utiliser : date ; adaptation ; release/PR/commit officiel de remplacement ; commit local de retrait ;
migration éventuelle ; validation effectuée.
