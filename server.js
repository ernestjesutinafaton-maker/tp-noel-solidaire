const express = require("express");
const { MongoClient, ObjectId, Int32 } = require("mongodb");
const path = require("path");

const app = express();
const client = new MongoClient("mongodb://127.0.0.1:27017");

// Middlewares
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function demarrer() {
  try {
    await client.connect();
    console.log("MongoDB connecté");

    const db = client.db("noel_solidaire");
    const lettres = db.collection("lettres");
    const dons = db.collection("dons");

    
    // 1. Tableau de bord (total souhaits + quantités collectées)
    
    app.get("/api/tableau-de-bord", async (req, res, next) => {
      try {
        const resultatsSouhaits = await lettres.aggregate([
          { $unwind: "$souhaits" },
          { $count: "totalSouhaits" }
        ]).toArray();
        const totalSouhaits = resultatsSouhaits[0]?.totalSouhaits ?? 0;

        const resultatsDons = await dons.aggregate([
          {
            $group: {
              _id: null,
              quantiteCollectee: { $sum: "$quantite" }
            }
          }
        ]).toArray();
        const quantiteCollectee = resultatsDons[0]?.quantiteCollectee ?? 0;

        res.json({ totalSouhaits, quantiteCollectee });
      } catch (err) {
        next(err);
      }
    });

    
    // 2. Top 10 des produits les plus demandés
    
    app.get("/api/besoins/produits", async (req, res, next) => {
      try {
        const produits = await lettres.aggregate([
          { $unwind: "$souhaits" },
          {
            $group: {
              _id: "$souhaits.produit",
              total: { $sum: 1 }
            }
          },
          { $sort: { total: -1, _id: 1 } },
          { $limit: 10 },
          {
            $project: {
              _id: 0,
              produit: "$_id",
              total: 1
            }
          }
        ]).toArray();

        res.json(produits);
      } catch (err) {
        next(err);
      }
    });

    
    // 3. Classement des catégories
    
    app.get("/api/besoins/categories", async (req, res, next) => {
      try {
        const categories = await lettres.aggregate([
          { $unwind: "$souhaits" },
          {
            $group: {
              _id: "$souhaits.categorie",
              total: { $sum: 1 }
            }
          },
          { $sort: { total: -1, _id: 1 } },
          {
            $project: {
              _id: 0,
              categorie: "$_id",
              total: 1
            }
          }
        ]).toArray();

        res.json(categories);
      } catch (err) {
        next(err);
      }
    });

    
    // 4. Liste des dons (avec filtre optionnel par catégorie)
    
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

    
    // 5. Créer un don
    
    app.post("/api/dons", async (req, res, next) => {
      try {
        let { donneur, produit, categorie, quantite } = req.body;

        donneur = (donneur || "").trim();
        produit = (produit || "").trim();
        categorie = (categorie || "").trim();
        quantite = Number(quantite);

        if (!donneur || !produit || !categorie) {
          return res.status(400).json({
            erreur: "Donneur, produit et catégorie sont obligatoires"
          });
        }

        if (!Number.isInteger(quantite) || quantite < 1) {
          return res.status(400).json({
            erreur: "La quantité doit être un entier supérieur ou égal à 1"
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

    
    // 6. Modifier un don (PATCH)
    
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
            return res.status(400).json({ erreur: "Le donneur ne peut pas être vide" });
          }
          update.donneur = d;
        }

        if (quantite !== undefined) {
          const q = Number(quantite);
          if (!Number.isInteger(q) || q < 1) {
            return res.status(400).json({ erreur: "Quantité invalide" });
          }
          update.quantite = new Int32(q);
        }

        if (Object.keys(update).length === 0) {
          return res.status(400).json({ erreur: "Aucun champ à modifier" });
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

    
    // 7. Supprimer un don
    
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

    
    // Gestion des erreurs (doit être placée en dernier)
    
    app.use((err, req, res, next) => {
      console.error("Erreur :", err);
      if (err.code === 121) {
        return res.status(400).json({
          erreur: "Données rejetées par la validation du schéma MongoDB"
        });
      }
      res.status(err.status || 500).json({
        erreur: err.message || "Erreur interne du serveur"
      });
    });

    // Route 404
    app.use((req, res) => {
      res.status(404).json({ erreur: "Route introuvable" });
    });

    // Démarrage du serveur
    app.listen(9000, () => {
      console.log("Serveur démarré : http://localhost:9000");
    });
  } catch (err) {
    console.error("Impossible de se connecter à MongoDB :", err);
  }
}

demarrer();