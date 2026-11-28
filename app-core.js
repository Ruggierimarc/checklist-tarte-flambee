export const STORAGE_KEY = "checklist-tarte-flambee-v2";

export const DEFAULT_ITEMS = [
  ["Cuisson / préparation", "Four à tarte flambée"],
  ["Cuisson / préparation", "Support / table du four"],
  ["Cuisson / préparation", "Pelles à tarte flambée"],
  ["Cuisson / préparation", "Grilles, plaques et supports de cuisson"],
  ["Cuisson / préparation", "Rack porte-plaques"],
  ["Cuisson / préparation", "Table / plan de travail"],
  ["Cuisson / préparation", "Meuble ou saladette réfrigérée inox"],
  ["Cuisson / préparation", "Bacs GN et couvercles"],
  ["Cuisson / préparation", "Louches et cuillères de service"],
  ["Cuisson / préparation", "Spatules"],
  ["Cuisson / préparation", "Couteaux"],
  ["Cuisson / préparation", "Planches à découper"],
  ["Cuisson / préparation", "Gants alimentaires"],
  ["Cuisson / préparation", "Torchons et lavettes"],
  ["Produits & froid", "Fonds de tartes flambées"],
  ["Produits & froid", "Mélange crème / fromage blanc"],
  ["Produits & froid", "Lardons"],
  ["Produits & froid", "Oignons"],
  ["Produits & froid", "Fromage râpé"],
  ["Produits & froid", "Garnitures selon la formule"],
  ["Produits & froid", "Bacs alimentaires avec couvercles"],
  ["Produits & froid", "Caisses de transport"],
  ["Produits & froid", "Réfrigérateur / cellule mobile"],
  ["Produits & froid", "Alimentation électrique du froid"],
  ["Tireuse & bar", "Tireuse à bière"],
  ["Tireuse & bar", "Fûts de bière"],
  ["Tireuse & bar", "Tête et raccord de fût"],
  ["Tireuse & bar", "Tuyaux bière et refroidissement"],
  ["Tireuse & bar", "Bac de récupération sous tireuse"],
  ["Tireuse & bar", "Chopes à bière"],
  ["Tireuse & bar", "Verres à eau et soft"],
  ["Tireuse & bar", "Vasque à boissons"],
  ["Tireuse & bar", "Glaçons et pelle à glaçons"],
  ["Tireuse & bar", "Bouteilles d’eau et softs"],
  ["Tireuse & bar", "Caisses pour verres sales"],
  ["Tireuse & bar", "Plateaux et présentoirs"],
  ["Lavage & hygiène", "Lave-mains inox"],
  ["Lavage & hygiène", "Arrivée, tuyau et raccords d’eau"],
  ["Lavage & hygiène", "Savon pour les mains"],
  ["Lavage & hygiène", "Désinfectant"],
  ["Lavage & hygiène", "Papier essuie-mains"],
  ["Lavage & hygiène", "Brosse et éponges"],
  ["Lavage & hygiène", "Produit vaisselle"],
  ["Lavage & hygiène", "Lavettes propres"],
  ["Lavage & hygiène", "Poubelles et sacs poubelle"],
  ["Lavage & hygiène", "Seau"],
  ["Installation & mobilier", "Tonnelles / barnums"],
  ["Installation & mobilier", "Structures complètes"],
  ["Installation & mobilier", "Lestage et fixations"],
  ["Installation & mobilier", "Comptoirs pliants"],
  ["Installation & mobilier", "Tables de préparation"],
  ["Installation & mobilier", "Tables buffet"],
  ["Installation & mobilier", "Mange-debout"],
  ["Installation & mobilier", "Chaises et tabourets hauts"],
  ["Installation & mobilier", "Nappage et habillage des comptoirs"],
  ["Installation & mobilier", "Caisses bois de présentation"],
  ["Installation & mobilier", "Présentoirs et rehausses de buffet"],
  ["Électricité", "Rallonges électriques"],
  ["Électricité", "Enrouleurs"],
  ["Électricité", "Multiprises"],
  ["Électricité", "Adaptateurs"],
  ["Électricité", "Protection des raccordements"],
  ["Électricité", "Vérification de la puissance disponible"],
  ["Sécurité", "Extincteur vérifié"],
  ["Sécurité", "Trousse de premiers secours"],
  ["Sécurité", "Protection des passages de câbles"],
  ["Sécurité", "Protection des passages de tuyaux"],
  ["Transport & rangement", "Camion / véhicule"],
  ["Transport & rangement", "Caisses de transport"],
  ["Transport & rangement", "Caisses pour petit matériel"],
  ["Transport & rangement", "Caisses pour verres propres"],
  ["Transport & rangement", "Sangles"],
  ["Transport & rangement", "Diable / chariot"],
  ["Contrôle avant départ", "Dernier contrôle du camion"],
];

export function makeId(prefix = "id") {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

export function todayLocal(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function cleanText(value, maxLength, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : fallback;
}

function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

export function createEvent(name = "Nouvelle prestation", date = todayLocal()) {
  return {
    id: makeId("event"),
    name: cleanText(name, 100, "Nouvelle prestation") || "Nouvelle prestation",
    date: validDate(date),
    location: "",
    notes: "",
    updatedAt: new Date().toISOString(),
    items: DEFAULT_ITEMS.map(([category, itemName]) => ({
      id: makeId("item"),
      category,
      name: itemName,
      planned: true,
      loaded: false,
      quantity: "1",
      assignee: "",
      note: "",
    })),
  };
}

export function duplicateEvent(source) {
  const copy = sanitizeImportedEvent(source);
  copy.id = makeId("event");
  copy.name = `${copy.name} — copie`.slice(0, 100);
  copy.updatedAt = new Date().toISOString();
  copy.items = copy.items.map((item) => ({ ...item, id: makeId("item"), loaded: false }));
  return copy;
}

export function calculateProgress(items) {
  const planned = items.filter((item) => item.planned);
  const loaded = planned.filter((item) => item.loaded).length;
  return {
    planned: planned.length,
    loaded,
    percent: planned.length === 0 ? 0 : Math.round((loaded / planned.length) * 100),
  };
}

export function itemMatches(item, query, filter) {
  const normalizedQuery = query.trim().toLocaleLowerCase("fr");
  const haystack = [item.name, item.category, item.assignee, item.note].join(" ").toLocaleLowerCase("fr");
  const matchesQuery = !normalizedQuery || haystack.includes(normalizedQuery);
  const matchesFilter =
    filter === "all" ||
    (filter === "remaining" && item.planned && !item.loaded) ||
    (filter === "loaded" && item.planned && item.loaded) ||
    (filter === "optional" && !item.planned);
  return matchesQuery && matchesFilter;
}

export function sanitizeImportedEvent(input) {
  if (!input || typeof input !== "object" || !Array.isArray(input.items)) {
    throw new Error("Le fichier ne contient pas une checklist valide.");
  }
  if (input.items.length > 500) {
    throw new Error("Cette checklist contient trop d’articles.");
  }

  const items = input.items
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const name = cleanText(item.name, 120);
      if (!name) return null;
      return {
        id: makeId("item"),
        category: cleanText(item.category, 80, "Autres") || "Autres",
        name,
        planned: item.planned !== false,
        loaded: item.loaded === true && item.planned !== false,
        quantity: cleanText(item.quantity, 30, "1") || "1",
        assignee: cleanText(item.assignee, 80),
        note: cleanText(item.note, 250),
      };
    })
    .filter(Boolean);

  if (items.length === 0) throw new Error("La checklist importée ne contient aucun article.");

  return {
    id: makeId("event"),
    name: cleanText(input.name, 100, "Checklist importée") || "Checklist importée",
    date: validDate(input.date),
    location: cleanText(input.location, 120),
    notes: cleanText(input.notes, 1500),
    updatedAt: new Date().toISOString(),
    items,
  };
}

export function serializeEvent(event) {
  const clean = sanitizeImportedEvent(event);
  return JSON.stringify({ ...clean, id: event.id, exportedAt: new Date().toISOString() }, null, 2);
}
