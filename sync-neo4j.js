const { MongoClient } = require("mongodb");
const neo4j = require("neo4j-driver");

const mongoClient = new MongoClient("mongodb://127.0.0.1:27017");
const driver = neo4j.driver(
  "bolt://127.0.0.1:7687",
  neo4j.auth.basic("neo4j", "noel2026")
);

async function synchroniser() {
  const session = driver.session();

  try {
    await mongoClient.connect();
    console.log("MongoDB connecte");

    const db = mongoClient.db("noel_solidaire");
    const lettres = await db.collection("lettres").find({}).toArray();
    const dons = await db.collection("dons").find({}).toArray();

    // Nettoyage du graphe avant reimport
    await session.run("MATCH (n) DETACH DELETE n");

    // Contraintes d'unicite
    await session.run(
      "CREATE CONSTRAINT IF NOT EXISTS FOR (p:Produit) REQUIRE p.nom IS UNIQUE"
    );
    await session.run(
      "CREATE CONSTRAINT IF NOT EXISTS FOR (c:Categorie) REQUIRE c.nom IS UNIQUE"
    );

    // 1. Import des lettres (Enfants -> Produits -> Categories)
    for (const lettre of lettres) {
      const prenom = lettre.prenom || "Inconnu";
      const age = lettre.age ?? null;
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
            age: neo4j.int(age ?? 0),
            ville,
            produit: s.produit.trim(),
            categorie: s.categorie.trim()
          }
        );
      }
    }

    // 2. Import des dons (Dons -> Produits -> Categories)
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
          donneur: don.donneur,
          produit: don.produit.trim(),
          categorie: don.categorie.trim(),
          quantite: neo4j.int(Number(don.quantite))
        }
      );
    }

    console.log(
      `Synchronisation terminee : ${lettres.length} lettres et ${dons.length} dons importes dans Neo4j.`
    );
  } finally {
    await session.close();
    await driver.close();
    await mongoClient.close();
  }
}

synchroniser().catch((err) => {
  console.error("Erreur synchronisation Neo4j :", err);
});