// db/database.js — Alyxer v2 Schema
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'alyxer.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id  TEXT    UNIQUE NOT NULL,
    username    TEXT    NOT NULL,
    email       TEXT    DEFAULT '',
    avatar      TEXT,
    bio         TEXT    DEFAULT '',
    website     TEXT    DEFAULT '',
    robux       INTEGER DEFAULT 0,
    is_admin    INTEGER DEFAULT 0,
    banner      TEXT    DEFAULT '',
    theme       TEXT    DEFAULT 'dark',
    created_at  TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL,
    type        TEXT    NOT NULL CHECK(type IN ('script','ui','map','model','gfx','other')),
    price       INTEGER NOT NULL DEFAULT 0,
    file_path   TEXT,
    thumbnail   TEXT,
    tags        TEXT    DEFAULT '[]',
    version     TEXT    DEFAULT '1.0.0',
    status      TEXT    DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
    downloads   INTEGER DEFAULT 0,
    views       INTEGER DEFAULT 0,
    roblox_gamepass_id TEXT DEFAULT '',
    parcel_link TEXT DEFAULT '',
    roblox_game_id TEXT DEFAULT '',
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asset_id   INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    price_paid INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    DEFAULT (datetime('now')),
    UNIQUE(buyer_id, asset_id)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asset_id   INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment    TEXT    DEFAULT '',
    created_at TEXT    DEFAULT (datetime('now')),
    UNIQUE(user_id, asset_id)
  );

  CREATE TABLE IF NOT EXISTS wishlist (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asset_id   INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    created_at TEXT    DEFAULT (datetime('now')),
    PRIMARY KEY(user_id, asset_id)
  );

  CREATE TABLE IF NOT EXISTS cart (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asset_id   INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    added_at   TEXT    DEFAULT (datetime('now')),
    PRIMARY KEY(user_id, asset_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       TEXT    NOT NULL,
    title      TEXT    NOT NULL,
    message    TEXT    NOT NULL,
    read       INTEGER DEFAULT 0,
    created_at TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS posts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content    TEXT    NOT NULL,
    likes      INTEGER DEFAULT 0,
    pinned     INTEGER DEFAULT 0,
    created_at TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    PRIMARY KEY(user_id, post_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content     TEXT    NOT NULL,
    read        INTEGER DEFAULT 0,
    created_at  TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
    event_type TEXT    NOT NULL,
    asset_id   INTEGER,
    ip         TEXT    DEFAULT '',
    ua         TEXT    DEFAULT '',
    created_at TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    followed_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (follower_id, followed_id)
  );

  CREATE TABLE IF NOT EXISTS searches (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id),
    query      TEXT    NOT NULL,
    created_at TEXT    DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_assets_status   ON assets(status);
  CREATE INDEX IF NOT EXISTS idx_assets_seller   ON assets(seller_id);
  CREATE INDEX IF NOT EXISTS idx_purchases_buyer ON purchases(buyer_id);
  CREATE INDEX IF NOT EXISTS idx_notifs_user     ON notifications(user_id, read);
  CREATE INDEX IF NOT EXISTS idx_messages_pair   ON messages(sender_id, receiver_id);
  CREATE INDEX IF NOT EXISTS idx_events_user     ON events(user_id, event_type);
`);

// Migrations — add columns that may not exist in older DBs
try { db.prepare("ALTER TABLE users ADD COLUMN email TEXT DEFAULT ''").run(); } catch {}
try { db.prepare("ALTER TABLE users ADD COLUMN banner TEXT DEFAULT ''").run(); } catch {}
try { db.prepare("ALTER TABLE users ADD COLUMN theme TEXT DEFAULT 'dark'").run(); } catch {}
try { db.prepare("ALTER TABLE assets ADD COLUMN roblox_gamepass_id TEXT DEFAULT ''").run(); } catch {}
try { db.prepare("ALTER TABLE assets ADD COLUMN parcel_link TEXT DEFAULT ''").run(); } catch {}
try { db.prepare("ALTER TABLE assets ADD COLUMN roblox_game_id TEXT DEFAULT ''").run(); } catch {}
// Auto-approve all pending assets if REQUIRE_APPROVAL is not enabled
if (process.env.REQUIRE_APPROVAL !== 'true') {
  const pending = db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='pending'").get();
  if (pending.c > 0) {
    db.prepare("UPDATE assets SET status='approved' WHERE status='pending'").run();
    console.log(`[DB] Auto-approved ${pending.c} pending asset(s)`);
  }
}
try { db.prepare("ALTER TABLE assets ADD COLUMN roblox_game_id TEXT DEFAULT ''").run(); } catch {}
db.pragma('synchronous = NORMAL');

// Auto-approve any pending assets (they were uploaded by admin so should be live)
const pendingCount = db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='pending'").get();
if (pendingCount && pendingCount.c > 0) {
  db.prepare("UPDATE assets SET status='approved' WHERE status='pending'").run();
  console.log(`[DB] Auto-approved ${pendingCount.c} pending asset(s)`);
}



// Try to add new columns if DB already exists
['version TEXT DEFAULT "1.0.0"', 'views INTEGER DEFAULT 0'].forEach(col => {
  try { db.exec(`ALTER TABLE assets ADD COLUMN ${col}`); } catch {}
});

const queries = {
  // Users
  getUserByDiscordId: db.prepare('SELECT * FROM users WHERE discord_id=?'),
  getUserById:        db.prepare('SELECT * FROM users WHERE id=?'),
  createUser:         db.prepare('INSERT INTO users (discord_id,username,email,avatar) VALUES (?,?,?,?)'),
  updateUser:         db.prepare('UPDATE users SET username=?,bio=?,website=?,avatar=? WHERE id=?'),
  updateUserLogin:    db.prepare('UPDATE users SET username=?,avatar=? WHERE id=?'),
  addRobux:           db.prepare('UPDATE users SET robux=robux+? WHERE id=?'),
  spendRobux:         db.prepare('UPDATE users SET robux=robux-? WHERE id=?'),

  // Assets
  getAssets: db.prepare(`
    SELECT a.*, u.username as seller_name, u.avatar as seller_avatar,
           ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating,
           COUNT(DISTINCT r.id) as review_count
    FROM assets a
    LEFT JOIN users u ON a.seller_id=u.id
    LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.status='approved'
    GROUP BY a.id
    ORDER BY a.created_at DESC
  `),
  getAssetById: db.prepare(`
    SELECT a.*, u.username as seller_name, u.avatar as seller_avatar, u.discord_id as seller_discord,
           ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating, COUNT(DISTINCT r.id) as review_count
    FROM assets a LEFT JOIN users u ON a.seller_id=u.id LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.id=? GROUP BY a.id
  `),
  getAssetsByUser: db.prepare(`
    SELECT a.*, ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating, COUNT(DISTINCT r.id) as review_count
    FROM assets a LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.seller_id=? GROUP BY a.id ORDER BY a.created_at DESC
  `),
  getTrendingAssets: db.prepare(`
    SELECT a.*, u.username as seller_name, u.avatar as seller_avatar,
           ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating, COUNT(DISTINCT r.id) as review_count,
           (SELECT COUNT(*) FROM purchases p WHERE p.asset_id=a.id AND p.created_at>=datetime('now','-7 days')) as week_downloads
    FROM assets a LEFT JOIN users u ON a.seller_id=u.id LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.status='approved'
    GROUP BY a.id ORDER BY week_downloads DESC, a.downloads DESC LIMIT 12
  `),
  getFeaturedAssets: db.prepare(`
    SELECT a.*, u.username as seller_name, u.avatar as seller_avatar,
           ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating, COUNT(DISTINCT r.id) as review_count
    FROM assets a LEFT JOIN users u ON a.seller_id=u.id LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.status='approved' AND (r.rating>=4 OR a.downloads>0)
    GROUP BY a.id ORDER BY avg_rating DESC, a.downloads DESC LIMIT 8
  `),
  getRelatedAssets: db.prepare(`
    SELECT a.*, u.username as seller_name, ROUND(COALESCE(AVG(r.rating),0),1) as avg_rating
    FROM assets a LEFT JOIN users u ON a.seller_id=u.id LEFT JOIN reviews r ON a.id=r.asset_id
    WHERE a.status='approved' AND a.type=? AND a.id!=?
    GROUP BY a.id ORDER BY a.downloads DESC LIMIT 4
  `),
  createAsset:        db.prepare('INSERT INTO assets (seller_id,title,description,type,price,file_path,thumbnail,tags,version,roblox_gamepass_id,parcel_link,roblox_game_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'),
  updateAsset:        db.prepare("UPDATE assets SET title=?,description=?,type=?,price=?,thumbnail=?,tags=?,version=?,status='pending',updated_at=datetime('now') WHERE id=? AND seller_id=?"),
  approveAsset:       db.prepare("UPDATE assets SET status='approved' WHERE id=?"),
  rejectAsset:        db.prepare("UPDATE assets SET status='rejected' WHERE id=?"),
  pendingAssets:      db.prepare("SELECT a.*,u.username as seller_name,u.avatar as seller_avatar FROM assets a LEFT JOIN users u ON a.seller_id=u.id WHERE a.status='pending' ORDER BY a.created_at DESC"),
  incrementDownloads: db.prepare('UPDATE assets SET downloads=downloads+1 WHERE id=?'),
  incrementViews:     db.prepare('UPDATE assets SET views=COALESCE(views,0)+1 WHERE id=?'),
  assetCount:         db.prepare("SELECT COUNT(*) as count FROM assets WHERE status='approved'"),
  freeAssetCount:     db.prepare("SELECT COUNT(*) as count FROM assets WHERE status='approved' AND price=0"),
  creatorCount:       db.prepare("SELECT COUNT(DISTINCT seller_id) as count FROM assets WHERE status='approved'"),

  // Purchases
  getPurchase:        db.prepare('SELECT * FROM purchases WHERE buyer_id=? AND asset_id=?'),
  createPurchase:     db.prepare('INSERT INTO purchases (buyer_id,asset_id,price_paid) VALUES (?,?,?)'),
  getUserPurchases:   db.prepare('SELECT a.*,p.price_paid,p.created_at as purchased_at FROM purchases p JOIN assets a ON p.asset_id=a.id WHERE p.buyer_id=? ORDER BY p.created_at DESC'),

  // Reviews
  getAssetReviews:    db.prepare('SELECT r.*,u.username,u.avatar FROM reviews r LEFT JOIN users u ON r.user_id=u.id WHERE r.asset_id=? ORDER BY r.created_at DESC'),
  createReview:       db.prepare('INSERT INTO reviews (user_id,asset_id,rating,comment) VALUES (?,?,?,?)'),

  // Wishlist
  getWishlist:        db.prepare('SELECT a.* FROM wishlist w JOIN assets a ON w.asset_id=a.id WHERE w.user_id=? ORDER BY w.created_at DESC'),
  addToWishlist:      db.prepare('INSERT OR IGNORE INTO wishlist (user_id,asset_id) VALUES (?,?)'),
  removeWishlist:     db.prepare('DELETE FROM wishlist WHERE user_id=? AND asset_id=?'),
  inWishlist:         db.prepare('SELECT 1 FROM wishlist WHERE user_id=? AND asset_id=?'),

  // Cart
  getCart:            db.prepare('SELECT a.*,u.username as seller_name,c.added_at FROM cart c JOIN assets a ON c.asset_id=a.id JOIN users u ON a.seller_id=u.id WHERE c.user_id=?'),
  addToCart:          db.prepare('INSERT OR IGNORE INTO cart (user_id,asset_id) VALUES (?,?)'),
  removeFromCart:     db.prepare('DELETE FROM cart WHERE user_id=? AND asset_id=?'),
  clearCart:          db.prepare('DELETE FROM cart WHERE user_id=?'),
  inCart:             db.prepare('SELECT 1 FROM cart WHERE user_id=? AND asset_id=?'),
  cartCount:          db.prepare('SELECT COUNT(*) as count FROM cart WHERE user_id=?'),

  // Notifications
  getUserNotifs:      db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100'),
  unreadNotifCount:   db.prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id=? AND read=0'),
  createNotif:        db.prepare('INSERT INTO notifications (user_id,type,title,message) VALUES (?,?,?,?)'),
  markNotifsRead:     db.prepare('UPDATE notifications SET read=1 WHERE user_id=?'),
  markOneNotifRead:   db.prepare('UPDATE notifications SET read=1 WHERE id=? AND user_id=?'),

  // Posts
  getPosts:           db.prepare('SELECT p.*,u.username,u.avatar,u.discord_id FROM posts p LEFT JOIN users u ON p.user_id=u.id ORDER BY p.pinned DESC,p.created_at DESC LIMIT 50'),
  createPost:         db.prepare('INSERT INTO posts (user_id,content) VALUES (?,?)'),
  likePost:           db.prepare('INSERT OR IGNORE INTO post_likes (user_id,post_id) VALUES (?,?)'),
  unlikePost:         db.prepare('DELETE FROM post_likes WHERE user_id=? AND post_id=?'),
  hasLikedPost:       db.prepare('SELECT 1 FROM post_likes WHERE user_id=? AND post_id=?'),
  updateLikes:        db.prepare('UPDATE posts SET likes=(SELECT COUNT(*) FROM post_likes WHERE post_id=?) WHERE id=?'),

  // Messages
  unreadMsgCount:     db.prepare('SELECT COUNT(*) as count FROM messages WHERE receiver_id=? AND read=0'),

  // Events & Search
  trackEvent:         db.prepare('INSERT INTO events (user_id,event_type,asset_id,ip,ua) VALUES (?,?,?,?,?)'),
  logSearch:          db.prepare('INSERT INTO searches (user_id,query) VALUES (?,?)'),
};

module.exports = { db, queries };
