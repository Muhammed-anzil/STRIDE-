import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export const db = new DatabaseSync(process.env.DB_FILE || 'shop.db');
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass TEXT NOT NULL, admin INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), expires INTEGER);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, about TEXT, price INTEGER, color TEXT);
CREATE TABLE IF NOT EXISTS stock(product_id INTEGER REFERENCES products(id), size INTEGER, qty INTEGER CHECK(qty>=0), PRIMARY KEY(product_id,size));
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), total INTEGER, method TEXT, status TEXT, name TEXT, phone TEXT, address TEXT, stripe_id TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS items(order_id INTEGER REFERENCES orders(id), product_id INTEGER, size INTEGER, qty INTEGER, price INTEGER, name TEXT);`);

export const hash = (pw, salt = randomBytes(16).toString('hex')) => salt + ':' + scryptSync(pw, salt, 32).toString('hex');
export const verify = (pw, stored) => timingSafeEqual(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored));
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

for (const [c, t] of [['slug', 'TEXT'], ['brand', 'TEXT'], ['category', 'TEXT'], ['images', "TEXT DEFAULT '[]'"], ['is_new', 'INTEGER DEFAULT 0'], ['featured', 'INTEGER DEFAULT 0']])
  if (!db.prepare('PRAGMA table_info(products)').all().some(x => x.name === c)) db.exec(`ALTER TABLE products ADD COLUMN ${c} ${t}`);

// slug, brand, name, about, price in paise, category, new, featured. Prices are illustrative: edit them in the admin panel.
const CATALOG = [
  ['air-jordan-1-high', 'Jordan', 'Air Jordan 1 High', 'The 1985 icon in leather, with a padded collar and Air-Sole cushioning.', 1699500, 'Basketball', 0, 1],
  ['air-force-1-07', 'Nike', "Air Force 1 '07", 'Crisp leather court classic with hidden Air cushioning.', 1079500, 'Sneakers', 0, 1],
  ['dunk-low', 'Nike', 'Dunk Low', 'Padded low-top from the hardwood, now a street staple.', 1079500, 'Sneakers', 1, 1],
  ['superstar', 'Adidas', 'Superstar', 'Leather upper and the shell toe that started it all.', 999900, 'Casual', 0, 1],
  ['samba-og', 'Adidas', 'Samba OG', 'Terrace classic with a suede overlay and gum sole.', 1099900, 'Sneakers', 1, 1],
  ['ultraboost-light', 'Adidas', 'Ultraboost Light', 'Light Boost cushioning for long, comfortable miles.', 1799900, 'Running', 0, 1],
  ['suede-classic', 'Puma', 'Suede Classic XXI', 'The 1968 suede icon with a soft formstrip.', 699900, 'Casual', 0, 0],
  ['old-skool', 'Vans', 'Old Skool', 'Canvas and suede skate shoe with the side stripe.', 599900, 'Canvas', 0, 1],
  ['chuck-taylor-all-star', 'Converse', 'Chuck Taylor All Star', 'The original canvas high-top, made for everyday wear.', 449900, 'Canvas', 0, 1],
  ['574', 'New Balance', '574', 'Retro runner with an ENCAP midsole and suede mesh upper.', 899900, 'Casual', 0, 1],
  ['6-inch-premium-boot', 'Timberland', '6-Inch Premium Boot', 'Waterproof nubuck boot with seam-sealed construction.', 1999900, 'Boots', 0, 1],
  ['club-c-85', 'Reebok', 'Club C 85', 'Clean leather tennis shoe from the 1980s.', 799900, 'Casual', 1, 0],
  ['gel-kayano-14', 'ASICS', 'Gel-Kayano 14', 'Early-2000s stability runner with GEL cushioning.', 1499900, 'Running', 1, 0],
  ['pegasus-41', 'Nike', 'Pegasus 41', 'Responsive everyday trainer for road running.', 1049500, 'Running', 0, 0],
  ['chuck-70-high', 'Converse', 'Chuck 70 High Top', 'Heavier canvas and a cushioned insole, true to the 1970s.', 799900, 'High-top', 0, 0],
  ['metcon-9', 'Nike', 'Metcon 9', 'Stable gym trainer for lifting and cross-training.', 1349500, 'Training', 0, 0],
  ['adilette', 'Adidas', 'Adilette Slides', 'Light, quick-drying slides for after the game.', 299900, 'Slides', 0, 0],
  ['victori-one', 'Nike', 'Victori One Slide', 'Soft foam slide with a comfortable footbed.', 249500, 'Slides', 0, 0],
];
// First run, or an old demo database: load the catalogue. Past orders keep their own item names.
if (!db.prepare('SELECT 1 FROM products WHERE brand IS NOT NULL').get()) tx(() => {
  db.exec('DELETE FROM stock; DELETE FROM products');
  const p = db.prepare('INSERT INTO products(slug,brand,name,about,price,category,is_new,featured) VALUES(?,?,?,?,?,?,?,?)');
  const s = db.prepare('INSERT INTO stock VALUES(?,?,?)');
  for (const row of CATALOG) {
    const id = p.run(...row).lastInsertRowid;
    for (const size of [6, 7, 8, 9, 10, 11]) s.run(id, size, 10);
  }
});
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
if (email && pw?.length >= 8)
  db.prepare('INSERT INTO users(email,pass,admin) VALUES(?,?,1) ON CONFLICT(email) DO UPDATE SET pass=excluded.pass, admin=1').run(email.toLowerCase(), hash(pw));
