// api.js — Alyxer v4 frontend client
window.Alyxer = (() => {
  'use strict';
  let _user = null;
  let _cache = {};           // simple GET cache
  let _pendingToast = null;

  // ── Core fetch ─────────────────────────────────────────────
  async function req(method, path, body, opts = {}) {
    const fetchOpts = { method, credentials: 'include', headers: {} };
    if (body instanceof FormData) {
      fetchOpts.body = body;
    } else if (body) {
      fetchOpts.body = JSON.stringify(body);
      fetchOpts.headers['Content-Type'] = 'application/json';
    }

    // Simple cache for GET requests
    const cacheKey = method === 'GET' ? path : null;
    if (cacheKey && _cache[cacheKey] && !opts.noCache) {
      return _cache[cacheKey];
    }

    const res = await fetch(path, fetchOpts);
    let data;
    try { data = await res.json(); } catch { data = {}; }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    if (cacheKey) _cache[cacheKey] = data;
    return data;
  }

  const get  = (p, opts)  => req('GET',    p, null, opts);
  const post = (p, b)     => { _cache = {}; return req('POST',   p, b); };
  const put  = (p, b)     => { _cache = {}; return req('PUT',    p, b); };
  const del  = (p)        => { _cache = {}; return req('DELETE', p); };

  // ── Auth ───────────────────────────────────────────────────
  async function init(redirectIfLoggedOut = true) {
    if (_user) { _topbar(_user); return _user; }
    try {
      const data = await get('/api/me', { noCache: true });
      _user = data.user;
      if (!_user) {
        if (redirectIfLoggedOut) location.href = '/login.html';
        return null;
      }
      _user._can_post  = data.can_post !== false;
      _user._store_name = data.store_name || 'Alyxer Studios';
      _applyStoreName(data.store_name || 'Alyxer Studios');
      _user._unread   = data.unread_notifs || 0;
      _user._cart     = data.cart_count || 0;
      _topbar(_user, data.unread_notifs || 0, data.cart_count || 0);
      return _user;
    } catch {
      if (redirectIfLoggedOut) location.href = '/login.html';
      return null;
    }
  }

  function getUser() { return _user; }


  function _applyStoreName(name) {
    // Page title
    if (document.title) {
      document.title = document.title.replace(/Alyxer Studios/g, name).replace(/^Alyxer —/, name + ' —');
    }
    // Logo name in topbar
    document.querySelectorAll('.t-logo-name').forEach(el => el.textContent = name);
    // Any element with data-store-name attribute
    document.querySelectorAll('[data-store-name]').forEach(el => el.textContent = name);
  }

  function _topbar(user, unread = 0, cartCount = 0) {
    // Avatar
    document.querySelectorAll('.t-avatar, #nav-av').forEach(el => {
      if (user.avatar) {
        el.innerHTML = `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:6px" alt="${user.username}"/>`;
      } else {
        el.textContent = (user.username || 'AX').slice(0,2).toUpperCase();
      }
    });
    // Notification dot
    if (unread > 0) {
      document.querySelectorAll('.ni .dot').forEach(d => {
        d.style.display = 'block';
        d.title = `${unread} unread`;
      });
    }
    // Cart badge
    if (cartCount > 0) {
      const cartLink = document.querySelector('a[href="/cart.html"]');
      if (cartLink && !cartLink.querySelector('.cart-count')) {
        const badge = document.createElement('span');
        badge.className = 'cart-count';
        badge.textContent = cartCount;
        Object.assign(badge.style, {
          position:'absolute', top:'-4px', right:'-4px',
          background:'var(--red)', color:'#fff',
          fontSize:'8px', fontWeight:'700',
          borderRadius:'99px', padding:'1px 4px',
          minWidth:'14px', textAlign:'center',
          lineHeight:'1.4',
        });
        cartLink.style.position = 'relative';
        cartLink.appendChild(badge);
      }
    }
    // Username placeholders
    document.querySelectorAll('[data-username]').forEach(el => el.textContent = user.username);
  }

  // ── Toast ──────────────────────────────────────────────────
  function toast(msg, type = 'success') {
    clearTimeout(_pendingToast);
    document.getElementById('ax-t')?.remove();

    const COLORS = { success:'#22d98e', error:'#e03535', info:'#4da6ff', warning:'#f0a429' };
    const ICONS  = { success:'✓', error:'✕', info:'ℹ', warning:'⚠' };

    if (!document.getElementById('ax-t-css')) {
      const s = document.createElement('style');
      s.id = 'ax-t-css';
      s.textContent = `
        @keyframes axIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes axOut{from{opacity:1;transform:none}to{opacity:0;transform:translateY(10px)}}
        #ax-t{animation:axIn .25s ease}
        #ax-t.out{animation:axOut .2s ease forwards}
      `;
      document.head.appendChild(s);
    }

    const t = document.createElement('div');
    t.id = 'ax-t';
    t.innerHTML = `<span style="color:${COLORS[type]||COLORS.success};margin-right:8px;font-weight:700">${ICONS[type]||ICONS.success}</span>${msg}`;
    Object.assign(t.style, {
      position:'fixed', bottom:'20px', right:'20px', zIndex:'99999',
      background:'var(--surface, #0f0f13)',
      border:`1px solid ${COLORS[type]||COLORS.success}`,
      borderRadius:'11px', padding:'11px 16px',
      fontFamily:"'DM Sans',sans-serif", fontSize:'13px', fontWeight:'500',
      color:'var(--t1, #f0f0fa)',
      boxShadow:'0 8px 32px rgba(0,0,0,.5)',
      maxWidth:'320px', lineHeight:'1.5',
      display:'flex', alignItems:'center',
    });
    document.body.appendChild(t);
    _pendingToast = setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 220);
    }, 3500);
  }

  // ── Modal ──────────────────────────────────────────────────
  function modal(html) {
    document.getElementById('ax-m')?.remove();
    document.getElementById('ax-m-css')?.remove();

    const s = document.createElement('style');
    s.id = 'ax-m-css';
    s.textContent = `
      @keyframes axMIn{from{opacity:0;transform:translateY(16px) scale(.97)}to{opacity:1;transform:none}}
      #ax-m-inner{animation:axMIn .3s cubic-bezier(.4,0,.2,1)}
    `;
    document.head.appendChild(s);

    const overlay = document.createElement('div');
    overlay.id = 'ax-m';
    Object.assign(overlay.style, {
      position:'fixed', inset:'0', zIndex:'10000',
      background:'rgba(0,0,0,.6)', backdropFilter:'blur(4px)',
      display:'flex', alignItems:'center', justifyContent:'center',
      padding:'20px',
    });

    const inner = document.createElement('div');
    inner.id = 'ax-m-inner';
    Object.assign(inner.style, {
      background:'var(--surface, #0f0f13)',
      border:'1px solid var(--b2, rgba(255,255,255,.075))',
      borderRadius:'16px', padding:'24px 26px',
      width:'100%', maxWidth:'480px',
      maxHeight:'80vh', overflowY:'auto',
      position:'relative',
      boxShadow:'0 24px 64px rgba(0,0,0,.7)',
      fontFamily:"'DM Sans',sans-serif",
      color:'var(--t1, #f0f0fa)',
    });

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '✕';
    Object.assign(closeBtn.style, {
      position:'absolute', top:'14px', right:'14px',
      background:'var(--s2, #141418)', border:'1px solid var(--b2)',
      borderRadius:'7px', padding:'4px 8px', cursor:'pointer',
      fontSize:'12px', color:'var(--t3)', lineHeight:'1',
    });
    closeBtn.onclick = () => overlay.remove();
    inner.appendChild(closeBtn);

    const content = document.createElement('div');
    content.innerHTML = html;
    inner.appendChild(content);

    overlay.appendChild(inner);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);

    // Focus first input
    setTimeout(() => inner.querySelector('input, textarea')?.focus(), 50);
    return overlay;
  }

  // ── Asset detail modal ─────────────────────────────────────
  async function openAsset(id) {
    modal('<div style="text-align:center;padding:30px;color:var(--t3)">Loading…</div>');
    try {
      const a = await get(`/api/assets/${id}`, { noCache: true });
      const priceStr = a.price === 0 ? 'Free' : `${a.price.toLocaleString()} R$`;

      let buyHtml = '';
      if (a.owned) {
        buyHtml = `<button class="btn btn-ghost" style="flex:1" onclick="Alyxer.downloadAsset(${id})">📥 Download</button>`;
      } else if (a.price === 0) {
        buyHtml = `<button class="btn btn-primary" style="flex:1" onclick="Alyxer.buyAsset(${id},0)">Get for Free</button>
                   <button class="btn btn-ghost btn-sm" onclick="Alyxer.addToCart(${id})">Cart</button>`;
      } else {
        buyHtml = `<button class="btn btn-primary" style="flex:1" onclick="Alyxer.buyAsset(${id},${a.price})">Buy · ${priceStr}</button>
                   <button class="btn btn-ghost btn-sm" onclick="Alyxer.addToCart(${id})">Cart</button>`;
      }

      linksHtml = '';

      // Stars
      const stars = '★'.repeat(Math.round(a.avg_rating||0)) + '☆'.repeat(5 - Math.round(a.avg_rating||0));

      document.querySelector('#ax-m-inner > div').innerHTML = `
        <div style="font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--red-s);margin-bottom:10px">${a.type.toUpperCase()}</div>
        <h2 style="font-size:20px;font-weight:700;letter-spacing:-.02em;margin-bottom:6px">${a.title}</h2>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;font-size:12px;color:var(--t3)">
          <span>by <strong>Alyxer Studios</strong></span>
          <span>·</span>
          <span style="color:var(--gold)">${stars} (${a.review_count||0})</span>
          <span>·</span>
          <span>${a.downloads||0} downloads</span>
        </div>
        ${a.thumbnail ? `<img src="${a.thumbnail}" style="width:100%;border-radius:10px;margin-bottom:14px;object-fit:cover;max-height:200px"/>` : ''}
        <p style="font-size:13px;color:var(--t2);line-height:1.75;margin-bottom:16px">${a.description||''}</p>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <span style="font-size:20px;font-weight:700;color:${a.price===0?'var(--green)':'var(--t1)'}">${priceStr}</span>
          ${_user ? `<button onclick="Alyxer.toggleWishlist(${id}, this)" style="margin-left:auto" class="btn btn-ghost btn-sm">${a.wishlisted?'♥ Wishlisted':'♡ Wishlist'}</button>` : ''}
        </div>
        <div style="display:flex;gap:8px;margin-bottom:${a.reviews?.length?'16':'0'}px">${buyHtml}</div>

        ${a.reviews?.length ? `
          <div style="margin-top:16px;border-top:1px solid var(--b1);padding-top:14px">
            <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--t3);margin-bottom:10px">Reviews</div>
            ${a.reviews.slice(0,3).map(r => `
              <div style="margin-bottom:10px;padding:10px;background:var(--s2);border-radius:9px">
                <div style="display:flex;align-items:center;gap:7px;margin-bottom:5px">
                  <span style="font-size:12px;font-weight:600">@${r.username||'?'}</span>
                  <span style="font-size:11px;color:var(--gold)">${'★'.repeat(r.rating)}</span>
                </div>
                <div style="font-size:12px;color:var(--t2)">${r.comment||''}</div>
              </div>`).join('')}
          </div>` : ''}
      `;
    } catch(e) {
      document.querySelector('#ax-m-inner > div').innerHTML =
        `<div style="color:var(--red-s);padding:20px;text-align:center">${e.message}</div>`;
    }
  }

  // ── Buy / Cart / Download / Wishlist ───────────────────────
  async function buyAsset(id, price) {
    try {
      await post(`/api/assets/${id}/buy`);
      toast(`${price===0?'Added to':'Purchased! Check your'} inventory 📦`);
      document.getElementById('ax-m')?.remove();
      if (typeof window.loadAssets === 'function') window.loadAssets();
    } catch(e) { toast(e.message, 'error'); }
  }

  async function addToCart(id) {
    try {
      await post(`/api/cart/${id}`);
      toast('Added to cart 🛒');
      document.getElementById('ax-m')?.remove();
    } catch(e) { toast(e.message, 'error'); }
  }

  function downloadAsset(id) {
    const a = document.createElement('a');
    a.href = `/api/assets/${id}/download`;
    a.download = '';
    a.click();
  }

  async function toggleWishlist(id, btnEl) {
    try {
      const inWishlist = btnEl?.textContent?.includes('♥');
      if (inWishlist) {
        await del(`/api/wishlist/${id}`);
        if (btnEl) btnEl.textContent = '♡ Wishlist';
        toast('Removed from wishlist');
      } else {
        await post(`/api/wishlist/${id}`);
        if (btnEl) btnEl.textContent = '♥ Wishlisted';
        toast('Added to wishlist ❤️');
      }
    } catch(e) { toast(e.message, 'error'); }
  }

  // ── Upload modal ───────────────────────────────────────────
  function openUploadModal() {
    if (!_user || !_user.is_admin) { toast('Only Alyxer Studios can upload assets.', 'error'); return; }
    const LBL = 'font-size:11px;font-weight:600;color:var(--t2);display:block;margin-bottom:4px';
    modal(`
      <h2 style="font-size:17px;font-weight:700;margin-bottom:4px">Upload Asset</h2>
      <p style="font-size:11.5px;color:var(--t3);margin-bottom:16px">Allowed files: .lua .rbxm .rbxmx .zip .json</p>
      <div style="display:flex;flex-direction:column;gap:11px">
        <div><label style="${LBL}">Title *</label><input class="form-input" id="u-title" placeholder="e.g. Advanced Admin Panel" style="width:100%"/></div>
        <div><label style="${LBL}">Description *</label><textarea class="form-input" id="u-desc" rows="3" style="resize:vertical;width:100%" placeholder="What does this include?"></textarea></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">
          <div><label style="${LBL}">Type *</label>
            <select class="form-input" id="u-type" style="width:100%">
              <option value="script">Script</option><option value="ui">UI Kit</option>
              <option value="map">Map</option><option value="model">Model</option>
              <option value="gfx">GFX</option><option value="other">Other</option>
            </select></div>
          <div><label style="${LBL}">Price (R$)</label><input class="form-input" id="u-price" type="number" min="0" placeholder="0 = Free" style="width:100%"/></div>
        </div>
        <div style="background:var(--s2);border:1px solid var(--b2);border-radius:9px;padding:12px">
          <div style="font-size:9.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--t3);margin-bottom:10px">🎮 Roblox Integration (optional)</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div><label style="${LBL}">Roblox Game ID</label><input class="form-input" id="u-game-id" placeholder="e.g. 1234567890" style="width:100%"/></div>
            <div><label style="${LBL}">Roblox Gamepass ID</label><input class="form-input" id="u-gamepass-id" placeholder="e.g. 987654321" style="width:100%"/></div>
            <div><label style="${LBL}">Parcel Shop Link</label>
              <div style="display:flex;gap:7px">
                <input class="form-input" id="u-parcel" placeholder="https://shop.parcelroblox.com/..." style="flex:1"/>
                <a href="https://shop.parcelroblox.com/" target="_blank" class="btn btn-ghost btn-sm" style="white-space:nowrap;flex-shrink:0">Parcel ↗</a>
              </div>
            </div>
          </div>
        </div>
        <div><label style="${LBL}">Asset File (.lua .rbxm .rbxmx .zip .json)</label>
          <input class="form-input" id="u-file" type="file" accept=".lua,.rbxm,.rbxmx,.zip,.json,.txt,.rbxl,.rbxlx" style="width:100%;padding:8px"/></div>
        <div><label style="${LBL}">Thumbnail (PNG/JPG, optional)</label>
          <input class="form-input" id="u-thumb" type="file" accept="image/*" style="width:100%;padding:8px"/></div>
        <button class="btn btn-primary" id="u-sub" onclick="Alyxer._doUpload()">Upload Asset</button>
      </div>`);
  }

  async function _doUpload() {
    const title = document.getElementById('u-title')?.value?.trim();
    const desc  = document.getElementById('u-desc')?.value?.trim();
    const type  = document.getElementById('u-type')?.value;
    const price = parseInt(document.getElementById('u-price')?.value) || 0;
    const file  = document.getElementById('u-file')?.files?.[0];
    const thumb = document.getElementById('u-thumb')?.files?.[0];
    const gameId     = document.getElementById('u-game-id')?.value?.trim() || '';
    const gamepassId = document.getElementById('u-gamepass-id')?.value?.trim() || '';
    const parcelLink = document.getElementById('u-parcel')?.value?.trim() || '';

    if (!title) { toast('Title is required','error'); return; }
    if (!desc)  { toast('Description is required','error'); return; }

    const btn = document.getElementById('u-sub');
    btn.disabled = true; btn.textContent = 'Uploading…';

    const fd = new FormData();
    fd.append('title', title);
    fd.append('description', desc);
    fd.append('type', type);
    fd.append('price', price);
    if (gameId)     fd.append('roblox_game_id', gameId);
    if (gamepassId) fd.append('roblox_gamepass_id', gamepassId);
    if (parcelLink) fd.append('parcel_link', parcelLink);
    if (file)  fd.append('file', file);
    if (thumb) fd.append('thumbnail', thumb);

    try {
      await fetch('/api/assets', { method:'POST', body:fd, credentials:'include' }).then(async r => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Upload failed');
        return d;
      });
      toast('Asset uploaded! 🚀');
      document.getElementById('ax-m')?.remove();
      if (typeof window.loadAssets === 'function') window.loadAssets();
    } catch(e) {
      toast(e.message, 'error');
      btn.disabled = false; btn.textContent = 'Upload Asset';
    }
  }

  // ── Seller stats helper ────────────────────────────────────
  async function getSellerStats() {
    return get('/api/me/seller-stats', { noCache: true });
  }

  // ── Public API ─────────────────────────────────────────────
  return {
    init, getUser,
    get, post, put, del,
    toast, modal,
    openAsset, buyAsset, addToCart, downloadAsset, toggleWishlist,
    openUploadModal, _doUpload,
    getSellerStats,
  };
})();
