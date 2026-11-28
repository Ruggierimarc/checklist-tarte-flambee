import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ITEMS,
  calculateProgress,
  createEvent,
  duplicateEvent,
  itemMatches,
  sanitizeImportedEvent,
  serializeEvent,
  todayLocal,
} from "../app-core.js";

test("une nouvelle prestation contient toute la checklist et aucune case chargée", () => {
  const event = createEvent("Mariage Martin", "2026-12-05");
  assert.equal(event.name, "Mariage Martin");
  assert.equal(event.date, "2026-12-05");
  assert.equal(event.items.length, DEFAULT_ITEMS.length);
  assert.deepEqual(calculateProgress(event.items), { planned: DEFAULT_ITEMS.length, loaded: 0, percent: 0 });
});

test("la progression ignore les articles non prévus", () => {
  const items = [
    { planned: true, loaded: true },
    { planned: true, loaded: false },
    { planned: false, loaded: true },
  ];
  assert.deepEqual(calculateProgress(items), { planned: 2, loaded: 1, percent: 50 });
});

test("la duplication remet les cases à zéro et renouvelle les identifiants", () => {
  const source = createEvent("Soirée", "2026-12-12");
  source.items[0].loaded = true;
  const copy = duplicateEvent(source);
  assert.notEqual(copy.id, source.id);
  assert.match(copy.name, /copie/);
  assert.equal(copy.items.some((item) => item.loaded), false);
  assert.notEqual(copy.items[0].id, source.items[0].id);
});

test("les filtres et la recherche fonctionnent ensemble", () => {
  const item = { name: "Four à tarte", category: "Cuisson", assignee: "Marc", note: "", planned: true, loaded: false };
  assert.equal(itemMatches(item, "four", "remaining"), true);
  assert.equal(itemMatches(item, "marc", "remaining"), true);
  assert.equal(itemMatches(item, "verre", "remaining"), false);
  assert.equal(itemMatches(item, "four", "loaded"), false);
});

test("l’import nettoie les champs et refuse les structures invalides", () => {
  const imported = sanitizeImportedEvent({
    name: "  Test  ",
    date: "date-invalide",
    items: [{ name: "  Pelle  ", category: "", quantity: "2", planned: true, loaded: true }],
  });
  assert.equal(imported.name, "Test");
  assert.equal(imported.date, "");
  assert.equal(imported.items[0].name, "Pelle");
  assert.equal(imported.items[0].category, "Autres");
  assert.throws(() => sanitizeImportedEvent({ items: [] }), /aucun article/i);
});

test("l’export produit un JSON réimportable", () => {
  const source = createEvent("Marché de Noël", "2026-12-20");
  const exported = JSON.parse(serializeEvent(source));
  const imported = sanitizeImportedEvent(exported);
  assert.equal(imported.name, source.name);
  assert.equal(imported.items.length, source.items.length);
});

test("la date par défaut utilise le calendrier local", () => {
  assert.equal(todayLocal(new Date(2026, 10, 28, 23, 59)), "2026-11-28");
});
