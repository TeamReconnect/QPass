<div align="center">

# 🔐 QPass

**Gestionnaire de mots de passe post-quantique hors ligne pour Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Version 1.2.2** · **Auteur : Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Version](https://img.shields.io/badge/version-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![Licence](https://img.shields.io/badge/licence-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](../LICENSE)
[![Cryptographie](https://img.shields.io/badge/cryptographie-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-architecture-hybride-post-quantique)
[![Langues](https://img.shields.io/badge/langues-EN%20%7C%20HR%20%7C%20DE%20%7C%20FR%20%7C%20IT-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-index-de-la-documentation)
[![Plateforme](https://img.shields.io/badge/plateforme-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#4-compiler-depuis-le-code-source)

**🌐 Langues :**

[🇬🇧 English](../README.md) | 🇭🇷 [Hrvatski](README.hr.md) | 🇩🇪 [Deutsch](README.de.md) | 🇫🇷 **Français** | 🇮🇹 [Italiano](README.it.md)

</div>

---

QPass est une application de bureau permettant de stocker et de gérer localement, sur votre appareil, des mots de passe, des secrets TOTP et des entrées associées. Le coffre est chiffré sur la machine de l'utilisateur par une pile hybride post-quantique — ML-KEM-768, Argon2id à coût mémoire et XChaCha20-Poly1305 authentifié — avec liaison de l'en-tête de fichier (`RECDAT`) via les données authentifiées additionnelles (AAD).

## Sommaire

1. [Modèle open source et licence MIT](#1-modèle-open-source-et-licence-mit)
2. [Architecture hybride post-quantique](#2-architecture-hybride-post-quantique)
3. [Fonctionnalités clés](#3-fonctionnalités-clés)
4. [Compiler depuis le code source](#4-compiler-depuis-le-code-source)
5. [Index de la documentation](#5-index-de-la-documentation)
6. [Licence](#6-licence)

---

## 1. Modèle open source et licence MIT

QPass est un **logiciel open source**. L'intégralité du code source, la configuration, les tests et la documentation sont publiquement disponibles sur le dépôt GitHub officiel sous **licence MIT** — voir [`LICENSE`](../LICENSE).

Toute personne souhaitant utiliser QPass peut compiler elle-même l'application à partir du code source en suivant la [section 4](#4-compiler-depuis-le-code-source). Les répertoires `release/` et `build/` sont volontairement exclus du contrôle de version (`.gitignore`).

Les détails de licence figurent dans [`EULA_FR.md`](../EULA_FR.md) et le texte intégral de la licence dans [`LICENSE`](../LICENSE).

---

## 2. Architecture hybride post-quantique

| Couche | Mécanisme | Paramètres / remarques |
|---|---|---|
| Dérivation de la clé à partir du mot de passe maître | **Argon2id** (`hash-wasm`) | Par défaut : 128 MiB de mémoire, 3 itérations, parallélisme 1. Plage acceptée : 64–1024 MiB, 2–20 itérations, jusqu'à 16 threads. |
| Protection post-quantique de la clé | **ML-KEM-768** (`@noble/post-quantum`) | Encapsule le DEK ; la clé secrète KEM est en outre protégée par HKDF avec séparation de domaine. |
| Chiffrement des données | **XChaCha20-Poly1305** (`@noble/ciphers`) | Clé de 256 bits, nonce de 192 bits (24 octets), tag AEAD de 16 octets. |
| Liaison du fichier | **AAD `RECDAT`** | La signature magique et le format d'en-tête entrent dans l'AAD ; toute modification de l'en-tête invalide l'authentification. |
| Encapsulation des clés | **HKDF** | Étiquettes distinctes pour le KEK du mot de passe, le wrap de la clé secrète ML-KEM et le KEK hybride. |
| Écritures sur disque | Écriture atomique | `tmp → fsync → rename`, avec copie `.bak` ; les tampons secrets temporaires sont remis à zéro dans des blocs `finally`. |

Le format de fichier est `.qpass`, avec compatibilité de lecture pour les anciens fichiers `.qvault` et `.recdat`. Les constantes cryptographiques se trouvent dans `src/main/crypto/` et l'implémentation du coffre dans `src/main/vault/`.

---

## 3. Fonctionnalités clés

### 🔑 Politique stricte de mot de passe maître

Lors de la création ou de la rotation du mot de passe maître, **les cinq conditions** sont obligatoires (vérifiées à la fois dans l'interface et dans la validation backend) :

- au moins **12 caractères** (512 au maximum),
- au moins une **lettre minuscule** (a–z),
- au moins une **lettre majuscule** (A–Z),
- au moins un **chiffre** (0–9),
- au moins un **caractère spécial** parmi l'ensemble `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

L'estimation d'entropie (`@zxcvbn-ts/core`) est affichée à titre d'information complémentaire et ne remplace pas ces règles.

### 🪟 Déverrouillage rapide (compte Windows)

Le déverrouillage rapide est **désactivé par défaut** et s’active explicitement dans les Paramètres après avoir déverrouillé le coffre. Sous Windows, le DEK est protégé uniquement par votre compte Windows via Electron `safeStorage` (DPAPI, portée utilisateur) : QPass **ne** demande **ni** Windows Hello **ni** confirmation biométrique, et tout processus s’exécutant sous votre compte peut déchiffrer la clé stockée. Cela protège contre un accès occasionnel (p. ex. regard par-dessus l’épaule), pas contre un logiciel malveillant exécuté sous votre compte. Sous macOS, le DEK est stocké dans le Keychain et le déverrouillage exige Touch ID. Le déverrouillage rapide est **désactivé en mode Portable** afin qu’aucune clé ne reste sur l’ordinateur hôte.

### 🔌 Mode Portable USB (`portable.flag`)

Le mode Portable s'active **avant le démarrage de l'application** en créant l'une des entrées suivantes **à côté de l'exécutable** (`QPass-…-portable.exe`) :

```text
portable.flag      # fichier vide
```

ou

```text
vault-data\        # dossier
```

Lorsque le mode Portable est actif :

- le dossier `userData` est redirigé vers `vault-data` sur le support USB — aucune donnée du coffre ni aucun paramètre ne reste sur l'ordinateur hôte ;
- le stockage de la clé de déverrouillage rapide est désactivé ;
- les secrets de sauvegarde (PAT GitHub, mot de passe WebDAV) restent **uniquement en mémoire de session** et ne sont jamais écrits sur le disque ;
- les paramètres Auto-Type et le jeton du pont local sont enregistrés dans le dossier `vault-data` redirigé.

La détection s'effectue avant `app.whenReady()` dans le module `src/main/portable.ts`.

### ☁️ Sauvegarde cloud manuelle

QPass **n'a pas de synchronisation en arrière-plan**. Le transfert n'a lieu que lorsque l'utilisateur clique explicitement sur *Envoyer la sauvegarde*. Le fichier envoyé est le coffre `.qpass` déjà chiffré ; lors du transfert, le processus principal ne manipule ni les données en clair ni le DEK.

Destinations disponibles :

1. **Dossier local** — choisissez un dossier local synchronisé par un service tel que **Google Drive** ou **OneDrive**. Les noms de fichiers suivent le modèle `qpass-backup-AAAA-MM-JJ-HHmm.qpass` ; en cas de collision, un suffixe `-2`, `-3`, etc. est ajouté.
2. **Dépôt GitHub privé** — utilisez un dépôt **privé** et un **PAT fine-grained limité à ce seul dépôt** avec l'autorisation `Contents: read and write` (évitez les jetons classiques à accès large). Nécessite le propriétaire du dépôt, son nom et le chemin du fichier. Le jeton est envoyé en tant que `Authorization: Bearer …` à l'API GitHub Contents ; lors de la mise à jour d'un fichier existant, son SHA est récupéré automatiquement. Chaque mise à jour crée un nouveau commit : les anciennes versions chiffrées du coffre restent donc dans l'historique du dépôt. Après un changement du mot de passe maître, considérez que les anciennes versions restent ouvrables avec l'ancien mot de passe — utilisez un nouveau dépôt ou nettoyez l'historique si cela compte.
3. **WebDAV** — nécessite une **URL `https://`** (`http://` est refusé à la validation et avant l'envoi) et, en option, un nom d'utilisateur et un mot de passe pour l'authentification Basic.

Restauration depuis une sauvegarde : copiez/téléchargez le fichier `qpass-backup-*.qpass` choisi (ou le fichier configuré) depuis la destination vers un emplacement local sûr, lancez QPass, choisissez *Déverrouiller le coffre* (sélectionnez le fichier `.qpass` existant) et saisissez le mot de passe maître valable lors de la création de cette sauvegarde. Conservez une copie du coffre actuel avant de restaurer ; les étapes détaillées pour Local, GitHub et WebDAV figurent dans [`HELP_FR.md`](../HELP_FR.md) section 6.

Hors mode Portable, les secrets sont conservés dans un stockage chiffré Electron `safeStorage`. En mode Portable, ils ne sont valables que pour la session en cours. L'état du dernier envoi et la destination sont affichés dans l'interface, et les messages d'erreur ne contiennent jamais le jeton ni le mot de passe.

### ⌨️ Auto-Type global

Le raccourci par défaut est **`Ctrl+Alt+A`** (style KeePass). Vous pouvez choisir l'une des combinaisons proposées (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) ou en saisir une personnalisée. L'option *Appuyer automatiquement sur Entrée après le mot de passe* est désactivée par défaut. Sous Windows, la fenêtre active et l'entrée correspondante sont reconnues par le titre de la fenêtre (la correspondance par nom d'hôte n'est utilisée que sur les plateformes qui exposent l'URL de l'onglet actif du navigateur). La configuration est enregistrée dans `auto-type.json` au sein du dossier `userData`. Si le coffre est verrouillé lorsque vous appuyez sur le raccourci, QPass demande de le déverrouiller puis poursuit l'Auto-Type dans la même fenêtre (la demande est valable 60 secondes ; si la fenêtre cible n'est plus active ou si aucune entrée ne correspond, rien n'est saisi et une notification est affichée).

### 🧩 Extension de navigateur

Le code source de l'extension se trouve dans le répertoire [`browser-extension/`](../browser-extension) (Manifest V3, Chromium : Chrome/Edge/Brave). Elle se charge en tant qu'*unpacked extension* depuis ce répertoire. Firefox n'est pas pris en charge (le pont n'accepte que les origines `chrome-extension://`).

Étapes de connexion :

1. Lancez QPass — le pont local démarre avec l'application, même lorsque le coffre est verrouillé. Il écoute uniquement sur l'adresse de bouclage (`127.0.0.1`) et exige un jeton ; tant que le coffre est verrouillé, les requêtes valides renvoient HTTP 423 et le pont ne lit aucune donnée du coffre.
2. Ouvrez **Paramètres → Extension de navigateur** et copiez le **port** et le **jeton**. Vous pouvez aussi y définir un port fixe (s'il est occupé, un port aléatoire est utilisé) et renouveler le jeton.
3. Dans le popup de l'extension *QPass Bridge*, saisissez `127.0.0.1`, le port et le jeton.

Modèle de sécurité du pont (`src/main/bridge.ts`) :

- écoute exclusivement sur `127.0.0.1` (port aléatoire par défaut, port fixe en option) et n'accepte que l'en-tête exact `Host: 127.0.0.1:<port>` (protection contre le DNS rebinding) ;
- chaque requête doit porter l'en-tête `Authorization: Bearer <token>` (jeton de 32 octets généré par CSPRNG, stocké dans `userData/bridge-token` avec les droits `0600` ; le fichier de jeton existe même lorsque le coffre est verrouillé) ; le jeton peut être renouvelé dans les Paramètres et l'ancien jeton cesse immédiatement de fonctionner ;
- CORS est restreint exclusivement aux origines `chrome-extension://` ;
- seule la route `POST /match` est disponible pour récupérer le nom d'utilisateur et le mot de passe associés à un nom d'hôte ;
- la première requête pour un domaine ayant des entrées correspondantes ouvre une boîte de confirmation dans QPass (*Autoriser une fois / Toujours autoriser pour ce domaine / Refuser*) ; les approbations « toujours » sont stockées dans `userData/qpass-bridge-approvals.json` et peuvent être révoquées dans les Paramètres ; les requêtes sans réponse expirent après 30 secondes ;
- le coffre doit être déverrouillé pour renvoyer des données ; tant qu'il est verrouillé, les requêtes valides reçoivent 423 et le pont ne lit aucune donnée du coffre, les confirmations en attente sont annulées lors du verrouillage du coffre, et le pont n'expose ni le mot de passe maître ni le DEK et ne propose aucune route d'écriture ni d'énumération de toutes les entrées.

### 📲 Secrets 2FA TOTP et import groupé

QPass **stocke et importe des secrets TOTP** dans le coffre chiffré pour les utiliser avec un authentificateur externe. Il **ne génère pas** de codes TOTP et n'intègre pas d'authentificateur. Un secret stocké n'est affiché que lors de la modification d'une entrée et n'est jamais copié dans le presse-papiers.

- **QR code unique** (dans le formulaire d'entrée) : choisissez **Charger une image QR** (`.png`, `.jpg`, `.webp`) ou **Coller le QR (Ctrl+V)** — par exemple, capturez le QR code à l'écran avec `Win+Shift+S` puis collez-le directement dans QPass ; la capture reste uniquement dans le presse-papiers et n'a pas besoin d'être enregistrée sur le disque.
- **Import groupé** (*Paramètres → Importer des comptes 2FA*) : prend en charge les exports de Google Authenticator (QR codes `otpauth-migration://`), **Aegis Authenticator** (`.json` non chiffré), **2FAS** (`.2fas` / `.json`) ainsi que les listes JSON/TXT d'URI `otpauth://totp/...`.
- Tout le décodage s'effectue localement en mémoire — les images et les clés secrètes ne quittent pas l'ordinateur et ne sont jamais écrites dans les journaux. Les entrées HOTP (basées sur un compteur) ne sont pas prises en charge et sont ignorées lors de l'import.

> **Conseil de sécurité :** pour les comptes les plus critiques (messagerie principale, banque en ligne, comptes administrateur), séparez le second facteur des mots de passe — par exemple dans un authentificateur dédié sur votre téléphone ou sur une clé matérielle FIDO2/WebAuthn — afin qu'un coffre compromis ou un ordinateur déverrouillé ne livre pas les deux facteurs à la fois. QPass peut stocker le secret TOTP dans le coffre chiffré, mais les codes sont générés par l'authentificateur externe.

### 🛡️ Presse-papiers et verrouillage automatique

- La copie d'un nom d'utilisateur ou d'un mot de passe déclenche l'effacement automatique du presse-papiers après **20 secondes** (valeur par défaut). Le presse-papiers n'est effacé que s'il contient encore la valeur copiée — le contenu étranger reste intact. Le verrouillage du coffre efface aussi la valeur copiée si elle est encore dans le presse-papiers. Les secrets TOTP ne sont jamais copiés dans le presse-papiers.
- Le délai d'effacement est configurable entre **10 et 120 secondes** ; le bouton **Effacer le presse-papiers** dans les Paramètres efface immédiatement le presse-papiers et annule le minuteur.
- Sous Windows, QPass marque la valeur copiée comme exclue de l'historique du presse-papiers (Win+V) et de l'envoi vers le cloud, afin que Win+V ne l'affiche pas. **Limites :** cela ne couvre pas les entrées déjà enregistrées dans Win+V, n'affecte pas les gestionnaires de presse-papiers tiers et ne s'applique pas à macOS/Linux.
- Le coffre se verrouille automatiquement après **5 minutes** d'inactivité. Le verrouillage lors de la mise en veille du système ou du verrouillage de l'écran est **activé par défaut** et se modifie uniquement dans les **Paramètres**.

---

## 4. Compiler depuis le code source

### Prérequis

- **Node.js 22 LTS ou version ultérieure** et **npm 10 ou version ultérieure** (vérifié avec Node 22.23.4 / npm 10.9.9).
- Windows 10/11 pour les cibles Windows.
- Pour MSIX : **Windows 10 SDK** (`makeappx.exe`, `signtool.exe`) et un **certificat de signature de code** dont le sujet correspond à `publisher: CN=Reconnect Dev` dans `electron-builder.yml`. Le certificat n'est jamais commité dans le dépôt ; il est fourni via `CSC_LINK` / `CSC_KEY_PASSWORD` ou `certificateFile` / `certificatePassword`.

### Étapes

```bash
# 1. Cloner le dépôt GitHub officiel
git clone https://github.com/TeamReconnect/QPass.git
cd QPass

# 2. Installer les dépendances
npm install

# 3. Vérification des types
npm run typecheck

# 4. Tous les tests (crypto/coffre, Auto-Type, import TOTP)
npm test

# 5. Compilation des processus main, preload et renderer
npm run build

# 6a. Windows Portable .exe
npm run dist:portable

# 6b. Windows NSIS setup.exe
npm run dist:nsis

# 6c. Paquet Windows MSIX (nécessite le SDK et le certificat)
npm run dist:msix
```

Alternativement, `npm run dist` compile toutes les cibles de `electron-builder.yml` en une seule fois. Les résultats se trouvent dans le répertoire `release/`. Les noms de fichiers suivent le modèle de la configuration :

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<architecture>.exe` (NSIS)
- `QPass-1.2.2-<architecture>.msix` (MSIX/AppX)

Pour lancer l'application non empaquetée depuis les sources, utilisez `npm start` (ou `npm run dev` pour le mode développement avec rechargement automatique).

---

## 5. Index de la documentation

| Document | Contenu |
|---|---|
| [`HELP_FR.md`](../HELP_FR.md) | Guide pratique de l'utilisateur : premiers pas, conseils 2FA/TOTP sur les secrets, scanner QR et import groupé, Auto-Type, extension de navigateur, sauvegarde et mode Portable |
| [`SECURITY.md`](../SECURITY.md) | Politique de sécurité (HR / EN / DE / FR / IT) : modèle zero-knowledge, cryptographie, frontières de confiance, durcissement Electron et divulgation responsable des vulnérabilités |
| [`PRIVACY.md`](../PRIVACY.md) | Politique de confidentialité : aucune télémétrie, aucun serveur QPass, toutes les données du coffre restent sur votre appareil |
| [`EULA_FR.md`](../EULA_FR.md) | Conditions de licence : licence MIT |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Liste complète des dépendances tierces, versions et textes des licences |
| [`LICENSE`](../LICENSE) | Texte de la licence MIT — Copyright (c) 2026 Reconnect Dev |

---

## 6. Licence

Code source : **MIT**, Copyright (c) 2026 Reconnect Dev — voir [`LICENSE`](../LICENSE).

Détails de licence : [`EULA_FR.md`](../EULA_FR.md).

<div align="center">

**QPass — Auteur : Reconnect Dev**

</div>
