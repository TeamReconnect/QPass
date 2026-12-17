# QPass — Aide et conseils de sécurité

**QPass v1.2.2** · Auteur : Reconnect Dev

Le document [`README.md`](./README.md) contient l'installation et les détails techniques, [`SECURITY.md`](./SECURITY.md) le modèle de sécurité et la procédure de signalement des vulnérabilités (croate, anglais, allemand, français et italien), et [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) la liste des dépendances et licences tierces. Ce fichier propose des conseils pratiques pour l'utilisation quotidienne.

---

## 1. Premiers pas

1. Lancez QPass, choisissez *Nouveau coffre* puis un chemin de fichier (par ex. `mon-coffre.qpass`).
2. Définissez un **mot de passe maître** respectant les cinq règles : au moins 12 caractères, une lettre minuscule et une lettre majuscule, un chiffre et un caractère spécial. Le mot de passe n'est pas récupérable — mémorisez-le impérativement ou conservez-le en lieu sûr en dehors de QPass.
3. Ajoutez des entrées (titre, nom d'utilisateur, mot de passe, URL, clé secrète TOTP facultative).
4. Verrouillez le coffre manuellement ou attendez le verrouillage automatique (5 minutes d'inactivité par défaut ; le verrouillage lors du verrouillage de l'écran / de la mise en veille du système est activé par défaut et se modifie uniquement dans les Paramètres).

## 2. Conseil de sécurité : secrets 2FA (TOTP) et où les conserver

QPass **ne génère pas** de codes TOTP et **n'intègre pas d'authentificateur**. Il peut stocker et importer un **secret TOTP** dans le coffre chiffré, par exemple pour le conserver avec l'entrée ou comme enregistrement chiffré ; le secret n'est visible que lors de la modification de l'entrée et n'est jamais copié dans le presse-papiers. Générez les codes 2FA avec une application d'authentification dédiée sur votre téléphone ou avec une clé de sécurité matérielle.

Il convient néanmoins de séparer les facteurs :

- Pour **les comptes les plus critiques** — messagerie principale, banque en ligne, comptes administrateur — conservez **les codes 2FA séparés des mots de passe** (par ex. dans un authentificateur dédié sur le téléphone, une clé de sécurité matérielle ou un autre appareil). Ainsi, un même coffre compromis ou un ordinateur déverrouillé ne fournit pas à l'attaquant les deux facteurs en même temps.
- QPass peut conserver le secret TOTP d'une entrée, mais les codes eux-mêmes sont générés par l'authentificateur externe, pas par QPass.
- Si vous utilisez un authentificateur séparé, vous pouvez ne conserver que le mot de passe dans QPass et laisser le champ TOTP vide — ou, mieux encore, utiliser une clé matérielle (FIDO2/WebAuthn) pour le compte critique à la place du TOTP, si le service le prend en charge.
- Ne stockez **jamais** la clé secrète TOTP dans un simple fichier texte, un e-mail ou une note cloud en dehors du coffre chiffré.

La messagerie principale est particulièrement importante, car c'est souvent par elle que tous les autres mots de passe sont réinitialisés — gardez son second facteur indépendant du coffre.

> Le même conseil de sécurité est également affiché dans l'application, dans l'onglet **À propos** (sur l'écran verrouillé, cliquez sur le lien *À propos · Aide · EULA* sous la carte → À propos → « Conseil de sécurité — 2FA (TOTP) »).

## 3. Importer des comptes 2FA (scanner QR et import groupé)

QPass peut lire les codes QR TOTP directement à partir d'une image ou du presse-papiers et importer en une fois tous les comptes de Google Authenticator et d'autres applications 2FA. Tout est décodé localement en mémoire — les images et les clés secrètes ne quittent pas l'ordinateur et ne sont jamais écrites dans les journaux. Les secrets importés sont stockés dans le coffre chiffré ; QPass ne génère pas de codes TOTP à partir de ceux-ci — utilisez un authentificateur externe.

### Code QR unique (dans le formulaire d'entrée)

1. Ouvrez *Nouvelle entrée* ou *Modifier* sur une entrée existante.
2. À côté du champ **Secret TOTP (Base32)**, choisissez :
   - **Charger une image QR** — sélectionnez un fichier `.png`, `.jpg` ou `.webp` contenant un code QR, ou
   - **Coller le QR (Ctrl+V)** — le moyen le plus rapide : appuyez sur `Win+Maj+S`, encadrez le code QR à l'écran avec la souris (par ex. dans les paramètres d'un service), puis revenez dans QPass et appuyez sur `Ctrl+V` (ou cliquez sur le bouton). La capture reste uniquement dans le presse-papiers — inutile de l'enregistrer sur le disque.
3. Pour un code QR standard `otpauth://totp/...`, QPass remplit immédiatement le secret TOTP et, si ces champs sont vides, le nom du service et le nom d'utilisateur. Vérifiez les données et cliquez sur **Enregistrer**.
4. Si un QR groupé Google Authenticator (`otpauth-migration://...`) est chargé, une fenêtre d'import groupé s'ouvre avec la liste des comptes détectés.

### Transfert des comptes depuis Google Authenticator (import groupé)

1. Dans l'application Google Authenticator sur votre téléphone, ouvrez le menu (⋮) → **Transférer des comptes** → **Exporter des comptes** → sélectionnez les comptes → **Suivant** → un ou plusieurs codes QR s'affichent (un seul QR peut contenir plusieurs comptes).
2. Dans QPass, ouvrez *Paramètres → Importer des comptes 2FA (Google Authenticator QR / JSON / TXT)*.
3. Choisissez **Charger une image QR** (capture d'écran enregistrée) ou **Coller le QR (Ctrl+V)** (capture d'écran `Win+Maj+S` sans enregistrement sur le disque).
4. Dans la fenêtre **Import groupé de comptes 2FA**, vérifiez la liste (service, nom d'utilisateur, secret TOTP), cochez les comptes à importer et cliquez sur **Importer la sélection**. QPass crée une nouvelle entrée avec le secret TOTP pour chaque compte sélectionné.
5. Si Google Authenticator affiche plusieurs codes QR (nombre de comptes plus élevé), répétez les étapes 3–4 pour chaque code QR.

### Autres exports pris en charge (*Paramètres → Importer des comptes 2FA*)

- **Aegis Authenticator** — export `.json` non chiffré (`db.entries`).
- **2FAS** — export `.2fas` ou `.json` (`services`).
- **Fichier texte ou JSON** contenant une liste d'URI `otpauth://totp/...` (par ex. Ente Auth, Bitwarden, KeePassXC) — le bouton **Charger un fichier JSON / TXT**.
- **Image QR** d'autres applications 2FA — le bouton **Charger une image QR** ou **Coller le QR (Ctrl+V)**.

Remarque : les enregistrements HOTP (compteurs non basés sur le temps) ne sont pas pris en charge et sont ignorés lors de l'import. Les exports chiffrés (par ex. Bitwarden avec mot de passe) doivent d'abord être déchiffrés dans un fichier texte/JSON en clair.

## 4. Mots de passe, presse-papiers et Auto-Type

- Utilisez le générateur de mots de passe intégré (24 caractères par défaut, toutes les classes de caractères) ; un mot de passe distinct pour chaque compte.
- Un mot de passe ou un nom d'utilisateur copié est automatiquement effacé du presse-papiers après 20 secondes (réglable de 10 à 120 s dans les Paramètres). Le presse-papiers n'est effacé que s'il contient encore la valeur copiée (le contenu étranger reste intact) ; le verrouillage du coffre efface aussi la valeur copiée si elle est encore dans le presse-papiers. Les secrets TOTP ne sont jamais copiés dans le presse-papiers.
- Le bouton **Effacer le presse-papiers** dans les Paramètres efface immédiatement le presse-papiers et annule le minuteur.
- Sous Windows, une valeur copiée est exclue de l'historique du presse-papiers (Win+V) et de l'envoi vers le cloud. Cela ne couvre pas les entrées déjà enregistrées dans Win+V, n'affecte pas les gestionnaires de presse-papiers tiers et ne s'applique pas à macOS/Linux.
- Le raccourci global **`Ctrl+Alt+A`** (modifiable dans les Paramètres) saisit le nom d'utilisateur → `Tab` → le mot de passe dans la fenêtre active ; le `Entrée` final est facultatif (*Appuyer automatiquement sur Entrée après le mot de passe* dans les Paramètres, désactivé par défaut).
- Si le coffre est verrouillé lorsque vous appuyez sur le raccourci, QPass mémorise la fenêtre cible et affiche l'écran de déverrouillage ; après le déverrouillage, QPass se minimise et poursuit l'Auto-Type dans la même fenêtre, mais uniquement si la demande n'a pas plus de 60 secondes et si la fenêtre cible (même fenêtre et même processus) est toujours active. Un nouvel appui sur le raccourci remplace la demande en attente ; le verrouillage du coffre ou la fermeture de QPass l'annule.
- Si la fenêtre active n'est pas la fenêtre cible (par exemple QPass est encore actif) ou si aucune entrée ne correspond à la fenêtre, Auto-Type ne saisit rien et QPass affiche une notification.
- Avant la saisie, vérifiez que le focus se trouve sur la bonne fenêtre. Auto-Type vérifie avant chaque caractère (et avant `Tab`/`Entrée`) que la fenêtre cible est toujours active (même fenêtre et même processus) ; si le focus change, la saisie s'arrête immédiatement sans appuyer sur `Entrée` et QPass affiche une notification.
- Auto-Type ne peut pas saisir dans les fenêtres élevées (administrateur) — UIPI de Windows y bloque les entrées synthétiques.
- Les caractères sont envoyés en Unicode, donc `č`, `ć`, `š`, `đ`, `ž` fonctionnent quel que soit le clavier dans les champs de texte standard ; toutefois, certaines applications qui lisent les codes de touches bruts (jeux, consoles distantes) peuvent mal interpréter les dispositions non-US et les caractères AltGr (`@ { } [ ] \ |`).
- Un antivirus ou une protection endpoint peut signaler l'injection synthétique de frappes (Auto-Type utilise `SendInput`) comme suspecte ; si la saisie est bloquée, ajoutez QPass à la liste blanche.
- Si un Quick-Picker avec plusieurs correspondances apparaît, sélectionnez la bonne entrée avant que le mot de passe ne soit saisi.

## 5. Extension de navigateur (pont local)

1. Lancez QPass (le pont démarre avec l'application, même lorsque le coffre est verrouillé). Tant que le coffre est verrouillé, les requêtes valides renvoient HTTP 423 et le pont ne lit aucune donnée du coffre ; déverrouillez le coffre pour renvoyer des entrées.
2. Dans *Paramètres → Extension de navigateur*, copiez le **port** et le **jeton** ; vous pouvez aussi y définir un port fixe (vide = aléatoire ; s'il est occupé, un port aléatoire est utilisé) et **renouveler le jeton** (l'ancien jeton cesse immédiatement de fonctionner).
3. Dans la fenêtre de l'extension *QPass Bridge*, saisissez `127.0.0.1`, le port et le jeton. L'extension fonctionne dans les navigateurs Chromium (Chrome/Edge/Brave) ; Firefox n'est pas pris en charge.
4. Le pont écoute uniquement sur l'adresse de bouclage (`127.0.0.1`), n'accepte que l'en-tête exact `Host: 127.0.0.1:<port>`, exige un jeton Bearer et n'autorise que les origines `chrome-extension://`. Les confirmations en attente sont annulées lors du verrouillage du coffre, et le fichier de jeton (`userData/bridge-token`) existe même lorsque le coffre est verrouillé. Le jeton est une donnée locale de l'utilisateur — ne le partagez pas et ne l'envoyez nulle part.
5. La première fois qu'un domaine avec des entrées correspondantes est demandé, QPass affiche une boîte de confirmation (*Autoriser une fois / Toujours autoriser pour ce domaine / Refuser*). Les requêtes sans réponse expirent après 30 secondes. Les domaines autorisés de façon permanente sont stockés dans `userData/qpass-bridge-approvals.json` et peuvent être révoqués dans *Paramètres → Extension de navigateur*.

## 6. Sauvegarde et mode Portable

- La sauvegarde est **manuelle** : *Paramètres → Sauvegarde cloud manuelle*. Le fichier `.qpass` déjà chiffré est envoyé ; QPass ne possède aucun serveur et ne voit pas vos données.
- **GitHub :** utilisez un dépôt **privé** et un **PAT fine-grained limité à ce seul dépôt** (`Contents: read and write`). Chaque sauvegarde met à jour le même fichier et crée un nouveau commit : les anciennes versions chiffrées restent donc dans l'historique du dépôt — après un changement du mot de passe maître, considérez que les anciennes versions restent ouvrables avec l'ancien mot de passe ; utilisez un nouveau dépôt ou nettoyez l'historique si nécessaire.
- **WebDAV :** seules les URL **`https://`** sont acceptées ; `http://` est refusé car l'authentification Basic enverrait le mot de passe en clair.
- Le PAT GitHub et le mot de passe WebDAV sont conservés protégés par le mécanisme du système d'exploitation (`safeStorage`) ; en mode Portable, ils restent uniquement en mémoire de session.
- Mode Portable : placez `portable.flag` (ou un dossier `vault-data\`) à côté de l'exécutable. Tout est enregistré sur le support USB et le déverrouillage rapide est désactivé afin qu'aucune clé ne reste sur l'ordinateur d'autrui.

### Restauration depuis une sauvegarde

Avant de restaurer, copiez le fichier de coffre actuel dans un endroit sûr. Ensuite :

1. **Dossier local :** copiez le fichier `qpass-backup-AAAA-MM-JJ-HHmm.qpass` souhaité depuis le dossier de sauvegarde vers un emplacement local sûr (par ex. un nouveau dossier). Ignorez cette copie si vous voulez l'ouvrir sur place.
2. **GitHub :** ouvrez le dépôt privé, allez au chemin de fichier configuré, ouvrez le fichier et utilisez *Download raw file* (ou *Raw* → Enregistrer sous) pour enregistrer le fichier `.qpass` localement. Pour une version plus ancienne, ouvrez *History* du fichier, choisissez le commit souhaité et téléchargez le fichier depuis celui-ci.
3. **WebDAV :** téléchargez le fichier depuis l'URL WebDAV configurée avec votre client WebDAV ou votre navigateur et enregistrez-le localement.
4. Lancez QPass, sur l'écran de verrouillage choisissez **Déverrouiller le coffre** (*Sélectionner un fichier .qpass existant*), sélectionnez le fichier `.qpass` restauré et saisissez le **mot de passe maître valable lors de la création de cette sauvegarde**.
5. Vérifiez que les entrées sont présentes. Si vous avez restauré vers un autre chemin, créez éventuellement immédiatement une nouvelle sauvegarde du coffre restauré (les anciennes sauvegardes restent protégées par l'ancien mot de passe).

## 7. En cas de problème

- Vérifiez la version dans l'onglet *À propos* (sur l'écran verrouillé, le lien *À propos · Aide · EULA*) et la section 7 de `README.md` pour compiler vous-même.
- Un mauvais mot de passe maître ou un fichier modifié produisent le même message — c'est intentionnel, afin de ne pas révéler lequel des deux est en cause.
- Signalez un problème de sécurité en privé selon les instructions de [`SECURITY.md`](./SECURITY.md) ; ne publiez pas d'issue publique contenant des détails sur la vulnérabilité.
