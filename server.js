// server.js — Alyxer Marketplace v2 (Advanced)
require('dotenv').config();
const STORE_NAME = process.env.STORE_NAME || 'Alyxer Studios';
const express      = require('express');
const session      = require('express-session');
const passport     = require('passport');
const path         = require('path');
const fs           = require('fs');
const multer       = require('multer');
const MemoryStore  = require('express-session').MemoryStore;
const DiscordStrat = require('passport-discord').Strategy;
const { db, queries } = require('./db/database');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Discord Webhook ────────────────────────────────────────────────────────
// Sends rich embeds to a Discord channel for asset submissions, approvals etc.
async function sendWebhook(embed) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url || url.includes('YOUR_WEBHOOK')) return; // not configured, skip silently
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) console.warn('[Webhook] failed:', res.status, await res.text());
  } catch (e) {
    console.warn('[Webhook] error:', e.message);
  }
}

// Embed builders
function webhookPendingAsset(asset, seller) {
  const domain = process.env.DOMAIN || 'http://localhost:3000';
  const secret = process.env.WEBHOOK_SECRET || 'changeme';
  const approveUrl = `${domain}/webhook/approve/${asset.id}?token=${secret}`;
  const rejectUrl  = `${domain}/webhook/reject/${asset.id}?token=${secret}`;
  return {
    title: '📦 New Asset Pending Review',
    color: 0xf0a429,
    description: [
      `**${asset.title}**`,
      asset.description?.slice(0, 180) || '',
      '',
      `> **Type:** ${asset.type.toUpperCase()}  |  **Price:** ${asset.price === 0 ? 'Free' : asset.price + ' R$'}  |  **Seller:** @${seller.username}  |  **ID:** #${asset.id}`,
      '',
      `✅ **Approve:** [Click here](${approveUrl})`,
      `❌ **Reject:** [Click here](${rejectUrl})`,
    ].join('\n'),
    thumbnail: asset.thumbnail ? { url: domain + asset.thumbnail } : undefined,
    footer: { text: 'Alyxer Marketplace — click a link above to approve or reject' },
    timestamp: new Date().toISOString(),
  };
}

function webhookApproved(asset, seller) {
  const domain = process.env.DOMAIN || 'http://localhost:3000';
  return {
    title: '✅ Asset Approved & Live',
    color: 0x1ed97a, // green
    fields: [
      { name: 'Title',  value: asset.title,             inline: true },
      { name: 'Type',   value: asset.type.toUpperCase(), inline: true },
      { name: 'Price',  value: asset.price === 0 ? 'Free' : `${asset.price} R$`, inline: true },
      { name: 'Seller', value: `@${seller.username}`,   inline: true },
    ],
    thumbnail: asset.thumbnail ? { url: domain + asset.thumbnail } : undefined,
    footer: { text: 'Alyxer Marketplace' },
    timestamp: new Date().toISOString(),
  };
}

function webhookRejected(asset, seller, reason) {
  return {
    title: '❌ Asset Rejected',
    color: 0xe03535, // red
    fields: [
      { name: 'Title',  value: asset.title,             inline: true },
      { name: 'Seller', value: `@${seller.username}`,   inline: true },
      { name: 'Reason', value: reason || 'No reason given', inline: false },
    ],
    footer: { text: 'Alyxer Marketplace' },
    timestamp: new Date().toISOString(),
  };
}

function webhookNewUser(user) {
  return {
    title: '👤 New Member Joined',
    color: 0x4da6ff, // blue
    description: `@${user.username} just created an account on Alyxer Marketplace.`,
    thumbnail: user.avatar ? { url: user.avatar } : undefined,
    footer: { text: 'Alyxer Marketplace' },
    timestamp: new Date().toISOString(),
  };
}

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.use(session({
  store: new MemoryStore(),
  secret: process.env.SESSION_SECRET || 'alyxer_dev_secret_change_me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 14 * 24 * 60 * 60 * 1000 }
}));
app.use(passport.initialize());
app.use(passport.session());

// In-memory rate limiter
const rateMaps = {};
function rateLimit(key, maxReqs, windowMs) {
  return (req, res, next) => {
    const id = req.ip + ':' + key;
    const now = Date.now();
    if (!rateMaps[id]) rateMaps[id] = [];
    rateMaps[id] = rateMaps[id].filter(t => now - t < windowMs);
    if (rateMaps[id].length >= maxReqs) return res.status(429).json({ error: 'Too many requests, slow down.' });
    rateMaps[id].push(now);
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const k of Object.keys(rateMaps)) {
    rateMaps[k] = rateMaps[k].filter(t => now - t < 60000);
    if (!rateMaps[k].length) delete rateMaps[k];
  }
}, 5 * 60 * 1000);

passport.use(new DiscordStrat({
  clientID:     process.env.DISCORD_CLIENT_ID,
  clientSecret: process.env.DISCORD_CLIENT_SECRET,
  callbackURL:  process.env.DISCORD_CALLBACK_URL,
  scope: ['identify', 'email']
}, (accessToken, refreshToken, profile, done) => {
  try {
    let user = queries.getUserByDiscordId.get(profile.id);
    const avatarUrl = profile.avatar
      ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png?size=128`
      : `https://cdn.discordapp.com/embed/avatars/${parseInt(profile.discriminator || 0) % 5}.png`;
    if (!user) {
      const email = profile.email || '';
      const r = queries.createUser.run(profile.id, profile.username, email, avatarUrl);
      user = queries.getUserById.get(r.lastInsertRowid);
      queries.createNotif.run(user.id, 'system', `Welcome to ${STORE_NAME}!`, `Your account is ready. Browse assets from ${STORE_NAME} and connect with the community.`);
      queries.addRobux.run(100, user.id);
      sendWebhook(webhookNewUser(user));
    } else {
      const loginEmail = profile.email || user.email || '';
      if (db.prepare("SELECT email FROM users WHERE id=?").get(user.id)?.email === '') {
        db.prepare('UPDATE users SET email=? WHERE id=?').run(loginEmail, user.id);
      }
      queries.updateUserLogin.run(profile.username, avatarUrl, user.id);
      user = queries.getUserById.get(user.id);
    }
    return done(null, user);
  } catch (err) { return done(err); }
}));

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => done(null, queries.getUserById.get(id) || false));

const requireAuth  = (req, res, next) => req.isAuthenticated() ? next() : res.status(401).json({ error: 'Not authenticated' });
const requireAdmin = (req, res, next) => (req.isAuthenticated() && req.user.is_admin) ? next() : res.status(403).json({ error: 'Admin only' });


// Post whitelist — only specific Discord IDs can create community posts
const POST_WHITELIST = process.env.POST_WHITELIST
  ? process.env.POST_WHITELIST.split(',').map(id => id.trim()).filter(Boolean)
  : [];
const requirePostPerms = (req, res, next) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Not authenticated' });
  if (POST_WHITELIST.length === 0) return next();
  if (req.user.is_admin) return next();
  if (POST_WHITELIST.includes(req.user.discord_id)) return next();
  return res.status(403).json({ error: 'You are not on the post whitelist.' });
};
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isImage = ['thumbnail','banner'].includes(file.fieldname);
    const dir = path.join(__dirname, 'public/uploads', isImage ? 'thumbnails' : 'assets');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}-${safe}`);
  }
});
const fileFilter = (req, file, cb) => {
  const isImage = ['thumbnail','banner'].includes(file.fieldname);
  if (isImage) cb(null, /^image\/(jpeg|png|gif|webp)$/.test(file.mimetype));
  else cb(null, ['.lua','.rbxm','.rbxmx','.zip','.json','.txt','.rbxl','.rbxlx'].includes(path.extname(file.originalname).toLowerCase()));
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 100 * 1024 * 1024 } });

function enrichAssets(assets, userId) {
  if (!userId) return assets;
  return assets.map(a => ({
    ...a,
    owned:      !!queries.getPurchase.get(userId, a.id),
    wishlisted: !!queries.inWishlist.get(userId, a.id),
    in_cart:    !!queries.inCart.get(userId, a.id),
  }));
}

// AUTH
app.get('/auth/discord', passport.authenticate('discord'));
app.get('/auth/discord/callback', passport.authenticate('discord', { failureRedirect: '/login.html?error=1' }), (req, res) => {
  try { queries.trackEvent.run(req.user.id, 'login', null, req.ip, req.headers['user-agent'] || ''); } catch {}
  res.redirect('/dashboard.html');
});
app.get('/auth/logout', (req, res) => req.logout(() => res.redirect('/login.html')));
app.get('/api/me', (req, res) => {
  if (!req.isAuthenticated()) return res.json({ user: null });
  const notifCount = queries.unreadNotifCount.get(req.user.id);
  const cartCount  = queries.cartCount.get(req.user.id);
  const msgCount   = queries.unreadMsgCount.get(req.user.id);
  const canPost = POST_WHITELIST.length === 0 || req.user.is_admin || POST_WHITELIST.includes(req.user.discord_id);
  res.json({ user: req.user, store_name: STORE_NAME, unread_notifs: notifCount.count, cart_count: cartCount.count, unread_msgs: msgCount.count, can_post: canPost });
});

// ASSETS
app.get('/api/assets', (req, res) => {
  const { q, type, sort, free, min_price, max_price, page = 1, limit = 20 } = req.query;
  let assets = queries.getAssets.all();
  if (q && q.trim()) {
    const ql = q.trim().toLowerCase();
    assets = assets.filter(a => a.title.toLowerCase().includes(ql) || a.description.toLowerCase().includes(ql) || (a.seller_name||'').toLowerCase().includes(ql) || (a.tags||'').toLowerCase().includes(ql));
    if (req.isAuthenticated()) { try { queries.logSearch.run(req.user.id, q.trim()); } catch {} }
  }
  if (type && type !== 'all') assets = assets.filter(a => a.type === type);
  if (free === '1') assets = assets.filter(a => a.price === 0);
  if (min_price) assets = assets.filter(a => a.price >= parseInt(min_price));
  if (max_price) assets = assets.filter(a => a.price <= parseInt(max_price));
  if (sort === 'popular')   assets.sort((a,b) => b.downloads - a.downloads);
  else if (sort === 'rating')    assets.sort((a,b) => b.avg_rating - a.avg_rating);
  else if (sort === 'priceasc')  assets.sort((a,b) => a.price - b.price);
  else if (sort === 'pricedesc') assets.sort((a,b) => b.price - a.price);
  const total = assets.length;
  const lim   = Math.min(50, Math.max(1, parseInt(limit)));
  const pg    = Math.max(1, parseInt(page));
  res.json({ assets: enrichAssets(assets.slice((pg-1)*lim, pg*lim), req.isAuthenticated() ? req.user.id : null), total, page: pg, pages: Math.ceil(total/lim) });
});

app.get('/api/assets/stats', (req, res) => {
  res.json({ total: queries.assetCount.get().count, free: queries.freeAssetCount.get().count, creators: queries.creatorCount.get().count });
});
app.get('/api/assets/trending', (req, res) => {
  res.json(enrichAssets(queries.getTrendingAssets.all(), req.isAuthenticated() ? req.user.id : null));
});
app.get('/api/assets/featured', (req, res) => {
  res.json(enrichAssets(queries.getFeaturedAssets.all(), req.isAuthenticated() ? req.user.id : null));
});

app.get('/api/assets/:id', (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Not found' });
  const reviews = queries.getAssetReviews.all(asset.id);
  const related = queries.getRelatedAssets.all(asset.type, asset.id);
  let extra = {};
  if (req.isAuthenticated()) {
    extra = { owned: !!queries.getPurchase.get(req.user.id, asset.id), wishlisted: !!queries.inWishlist.get(req.user.id, asset.id), in_cart: !!queries.inCart.get(req.user.id, asset.id) };
    try { queries.trackEvent.run(req.user.id, 'asset_view', asset.id, req.ip, ''); } catch {}
  }
  try { queries.incrementViews.run(asset.id); } catch {}
  res.json({ ...asset, ...extra, reviews, related });
});

app.post('/api/assets', requireAdmin, rateLimit('upload', 10, 60*60*1000), upload.fields([{ name: 'file', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]), (req, res) => {
  const { title, description, type, price, tags, version, roblox_gamepass_id, parcel_link, roblox_game_id } = req.body;
  if (!title?.trim() || !description?.trim() || !type) return res.status(400).json({ error: 'Title, description and type are required.' });
  if (!['script','ui','map','model','gfx','other'].includes(type)) return res.status(400).json({ error: 'Invalid type' });
  const filePath  = req.files?.file?.[0]      ? '/uploads/assets/'     + req.files.file[0].filename      : null;
  const thumbPath = req.files?.thumbnail?.[0] ? '/uploads/thumbnails/' + req.files.thumbnail[0].filename : null;
  const tagsArr   = (tags||'').split(',').map(t=>t.trim()).filter(Boolean).slice(0,8);
  const result    = queries.createAsset.run(req.user.id, title.trim(), description.trim(), type, Math.max(0,parseInt(price)||0), filePath, thumbPath, JSON.stringify(tagsArr), version?.trim()||'1.0.0', (roblox_gamepass_id||'').trim(), (parcel_link||'').trim(), (roblox_game_id||'').trim());
  let asset       = queries.getAssetById.get(result.lastInsertRowid);

  // REQUIRE_APPROVAL=true in .env to hold assets for review
  // Default: auto-approve so assets appear immediately
  // Admin uploads always go live immediately
  queries.approveAsset.run(asset.id);
  asset = queries.getAssetById.get(asset.id);
  queries.createNotif.run(req.user.id, 'approved', 'Asset Live! ✅', `"${title.trim()}" is now live in the store.`);
  try { queries.trackEvent.run(req.user.id, 'asset_upload', result.lastInsertRowid, req.ip, ''); } catch {}
  res.json({ success: true, asset });
});

app.put('/api/assets/:id', requireAdmin, upload.single('thumbnail'), (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset || (asset.seller_id !== req.user.id && !req.user.is_admin)) return res.status(403).json({ error: 'Forbidden' });
  const { title, description, type, price, tags, version, roblox_gamepass_id, parcel_link, roblox_game_id } = req.body;
  const thumbPath = req.file ? '/uploads/thumbnails/' + req.file.filename : asset.thumbnail;
  const tagsArr   = (tags||'').split(',').map(t=>t.trim()).filter(Boolean).slice(0,8);
  queries.updateAsset.run(title||asset.title, description||asset.description, type||asset.type, parseInt(price)||asset.price, thumbPath, JSON.stringify(tagsArr), version||asset.version, asset.id, req.user.id);
  res.json({ success: true, asset: queries.getAssetById.get(asset.id) });
});

app.delete('/api/assets/:id', requireAdmin, (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Not found' });
  if (asset.seller_id !== req.user.id && !req.user.is_admin) return res.status(403).json({ error: 'Forbidden' });
  db.prepare('DELETE FROM assets WHERE id=?').run(asset.id);
  res.json({ success: true });
});

app.get('/api/assets/:id/download', requireAuth, (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Not found' });
  if (!queries.getPurchase.get(req.user.id, asset.id) && asset.seller_id !== req.user.id && asset.price > 0 && !req.user.is_admin) return res.status(403).json({ error: 'Purchase first' });
  if (!asset.file_path) return res.status(404).json({ error: 'No file' });
  queries.incrementDownloads.run(asset.id);
  try { queries.trackEvent.run(req.user.id, 'download', asset.id, req.ip, ''); } catch {}
  res.download(path.join(__dirname, 'public', asset.file_path));
});

app.post('/api/assets/:id/reviews', requireAuth, rateLimit('review', 20, 60*60*1000), (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating 1-5 required' });
  if (!queries.getPurchase.get(req.user.id, req.params.id)) return res.status(403).json({ error: 'Must own to review' });
  try { queries.createReview.run(req.user.id, req.params.id, parseInt(rating), (comment||'').slice(0,1000)); res.json({ success: true }); }
  catch { res.status(400).json({ error: 'Already reviewed' }); }
});

// CART
app.get('/api/cart', requireAuth, (req, res) => {
  const items = queries.getCart.all(req.user.id);
  const sub   = items.reduce((s,a) => s + a.price, 0);
  const coupon = req.session.coupon || null;
  let discount = 0;
  if (coupon === 'WELCOME10') discount = Math.floor(sub * 0.1);
  if (coupon === 'ALYXER20')  discount = Math.floor(sub * 0.2);
  res.json({ items, subtotal: sub, discount, total: Math.max(0, sub - discount), coupon });
});
app.post('/api/cart/:id', requireAuth, (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset || asset.status !== 'approved') return res.status(404).json({ error: 'Not found' });
  if (queries.getPurchase.get(req.user.id, asset.id)) return res.status(400).json({ error: 'Already owned' });
  queries.addToCart.run(req.user.id, asset.id);
  res.json({ success: true, cart_count: queries.cartCount.get(req.user.id).count });
});
app.delete('/api/cart/:id', requireAuth, (req, res) => { queries.removeFromCart.run(req.user.id, req.params.id); res.json({ success: true }); });
app.post('/api/cart/coupon', requireAuth, (req, res) => {
  const code = (req.body.code||'').toUpperCase();
  if (['WELCOME10','ALYXER20'].includes(code)) { req.session.coupon = code; res.json({ success: true, code }); }
  else res.status(400).json({ error: 'Invalid coupon' });
});
app.post('/api/checkout', requireAuth, rateLimit('checkout', 5, 60*1000), (req, res) => {
  const user = queries.getUserById.get(req.user.id);
  const items = queries.getCart.all(req.user.id);
  if (!items.length) return res.status(400).json({ error: 'Cart empty' });
  const sub = items.reduce((s,a) => s + a.price, 0);
  let discount = 0;
  if (req.session.coupon === 'WELCOME10') discount = Math.floor(sub * 0.1);
  if (req.session.coupon === 'ALYXER20')  discount = Math.floor(sub * 0.2);
  const total = Math.max(0, sub - discount);
  if (user.robux < total) return res.status(400).json({ error: 'Not enough Robux' });
  db.transaction(() => {
    if (total > 0) queries.spendRobux.run(total, user.id);
    for (const asset of items) {
      queries.createPurchase.run(user.id, asset.id, asset.price);
      if (asset.price > 0) {
        const cut = Math.floor(asset.price * 0.9);
        queries.addRobux.run(cut, asset.seller_id);
        queries.createNotif.run(asset.seller_id, 'sale', 'Asset Sold!', `@${user.username} bought "${asset.title}" · You received ${cut} R$`);
      }
      queries.createNotif.run(user.id, 'purchase', 'Purchase Complete', `You now own "${asset.title}".`);
      try { queries.trackEvent.run(user.id, 'purchase', asset.id, '', ''); } catch {}
    }
    queries.clearCart.run(user.id);
    if (req.session.coupon) delete req.session.coupon;
  })();
  res.json({ success: true, robux_remaining: queries.getUserById.get(user.id).robux, count: items.length });
});
app.post('/api/assets/:id/buy', requireAuth, rateLimit('buy', 20, 60*1000), (req, res) => {
  const asset = queries.getAssetById.get(req.params.id);
  if (!asset || asset.status !== 'approved') return res.status(404).json({ error: 'Not found' });
  if (queries.getPurchase.get(req.user.id, asset.id)) return res.status(400).json({ error: 'Already owned' });
  const user = queries.getUserById.get(req.user.id);
  if (user.robux < asset.price) return res.status(400).json({ error: 'Not enough Robux' });
  db.transaction(() => {
    if (asset.price > 0) { queries.spendRobux.run(asset.price, user.id); const cut = Math.floor(asset.price * 0.9); queries.addRobux.run(cut, asset.seller_id); queries.createNotif.run(asset.seller_id, 'sale', 'Asset Sold!', `@${user.username} bought "${asset.title}"`); }
    queries.createPurchase.run(user.id, asset.id, asset.price);
    queries.createNotif.run(user.id, 'purchase', 'Purchase Complete', `You now own "${asset.title}".`);
    try { queries.trackEvent.run(user.id, 'purchase', asset.id, '', ''); } catch {}
  })();
  res.json({ success: true, robux_remaining: queries.getUserById.get(user.id).robux });
});

// INVENTORY & WISHLIST
app.get('/api/inventory', requireAuth, (req, res) => {
  const { type, q } = req.query;
  let items = queries.getUserPurchases.all(req.user.id);
  if (type && type !== 'all') items = items.filter(a => a.type === type);
  if (q) items = items.filter(a => a.title.toLowerCase().includes(q.toLowerCase()));
  res.json(items);
});
app.post('/api/wishlist/:id',   requireAuth, (req, res) => { queries.addToWishlist.run(req.user.id, req.params.id);   res.json({ success: true }); });
app.delete('/api/wishlist/:id', requireAuth, (req, res) => { queries.removeWishlist.run(req.user.id, req.params.id); res.json({ success: true }); });
app.get('/api/wishlist',        requireAuth, (req, res) => res.json(queries.getWishlist.all(req.user.id)));

// USERS
app.get('/api/users/:id', (req, res) => {
  const user = queries.getUserById.get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Not found' });
  const { discord_id, ...safe } = user;
  const assets = queries.getAssetsByUser.all(user.id).filter(a => a.status === 'approved');
  const stats  = db.prepare('SELECT COUNT(*) as c, COALESCE(SUM(price_paid),0) as rev FROM purchases p JOIN assets a ON p.asset_id=a.id WHERE a.seller_id=?').get(user.id);
  const followers = db.prepare('SELECT COUNT(*) as c FROM follows WHERE followed_id=?').get(user.id).c;
  const following  = db.prepare('SELECT COUNT(*) as c FROM follows WHERE follower_id=?').get(user.id).c;
  res.json({ ...safe, assets, total_sales: stats.c, total_revenue: stats.rev, followers, following });
});
app.put('/api/me', requireAuth, (req, res) => {
  const { username, email, bio, website, theme } = req.body;
  db.prepare('UPDATE users SET username=?, email=?, bio=?, website=?, theme=? WHERE id=?').run(
    (username||req.user.username).slice(0,32),
    (email||req.user.email||'').slice(0,120),
    (bio||'').slice(0,300),
    (website||'').slice(0,100),
    (theme||req.user.theme||'dark').slice(0,20),
    req.user.id
  );
  res.json({ success: true, user: queries.getUserById.get(req.user.id) });
});

// Banner upload
app.post('/api/me/banner', requireAuth, upload.single('banner'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const bannerPath = '/uploads/thumbnails/' + req.file.filename;
  db.prepare('UPDATE users SET banner=? WHERE id=?').run(bannerPath, req.user.id);
  res.json({ success: true, banner: bannerPath });
});
app.get('/api/me/seller-stats', requireAuth, (req, res) => {
  const uid = req.user.id;
  const assets   = queries.getAssetsByUser.all(uid);
  const approved = assets.filter(a => a.status === 'approved');
  const revenue  = db.prepare('SELECT COALESCE(SUM(price_paid),0) as r FROM purchases p JOIN assets a ON p.asset_id=a.id WHERE a.seller_id=?').get(uid);
  const sales    = db.prepare('SELECT COUNT(*) as c FROM purchases p JOIN assets a ON p.asset_id=a.id WHERE a.seller_id=?').get(uid);
  const weekRev  = db.prepare("SELECT COALESCE(SUM(price_paid),0) as r FROM purchases p JOIN assets a ON p.asset_id=a.id WHERE a.seller_id=? AND p.created_at >= datetime('now','-7 days')").get(uid);
  const recentSales = db.prepare("SELECT p.*, a.title, a.type, u.username as buyer_name, u.avatar as buyer_avatar FROM purchases p JOIN assets a ON p.asset_id=a.id JOIN users u ON p.buyer_id=u.id WHERE a.seller_id=? ORDER BY p.created_at DESC LIMIT 8").all(uid);
  res.json({ assets_total: assets.length, assets_live: approved.length, downloads: approved.reduce((s,a)=>s+(a.downloads||0),0), revenue: revenue.r, week_revenue: weekRev.r, sales: sales.c, top_asset: approved.sort((a,b)=>b.downloads-a.downloads)[0]||null, recent_sales: recentSales });
});
app.post('/api/me/robux', requireAdmin, (req, res) => {
  const { amount, user_id } = req.body;
  queries.addRobux.run(Math.min(parseInt(amount)||0, 1000000), user_id||req.user.id);
  res.json({ success: true });
});

// NOTIFICATIONS
app.get('/api/notifications', requireAuth, (req, res) => {
  const { type } = req.query;
  let notifs = queries.getUserNotifs.all(req.user.id);
  if (type && type !== 'all') notifs = notifs.filter(n => n.type === type);
  res.json({ notifs, unread: notifs.filter(n=>!n.read).length });
});
app.post('/api/notifications/read-all', requireAuth, (req, res) => { queries.markNotifsRead.run(req.user.id); res.json({ success: true }); });
app.post('/api/notifications/:id/read', requireAuth, (req, res) => { queries.markOneNotifRead.run(req.params.id, req.user.id); res.json({ success: true }); });
app.delete('/api/notifications/:id', requireAuth, (req, res) => { db.prepare('DELETE FROM notifications WHERE id=? AND user_id=?').run(req.params.id, req.user.id); res.json({ success: true }); });

// POSTS
app.get('/api/posts', (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const all = queries.getPosts.all();
  res.json({ posts: all.slice((page-1)*limit, page*limit), total: all.length });
});
app.post('/api/posts', requirePostPerms, rateLimit('post', 5, 60*1000), (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'Empty' });
  const r = queries.createPost.run(req.user.id, content.trim().slice(0, 2000));
  res.json({ success: true, id: r.lastInsertRowid });
});
app.post('/api/posts/:id/like', requireAuth, (req, res) => {
  const liked = queries.hasLikedPost.get(req.user.id, req.params.id);
  if (liked) queries.unlikePost.run(req.user.id, req.params.id);
  else queries.likePost.run(req.user.id, req.params.id);
  queries.updateLikes.run(req.params.id, req.params.id);
  const post = db.prepare('SELECT likes FROM posts WHERE id=?').get(req.params.id);
  res.json({ success: true, liked: !liked, likes: post?.likes || 0 });
});
app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const uid = req.user.id;
  db.prepare('DELETE FROM posts WHERE id=? AND (user_id=? OR EXISTS(SELECT 1 FROM users WHERE id=? AND is_admin=1))').run(req.params.id, uid, uid);
  res.json({ success: true });
});

// MESSAGES
app.get('/api/messages', requireAuth, (req, res) => {
  const uid = req.user.id;
  const convos = db.prepare(`
    SELECT DISTINCT CASE WHEN m.sender_id=? THEN m.receiver_id ELSE m.sender_id END as other_id,
    u.username as other_name, u.avatar as other_avatar, MAX(m.created_at) as last_time,
    (SELECT content FROM messages WHERE ((sender_id=? AND receiver_id=CASE WHEN m.sender_id=? THEN m.receiver_id ELSE m.sender_id END) OR (sender_id=CASE WHEN m.sender_id=? THEN m.receiver_id ELSE m.sender_id END AND receiver_id=?)) ORDER BY created_at DESC LIMIT 1) as last_msg,
    (SELECT COUNT(*) FROM messages WHERE receiver_id=? AND sender_id=CASE WHEN m.sender_id=? THEN m.receiver_id ELSE m.sender_id END AND read=0) as unread_count
    FROM messages m LEFT JOIN users u ON u.id=CASE WHEN m.sender_id=? THEN m.receiver_id ELSE m.sender_id END
    WHERE m.sender_id=? OR m.receiver_id=? GROUP BY other_id ORDER BY last_time DESC
  `).all(uid,uid,uid,uid,uid,uid,uid,uid,uid,uid);
  res.json(convos);
});
app.get('/api/messages/:userId', requireAuth, (req, res) => {
  const uid = req.user.id, other = parseInt(req.params.userId);
  db.prepare('UPDATE messages SET read=1 WHERE receiver_id=? AND sender_id=?').run(uid, other);
  res.json(db.prepare('SELECT m.*, u.username as sender_name, u.avatar as sender_avatar FROM messages m LEFT JOIN users u ON m.sender_id=u.id WHERE (m.sender_id=? AND m.receiver_id=?) OR (m.sender_id=? AND m.receiver_id=?) ORDER BY m.created_at ASC LIMIT 200').all(uid,other,other,uid));
});
app.post('/api/messages/:userId', requireAuth, rateLimit('msg', 30, 60*1000), (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'Empty' });
  const other = queries.getUserById.get(req.params.userId);
  if (!other) return res.status(404).json({ error: 'User not found' });
  db.prepare('INSERT INTO messages (sender_id,receiver_id,content) VALUES (?,?,?)').run(req.user.id, other.id, content.trim().slice(0,2000));
  res.json({ success: true });
});

// SEARCH
app.get('/api/search/suggestions', (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json([]);
  res.json(db.prepare("SELECT id,title,type,price FROM assets WHERE status='approved' AND title LIKE ? LIMIT 8").all(`%${q}%`));
});
app.get('/api/search/trending', (req, res) => {
  try { res.json(db.prepare('SELECT query, COUNT(*) as count FROM searches GROUP BY query ORDER BY count DESC LIMIT 10').all()); }
  catch { res.json([]); }
});

// ADMIN
app.get('/api/admin/stats', requireAdmin, (req, res) => {
  res.json({
    users:     db.prepare('SELECT COUNT(*) as c FROM users').get().c,
    assets:    db.prepare('SELECT COUNT(*) as c FROM assets').get().c,
    sales:     db.prepare('SELECT COUNT(*) as c FROM purchases').get().c,
    revenue:   db.prepare('SELECT COALESCE(SUM(price_paid),0) as r FROM purchases').get().r,
    pending:   db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='pending'").get().c,
    new_today: db.prepare("SELECT COUNT(*) as c FROM users WHERE created_at>=date('now')").get().c,
  });
});
app.get('/api/admin/pending',  requireAdmin, (req, res) => res.json(queries.pendingAssets.all()));
app.get('/api/admin/users',    requireAdmin, (req, res) => res.json(db.prepare('SELECT id,username,avatar,robux,is_admin,created_at FROM users ORDER BY created_at DESC LIMIT 100').all()));
app.post('/api/admin/approve/:id', requireAdmin, (req, res) => {
  const a = queries.getAssetById.get(req.params.id); if (!a) return res.status(404).json({ error: 'Not found' });
  queries.approveAsset.run(a.id); queries.createNotif.run(a.seller_id, 'approved', 'Asset Approved!', `"${a.title}" is now live on the marketplace.`); const approvedSeller = queries.getUserById.get(a.seller_id); sendWebhook(webhookApproved(a, approvedSeller)); res.json({ success: true });
});
app.post('/api/admin/reject/:id', requireAdmin, (req, res) => {
  const a = queries.getAssetById.get(req.params.id); if (!a) return res.status(404).json({ error: 'Not found' });
  queries.rejectAsset.run(a.id); queries.createNotif.run(a.seller_id, 'rejected', 'Asset Not Approved', `"${a.title}" was rejected. ${req.body.reason||''} Fix and resubmit.`); const rejectedSeller = queries.getUserById.get(a.seller_id); sendWebhook(webhookRejected(a, rejectedSeller, req.body.reason)); res.json({ success: true });
});
app.post('/api/admin/make-admin/:id', requireAdmin, (req, res) => { db.prepare('UPDATE users SET is_admin=1 WHERE id=?').run(req.params.id); res.json({ success: true }); });
app.post('/api/admin/give-robux', requireAdmin, (req, res) => {
  const { user_id, amount } = req.body;
  queries.addRobux.run(parseInt(amount)||0, user_id);
  queries.createNotif.run(user_id, 'system', 'Robux Added!', `${parseInt(amount)||0} R$ added to your account.`);
  res.json({ success: true });
});
app.post('/api/admin/pin-post/:id', requireAdmin, (req, res) => { db.prepare('UPDATE posts SET pinned=1-pinned WHERE id=?').run(req.params.id); res.json({ success: true }); });

// ── Webhook approve/reject links (no login needed, token protected) ─────────
// These are the clickable links sent in Discord webhook embeds
app.get('/webhook/approve/:id', (req, res) => {
  const secret = process.env.WEBHOOK_SECRET || 'changeme';
  if (req.query.token !== secret) return res.status(403).send('Invalid token.');
  const a = queries.getAssetById.get(req.params.id);
  if (!a) return res.status(404).send('Asset not found.');
  if (a.status === 'approved') return res.send(`<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0c;color:#fff"><h2>✅ Already approved</h2><p>"${a.title}" is already live.</p></body></html>`);
  queries.approveAsset.run(a.id);
  queries.createNotif.run(a.seller_id, 'approved', 'Asset Approved!', `"${a.title}" is now live on the marketplace.`);
  const seller = queries.getUserById.get(a.seller_id);
  sendWebhook(webhookApproved(a, seller));
  res.send(`<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0c;color:#fff;max-width:500px;margin:60px auto"><h2 style="color:#1ed97a">✅ Approved!</h2><p style="color:#aaa">"${a.title}" by @${seller?.username || '?'} is now live on the marketplace.</p><p style="color:#555;font-size:12px;margin-top:20px">You can close this tab.</p></body></html>`);
});

app.get('/webhook/reject/:id', (req, res) => {
  const secret = process.env.WEBHOOK_SECRET || 'changeme';
  if (req.query.token !== secret) return res.status(403).send('Invalid token.');
  const a = queries.getAssetById.get(req.params.id);
  if (!a) return res.status(404).send('Asset not found.');
  if (a.status === 'rejected') return res.send(`<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0c;color:#fff"><h2>Already rejected</h2></body></html>`);
  // Show a simple reject form so they can add a reason
  res.send(`<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0c;color:#fff;max-width:500px;margin:60px auto">
    <h2 style="color:#e03535">❌ Reject Asset</h2>
    <p style="color:#aaa;margin-bottom:20px">"${a.title}"</p>
    <form method="POST" action="/webhook/reject/${a.id}/confirm?token=${secret}">
      <textarea name="reason" placeholder="Reason for rejection (optional)" style="width:100%;padding:12px;background:#161619;border:1px solid rgba(255,255,255,.1);border-radius:8px;color:#fff;font-size:14px;min-height:80px;margin-bottom:14px;font-family:sans-serif;resize:vertical"></textarea><br>
      <button type="submit" style="background:#e03535;color:#fff;border:none;padding:10px 24px;border-radius:8px;font-size:14px;cursor:pointer;font-family:sans-serif">Confirm Reject</button>
    </form>
  </body></html>`);
});

app.post('/webhook/reject/:id/confirm', express.urlencoded({ extended: true }), (req, res) => {
  const secret = process.env.WEBHOOK_SECRET || 'changeme';
  if (req.query.token !== secret) return res.status(403).send('Invalid token.');
  const a = queries.getAssetById.get(req.params.id);
  if (!a) return res.status(404).send('Not found.');
  const reason = req.body.reason?.trim() || 'Does not meet quality guidelines.';
  queries.rejectAsset.run(a.id);
  queries.createNotif.run(a.seller_id, 'rejected', 'Asset Not Approved', `"${a.title}" was rejected. ${reason}`);
  const seller = queries.getUserById.get(a.seller_id);
  sendWebhook(webhookRejected(a, seller, reason));
  res.send(`<html><body style="font-family:sans-serif;padding:40px;background:#0a0a0c;color:#fff;max-width:500px;margin:60px auto"><h2 style="color:#e03535">❌ Rejected</h2><p style="color:#aaa">"${a.title}" has been rejected. The seller has been notified.</p><p style="color:#555;font-size:12px;margin-top:20px">You can close this tab.</p></body></html>`);
});


// ── Roblox Studio Integration Download ─────────────────────────────────────
// Public stats for login page
// Public stats
app.get('/api/stats/public', (req, res) => {
  const assets    = db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='approved'").get().c;
  const users     = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const downloads = db.prepare('SELECT COALESCE(SUM(downloads),0) as c FROM assets').get().c;
  res.json({ assets, users, downloads, store_name: STORE_NAME });
});


// ── Follow system ───────────────────────────────────────────
app.get('/api/users/:id/follow-status', requireAuth, (req, res) => {
  const isFollowing = db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(req.user.id, req.params.id);
  const followers   = db.prepare('SELECT COUNT(*) as c FROM follows WHERE followed_id=?').get(req.params.id);
  const following   = db.prepare('SELECT COUNT(*) as c FROM follows WHERE follower_id=?').get(req.params.id);
  res.json({ is_following: !!isFollowing, followers: followers.c, following: following.c });
});

app.post('/api/users/:id/follow', requireAuth, (req, res) => {
  if (req.user.id == req.params.id) return res.status(400).json({ error: 'Cannot follow yourself' });
  try {
    db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id) VALUES (?,?)').run(req.user.id, req.params.id);
    const followers = db.prepare('SELECT COUNT(*) as c FROM follows WHERE followed_id=?').get(req.params.id);
    res.json({ success: true, followers: followers.c });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/users/:id/follow', requireAuth, (req, res) => {
  db.prepare('DELETE FROM follows WHERE follower_id=? AND followed_id=?').run(req.user.id, req.params.id);
  const followers = db.prepare('SELECT COUNT(*) as c FROM follows WHERE followed_id=?').get(req.params.id);
  res.json({ success: true, followers: followers.c });
});


app.get('/api/studio/download', requireAuth, (req, res) => {
  const filePath = path.join(__dirname, 'public/downloads/AlyxerStudio.lua');
  res.download(filePath, 'AlyxerStudio.lua');
});

app.get('/api/studio/download-rbxl', requireAuth, (req, res) => {
  const filePath = path.join(__dirname, 'public/downloads/AlyxerTemplate.rbxl');
  res.download(filePath, 'AlyxerTemplate.rbxl');
});

app.get('/api/studio/download-game', requireAuth, (req, res) => {
  const filePath = path.join(__dirname, 'public/downloads/AlyxerGame.rbxlx');
  const apiKey = Buffer.from(`${req.user.discord_id}:${req.user.id}:alyxer`).toString('base64').replace(/=/g,'');
  let content = require('fs').readFileSync(filePath, 'utf8');
  content = content.replace(/YOUR_API_KEY_HERE/g, apiKey);
  res.setHeader('Content-Disposition', 'attachment; filename="AlyxerGame.rbxlx"');
  res.setHeader('Content-Type', 'application/xml');
  res.send(content);
});

app.get('/api/studio/download-lua', requireAuth, (req, res) => {
  const filePath = path.join(__dirname, 'public/downloads/AlyxerStudio.lua');
  const apiKey = Buffer.from(`${req.user.discord_id}:${req.user.id}:alyxer`).toString('base64').replace(/=/g,'');
  let content = require('fs').readFileSync(filePath, 'utf8');
  content = content.replace('YOUR_API_KEY_HERE', apiKey);
  res.setHeader('Content-Disposition', 'attachment; filename="AlyxerStudio.lua"');
  res.setHeader('Content-Type', 'text/plain');
  res.send(content);
});

// Studio API key endpoint - returns user's API key info
app.get('/api/studio/key', requireAuth, (req, res) => {
  const key = Buffer.from(`${req.user.discord_id}:${req.user.id}:alyxer`).toString('base64').replace(/=/g,'');
  res.json({ key, user: req.user.username });
});

// ── Studio: auto-fetch seller's assets by API key ──────────────────────────
app.get('/api/studio/assets', (req, res) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) return res.status(401).json({ error: 'Missing X-API-Key header' });
  let userId;
  try {
    const decoded = Buffer.from(apiKey, 'base64').toString('utf8');
    const parts = decoded.split(':');
    userId = parseInt(parts[1]);
    if (!userId) throw new Error('bad key');
  } catch(e) {
    return res.status(401).json({ error: 'Invalid API key' });
  }
  const user = db.prepare('SELECT id,username,bio,avatar FROM users WHERE id=?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const assets = db.prepare(`
    SELECT id, title, description, type, price, thumbnail,
           roblox_gamepass_id, parcel_link, roblox_game_id, downloads
    FROM assets WHERE seller_id=? AND status='approved'
    ORDER BY created_at DESC
  `).all(userId);
  res.json({
    seller: { name: user.username, desc: user.bio || 'Roblox asset creator on Alyxer', avatar: user.avatar },
    assets,
    count: assets.length,
  });
});
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));

app.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════╗`);
  console.log(`  ║  Alyxer v2 → localhost:${PORT}  ║`);
  console.log(`  ╚══════════════════════════════╝\n`);
});
