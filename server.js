const express = require("express");
const { MongoClient, ObjectId, Int32 } = require("mongodb");
const neo4j = require("neo4j-driver");
const path = require("path");

const app = express();
const mongoClient = new MongoClient("mongodb://127.0.0.1:27017");

const NEO4J_URI = process.env.NEO4J_URI || "bolt://127.0.0.1:7687";
const NEO4J_USER = process.env.NEO4J_USER || "neo4j";
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || "noel2026";

const neo4jDriver = neo4j.driver(
  NEO4J_URI,
  neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD)
);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function synchroniserGraphe(db) {
  const lettres = await db.collection("lettres").find({}).toArray();
  const dons = await db.collection("dons").find({}).toArray();

  const session = neo4jDriver.session();
  try {
    await session.run("MATCH (n) DETACH DELETE n");

    await session.run(
      "CREATE CONSTRAINT IF NOT EXISTS FOR (p:Produit) REQUIRE p.nom IS UNIQUE"
    );
    await session.run(
      "CREATE CONSTRAINT IF NOT EXISTS FOR (c:Categorie) REQUIRE c.nom IS UNIQUE"
    );

    for (const lettre of lettres) {
      const prenom = lettre.prenom || "Inconnu";
      const age = Number(lettre.age) || 0;
      const ville = lettre.ville || "Lyon";
      const souhaits = Array.isArray(lettre.souhaits) ? lettre.souhaits : [];

      for (const s of souhaits) {
        if (!s.produit || !s.categorie) continue;

        await session.run(
          `
          MERGE (e:Enfant {idLettre: $idLettre})
          SET e.prenom = $prenom, e.age = $age, e.ville = $ville
          MERGE (p:Produit {nom: $produit})
          MERGE (c:Categorie {nom: $categorie})
          MERGE (e)-[:SOUHAITE]->(p)
          MERGE (p)-[:APPARTIENT_A]->(c)
          `,
          {
            idLettre: String(lettre._id),
            prenom,
            age: neo4j.int(age),
            ville,
            produit: String(s.produit).trim(),
            categorie: String(s.categorie).trim()
          }
        );
      }
    }

    for (const don of dons) {
      await session.run(
        `
        MERGE (p:Produit {nom: $produit})
        MERGE (c:Categorie {nom: $categorie})
        MERGE (p)-[:APPARTIENT_A]->(c)
        CREATE (d:Don {
          mongoId: $mongoId,
          donneur: $donneur,
          quantite: $quantite
        })
        CREATE (d)-[:CONCERNE]->(p)
        `,
        {
          mongoId: String(don._id),
          donneur: String(don.donneur).trim(),
          produit: String(don.produit).trim(),
          categorie: String(don.categorie).trim(),
          quantite: neo4j.int(Number(don.quantite))
        }
      );
    }

    return {
      lettresImportees: lettres.length,
      donsImportes: dons.length
    };
  } finally {
    await session.close();
  }
}

async function demarrer() {
  try {
    await mongoClient.connect();
    console.log("MongoDB connecte");

    const db = mongoClient.db("noel_solidaire");
    const lettres = db.collection("lettres");
    const dons = db.collection("dons");

    // Tableau de bord
    app.get("/api/tableau-de-bord", async (req, res, next) => {
      try {
        const resultatsSouhaits = await lettres
          .aggregate([{ $unwind: "$souhaits" }, { $count: "totalSouhaits" }])
          .toArray();
        const totalSouhaits = resultatsSouhaits[0]?.totalSouhaits ?? 0;

        const resultatsDons = await dons
          .aggregate([
            {
              $group: {
                _id: null,
                quantiteCollectee: { $sum: "$quantite" }
              }
            }
          ])
          .toArray();
        const quantiteCollectee = resultatsDons[0]?.quantiteCollectee ?? 0;

        res.json({ totalSouhaits, quantiteCollectee });
      } catch (err) {
        next(err);
      }
    });

    // Top 10 produits
    app.get("/api/besoins/produits", async (req, res, next) => {
      try {
        const produits = await lettres
          .aggregate([
            { $unwind: "$souhaits" },
            {
              $group: {
                _id: "$souhaits.produit",
                total: { $sum: 1 } } }, {$sort: { total: -1, _id: 1 } },
            { $limit: 10 }, {$project: {
                _id: 0,
                produit: "$_id",
                total: 1
              }
            }
          ])
          .toArray();

        res.json(produits);
      } catch (err) {
        next(err);
      }
    });

    // Classement categories
    app.get("/api/besoins/categories", async (req, res, next) => {
      try {
        const categories = await lettres
          .aggregate([
            { $unwind: "$souhaits" },
            {
              $group: {
                _id: "$souhaits.categorie",
                total: { $sum: 1 }
              }
            },
            { $sort: { total: -1, _id: 1 } }, {$project: {
                _id: 0,
                categorie: "$_id",
                total: 1
              }
            }
          ])
          .toArray();

        res.json(categories);
      } catch (err) {
        next(err);
      }
    });

    // Liste des dons
    app.get("/api/dons", async (req, res, next) => {
      try {
        const filtre = {};
        if (req.query.categorie) {
          filtre.categorie = req.query.categorie;
        }
        const liste = await dons
          .find(filtre)
          .sort({ dateReception: -1 })
          .toArray();

        res.json(liste);
      } catch (err) {
        next(err);
      }
    });

    // Creer un don
    app.post("/api/dons", async (req, res, next) => {
      try {
        let { donneur, produit, categorie, quantite } = req.body;

        donneur = (donneur || "").trim();
        produit = (produit || "").trim();
        categorie = (categorie || "").trim();
        quantite = Number(quantite);

        if (!donneur || !produit || !categorie) {
          return res.status(400).json({
            erreur: "Donneur, produit et categorie sont obligatoires"
          });
        }

        if (!Number.isInteger(quantite) || quantite < 1) {
          return res.status(400).json({
            erreur: "La quantite doit etre un entier superieur ou egal a 1"
          });
        }

        const dateReception = new Date();
        const documentMongo = {
          donneur,
          produit,
          categorie,
          quantite: new Int32(quantite),
          dateReception
        };

        const resultat = await dons.insertOne(documentMongo);
        res.status(201).json({
          _id: resultat.insertedId,
          donneur,
          produit,
          categorie,
          quantite,
          dateReception
        });
      } catch (err) {
        next(err);
      }
    });

    // Modifier un don
    app.patch("/api/dons/:id", async (req, res, next) => {
      try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
          return res.status(400).json({ erreur: "Identifiant invalide" });
        }

        const { donneur, quantite } = req.body;
        const update = {};

        if (donneur !== undefined) {
          const d = String(donneur).trim();
          if (!d) {
            return res.status(400).json({ erreur: "Le donneur ne peut pas etre vide" });
          }
          update.donneur = d;
        }

        if (quantite !== undefined) {
          const q = Number(quantite);
          if (!Number.isInteger(q) || q < 1) {
            return res.status(400).json({ erreur: "Quantite invalide" });
          }
          update.quantite = new Int32(q);
        }

        if (Object.keys(update).length === 0) {
          return res.status(400).json({ erreur: "Aucun champ a modifier" });
        }

        const resultat = await dons.updateOne(
          { _id: new ObjectId(id) },
          { $set: update }
        );

        if (resultat.matchedCount === 0) {
          return res.status(404).json({ erreur: "Don introuvable" });
        }

        res.json({ modifie: true });
      } catch (err) {
        next(err);
      }
    });

    // Supprimer un don
    app.delete("/api/dons/:id", async (req, res, next) => {
      try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
          return res.status(400).json({ erreur: "Identifiant invalide" });
        }

        const resultat = await dons.deleteOne({ _id: new ObjectId(id) });
        if (resultat.deletedCount === 0) {
          return res.status(404).json({ erreur: "Don introuvable" });
        }

        res.json({ supprime: true });
      } catch (err) {
        next(err);
      }
    });

    // Synchroniser MongoDB vers Neo4j
    app.post("/api/graphe/sync", async (req, res, next) => {
      try {
        const stats = await synchroniserGraphe(db);
        res.json({ synchronise: true, ...stats });
      } catch (err) {
        next(err);
      }
    });

    // Filtres bases sur les relations Cypher exploitables
    // filtre = "ages" | "couverts" | "manquants" | "orphelins"
    app.get("/api/graphe/filtre", async (req, res, next) => {
      const filtre = req.query.type || "ages";
      const session = neo4jDriver.session();

      try {
        let cypher = "";

        if (filtre === "ages") {
          cypher = `
            MATCH (e:Enfant)-[:SOUHAITE]->(p:Produit)
            OPTIONAL MATCH (p)-[:APPARTIENT_A]->(c:Categorie)
            OPTIONAL MATCH (d:Don)-[:CONCERNE]->(p)
            WITH e, p, c, coalesce(sum(DISTINCT d.quantite), 0) AS stock
            RETURN e.prenom AS enfant,
                   e.age AS age,
                   p.nom AS produit,
                   coalesce(c.nom, "-") AS categorie,
                   stock AS infoLien
            ORDER BY e.age DESC, e.prenom ASC
            LIMIT 20
          `;
        } else if (filtre === "couverts") {
          cypher = `
            MATCH (e:Enfant)-[:SOUHAITE]->(p:Produit)<-[:CONCERNE]-(d:Don)
            OPTIONAL MATCH (p)-[:APPARTIENT_A]->(c:Categorie)
            WITH p, c, count(DISTINCT e) AS demandes, sum(DISTINCT d.quantite) AS stock
            RETURN e_info = "",
                   p.nom AS produit,
                   coalesce(c.nom, "-") AS categorie,
                   demandes AS demandes,
                   stock AS stock
            LIMIT 1
          `;
          cypher = `
            MATCH (e:Enfant)-[:SOUHAITE]->(p:Produit)<-[:CONCERNE]-(d:Don)
            OPTIONAL MATCH (p)-[:APPARTIENT_A]->(c:Categorie)
            WITH p, c,
                 collect(DISTINCT e.prenom + " (" + toString(e.age) + "a)") AS enfants,
                 count(DISTINCT e) AS demandes,
                 sum(DISTINCT d.quantite) AS stock
            RETURN reduce(acc = "", x IN enfants[0..3] | acc + CASE WHEN acc = "" THEN "" ELSE ", " END + x) AS enfant,
                   0 AS age,
                   p.nom AS produit,
                   coalesce(c.nom, "-") AS categorie,
                   stock AS infoLien
            ORDER BY stock DESC, demandes DESC
            LIMIT 20
          `;
        } else if (filtre === "manquants") {
          cypher = `
            MATCH (e:Enfant)-[:SOUHAITE]->(p:Produit)
            WHERE NOT (:Don)-[:CONCERNE]->(p)
            OPTIONAL MATCH (p)-[:APPARTIENT_A]->(c:Categorie)
            WITH p, c, count(DISTINCT e) AS demandes
            RETURN "" AS enfant,
                   0 AS age,
                   p.nom AS produit,
                   coalesce(c.nom, "-") AS categorie,
                   demandes AS infoLien
            ORDER BY demandes DESC, p.nom ASC
            LIMIT 20
          `;
        } else if (filtre === "orphelins") {
          cypher = `
            MATCH (d:Don)-[:CONCERNE]->(p:Produit)
            WHERE NOT (:Enfant)-[:SOUHAITE]->(p)
            OPTIONAL MATCH (p)-[:APPARTIENT_A]->(c:Categorie)
            RETURN d.donneur AS enfant,
                   0 AS age,
                   p.nom AS produit,
                   coalesce(c.nom, "-") AS categorie,
                   d.quantite AS infoLien
            ORDER BY d.quantite DESC
            LIMIT 20
          `;
        } else {
          return res.status(400).json({ erreur: "Filtre graphe inconnu" });
        }

        const result = await session.run(cypher);
        const lignes = result.records.map((r) => ({
          enfant: r.get("enfant") || "-",
          age: Number(r.get("age") || 0),
          produit: r.get("produit") || "-",
          categorie: r.get("categorie") || "-",
          infoLien: Number(r.get("infoLien") || 0)
        }));

        res.json({ type: filtre, lignes });
      } catch (err) {
        next(err);
      } finally {
        await session.close();
      }
    });

    app.use((err, req, res, next) => {
      console.error("Erreur :", err);
      if (err.code === 121) {
        return res.status(400).json({
          erreur: "Donnees rejetees par la validation du schema MongoDB"
        });
      }
      res.status(err.status || 500).json({
        erreur: err.message || "Erreur interne du serveur"
      });
    });

    app.use((req, res) => {
      res.status(404).json({ erreur: "Route introuvable" });
    });

    app.listen(9000, () => {
      console.log("Serveur demarre : http://localhost:9000");
    });
  } catch (err) {
    console.error("Impossible de se connecter a MongoDB :", err);
  }
}

demarrer();