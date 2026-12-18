/**
 * Spac2 File (file.spac2.com) — iOS-style Drive Controller with SVG Icons
 */
(function () {
  'use strict';

  const AUTH_BASE = 'https://sever.spac2.com';
  const API_BASE = window.SPAC2_FILE_API || 'https://spac2file.text2os.com';

  const SVG = {
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5" rx="1"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>'
  };

  const state = {
    view: 'all',
    folderId: null,
    viewMode: 'grid',
    searchQuery: '',
    user: null,
    folders: [],
    files: [],
    breadcrumbs: [],
    previewFileId: null,
  };

  const $ = (id) => document.getElementById(id);

  function getAuthToken() {
    let token =
      localStorage.getItem('auth_token') ||
      localStorage.getItem('spac2_jwt') ||
      localStorage.getItem('text2_jwt') ||
      localStorage.getItem('spac2os_token') ||
      localStorage.getItem('text2os_token') ||
      localStorage.getItem('text2_auth_token') ||
      '';
    if (!token && document.cookie) {
      const m = document.cookie.match(/(?:^|;\s*)auth_token=([^;]+)/);
      if (m && m[1]) {
        try { token = decodeURIComponent(m[1]); } catch { token = m[1]; }
      }
    }
    return (token || '').trim();
  }

  function setAuthToken(token) {
    if (!token) return;
    localStorage.setItem('auth_token', token);
    if (location.hostname.endsWith('spac2.com')) {
      document.cookie = `auth_token=${encodeURIComponent(token)}; domain=.spac2.com; path=/; max-age=2592000; SameSite=Lax; Secure`;
    }
  }

  function clearAuthToken() {
    ['auth_token', 'spac2_jwt', 'text2_jwt', 'spac2os_token', 'text2os_token', 'text2_auth_token'].forEach((k) =>
      localStorage.removeItem(k)
    );
    if (location.hostname.endsWith('spac2.com')) {
      document.cookie = 'auth_token=; domain=.spac2.com; path=/; max-age=0';
    }
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1073741824) return `${(n / 1048576).toFixed(2)} MB`;
    return `${(n / 1073741824).toFixed(2)} GB`;
  }

  function fileTypeMeta(mime, name) {
    const m = (mime || '').toLowerCase();
    const n = (name || '').toLowerCase();
    if (m.startsWith('image/')) return { cls: 'image', svg: SVG.image };
    if (m.startsWith('video/')) return { cls: 'video', svg: SVG.video };
    if (m.startsWith('audio/')) return { cls: 'audio', svg: SVG.audio };
    if (m.includes('pdf') || n.endsWith('.pdf')) return { cls: 'pdf', svg: SVG.pdf };
    if (/\.(zip|rar|7z|tar|gz)$/.test(n)) return { cls: 'archive', svg: SVG.archive };
    if (m.startsWith('text/') || /\.(md|json|js|ts|html|css|txt|py|sql)$/.test(n)) return { cls: 'code', svg: SVG.code };
    return { cls: 'file', svg: SVG.file };
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function apiFetch(path, opts = {}) {
    const token = getAuthToken();
    const headers = new Headers(opts.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  /* -------------------- Public 3-Hour Share Mode -------------------- */
  async function initShareView(token) {
    $('appShell').classList.add('hidden');
    $('shareView').classList.remove('hidden');
    const card = $('shareCard');

    try {
      const res = await fetch(`${API_BASE}/api/shares/${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        card.innerHTML = `<h3>Link unavailable</h3><p class="muted">${escapeHtml(data.error || 'Expired or invalid link.')}</p>`;
        return;
      }

      const expDate = new Date(Number(data.expiresAt) * 1000).toLocaleString();
      if (data.targetType === 'file') {
        const f = data.file;
        const meta = fileTypeMeta(f.mime_type, f.name);
        const dlUrl = `${API_BASE}/api/shares/${encodeURIComponent(token)}/download`;
        card.innerHTML = `
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;">
            <span class="item-squircle ${meta.cls}">${meta.svg}</span>
            <div>
              <h2 style="margin:0;font-size:17px;">${escapeHtml(f.name)}</h2>
              <p class="muted">${formatBytes(f.size_bytes)} • Expires ${escapeHtml(expDate)}</p>
            </div>
          </div>
          <a href="${dlUrl}" class="ios-btn-primary">${SVG.download}<span>Decrypt &amp; Download</span></a>
        `;
      } else {
        const filesHtml = (data.files || [])
          .map((f) => {
            const meta = fileTypeMeta(f.mime_type, f.name);
            const dlUrl = `${API_BASE}/api/shares/${encodeURIComponent(token)}/download?fileId=${encodeURIComponent(f.id)}`;
            return `
              <div class="item-card" style="flex-direction:row;align-items:center;justify-content:space-between;">
                <div class="item-top">
                  <span class="item-squircle ${meta.cls}">${meta.svg}</span>
                  <div class="item-info">
                    <div class="item-name">${escapeHtml(f.name)}</div>
                    <div class="item-meta">${formatBytes(f.size_bytes)}</div>
                  </div>
                </div>
                <a href="${dlUrl}" class="ios-btn-primary">${SVG.download}<span>Download</span></a>
              </div>
            `;
          })
          .join('');
        card.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
            <span class="item-squircle folder">${SVG.folder}</span>
            <div>
              <h2 style="margin:0;font-size:17px;">${escapeHtml(data.rootFolder.name)}</h2>
              <p class="muted">Shared folder • Expires ${escapeHtml(expDate)}</p>
            </div>
          </div>
          <div class="items-list">${filesHtml || '<p class="muted">Folder is empty.</p>'}</div>
        `;
      }
    } catch (err) {
      card.innerHTML = `<h3>Error</h3><p class="muted">${escapeHtml(err.message)}</p>`;
    }
  }

  /* -------------------- Auth & Profile -------------------- */
  async function loadProfile() {
    const token = getAuthToken();
    if (!token) {
      state.user = null;
      syncAuthUI();
      return false;
    }

    try {
      const data = await apiFetch('/api/me');
      state.user = data.user;
      $('storageText').textContent = formatBytes(data.storage?.usedBytes || 0);
      $('fileCountText').textContent = `${data.storage?.fileCount || 0} encrypted files`;
      const pct = Math.min(100, ((data.storage?.usedBytes || 0) / (1024 * 1024 * 1024)) * 100);
      $('storageFill').style.width = `${pct.toFixed(1)}%`;

      const unread = Number(data.unreadNotifications || 0);
      const badge = $('notifBadge');
      badge.textContent = unread > 9 ? '9+' : String(unread);
      badge.classList.toggle('hidden', unread === 0);

      syncAuthUI();
      return true;
    } catch {
      state.user = null;
      syncAuthUI();
      return false;
    }
  }

  function syncAuthUI() {
    const signedIn = Boolean(state.user);
    $('authBanner').classList.toggle('hidden', signedIn);
    $('actOpenLogin').classList.toggle('hidden', signedIn);
    $('actLogout').classList.toggle('hidden', !signedIn);

    if (signedIn) {
      const label = state.user.username || state.user.email || `User #${state.user.user_id}`;
      $('userName').textContent = label;
      $('userAvatar').textContent = label.slice(0, 1).toUpperCase();
      $('userEmailLabel').textContent = state.user.email || label;
    } else {
      $('userName').textContent = 'Sign in';
      $('userAvatar').textContent = 'S';
      $('userEmailLabel').textContent = 'Not signed in';
      $('itemsContainer').innerHTML = '';
      $('emptyState').classList.add('hidden');
    }
  }

  /* -------------------- Items & Rendering -------------------- */
  async function loadItems() {
    if (!state.user) return;
    const params = new URLSearchParams({ view: state.view });
    if (state.folderId && state.view === 'all') params.set('folderId', state.folderId);
    if (state.searchQuery) params.set('q', state.searchQuery);

    const data = await apiFetch(`/api/items?${params.toString()}`);
    state.folders = data.folders || [];
    state.files = data.files || [];
    state.breadcrumbs = data.breadcrumbs || [];
    renderBreadcrumbs();
    renderItems();
  }

  function renderBreadcrumbs() {
    const el = $('breadcrumbs');
    if (state.searchQuery) {
      el.innerHTML = `<span class="crumb-btn active">Search: "${escapeHtml(state.searchQuery)}"</span>`;
      return;
    }
    if (state.view !== 'all') {
      const titles = { recent: 'Recent', starred: 'Starred', trash: 'Recently Deleted' };
      el.innerHTML = `<span class="crumb-btn active">${titles[state.view] || 'Drive'}</span>`;
      return;
    }

    let html = `<button type="button" class="crumb-btn ${!state.folderId ? 'active' : ''}" data-folder="">My Drive</button>`;
    state.breadcrumbs.forEach((c, idx) => {
      const isLast = idx === state.breadcrumbs.length - 1;
      html += `<span class="crumb-sep">/</span><button type="button" class="crumb-btn ${isLast ? 'active' : ''}" data-folder="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`;
    });
    el.innerHTML = html;
  }

  function renderItems() {
    const container = $('itemsContainer');
    container.className = state.viewMode === 'list' ? 'items-list' : 'items-grid';

    const hasItems = state.folders.length > 0 || state.files.length > 0;
    $('emptyState').classList.toggle('hidden', hasItems);
    if (!hasItems) {
      container.innerHTML = '';
      return;
    }

    const folderCards = state.folders.map((f) => {
      const trashActions = state.view === 'trash'
        ? `<button class="act-btn" data-act="restore-folder" data-id="${escapeHtml(f.id)}">${SVG.restore}<span>Restore</span></button>
           <button class="act-btn danger" data-act="purge-folder" data-id="${escapeHtml(f.id)}">${SVG.trash}<span>Delete</span></button>`
        : `<button class="act-btn" data-act="share-folder" data-id="${escapeHtml(f.id)}" title="Share 3h link">${SVG.share}<span>Share</span></button>
           <button class="act-btn" data-act="rename-folder" data-id="${escapeHtml(f.id)}" title="Rename">${SVG.edit}</button>
           <button class="act-btn danger" data-act="trash-folder" data-id="${escapeHtml(f.id)}" title="Move to Trash">${SVG.trash}</button>`;

      return `
        <div class="item-card">
          <div class="item-top" data-open-folder="${escapeHtml(f.id)}">
            <span class="item-squircle folder">${SVG.folder}</span>
            <div class="item-info">
              <div class="item-name">${escapeHtml(f.name)}</div>
              <div class="item-meta">Folder</div>
            </div>
          </div>
          <div class="item-actions">${trashActions}</div>
        </div>
      `;
    });

    const fileCards = state.files.map((f) => {
      const meta = fileTypeMeta(f.mime_type, f.name);
      const trashActions = state.view === 'trash'
        ? `<button class="act-btn" data-act="restore-file" data-id="${escapeHtml(f.id)}">${SVG.restore}<span>Restore</span></button>
           <button class="act-btn danger" data-act="purge-file" data-id="${escapeHtml(f.id)}">${SVG.trash}<span>Delete</span></button>`
        : `<button class="act-btn" data-act="download-file" data-id="${escapeHtml(f.id)}" title="Decrypt & Download">${SVG.download}</button>
           <button class="act-btn" data-act="share-file" data-id="${escapeHtml(f.id)}" title="Share 3h link">${SVG.share}</button>
           <button class="act-btn ${f.is_starred ? 'starred' : ''}" data-act="star-file" data-id="${escapeHtml(f.id)}" title="Star">${f.is_starred ? SVG.starFill : SVG.star}</button>
           <button class="act-btn" data-act="rename-file" data-id="${escapeHtml(f.id)}" title="Rename">${SVG.edit}</button>
           <button class="act-btn danger" data-act="trash-file" data-id="${escapeHtml(f.id)}" title="Trash">${SVG.trash}</button>`;

      return `
        <div class="item-card">
          <div class="item-top" data-preview-file="${escapeHtml(f.id)}">
            <span class="item-squircle ${meta.cls}">${meta.svg}</span>
            <div class="item-info">
              <div class="item-name">${escapeHtml(f.name)}</div>
              <div class="item-meta">${formatBytes(f.size_bytes)} ${SVG.lock}</div>
            </div>
          </div>
          <div class="item-actions">${trashActions}</div>
        </div>
      `;
    });

    container.innerHTML = [...folderCards, ...fileCards].join('');
  }

  /* -------------------- Actions -------------------- */
  async function uploadFiles(fileList) {
    if (!state.user) {
      $('loginModal').classList.remove('hidden');
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;

    for (const file of files) {
      showToast(`Encrypting & uploading "${file.name}"...`);
      const fd = new FormData();
      fd.append('file', file);
      if (state.folderId && state.view === 'all') fd.append('folderId', state.folderId);
      await apiFetch('/api/files/upload', { method: 'POST', body: fd });
    }
    showToast(`Uploaded ${files.length} encrypted file(s)`);
    await Promise.all([loadProfile(), loadItems()]);
  }

  async function createFolder() {
    if (!state.user) {
      $('loginModal').classList.remove('hidden');
      return;
    }
    const name = prompt('Folder name:');
    if (!name || !name.trim()) return;
    await apiFetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), parentId: state.view === 'all' ? state.folderId : null }),
    });
    showToast('Folder created');
    await loadItems();
  }

  async function createShareLink(targetType, targetId) {
    const data = await apiFetch('/api/shares', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetType, targetId }),
    });
    const shareUrl = `${location.origin}${location.pathname}?share=${encodeURIComponent(data.token)}`;
    $('shareTargetLabel').textContent = `Sharing "${data.targetName}" (${targetType})`;
    $('shareUrlInput').value = shareUrl;
    $('shareExpireNote').textContent = `Expires at ${new Date(data.expiresAt * 1000).toLocaleString()} (3 hours)`;
    $('shareModal').classList.remove('hidden');
    await loadProfile();
  }

  async function downloadFile(id, name) {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/files/${encodeURIComponent(id)}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name || 'download';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function previewFile(file) {
    state.previewFileId = file.id;
    $('previewTitle').textContent = file.name;
    const body = $('previewBody');
    body.innerHTML = '<p class="muted">Decrypting preview...</p>';
    $('previewModal').classList.remove('hidden');

    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/files/${encodeURIComponent(file.id)}/download?inline=1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      body.innerHTML = '<p class="muted">Unable to decrypt preview.</p>';
      return;
    }

    const mime = (file.mime_type || '').toLowerCase();
    if (mime.startsWith('image/')) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      body.innerHTML = `<img src="${url}" alt="${escapeHtml(file.name)}" />`;
    } else if (mime.startsWith('text/') || /\.(md|json|js|ts|html|css|txt)$/i.test(file.name)) {
      const text = await res.text();
      body.innerHTML = `<pre>${escapeHtml(text.slice(0, 50000))}</pre>`;
    } else {
      body.innerHTML = `<p class="muted">Encrypted ${escapeHtml(file.mime_type || 'binary')} file (${formatBytes(file.size_bytes)}). Tap Download to save.</p>`;
    }
  }

  async function loadNotifications() {
    if (!state.user) return;
    const data = await apiFetch('/api/notifications');
    const list = data.notifications || [];
    const el = $('notifList');
    if (!list.length) {
      el.innerHTML = '<div class="notif-item">No notifications yet.</div>';
      return;
    }
    el.innerHTML = list
      .map(
        (n) => `
      <div class="notif-item ${n.is_read ? '' : 'unread'}">
        <div class="notif-item-title">${escapeHtml(n.title)}</div>
        <div class="notif-item-msg">${escapeHtml(n.message)}</div>
      </div>`
      )
      .join('');
  }

  function closeSidebar() {
    $('sidebar').classList.remove('open');
    $('sidebarBackdrop').classList.add('hidden');
  }

  /* -------------------- Events -------------------- */
  function bindEvents() {
    $('btnMenu').onclick = () => {
      $('sidebar').classList.add('open');
      $('sidebarBackdrop').classList.remove('hidden');
    };
    $('btnCloseSidebar').onclick = closeSidebar;
    $('sidebarBackdrop').onclick = closeSidebar;

    $('btnNew').onclick = (e) => {
      e.stopPropagation();
      $('newDropdown').classList.toggle('hidden');
    };
    $('actNewFolder').onclick = () => { $('newDropdown').classList.add('hidden'); createFolder().catch((e) => showToast(e.message)); };
    $('actUploadFile').onclick = () => { $('newDropdown').classList.add('hidden'); $('fileInput').click(); };
    $('btnQuickUpload').onclick = () => $('fileInput').click();
    $('btnQuickFolder').onclick = () => createFolder().catch((e) => showToast(e.message));

    $('fileInput').onchange = (e) => {
      uploadFiles(e.target.files).catch((err) => showToast(err.message));
      e.target.value = '';
    };

    $('navList').onclick = (e) => {
      const btn = e.target.closest('.nav-item');
      if (!btn) return;
      switchView(btn.dataset.view);
    };

    const mobileTabbar = $('mobileTabbar');
    if (mobileTabbar) {
      mobileTabbar.onclick = (e) => {
        const btn = e.target.closest('.tabbar-item');
        if (!btn) return;
        switchView(btn.dataset.view);
      };
    }

    function switchView(view) {
      document.querySelectorAll('.nav-item, .tabbar-item').forEach((n) => {
        n.classList.toggle('active', n.dataset.view === view);
      });
      state.view = view;
      state.folderId = null;
      state.searchQuery = '';
      $('searchInput').value = '';
      closeSidebar();
      loadItems().catch((err) => showToast(err.message));
    }

    $('breadcrumbs').onclick = (e) => {
      const btn = e.target.closest('.crumb-btn[data-folder]');
      if (!btn) return;
      state.folderId = btn.dataset.folder || null;
      loadItems().catch((err) => showToast(err.message));
    };

    $('btnViewGrid').onclick = () => {
      state.viewMode = 'grid';
      $('btnViewGrid').classList.add('active');
      $('btnViewList').classList.remove('active');
      renderItems();
    };

    $('btnViewList').onclick = () => {
      state.viewMode = 'list';
      $('btnViewList').classList.add('active');
      $('btnViewGrid').classList.remove('active');
      renderItems();
    };

    let searchTimer = null;
    $('searchInput').oninput = () => {
      const val = $('searchInput').value.trim();
      $('btnClearSearch').classList.toggle('hidden', !val);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchQuery = val;
        loadItems().catch((err) => showToast(err.message));
      }, 220);
    };

    $('btnClearSearch').onclick = () => {
      $('searchInput').value = '';
      $('btnClearSearch').classList.add('hidden');
      state.searchQuery = '';
      loadItems().catch((err) => showToast(err.message));
    };

    $('btnNotif').onclick = async (e) => {
      e.stopPropagation();
      const panel = $('notifPanel');
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden')) {
        await loadNotifications().catch(() => {});
      }
    };

    $('btnReadAllNotif').onclick = async () => {
      await apiFetch('/api/notifications/read', { method: 'POST' });
      $('notifBadge').classList.add('hidden');
      await loadNotifications();
    };

    $('btnUser').onclick = (e) => {
      e.stopPropagation();
      $('userDropdown').classList.toggle('hidden');
    };

    $('actOpenLogin').onclick = () => { $('userDropdown').classList.add('hidden'); $('loginModal').classList.remove('hidden'); };
    $('btnBannerLogin').onclick = () => $('loginModal').classList.remove('hidden');

    $('actLogout').onclick = () => {
      clearAuthToken();
      state.user = null;
      $('userDropdown').classList.add('hidden');
      syncAuthUI();
      showToast('Signed out');
    };

    $('loginForm').onsubmit = async (e) => {
      e.preventDefault();
      const errEl = $('loginError');
      errEl.classList.add('hidden');
      try {
        const res = await fetch(`${AUTH_BASE}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: $('loginUser').value.trim(),
            username: $('loginUser').value.trim(),
            password: $('loginPass').value,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.token) throw new Error(data.detail || data.error || 'Login failed');
        setAuthToken(data.token);
        $('loginModal').classList.add('hidden');
        await loadProfile();
        await loadItems();
        showToast('Signed in to Spac2');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    };

    $('itemsContainer').onclick = async (e) => {
      const folderOpen = e.target.closest('[data-open-folder]');
      if (folderOpen) {
        state.view = 'all';
        state.folderId = folderOpen.dataset.openFolder;
        await loadItems().catch((err) => showToast(err.message));
        return;
      }

      const filePrev = e.target.closest('[data-preview-file]');
      if (filePrev) {
        const f = state.files.find((x) => x.id === filePrev.dataset.previewFile);
        if (f) previewFile(f).catch((err) => showToast(err.message));
        return;
      }

      const actBtn = e.target.closest('[data-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.act;
      const id = actBtn.dataset.id;

      try {
        if (act === 'download-file') {
          const f = state.files.find((x) => x.id === id);
          await downloadFile(id, f?.name);
        } else if (act === 'share-file') {
          await createShareLink('file', id);
        } else if (act === 'share-folder') {
          await createShareLink('folder', id);
        } else if (act === 'star-file') {
          const f = state.files.find((x) => x.id === id);
          await apiFetch(`/api/files/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isStarred: !f?.is_starred }),
          });
          await loadItems();
        } else if (act === 'rename-file' || act === 'rename-folder') {
          const isFolder = act === 'rename-folder';
          const list = isFolder ? state.folders : state.files;
          const cur = list.find((x) => x.id === id);
          const nextName = prompt('New name:', cur?.name || '');
          if (!nextName || !nextName.trim()) return;
          await apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: nextName.trim() }),
          });
          await loadItems();
        } else if (act === 'trash-file' || act === 'restore-file' || act === 'trash-folder' || act === 'restore-folder') {
          const isFolder = act.endsWith('folder');
          const isTrashed = act.startsWith('trash');
          await apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isTrashed }),
          });
          await loadItems();
        } else if (act === 'purge-file' || act === 'purge-folder') {
          if (!confirm('Permanently delete? This cannot be undone.')) return;
          const isFolder = act === 'purge-folder';
          await apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, { method: 'DELETE' });
          await Promise.all([loadProfile(), loadItems()]);
        }
      } catch (err) {
        showToast(err.message);
      }
    };

    $('btnCopyShare').onclick = async () => {
      try {
        await navigator.clipboard.writeText($('shareUrlInput').value);
        showToast('Share link copied (valid for 3 hours)');
      } catch {
        $('shareUrlInput').select();
      }
    };

    $('btnPreviewDownload').onclick = () => {
      const f = state.files.find((x) => x.id === state.previewFileId);
      if (f) downloadFile(f.id, f.name).catch((err) => showToast(err.message));
    };

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.onclick = () => $(btn.dataset.close).classList.add('hidden');
    });

    const stage = $('driveStage');
    stage.addEventListener('dragover', (e) => {
      e.preventDefault();
      $('dropOverlay').classList.remove('hidden');
    });
    stage.addEventListener('dragleave', (e) => {
      if (!stage.contains(e.relatedTarget)) $('dropOverlay').classList.add('hidden');
    });
    stage.addEventListener('drop', (e) => {
      e.preventDefault();
      $('dropOverlay').classList.add('hidden');
      if (e.dataTransfer?.files?.length) {
        uploadFiles(e.dataTransfer.files).catch((err) => showToast(err.message));
      }
    });

    document.addEventListener('click', () => {
      $('newDropdown').classList.add('hidden');
      $('notifPanel').classList.add('hidden');
      $('userDropdown').classList.add('hidden');
    });
  }

  async function init() {
    const shareToken = new URLSearchParams(location.search).get('share');
    if (shareToken) {
      await initShareView(shareToken);
      return;
    }

    bindEvents();
    const ok = await loadProfile();
    if (ok) await loadItems();
  }

  init();
})();
