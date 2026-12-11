# Catabulle

> Notre petit espace privé pour partager notre quotidien, nos envies, nos projets et quelques mots doux.

**Catabulle** est une application web privée destinée à deux personnes. Elle centralise les informations utiles à la vie quotidienne du couple dans une interface minimaliste, chaleureuse et accessible depuis mobile et desktop.

L'application est conçue comme une **Progressive Web App (PWA)**, avec une approche *offline-first*, afin de pouvoir être installée sur les téléphones et rester utilisable même sans connexion Internet.

---

## 📌 Sommaire

- [Objectifs du projet](#-objectifs-du-projet)
- [Fonctionnalités](#-fonctionnalités)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Synchronisation et fonctionnement offline](#-synchronisation-et-fonctionnement-offline)
- [Structure du projet](#-structure-du-projet)
- [Modèle de données envisagé](#-modèle-de-données-envisagé)
- [Installation et développement](#-installation-et-développement)
- [Déploiement](#-déploiement)
- [Gestion de projet](#-gestion-de-projet)
- [Roadmap MVP](#-roadmap-mvp)
- [Évolutions envisagées](#-évolutions-envisagées)

---

## 🎯 Objectifs du projet

Créer un espace numérique privé permettant de :

1. Partager des informations personnelles pour faciliter les achats de cadeaux.
2. Organiser le quotidien avec un planning commun.
3. Gérer les tâches et les responsabilités du couple.
4. S'envoyer des messages, des mots doux et des GIF.

### Principes techniques

- **Privacy first** : les données restent privées et accessibles uniquement aux deux utilisateurs autorisés.
- **Offline first** : l'application doit rester utilisable sans connexion.
- **Mobile first** : priorité aux téléphones Android.
- **Low cost** : privilégier les offres gratuites et éviter les abonnements.
- **Simplicité** : une architecture légère, sans infrastructure inutile.
- **Évolutivité** : pouvoir ajouter progressivement de nouvelles fonctionnalités.

---

## ✨ Fonctionnalités

### 🎁 Wishlist & préférences personnelles

Chaque utilisateur possède son propre profil de préférences, consultable par l'autre.

Catégories envisagées :

- Vêtements : tailles, pointures, marques.
- Couleurs préférées.
- Parfums, fleurs et goûts personnels.
- Séries, films, livres, jeux vidéo.
- Destinations de voyage.
- Activités et expériences souhaitées.
- Idées cadeaux avec liens et images.
- Choses appréciées ou à éviter.

Les informations peuvent être organisées par catégories et accompagnées de notes.

### 📅 Planning partagé

Un planning commun permettant de visualiser les disponibilités et activités de chacun.

Exemples de statuts :

- Au bureau.
- Télétravail.
- En congé.
- Activité personnelle.
- Rendez-vous.
- Temps ensemble.

Fonctionnalités :

- Vue hebdomadaire.
- Identification visuelle de chaque utilisateur.
- Création et modification d'événements.
- Affichage des activités de chacun.

### ✅ To-do list partagée

Une liste de tâches avec trois types d'assignation :

- Moi.
- Mon partenaire.
- Tous les deux.

Fonctionnalités :

- Création et modification de tâches.
- Assignation individuelle ou collective.
- Date d'échéance facultative.
- Catégories.
- Statut terminé / à faire.
- Historique des tâches terminées.

### 💌 Boîte aux lettres

Un espace privé pour s'envoyer des petits messages.

Fonctionnalités :

- Envoi de messages texte.
- Emojis.
- Recherche et partage de GIF.
- Historique des messages.
- Indicateur de lecture.
- Possibilité d'ajouter ultérieurement des messages programmés.

---

## 🛠️ Stack technique

### Frontend

| Technologie | Responsabilité |
|---|---|
| SvelteKit | Framework principal, routing et architecture applicative |
| Svelte 5 | Composants UI et réactivité |
| TypeScript | Typage statique |
| Vite | Bundling et serveur de développement |
| Tailwind CSS | Styling et responsive design |
| Bits UI | Composants accessibles : menus, dialogues, popovers |
| Lucide Svelte | Bibliothèque d'icônes |
| Svelte Sonner | Notifications toast |

### Stockage local & offline

| Technologie | Responsabilité |
|---|---|
| IndexedDB | Stockage persistant dans le navigateur |
| Dexie.js | Abstraction et manipulation d'IndexedDB |
| Service Worker | Cache et gestion des ressources offline |
| Workbox | Stratégies de cache |
| Vite PWA | Intégration PWA dans le projet SvelteKit |

### Backend & base de données

| Technologie | Responsabilité |
|---|---|
| Cloudflare Workers | Exécution du backend |
| SvelteKit Server Routes | Endpoints de l'API |
| Cloudflare D1 | Base de données SQLite partagée |
| Drizzle ORM | Accès typé à la base de données |
| Drizzle Kit | Gestion des migrations |
| Wrangler | CLI Cloudflare et déploiement |
| Zod | Validation des données entrantes |

### Authentification & sécurité

| Technologie | Responsabilité |
|---|---|
| Authentification personnalisée | Gestion des deux comptes |
| Web Crypto API | Primitives cryptographiques |
| Cookies HttpOnly | Gestion des sessions |
| Zod | Validation des entrées API |

L'authentification devra notamment garantir :
- L'accès réservé aux utilisateurs autorisés.
- L'association des deux utilisateurs à un espace commun (`couple_id`).
- La vérification des permissions côté serveur.
- La protection des sessions.
- La protection contre les accès inter-couples.

### Synchronisation

| Technologie | Responsabilité |
|---|---|
| Dexie.js | Base locale persistante |
| Sync Queue personnalisée | File des opérations en attente |
| Polling HTTP | Détection des modifications distantes |
| TanStack Query pour Svelte | Cache réseau et mutations (optionnel) |

Le système de synchronisation sera développé sur mesure pour répondre aux besoins du projet.

### UI & utilitaires

| Technologie | Responsabilité |
|---|---|
| date-fns | Manipulation et formatage des dates |
| svelte-dnd-action | Drag & drop des tâches (optionnel) |
| FullCalendar | Calendrier avancé (optionnel) |

### Médias & notifications

| Technologie | Responsabilité |
|---|---|
| Tenor API | Recherche de GIF (optionnel) |
| Cloudflare R2 | Stockage de fichiers (optionnel) |
| Web Push API | Notifications push (optionnel) |
| VAPID | Authentification des notifications push |

### Développement & qualité

| Technologie | Responsabilité |
|---|---|
| pnpm | Gestionnaire de paquets |
| ESLint | Analyse statique |
| Prettier | Formatage du code |
| Vitest | Tests unitaires |
| Playwright | Tests end-to-end |
| GitHub Actions | CI/CD |
| GitHub | Versionnement et gestion de projet |

---

## 🏗️ Architecture

L'application repose sur une architecture full-stack SvelteKit déployée sur Cloudflare Workers.

Le frontend et le backend sont hébergés dans le même projet.

```text
              ANDROID / DESKTOP
                     |
                     v
             SVELTEKIT FRONTEND
                     |
        +------------+------------+
        |            |            |
        v            v            v
     Svelte       Tailwind      Dexie.js
     Components     CSS        IndexedDB
        |                         |
        +------------+------------+
                     |
                     v
                HTTP / JSON
                     |
                     v
              CLOUDFLARE WORKER
                     |
        +------------+------------+
        |                         |
        v                         v
   API / Validation          Auth / Sessions
        |
        v
     DRIZZLE ORM
        |
        v
   CLOUDFLARE D1
      (SQLite)
```

### Responsabilités principales

**SvelteKit**
- Gère les pages et la navigation.
- Fournit les composants frontend.
- Expose les endpoints API via les routes serveur.
- Permet de partager les types et la logique métier.

**Dexie.js**
- Stocke les données localement.
- Permet un affichage rapide.
- Conserve les opérations en attente de synchronisation.
- Permet de travailler offline.

**Cloudflare Workers**
- Exécute les endpoints serveur.
- Vérifie l'authentification.
- Valide les permissions.
- Traite les opérations de synchronisation.
- Accède à D1.

**Cloudflare D1**
- Stocke les données partagées.
- Constitue la source de vérité.
- Conserve les comptes, profils, tâches, événements et messages.

**GitHub**
- Héberge le code source.
- Gère les issues et le Kanban.
- Automatise les tests et déploiements.

---

## 🔄 Synchronisation et fonctionnement offline

L'application adopte une approche *offline-first*.

### Principe

1. Les données sont chargées depuis IndexedDB au démarrage.
2. L'interface est affichée immédiatement.
3. Une synchronisation avec l'API est déclenchée.
4. Les modifications locales sont enregistrées dans IndexedDB.
5. Les modifications sont ajoutées à une file d'attente.
6. Lorsque le réseau est disponible, les opérations sont envoyées à l'API.
7. Le Worker valide et persiste les modifications dans D1.
8. Les autres appareils récupèrent les modifications via polling.

### File de synchronisation

Une table locale `sync_queue` sera utilisée pour conserver les opérations non synchronisées.

Chaque opération contiendra notamment :

- `id` : identifiant unique de l'opération.
- `entity_type` : type d'entité concernée.
- `entity_id` : identifiant de l'entité.
- `operation` : CREATE, UPDATE ou DELETE.
- `payload` : données à transmettre.
- `created_at` : date de création.
- `status` : PENDING, SYNCED ou FAILED.

### Gestion des conflits

Chaque entité synchronisable devra posséder :

- Un identifiant UUID.
- Un champ `updated_at`.
- Un champ de version ou mécanisme de détection de conflit.

Les opérations devront être idempotentes pour éviter les doublons lors des tentatives de synchronisation.

Pour le MVP, une stratégie simple de résolution des conflits sera privilégiée. Les messages seront append-only afin d'éviter les conflits de modification.

---

## 📁 Structure du projet

```text
catabulle/
│
├── src/
│   ├── lib/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   └── shared/
│   │   │
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── wishlist/
│   │   │   ├── planning/
│   │   │   ├── todos/
│   │   │   └── messages/
│   │   │
│   │   ├── db/
│   │   │   ├── schema/
│   │   │   └── index.ts
│   │   │
│   │   ├── client/
│   │   │   ├── dexie.ts
│   │   │   ├── sync.ts
│   │   │   └── api.ts
│   │   │
│   │   └── utils/
│   │
│   ├── routes/
│   │   ├── (app)/
│   │   │   ├── +layout.svelte
│   │   │   ├── +page.svelte
│   │   │   ├── wishlist/
│   │   │   ├── planning/
│   │   │   ├── todos/
│   │   │   └── messages/
│   │   │
│   │   ├── login/
│   │   └── api/
│   │       ├── auth/
│   │       ├── wishlist/
│   │       ├── planning/
│   │       ├── todos/
│   │       └── messages/
│   │
│   ├── app.html
│   └── hooks.server.ts
│
├── drizzle/
│   └── migrations/
│
├── static/
│   ├── icons/
│   └── images/
│
├── tests/
│   ├── unit/
│   └── e2e/
│
├── wrangler.jsonc
├── vite.config.ts
├── drizzle.config.ts
├── package.json
└── README.md
```

---

## 🗄️ Modèle de données envisagé

Le modèle relationnel initial sera composé des entités suivantes :

| Table | Description |
|---|---|
| `couples` | Espace privé partagé |
| `users` | Comptes utilisateurs |
| `sessions` | Sessions authentifiées |
| `profiles` | Informations personnelles |
| `preferences` | Préférences et caractéristiques |
| `wishlist_items` | Idées cadeaux et envies |
| `events` | Événements du planning |
| `todos` | Tâches partagées |
| `todo_assignments` | Assignations des tâches |
| `messages` | Messages échangés |
| `sync_operations` | Idempotence et suivi des synchronisations |

Les tables métier devront être rattachées à un `couple_id` afin de garantir l'isolation des données.

Les identifiants seront générés côté client en UUID pour faciliter les créations offline.

Les données sensibles et les notes privées devront faire l'objet de règles de visibilité spécifiques.

---

## 🚀 Installation et développement

### Prérequis

- Node.js (version LTS).
- pnpm.
- Un compte Cloudflare.
- Un compte GitHub.
- Wrangler CLI.

### Installation

```bash
# Cloner le projet
git clone <repository-url>
cd catabulle

# Installer les dépendances
pnpm install

# Installer Wrangler si nécessaire
pnpm add -D wrangler

# Lancer le serveur de développement
pnpm dev
```

### Configuration Cloudflare

Le projet devra utiliser l'adapter Cloudflare pour SvelteKit.

```bash
pnpm add -D @sveltejs/adapter-cloudflare
```

Configurer le binding D1 dans `wrangler.jsonc` :

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "catabulle",
  "main": ".svelte-kit/cloudflare/_worker.js",
  "compatibility_date": "2026-12-11",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "catabulle-db",
      "database_id": "<CLOUDFLARE_DATABASE_ID>"
    }
  ]
}
```

Les bindings seront accessibles dans le contexte serveur SvelteKit.

### Base de données

```bash
# Créer la base D1
pnpm wrangler d1 create catabulle-db

# Générer les migrations Drizzle
pnpm drizzle-kit generate

# Appliquer les migrations en local
pnpm wrangler d1 migrations apply catabulle-db --local

# Appliquer les migrations en production
pnpm wrangler d1 migrations apply catabulle-db --remote
```

Les commandes exactes pourront être encapsulées dans des scripts pnpm.

### Variables d'environnement

Les secrets et configurations devront être gérés via les secrets Cloudflare Workers et les fichiers locaux non versionnés.

Ne jamais committer :
- Les secrets.
- Les tokens.
- Les identifiants sensibles.
- Les fichiers `.env`.

---

## ☁️ Déploiement

### Hébergement

| Service | Utilisation | Coût cible |
|---|---|---|
| Cloudflare Workers | Frontend + API | Free tier |
| Cloudflare D1 | Base SQLite | Free tier |
| GitHub | Repository | Gratuit |
| GitHub Actions | CI/CD | Free tier selon quotas |

GitHub Pages n'est pas utilisé : le frontend et le backend sont déployés ensemble sur Cloudflare Workers.

### Pipeline CI/CD

À chaque Pull Request :

1. Installation des dépendances.
2. Vérification TypeScript.
3. Lint ESLint.
4. Vérification Prettier.
5. Exécution des tests Vitest.
6. Tests Playwright si pertinents.

À chaque merge sur `main` :

1. Build de l'application.
2. Vérification du build.
3. Déploiement sur Cloudflare Workers.

Les migrations D1 seront appliquées explicitement dans le pipeline de déploiement, après validation.

---

## 📋 Gestion de projet

Le projet sera géré avec **GitHub Projects**, en utilisant un tableau Kanban classique.

### Colonnes du Kanban

| Colonne | Description |
|---|---|
| Backlog | Toutes les idées et tâches identifiées |
| Todo | Tâches prêtes à être développées |
| In Progress | Tâches en cours |
| In Review | Tâches en attente de revue / validation |
| Done | Tâches terminées et validées |

### Labels GitHub

| Label | Description |
|---|---|
| `type:feature` | Nouvelle fonctionnalité |
| `type:bug` | Correction |
| `type:chore` | Configuration et maintenance |
| `type:tech` | Sujet technique |
| `priority:high` | Priorité élevée |
| `priority:medium` | Priorité moyenne |
| `priority:low` | Priorité basse |
| `scope:frontend` | Frontend |
| `scope:backend` | Backend |
| `scope:database` | Base de données |
| `scope:infra` | Infrastructure |
| `scope:pwa` | PWA et offline |

### Definition of Done

Une tâche est considérée comme terminée lorsque :

- Le développement est effectué.
- Le code est typé et formaté.
- Les tests nécessaires passent.
- La fonctionnalité a été vérifiée sur mobile.
- Les permissions et validations serveur sont prises en compte.
- Le code a été relu.
- La Pull Request est fusionnée.

---

## 🗺️ Roadmap MVP

Le MVP doit permettre aux deux utilisateurs de se connecter et d'utiliser les quatre fonctionnalités principales.

Les tâches détaillées sont suivies dans GitHub Projects.

### Phase 1 — Initialisation technique

- [ ] Initialiser le projet SvelteKit + TypeScript.
- [ ] Configurer pnpm et les scripts de développement.
- [ ] Configurer Tailwind CSS.
- [ ] Installer et configurer Bits UI et Lucide.
- [ ] Configurer l'adapter Cloudflare.
- [ ] Créer le projet Cloudflare Workers.
- [ ] Créer la base Cloudflare D1.
- [ ] Configurer Drizzle ORM et les migrations.
- [ ] Configurer ESLint et Prettier.
- [ ] Configurer Vitest et Playwright.
- [ ] Créer le workflow GitHub Actions.

### Phase 2 — Authentification et espace privé

- [ ] Définir le modèle users / couples.
- [ ] Créer les migrations initiales.
- [ ] Développer la création des comptes.
- [ ] Développer la connexion et la déconnexion.
- [ ] Mettre en place les sessions sécurisées.
- [ ] Permettre l'association de deux comptes.
- [ ] Protéger les routes frontend et backend.
- [ ] Tester l'isolation des données.

### Phase 3 — Infrastructure offline et synchronisation

- [ ] Configurer IndexedDB et Dexie.
- [ ] Définir les tables locales.
- [ ] Implémenter la couche API cliente.
- [ ] Développer la sync queue.
- [ ] Développer le mécanisme de synchronisation montante.
- [ ] Développer la récupération des modifications distantes.
- [ ] Implémenter le polling.
- [ ] Gérer les erreurs réseau et les nouvelles tentatives.
- [ ] Tester les conflits de synchronisation.

### Phase 4 — Wishlist et préférences

- [ ] Créer les profils utilisateurs.
- [ ] Développer la gestion des catégories.
- [ ] Ajouter et modifier les préférences.
- [ ] Ajouter les idées cadeaux.
- [ ] Ajouter les liens externes.
- [ ] Implémenter les règles de visibilité.
- [ ] Tester la synchronisation entre les deux comptes.

### Phase 5 — To-do list

- [ ] Développer la création des tâches.
- [ ] Développer l'édition et la suppression.
- [ ] Implémenter les assignations individuelles.
- [ ] Implémenter les assignations communes.
- [ ] Ajouter les dates d'échéance.
- [ ] Ajouter les catégories.
- [ ] Ajouter la gestion des tâches terminées.

### Phase 6 — Planning partagé

- [ ] Créer le modèle des événements.
- [ ] Développer la création et modification d'événements.
- [ ] Ajouter les statuts de disponibilité.
- [ ] Développer la vue hebdomadaire.
- [ ] Ajouter l'identification visuelle des utilisateurs.
- [ ] Vérifier la gestion des fuseaux horaires.

### Phase 7 — Boîte aux lettres

- [ ] Créer le modèle des messages.
- [ ] Développer l'envoi de messages.
- [ ] Développer la réception des messages.
- [ ] Ajouter l'historique.
- [ ] Ajouter les indicateurs de lecture.
- [ ] Ajouter les emojis.

### Phase 8 — PWA et finitions

- [ ] Configurer le Web App Manifest.
- [ ] Configurer les icônes Android.
- [ ] Configurer le Service Worker.
- [ ] Implémenter les stratégies de cache.
- [ ] Tester l'installation sur Android.
- [ ] Tester le fonctionnement offline.
- [ ] Améliorer le responsive design.
- [ ] Effectuer les tests end-to-end.
- [ ] Déployer la version MVP.

---

## 💡 Évolutions envisagées

Ces fonctionnalités ne sont pas prioritaires pour le MVP.

- [ ] Recherche et partage de GIF via Tenor.
- [ ] Notifications push.
- [ ] Messages programmés.
- [ ] Mode surprise pour les cadeaux.
- [ ] Notes privées.
- [ ] Historique des souvenirs.
- [ ] Liste de courses.
- [ ] Liste de destinations de voyage.
- [ ] Upload d'images via Cloudflare R2.
- [ ] Export et import des données.
- [ ] Sauvegardes automatiques.
- [ ] Mode sombre.
- [ ] Animations et petites interactions ludiques.

---

## 🔐 Confidentialité et sauvegardes

L'application contenant des informations personnelles et des conversations privées, plusieurs précautions sont prévues :

- Toutes les routes API doivent vérifier l'identité de l'utilisateur.
- Toutes les données métier doivent être isolées par `couple_id`.
- Les cookies de session doivent être `HttpOnly`, `Secure` et configurés avec `SameSite` adapté.
- Les endpoints de modification doivent être protégés contre les requêtes CSRF.
- Les entrées utilisateur doivent être validées côté serveur.
- Les secrets ne doivent jamais être exposés au frontend.
- Les données locales doivent être considérées comme une copie, et non comme une source de vérité.
- Un export des données et une stratégie de sauvegarde D1 devront être prévus.

---

## ❤️ Philosophie

Une petite application faite avec amour, pour simplifier notre quotidien et ne jamais manquer une occasion de faire plaisir à l'autre.

**Deux utilisateurs. Un espace privé. Plein de petites attentions.**
