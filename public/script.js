const elQuantiteCollectee = document.getElementById("quantite-collectee");
const elTotalSouhaits = document.getElementById("total-souhaits");
const elProgressBar = document.getElementById("progress-bar");
const elProgressLabel = document.getElementById("progress-label");

const elListeProduits = document.getElementById("liste-produits");
const elListeCategories = document.getElementById("liste-categories");
const elListeDons = document.getElementById("liste-dons");

const selectCategorieForm = document.getElementById("categorie");
const selectFiltreCategorie = document.getElementById("filtre-categorie");
const formDon = document.getElementById("form-don");
const messageZone = document.getElementById("message-zone");

let idEnEdition = null;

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
  elProgressLabel.textContent = `${pourcentage} % des souhaits couverts`;
}

async function chargerProduits() {
  const res = await fetch("/api/besoins/produits");
  if (!res.ok) throw new Error("Impossible de charger les produits");
  const produits = await res.json();

  if (produits.length === 0) {
    elListeProduits.innerHTML = `<tr><td colspan="3" class="empty">Aucun souhait trouvé</td></tr>`;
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
  if (!res.ok) throw new Error("Impossible de charger les catégories");
  const categories = await res.json();

  if (categories.length === 0) {
    elListeCategories.innerHTML = `<tr><td colspan="3" class="empty">Aucune catégorie trouvée</td></tr>`;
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
    `<option value="">Sélectionner une catégorie</option>` + optionsHtml;
  selectFiltreCategorie.innerHTML =
    `<option value="">Toutes les catégories</option>` + optionsHtml;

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
    elListeDons.innerHTML = `<tr><td colspan="6" class="empty">Aucun don enregistré${
      categorie ? " dans cette catégorie" : ""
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
    afficherMessage("Don enregistré avec succès.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur réseau lors de l'enregistrement", "error");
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
    afficherMessage("Don mis à jour.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur réseau lors de la modification", "error");
  }
}

async function supprimerDon(id) {
  const confirme = window.confirm(
    "Voulez-vous vraiment supprimer ce don ? Cette action est définitive."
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
    afficherMessage("Don supprimé.");
    await Promise.all([chargerTableauDeBord(), chargerDons()]);
  } catch (err) {
    afficherMessage("Erreur réseau lors de la suppression", "error");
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
  try {
    await Promise.all([
      chargerTableauDeBord(),
      chargerProduits(),
      chargerCategories(),
      chargerDons()
    ]);
  } catch (err) {
    afficherMessage("Erreur de chargement des données depuis le serveur.", "error");
  }
}

initialiser();