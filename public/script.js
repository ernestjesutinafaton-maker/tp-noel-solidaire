const elQuantiteCollectee = document.getElementById("quantite-collectee");
const elTotalSouhaits = document.getElementById("total-souhaits");
const elProgressBar = document.getElementById("progress-bar");
const elProgressLabel = document.getElementById("progress-label");

const elListeProduits = document.getElementById("liste-produits");
const elListeCategories = document.getElementById("liste-categories");
const elListeDons = document.getElementById("liste-dons");
const elListeGraphe = document.getElementById("liste-graphe");

const colGraphe1 = document.getElementById("col-graphe-1");
const colGraphe2 = document.getElementById("col-graphe-2");
const colGraphe3 = document.getElementById("col-graphe-3");

const selectCategorieForm = document.getElementById("categorie");
const selectFiltreCategorie = document.getElementById("filtre-categorie");
const formDon = document.getElementById("form-don");
const messageZone = document.getElementById("message-zone");
const btnSyncNeo4j = document.getElementById("btn-sync-neo4j");
const canvasNeige = document.getElementById("canvas-neige");

let idEnEdition = null;
let filtreGrapheActuel = "ages";

function genererNeige() {
  if (!canvasNeige) return;
  const ctx = canvasNeige.getContext("2d");

  let largeur = (canvasNeige.width = window.innerWidth);
  let hauteur = (canvasNeige.height = window.innerHeight);

  window.addEventListener("resize", () => {
    largeur = canvasNeige.width = window.innerWidth;
    hauteur = canvasNeige.height = window.innerHeight;
  });

  // 3 couches de profondeur : 0 = fond, 1 = milieu, 2 = premier plan
  const nbFlocons = 110;
  const flocons = [];

  for (let i = 0; i < nbFlocons; i++) {
    const couche = i < 55 ? 0 : i < 95 ? 1 : 2;
    const rayon =
      couche === 0
        ? 1.2 + Math.random() * 1.4
        : couche === 1
        ? 2.4 + Math.random() * 2.0
        : 4.5 + Math.random() * 3.0;

    flocons.push({
      x: Math.random() * largeur,
      y: Math.random() * hauteur,
      rayon,
      couche,
      vitesseY:
        couche === 0
          ? 0.35 + Math.random() * 0.45
          : couche === 1
          ? 0.85 + Math.random() * 0.75
          : 1.5 + Math.random() * 1.1,
      amplitudeX: 0.4 + Math.random() * 1.1,
      frequence: 0.008 + Math.random() * 0.015,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      vitesseRotation: (Math.random() - 0.5) * 0.02,
      opacite:
        couche === 0
          ? 0.45 + Math.random() * 0.25
          : couche === 1
          ? 0.7 + Math.random() * 0.25
          : 0.85 + Math.random() * 0.15,
      cristal: couche === 2 && i % 2 === 0
    });
  }

  function dessinerCristal(x, y, r, angle, opacite) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(255, 255, 255, ${opacite})`;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";

    for (let b = 0; b < 6; b++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      // Petites ramures laterales
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.28, -r * 0.78);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.28, -r * 0.78);
      ctx.stroke();
    }
    ctx.restore();
  }

  function dessinerFloconDoux(x, y, r, opacite) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${opacite})`);
    grad.addColorStop(0.6, `rgba(255, 250, 240, ${opacite * 0.75})`);
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  let tick = 0;
  function animer() {
    tick += 1;
    ctx.clearRect(0, 0, largeur, hauteur);

    // Legere brise variable
    const vent = Math.sin(tick * 0.003) * 0.35;

    for (const f of flocons) {
      f.y += f.vitesseY;
      f.x += Math.sin(tick * f.frequence + f.phase) * f.amplitudeX + vent * (f.couche + 1) * 0.35;
      f.angle += f.vitesseRotation;

      if (f.y > hauteur + 15) {
        f.y = -15;
        f.x = Math.random() * largeur;
      }
      if (f.x > largeur + 15) f.x = -15;
      if (f.x < -15) f.x = largeur + 15;

      if (f.cristal) {
        dessinerCristal(f.x, f.y, f.rayon * 1.45, f.angle, f.opacite);
      } else {
        dessinerFloconDoux(f.x, f.y, f.rayon, f.opacite);
      }
    }

    requestAnimationFrame(animer);
  }

  requestAnimationFrame(animer);
}

function afficherMessage(texte, type = "success") {
  messageZone.textContent = texte;
  messageZone.className = `message-zone ${type}`;
  clearTimeout(afficherMessage._timer);
  afficherMessage._timer = setTimeout(() => {
    messageZone.classList.add("hidden");
  }, 4000);
}

function echapperHtml(valeur) {
  const div = document.createElement("div");
  div.textContent = valeur ?? "";
  return div.innerHTML;
}

function formaterDate(dateIso) {
  if (!dateIso) return "-";
  const d = new Date(dateIso);
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function chargerTableauDeBord() {
  const res = await fetch("/api/tableau-de-bord");
  if (!res.ok) throw new Error("Impossible de charger le tableau de bord");
  const { totalSouhaits, quantiteCollectee } = await res.json();

  elQuantiteCollectee.textContent = quantiteCollectee.toLocaleString("fr-FR");
  elTotalSouhaits.textContent = totalSouhaits.toLocaleString("fr-FR");

  const pourcentage = totalSouhaits > 0
    ? Math.min(100, Math.round((quantiteCollectee / totalSouhaits) * 100))
    : 0;

  elProgressBar.style.width = `${pourcentage}%`;
  elProgressLabel.textContent = `${pourcentage} % de l'objectif atteint`;
}

async function chargerProduits() {
  const res = await fetch("/api/besoins/produits");
  if (!res.ok) throw new Error("Impossible de charger les produits");
  const produits = await res.json();

  if (produits.length === 0) {
    elListeProduits.innerHTML = `<tr><td colspan="3" class="empty">Aucun souhait trouve</td></tr>`;
    return;
  }

  elListeProduits.innerHTML = produits
    .map(
      (item, index) => `
      <tr>
        <td><strong>${index + 1}</strong></td>
        <td>${echapperHtml(item.produit)}</td>
        <td class="num"><span class="badge-count">${item.total}</span></td>
      </tr>
    `
    )
    .join("");
}

async function chargerCategories() {
  const res = await fetch("/api/besoins/categories");
  if (!res.ok) throw new Error("Impossible de charger les categories");
  const categories = await res.json();

  if (categories.length === 0) {
    elListeCategories.innerHTML = `<tr><td colspan="3" class="empty">Aucune categorie trouvee</td></tr>`;
    return;
  }

  elListeCategories.innerHTML = categories
    .map(
      (item, index) => `
      <tr>
        <td><strong>${index + 1}</strong></td>
        <td>${echapperHtml(item.categorie)}</td>
        <td class="num"><span class="badge-count">${item.total}</span></td>
      </tr>
    `
    )
    .join("");

  const valForm = selectCategorieForm.value;
  const valFiltre = selectFiltreCategorie.value;

  const optionsHtml = categories
    .map(
      (c) =>
        `<option value="${echapperHtml(c.categorie)}">${echapperHtml(c.categorie)}</option>`
    )
    .join("");

  selectCategorieForm.innerHTML =
    `<option value="">Selectionner une categorie</option>` + optionsHtml;
  selectFiltreCategorie.innerHTML =
    `<option value="">Toutes les categories</option>` + optionsHtml;

  selectCategorieForm.value = valForm;
  selectFiltreCategorie.value = valFiltre;
}

async function chargerDons() {
  const categorie = selectFiltreCategorie.value;
  const url = categorie
    ? `/api/dons?categorie=${encodeURIComponent(categorie)}`
    : "/api/dons";

  const res = await fetch(url);
  if (!res.ok) throw new Error("Impossible de charger les dons");
  const dons = await res.json();

  if (dons.length === 0) {
    elListeDons.innerHTML = `<tr><td colspan="6" class="empty">Aucun don enregistre${
      categorie ? " dans cette categorie" : ""
    }</td></tr>`;
    return;
  }

  elListeDons.innerHTML = dons
    .map((don) => {
      const enEdition = idEnEdition === don._id;

      if (enEdition) {
        return `
          <tr data-id="${don._id}">
            <td>${formaterDate(don.dateReception)}</td>
            <td>
              <input
                type="text"
                class="inline-input"
                id="edit-donneur-${don._id}"
                value="${echapperHtml(don.donneur)}"
              />
            </td>
            <td>${echapperHtml(don.produit)}</td>
            <td><span class="badge-cat">${echapperHtml(don.categorie)}</span></td>
            <td class="num">
              <input
                type="number"
                min="1"
                step="1"
                class="inline-input inline-qty"
                id="edit-quantite-${don._id}"
                value="${don.quantite}"
              />
            </td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-sm btn-save" onclick="enregistrerModification('${don._id}')">
                  Enregistrer
                </button>
                <button type="button" class="btn btn-sm btn-cancel" onclick="annulerModification()">
                  Annuler
                </button>
              </div>
            </td>
          </tr>
        `;
      }

      return `
        <tr data-id="${don._id}">
          <td>${formaterDate(don.dateReception)}</td>
          <td><strong>${echapperHtml(don.donneur)}</strong></td>
          <td>${echapperHtml(don.produit)}</td>
          <td><span class="badge-cat">${echapperHtml(don.categorie)}</span></td>
          <td class="num"><strong>${don.quantite}</strong></td>
          <td>
            <div class="actions-cell">
              <button type="button" class="btn btn-sm btn-edit" onclick="activerModification('${don._id}')">
                Modifier
              </button>
              <button type="button" class="btn btn-sm btn-delete" onclick="supprimerDon('${don._id}')">
                Supprimer
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function mettreAJourEntetesGraphe(type) {
  if (type === "ages") {
    colGraphe1.textContent = "Enfant";
    colGraphe2.textContent = "Age";
    colGraphe3.textContent = "Stock lie";
  } else if (type === "couverts") {
    colGraphe1.textContent = "Enfants lies";
    colGraphe2.textContent = "Type";
    colGraphe3.textContent = "Stock recu";
  } else if (type === "manquants") {
    colGraphe1.textContent = "Lien";
    colGraphe2.textContent = "Statut";
    colGraphe3.textContent = "Demandes";
  } else if (type === "orphelins") {
    colGraphe1.textContent = "Donneur";
    colGraphe2.textContent = "Lien";
    colGraphe3.textContent = "Quantite";
  }
}

async function chargerFiltreGraphe(type = filtreGrapheActuel) {
  filtreGrapheActuel = type;
  mettreAJourEntetesGraphe(type);

  try {
    const res = await fetch(`/api/graphe/filtre?type=${encodeURIComponent(type)}`);
    if (!res.ok) throw new Error("Erreur graphe");
    const { lignes } = await res.json();

    if (!lignes || lignes.length === 0) {
      elListeGraphe.innerHTML = `<tr><td colspan="5" class="empty">Aucun resultat pour ce filtre.</td></tr>`;
      return;
    }

    elListeGraphe.innerHTML = lignes
      .map((row) => {
        let col2Texte = "-";
        if (type === "ages") col2Texte = `${row.age} ans`;
        else if (type === "couverts") col2Texte = "SOUHAITE + CONCERNE";
        else if (type === "manquants") col2Texte = "Sans don";
        else if (type === "orphelins") col2Texte = "Hors souhait";

        return `
          <tr>
            <td><strong>${echapperHtml(row.enfant)}</strong></td>
            <td>${echapperHtml(col2Texte)}</td>
            <td>${echapperHtml(row.produit)}</td>
            <td><span class="badge-cat">${echapperHtml(row.categorie)}</span></td>
            <td class="num"><strong>${row.infoLien}</strong></td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    elListeGraphe.innerHTML = `<tr><td colspan="5" class="empty">Neo4j non connecte ou non synchronise.</td></tr>`;
  }
}

document.querySelectorAll(".filtre-graphe-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filtre-graphe-btn").forEach((b) => {
      b.classList.remove("active");
      b.classList.remove("btn-edit");
      b.classList.add("btn-cancel");
    });
    btn.classList.add("active");
    btn.classList.remove("btn-cancel");
    btn.classList.add("btn-edit");

    chargerFiltreGraphe(btn.dataset.filtre);
  });
});

btnSyncNeo4j.addEventListener("click", async () => {
  try {
    const res = await fetch("/api/graphe/sync", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      afficherMessage(data.erreur || "Erreur synchronisation Neo4j", "error");
      return;
    }
    afficherMessage(
      `Graphe synchronise (${data.lettresImportees} lettres, ${data.donsImportes} dons).`
    );
    await chargerFiltreGraphe(filtreGrapheActuel);
  } catch (err) {
    afficherMessage("Impossible de synchroniser Neo4j.", "error");
  }
});

formDon.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    donneur: document.getElementById("donneur").value.trim(),
    produit: document.getElementById("produit").value.trim(),
    categorie: selectCategorieForm.value,
    quantite: Number(document.getElementById("quantite").value)
  };

  try {
    const res = await fetch("/api/dons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) {
      afficherMessage(data.erreur || "Erreur lors de l'ajout du don", "error");
      return;
    }

    formDon.reset();
    document.getElementById("quantite").value = 1;
    afficherMessage("Don enregistre avec succes.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur reseau lors de l'enregistrement", "error");
  }
});

function activerModification(id) {
  idEnEdition = id;
  chargerDons();
}

function annulerModification() {
  idEnEdition = null;
  chargerDons();
}

async function enregistrerModification(id) {
  const donneur = document.getElementById(`edit-donneur-${id}`).value.trim();
  const quantite = Number(document.getElementById(`edit-quantite-${id}`).value);

  try {
    const res = await fetch(`/api/dons/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donneur, quantite })
    });

    const data = await res.json();
    if (!res.ok) {
      afficherMessage(data.erreur || "Erreur lors de la modification", "error");
      return;
    }

    idEnEdition = null;
    afficherMessage("Don mis a jour.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur reseau lors de la modification", "error");
  }
}

async function supprimerDon(id) {
  const confirme = window.confirm(
    "Voulez-vous vraiment supprimer ce don ? Cette action est definitive."
  );
  if (!confirme) return;

  try {
    const res = await fetch(`/api/dons/${id}`, {
      method: "DELETE"
    });

    const data = await res.json();
    if (!res.ok) {
      afficherMessage(data.erreur || "Erreur lors de la suppression", "error");
      return;
    }

    if (idEnEdition === id) idEnEdition = null;
    afficherMessage("Don supprime.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur reseau lors de la suppression", "error");
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const cible = btn.dataset.tab;
    document.getElementById("panel-produits").classList.toggle("hidden", cible !== "produits");
    document.getElementById("panel-categories").classList.toggle("hidden", cible !== "categories");
  });
});

selectFiltreCategorie.addEventListener("change", () => {
  idEnEdition = null;
  chargerDons();
});

async function initialiser() {
  genererNeige();
  try {
    await Promise.all([
      chargerTableauDeBord(),
      chargerProduits(),
      chargerCategories(),
      chargerDons(),
      genererNeige()
    ]);
    await chargerFiltreGraphe(filtreGrapheActuel);
  } catch (err) {
    afficherMessage("Erreur de chargement des donnees depuis le serveur.", "error");
  }
}

initialiser();