// Database layer: SQLite via node:sqlite (zero native deps).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.KITCHEN_DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'kitchen.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    aliases TEXT NOT NULL DEFAULT '[]',
    category TEXT,
    quantity REAL,
    unit TEXT,
    approx_text TEXT,
    storage TEXT NOT NULL DEFAULT 'fridge',
    expiry_text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    image_emoji TEXT NOT NULL DEFAULT '🍽️',
    image_url TEXT,
    source_url TEXT,
    origin TEXT NOT NULL DEFAULT 'user',
    ingredients TEXT NOT NULL DEFAULT '[]',
    steps TEXT NOT NULL DEFAULT '[]',
    prep_time INTEGER NOT NULL DEFAULT 0,
    cook_time INTEGER NOT NULL DEFAULT 0,
    difficulty TEXT NOT NULL DEFAULT '简单',
    tags TEXT NOT NULL DEFAULT '[]',
    tips TEXT,
    substitutions TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS collection (
    recipe_id INTEGER PRIMARY KEY REFERENCES recipes(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    times_cooked INTEGER NOT NULL DEFAULT 0,
    last_cooked_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
    recipe_name TEXT,
    type TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    content TEXT NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'explicit',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// i18n migration: per-language translations for imported/user recipes.
// Idempotent — existing DBs keep all rows; originals are never rewritten.
try { db.exec(`ALTER TABLE recipes ADD COLUMN translations TEXT`); } catch { /* column already exists */ }

// ---------- helpers ----------
const now = () => new Date().toISOString();

function rowToJson(row, jsonFields) {
  if (!row) return row;
  const out = { ...row };
  for (const f of jsonFields) {
    if (typeof out[f] === 'string') {
      try { out[f] = JSON.parse(out[f]); } catch { out[f] = []; }
    }
  }
  return out;
}

function recipeJson(row) {
  const out = rowToJson(row, ['ingredients', 'steps', 'tags']);
  if (!out) return out;
  // translations is an object map ({"en": {...}}); never an array.
  if (typeof out.translations === 'string') {
    try { out.translations = JSON.parse(out.translations); } catch { out.translations = {}; }
  } else if (out.translations == null) {
    out.translations = {};
  }
  return out;
}

// ---------- ingredients ----------
export function listIngredients() {
  const rows = db.prepare('SELECT * FROM ingredients ORDER BY created_at DESC, id DESC').all();
  return rows.map(r => rowToJson(r, ['aliases']));
}

export function getIngredient(id) {
  const row = db.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  return rowToJson(row, ['aliases']);
}

export function insertIngredient(item) {
  const res = db.prepare(`
    INSERT INTO ingredients (name, aliases, category, quantity, unit, approx_text, storage, expiry_text)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.name, JSON.stringify(item.aliases || []), item.category || null,
    item.quantity ?? null, item.unit || null, item.approx_text || null,
    item.storage || 'fridge', item.expiry_text || null,
  );
  return getIngredient(Number(res.lastInsertRowid));
}

export function updateIngredient(id, patch) {
  const cur = getIngredient(id);
  if (!cur) return null;
  const merged = { ...cur, ...patch, id: Number(id) };
  db.prepare(`
    UPDATE ingredients SET name=?, aliases=?, category=?, quantity=?, unit=?, approx_text=?, storage=?, expiry_text=?
    WHERE id=?
  `).run(
    merged.name, JSON.stringify(merged.aliases || []), merged.category || null,
    merged.quantity ?? null, merged.unit || null, merged.approx_text || null,
    merged.storage || 'fridge', merged.expiry_text || null, Number(id),
  );
  return getIngredient(id);
}

export function deleteIngredient(id) {
  db.prepare('DELETE FROM ingredients WHERE id = ?').run(Number(id));
}

// ---------- recipes ----------
export function listRecipes() {
  const rows = db.prepare('SELECT * FROM recipes ORDER BY created_at DESC, id DESC').all();
  return rows.map(recipeJson);
}

export function getRecipe(id) {
  const row = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
  return recipeJson(row);
}

export function findRecipeByName(name) {
  const row = db.prepare('SELECT * FROM recipes WHERE name = ?').get(name);
  return recipeJson(row);
}

function translationsValue(recipe) {
  if (recipe.translations === undefined) return null;
  return typeof recipe.translations === 'string'
    ? recipe.translations
    : JSON.stringify(recipe.translations || {});
}

export function insertRecipe(recipe) {
  const res = db.prepare(`
    INSERT INTO recipes (name, description, image_emoji, image_url, source_url, origin,
                         ingredients, steps, prep_time, cook_time, difficulty, tags, tips, substitutions, translations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    recipe.name, recipe.description || null, recipe.image_emoji || '🍽️',
    recipe.image_url || null, recipe.source_url || null, recipe.origin || 'user',
    JSON.stringify(recipe.ingredients || []), JSON.stringify(recipe.steps || []),
    recipe.prep_time || 0, recipe.cook_time || 0, recipe.difficulty || '简单',
    JSON.stringify(recipe.tags || []), recipe.tips || null, recipe.substitutions || null,
    translationsValue(recipe),
  );
  return getRecipe(Number(res.lastInsertRowid));
}

export function updateRecipe(id, patch) {
  const cur = getRecipe(id);
  if (!cur) return null;
  const merged = { ...cur, ...patch, id: Number(id) };
  db.prepare(`
    UPDATE recipes SET name=?, description=?, image_emoji=?, image_url=?, source_url=?,
      ingredients=?, steps=?, prep_time=?, cook_time=?, difficulty=?, tags=?, tips=?, substitutions=?, translations=?
    WHERE id=?
  `).run(
    merged.name, merged.description || null, merged.image_emoji || '🍽️',
    merged.image_url || null, merged.source_url || null,
    JSON.stringify(merged.ingredients || []), JSON.stringify(merged.steps || []),
    merged.prep_time || 0, merged.cook_time || 0, merged.difficulty || '简单',
    JSON.stringify(merged.tags || []), merged.tips || null, merged.substitutions || null,
    translationsValue(merged),
    Number(id),
  );
  return getRecipe(id);
}

export function deleteRecipe(id) {
  db.prepare('DELETE FROM recipes WHERE id = ?').run(Number(id));
}

// ---------- collection ----------
export function listCollection() {
  const rows = db.prepare('SELECT * FROM collection ORDER BY updated_at DESC').all();
  return rows;
}

export function setCollection(recipeId, patch) {
  const id = Number(recipeId);
  const cur = db.prepare('SELECT * FROM collection WHERE recipe_id=?').get(id);
  const status = patch.status !== undefined ? patch.status : (cur?.status ?? 'favorite');
  const times_cooked = patch.times_cooked ?? cur?.times_cooked ?? 0;
  const last_cooked_at = patch.last_cooked_at ?? cur?.last_cooked_at ?? null;
  if (status === 'none') {
    db.prepare('DELETE FROM collection WHERE recipe_id=?').run(id);
    return null;
  }
  db.prepare(`
    INSERT INTO collection (recipe_id, status, times_cooked, last_cooked_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(recipe_id) DO UPDATE SET
      status=excluded.status, times_cooked=excluded.times_cooked,
      last_cooked_at=excluded.last_cooked_at, updated_at=excluded.updated_at
  `).run(id, status, times_cooked, last_cooked_at, now());
  return db.prepare('SELECT * FROM collection WHERE recipe_id=?').get(id);
}

export function deleteCollectionByRecipeId(recipeId) {
  db.prepare('DELETE FROM collection WHERE recipe_id=?').run(Number(recipeId));
}

export function getCollectionStatus(recipeId) {
  return db.prepare('SELECT * FROM collection WHERE recipe_id=?').get(Number(recipeId)) || null;
}

// ---------- feedback ----------
export function listFeedback(limit = 50) {
  return db.prepare('SELECT * FROM feedback ORDER BY created_at DESC, id DESC LIMIT ?').all(limit);
}

export function addFeedback({ recipeId, recipeName, type, note }) {
  const res = db.prepare('INSERT INTO feedback (recipe_id, recipe_name, type, note) VALUES (?, ?, ?, ?)')
    .run(recipeId ?? null, recipeName || null, type, note || null);
  return db.prepare('SELECT * FROM feedback WHERE id=?').get(Number(res.lastInsertRowid));
}

export function dislikedRecipeNames() {
  const rows = db.prepare(`
    SELECT COALESCE(f.recipe_name, r.name) AS name
    FROM feedback f
    LEFT JOIN recipes r ON r.id = f.recipe_id
    WHERE f.type = 'dislike' AND COALESCE(f.recipe_name, r.name) IS NOT NULL
  `).all();
  return new Set(rows.map(r => r.name));
}

// ---------- preferences ----------
export function listPreferences() {
  const rows = db.prepare('SELECT * FROM preferences ORDER BY created_at DESC, id DESC').all();
  return rows.map(r => rowToJson(r, ['tags']));
}

export function insertPreference(p) {
  const res = db.prepare('INSERT INTO preferences (kind, content, tags, source) VALUES (?, ?, ?, ?)')
    .run(p.kind, p.content, JSON.stringify(p.tags || []), p.source || 'explicit');
  const row = db.prepare('SELECT * FROM preferences WHERE id=?').get(Number(res.lastInsertRowid));
  return rowToJson(row, ['tags']);
}

export function updatePreference(id, patch) {
  const cur = rowToJson(db.prepare('SELECT * FROM preferences WHERE id=?').get(id), ['tags']);
  if (!cur) return null;
  const merged = { ...cur, ...patch, id: Number(id) };
  db.prepare('UPDATE preferences SET kind=?, content=?, tags=?, source=? WHERE id=?')
    .run(merged.kind, merged.content, JSON.stringify(merged.tags || []), merged.source, Number(id));
  return rowToJson(db.prepare('SELECT * FROM preferences WHERE id=?').get(Number(id)), ['tags']);
}

export function deletePreference(id) {
  db.prepare('DELETE FROM preferences WHERE id=?').run(Number(id));
}
