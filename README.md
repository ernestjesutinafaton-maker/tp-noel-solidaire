<div align="center">

# Noël solidaire - Tableau de bord et gestion de la collecte

Application web développée avec Node.js, Express, HTML, CSS, JavaScript et MongoDB (`noel_solidaire`) pour analyser les souhaits des enfants à partir de la collection `lettres` et gérer la collecte des dons dans la collection `dons`.

## Table des matières

- [ Tech stack](#-tech-stack)
- [ Prerequisites](#-prerequisites)
- [ Installation](#-installation)
- [ Usage](#-usage)
- [ Available scripts](#-available-scripts)
- [ Project structure](#-project-structure)
- [ Contributing](#-contributing)
- [ License](#-license)

## Structure du projet

```text
tp-noel-mongodb/
├── dataset-mongodb-liste-noel/
├── public/
│   ├── assets/
│   ├── index.html
│   ├── script.js
│   └── style.css
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── schema-dons.json
└── server.js

```

![license](https://img.shields.io/badge/license-ISC-green)

</div>

## Table of contents

- [Table des matières](#table-des-matières)
- [Structure du projet](#structure-du-projet)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Usage](#usage)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)

##  Tech stack

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

##  Prerequisites

- [Node.js](https://nodejs.org/)

##  Installation

1. Clone the repository

   ```bash
   git clone https://github.com/ernestjesutinafaton-maker/tp-noel-solidaire.git
   cd tp-noel-solidaire
   ```

2. Install the dependencies

   ```bash
   npm install
   ```

##  Usage

Start the application:

```bash
npm start
```

##  Available scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the application |

##  Project structure

```text
tp-noel-mongodb/
├── dataset-mongodb-liste-noel/
│   ├── lettres/
│   └── import-noel.ps1
├── public/
│   ├── assets/
│   ├── index.html
│   ├── script.js
│   └── style.css
├── get-assets.ps1
├── package-lock.json
├── package.json
├── schema-dons.json
└── server.js
```

##  Contributing

Contributions are welcome! To propose a change:

1. Fork the project
2. Create your branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push the branch (`git push origin feature/my-feature`)
5. Open a pull request

Found a bug or have an idea? [Open an issue](https://github.com/ernestjesutinafaton-maker/tp-noel-solidaire/issues).

##  License

Distributed under the **ISC** license.

<!-- Generated with readme-start. Sections you add or edit are kept when it runs again.
readme-start:checksums  -->
