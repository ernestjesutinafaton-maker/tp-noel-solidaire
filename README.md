# Noël solidaire - Tableau de bord MongoDB & Graphe Neo4j

Application web interne d'administration développée pour la Métropole de Lyon afin d'analyser les souhaits des enfants (407 lettres importées), de gérer la collecte des dons via **MongoDB** et d'exploiter les relations entre enfants, jouets et dons via **Neo4j**.

---

## Architecture technique

- **Backend** : Node.js, Express (`server.js` sur le port `9000`)
- **Base documentaire** : MongoDB (`noel_solidaire`, collections `lettres` et `dons`) avec validation `$jsonSchema` (`schema-dons.json`)
- **Base graphe (bonus)** : Neo4j (`bolt://127.0.0.1:7687`), modélisant les nœuds `Enfant`, `Produit`, `Categorie`, `Don` et leurs relations (`SOUHAITE`, `APPARTIENT_A`, `CONCERNE`)
- **Frontend** : HTML5, CSS3, JavaScript Vanilla (`public/`)

### Structure du dépôt

```text
tp-noel-mongodb/
├── dataset-mongodb-liste-noel/   # Données source des 407 lettres et script d'import
├── docs/captures/                # Captures d'écran techniques pour la documentation
├── public/
│   ├── assets/                   # Icônes SVG et visuels de Noël
│   ├── index.html                # Interface d'administration
│   ├── style.css                 # Thème graphique Noël
│   └── script.js                 # Appels API (fetch) et moteur neige Canvas
├── schema-dons.json              # Règle de validation JSON Schema de la collection dons
├── server.js                     # Serveur Express et routes API MongoDB + Neo4j
├── package.json                  # Dépendances du projet
├── .gitignore                    # Fichiers exclus du dépôt Git
└── README.md                     # Documentation du projet
```

---

## Prérequis

- **Node.js** (version LTS 18+) et **npm**
- **MongoDB** démarré en local sur `mongodb://127.0.0.1:27017` et **MongoDB Compass**
- **Neo4j** (Neo4j Desktop ou Docker) démarré sur `bolt://127.0.0.1:7687`

---

## Installation et reproduction du projet

### 1. Installer les dépendances Node.js

À la racine du projet :

```powershell
npm install
```

### 2. Importer les données initiales dans MongoDB

Si la base `noel_solidaire` et la collection `lettres` ne sont pas encore créées, exécuter le script d'import fourni dans le dossier du dataset :

```powershell
cd dataset-mongodb-liste-noel
.\import-noel.ps1
cd ..
```

### 3. Créer la collection `dons` et appliquer la règle de validation (`schema-dons.json`)

Pour reproduire exactement la validation de la collection `dons` :

1. Ouvrir **MongoDB Compass** et se connecter à `mongodb://127.0.0.1:27017`.
2. Sélectionner la base `noel_solidaire`, cliquer sur **Create Collection**, nommer la collection `dons` et valider.
3. Ouvrir la collection `dons`, aller dans l'onglet **Validation**, puis cliquer sur **Add rule**.
4. Copier le contenu du fichier `schema-dons.json` situé à la racine du dépôt :

```json
{
  "$jsonSchema": {
    "bsonType": "object",
    "required": ["donneur", "produit", "categorie", "quantite", "dateReception"],
    "properties": {
      "donneur": {
        "bsonType": "string",
        "minLength": 1,
        "description": "Nom du donneur ou de l'association"
      },
      "produit": {
        "bsonType": "string",
        "minLength": 1,
        "description": "Nom du jouet ou produit donné"
      },
      "categorie": {
        "bsonType": "string",
        "minLength": 1,
        "description": "Catégorie du produit"
      },
      "quantite": {
        "bsonType": "int",
        "minimum": 1,
        "description": "Quantité reçue (entier >= 1)"
      },
      "dateReception": {
        "bsonType": "date",
        "description": "Date de réception du don"
      }
    }
  }
}
```

5. Vérifier que le niveau de validation est réglé sur **Error** (rejet strict des documents non conformes) et enregistrer la règle.

### 4. Configurer Neo4j

Démarrer l'instance locale Neo4j (port Bolt `7687`). Par défaut, le serveur utilise :
- URI : `bolt://127.0.0.1:7687`
- Utilisateur : `neo4j`
- Mot de passe : `noel2026` (modifiable via la variable d'environnement `NEO4J_PASSWORD`)

### 5. Démarrer l'application web

```powershell
node server.js
```

Ouvrir ensuite `http://localhost:9000` dans un navigateur, puis cliquer sur **Synchroniser Neo4j** dans la section graphe pour alimenter la base Neo4j à partir des collections MongoDB.

---

## Routes API exposées

| Méthode | Chemin | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tableau-de-bord` | Calcule le nombre total de souhaits (`$unwind` + `$count`) et la quantité totale collectée (`$group` + `$sum`) |
| `GET` | `/api/besoins/produits` | Retourne le classement des 10 produits les plus demandés |
| `GET` | `/api/besoins/categories` | Retourne le classement des catégories par nombre de souhaits |
| `GET` | `/api/dons` | Liste les dons enregistrés (filtre optionnel `?categorie=...`) |
| `POST` | `/api/dons` | Insère un nouveau don valide avec contrôle des types (`Int32`) et date serveur |
| `PATCH` | `/api/dons/:id` | Met à jour le donneur et/ou la quantité d'un don existant |
| `DELETE` | `/api/dons/:id` | Supprime un don après vérification de l'`ObjectId` |
| `POST` | `/api/graphe/sync` | Synchronise les collections MongoDB `lettres` et `dons` vers le graphe Neo4j |
| `GET` | `/api/graphe/filtre` | Exécute les requêtes Cypher relationnelles (`ages`, `couverts`, `manquants`, `orphelins`) |

---

## Captures techniques

> **Note de mise en place** : Créer le dossier `docs/captures/` à la racine du projet et y déposer les captures d'écran correspondantes sous les noms ci-dessous.

### 1. Validation JSON Schema dans MongoDB Compass
Contrôle de structure et de types BSON (`string`, `int`, `date`) avec action `Error` sur la collection `dons`.

![Validation JSON Schema Compass](docs/captures/01-compass-validation.png)

### 2. Tableau de bord et gestion CRUD des dons
Suivi en temps réel du ratio `jouets collectés / souhaits`, classements agrégés, enregistrement et filtrage des dons.

![Interface principale Noel solidaire](docs/captures/02-interface-dashboard.png)

### 3. Modélisation graphe dans Neo4j Browser
Visualisation des nœuds `Enfant`, `Produit`, `Categorie`, `Don` et de leurs relations dans Neo4j Browser.

![Graphe Neo4j Browser](docs/captures/03-neo4j-graphe.png)

### 4. Exploitation relationnelle (Âges et rapprochement offre/demande)
Filtrage direct depuis l'interface web via requêtes Cypher (enfants les plus âgés, souhaits couverts, souhaits sans don, dons hors souhaits).

![Filtres relationnels Neo4j](docs/captures/04-filtres-relationnels.png)