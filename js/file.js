/**
 * Spac2 File (file.spac2.com) — iOS-style Drive Controller with SVG Icons
 */
(function () {
  'use strict';

  const AUTH_BASE = 'https://sever.spac2.com';
  const API_BASE = window.SPAC2_FILE_API || 'https://spac2file.text2os.com';
  const SYNC_BASE = 'https://sync.sever.spac2.com';
  const WORKSPACE_PAGE_SIZE = 10;
  const WORKSPACE_CACHE_TTL_MS = 2 * 60 * 1000;

  const WORKSPACE_APP_META = {
    doc: {
      name: 'Space Doc',
      badge: 'DOC',
      icon: 'https://cdn1.spac2.com/app/doc/apple-touch-icon.png',
      url: (id) => `https://spac2.com/app/doc/#DOC/${encodeURIComponent(id)}`,
    },
    table: {
      name: 'Spac2 Table',
      badge: 'TABLE',
      icon: 'https://cdn1.spac2.com/app/table/apple-touch-icon.png',
      url: (id) => `https://spac2.com/app/table/#${encodeURIComponent(id)}`,
    },
    note: {
      name: 'Spac2 Note',
      badge: 'NOTE',
      icon: 'https://cdn1.spac2.com/app/note/apple-touch-icon.png',
      url: (id) => `https://spac2.com/app/note/#NOTE/${encodeURIComponent(id)}`,
    },
    mindmap: {
      name: 'Spac2 Mindmap',
      badge: 'MINDMAP',
      icon: 'https://cdn1.spac2.com/app/mindmap/apple-touch-icon.png',
      url: (id) => `https://spac2.com/app/mindmap/#MINDMAP/${encodeURIComponent(id)}`,
    },
    task: {
      name: 'Spac2 Task',
      badge: 'TASK',
      icon: 'https://cdn1.spac2.com/app/task/apple-touch-icon.png',
      url: (id) => `https://spac2.com/app/task/#TASK/${encodeURIComponent(id)}`,
    },
  };

  const workspaceState = {
    items: [],
    visibleCount: WORKSPACE_PAGE_SIZE,
    appFilter: 'all',
    loading: false,
    loadingMore: false,
    fetchedAt: 0,
    userId: '',
    docOffset: 0,
    docHasMore: false,
    observer: null,
  };

  const SVG = {
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.6" fill="currentColor" stroke="none"/><path d="M21 15.5l-4.5-4.5a1.5 1.5 0 0 0-2.1 0L6 19.5"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="3.5"/><polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none"/></svg>',
    playMini: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 15h1.5a1.5 1.5 0 0 0 0-3H8v5"/><path d="M13 12v5h1a2 2 0 0 0 0-5h-1z"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
    slide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2.5"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/><path d="M8 12l2.5-2.5 2.5 2 3-3"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>',
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="5" y1="7" x2="19" y2="7"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="17" x2="13" y2="17"/></svg>',
    design: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="1.5"/></svg>',
    app: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5" rx="1.5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    folderPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
    uploadFile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    uploadFolder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="15 13 12 10 9 13"/><line x1="12" y1="10" x2="12" y2="16"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
  };

  const FOLDER_COLORS = {
    orange: { name: 'Apricot', top: '#ffb570', bottom: '#ff9d47', back: '#ee832b' },
    blue: { name: 'Sky Blue', top: '#7cc9ff', bottom: '#4daef8', back: '#2d8be0' },
    indigo: { name: 'Indigo', top: '#9ea8ff', bottom: '#7b84f7', back: '#5a63d8' },
    purple: { name: 'Lavender', top: '#d6a4ff', bottom: '#be7cf5', back: '#9e58db' },
    pink: { name: 'Rose', top: '#ff9ab6', bottom: '#f76c95', back: '#db4b77' },
    emerald: { name: 'Mint', top: '#7ae8b5', bottom: '#48cf91', back: '#28ab70' },
    amber: { name: 'Warm Gold', top: '#ffe07d', bottom: '#f7c644', back: '#dba21d' },
    slate: { name: 'Cool Gray', top: '#c4c7cf', bottom: '#9ea3ae', back: '#7d828e' },
  };

  function adjustHex(hex, amount) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const clamp = (v) => Math.max(0, Math.min(255, v));
    const r = clamp((num >> 16) + amount);
    const g = clamp(((num >> 8) & 0xff) + amount);
    const b = clamp((num & 0xff) + amount);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  function resolveFolderColors(colorKey) {
    if (colorKey && FOLDER_COLORS[colorKey]) return FOLDER_COLORS[colorKey];
    if (typeof colorKey === 'string' && /^#[0-9a-f]{3,6}$/i.test(colorKey)) {
      return {
        name: 'Custom',
        top: adjustHex(colorKey, 28),
        bottom: colorKey,
        back: adjustHex(colorKey, -38),
      };
    }
    return FOLDER_COLORS.orange;
  }

  function renderFolderSvg(colorKey, uid = '0') {
    const c = resolveFolderColors(colorKey);
    const gradId = `fg-${String(uid).replace(/[^a-zA-Z0-9_-]/g, '')}`;
    return `
      <svg viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="32" y1="14" x2="32" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${c.top}"/>
            <stop offset="100%" stop-color="${c.bottom}"/>
          </linearGradient>
        </defs>
        <path d="M6 12C6 8.68629 8.68629 6 12 6H22.2C23.8 6 25.3 6.65 26.4 7.8L28.8 10.2C29.55 10.95 30.55 11.4 31.6 11.4H52C55.3137 11.4 58 14.0863 58 17.4V42C58 45.3137 55.3137 48 52 48H12C8.68629 48 6 45.3137 6 42V12Z" fill="${c.back}"/>
        <path d="M5 18.5C5 15.4624 7.46243 13 10.5 13H53.5C56.5376 13 59 15.4624 59 18.5V43.5C59 47.0899 56.0899 50 52.5 50H11.5C7.91015 50 5 47.0899 5 43.5V18.5Z" fill="url(#${gradId})"/>
        <path d="M5 18.5C5 15.4624 7.46243 13 10.5 13H53.5C56.5376 13 59 15.4624 59 18.5V19.6C59 16.5624 56.5376 14.1 53.5 14.1H10.5C7.46243 14.1 5 16.5624 5 19.6V18.5Z" fill="#FFFFFF" fill-opacity="0.34"/>
      </svg>
    `;
  }

  const state = {
    view: 'all',
    folderId: null,
    viewMode: localStorage.getItem('spac2_view_mode') || 'grid',
    sortBy: localStorage.getItem('spac2_sort_by') || 'name_asc',
    theme: localStorage.getItem('spac2_theme') || 'light',
    searchQuery: '',
    user: null,
    lastToken: '',
    folders: [],
    files: [],
    breadcrumbs: [],
    previewFileId: null,
    dragItem: null,
    syncingIds: new Set(),
    uploadingItems: [],
    folderUploads: new Map(),
    shareMode: null,
    selectedKeys: new Set(),
    selectMode: false,
    focusedKey: null,
    anchorKey: null,
  };
  const thumbCache = new Map();
  const thumbInFlight = new Set();

  function clearThumbCache() {
    for (const url of thumbCache.values()) {
      try { URL.revokeObjectURL(url); } catch {}
    }
    thumbCache.clear();
    thumbInFlight.clear();
  }

  const $ = (id) => document.getElementById(id);

  const TOKEN_KEYS = [
    'auth_token',
    'spac2_jwt',
    'spac2_token',
    'text2_jwt',
    'spac2os_token',
    'text2os_token',
    'text2_auth_token',
    'token',
    'jwt',
  ];
  const authBroadcast = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('spac2_auth_sync') : null;

  function isValidTokenString(t) {
    if (!t) return false;
    const s = String(t).trim();
    return Boolean(s && s !== 'null' && s !== 'undefined' && s.length >= 10);
  }

  function getAuthToken() {
    let token = '';
    if (document.cookie) {
      for (const k of TOKEN_KEYS) {
        const re = new RegExp(`(?:^|;\\s*)${k}=([^;]+)`);
        const m = document.cookie.match(re);
        if (m && m[1]) {
          let val = m[1].trim();
          try { val = decodeURIComponent(val).trim(); } catch {}
          if (isValidTokenString(val)) {
            token = val;
            if (localStorage.getItem('auth_token') !== val) {
              localStorage.setItem('auth_token', val);
            }
            break;
          }
        }
      }
    }
    if (!token) {
      for (const k of TOKEN_KEYS) {
        const v = localStorage.getItem(k);
        if (isValidTokenString(v)) {
          token = v.trim();
          break;
        }
      }
    }
    return token;
  }

  function setAuthToken(token) {
    if (!isValidTokenString(token)) return;
    const clean = String(token).trim();
    localStorage.setItem('auth_token', clean);
    if (location.hostname.endsWith('spac2.com')) {
      document.cookie = `auth_token=${encodeURIComponent(clean)}; domain=.spac2.com; path=/; max-age=2592000; SameSite=Lax; Secure`;
    }
    try { authBroadcast?.postMessage({ type: 'login', token: clean }); } catch {}
  }

  function clearLocalAuthOnly() {
    TOKEN_KEYS.forEach((k) => localStorage.removeItem(k));
  }

  function clearAuthToken() {
    clearLocalAuthOnly();
    if (location.hostname.endsWith('spac2.com')) {
      ['auth_token', 'spac2_jwt', 'spac2_token', 'text2_jwt', 'spac2os_token'].forEach((k) => {
        document.cookie = `${k}=; domain=.spac2.com; path=/; max-age=0`;
      });
    }
    try { authBroadcast?.postMessage({ type: 'logout' }); } catch {}
  }

  function consumeUrlAuthToken() {
    const search = new URLSearchParams(location.search);
    const hashStr = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
    const hash = new URLSearchParams(hashStr.includes('=') ? hashStr : '');
    const keys = ['token', 'auth_token', 'jwt', 'access_token', 'session_token'];
    let found = '';
    for (const k of keys) {
      if (search.get(k)) {
        found = search.get(k);
        search.delete(k);
      }
      if (!found && hash.get(k)) {
        found = hash.get(k);
        hash.delete(k);
      }
    }
    if (found) {
      setAuthToken(found.trim());
      const qs = search.toString();
      const hs = hash.toString();
      const cleanUrl = `${location.pathname}${qs ? `?${qs}` : ''}${hs ? `#${hs}` : ''}`;
      history.replaceState(null, '', cleanUrl);
    }
  }

  function getLoginUrl() {
    return `https://spac2.com/acc/account/login?redirect=${encodeURIComponent(location.href)}`;
  }

  function redirectToLogin() {
    window.location.href = getLoginUrl();
  }

  function getAccountPortalUrl() {
    return state.user ? 'https://spac2.com/acc' : getLoginUrl();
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

  function formatUploadKB(bytes) {
    const n = Math.max(0, Number(bytes || 0));
    if (n < 1024) return `${n} B`;
    return `${Math.round(n / 1024).toLocaleString()} KB`;
  }

  function formatUploadStatusLabel(item, pct) {
    if (item.status === 'queued') return `Waiting • ${formatUploadKB(item.totalBytes)}`;
    if (pct >= 100) return `Encrypting... (${formatUploadKB(item.totalBytes)})`;
    return `${formatUploadKB(item.loadedBytes)} / ${formatUploadKB(item.totalBytes)}`;
  }

  function fileTypeMeta(mime, name) {
    const m = (mime || '').toLowerCase();
    const n = (name || '').toLowerCase();
    if (m === 'image/svg+xml' || /\.(svg|fig|sketch|psd|ai|xd)$/i.test(n)) return { cls: 'design', svg: SVG.design };
    if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|ico|heic|tiff?)$/i.test(n)) return { cls: 'image', svg: SVG.image };
    if (m.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|avi|ogv)$/i.test(n)) return { cls: 'video', svg: SVG.video };
    if (m.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(n)) return { cls: 'audio', svg: SVG.audio };
    if (m.includes('pdf') || n.endsWith('.pdf')) return { cls: 'pdf', svg: SVG.pdf };
    if (m.includes('wordprocessingml') || m.includes('msword') || /\.(docx?|odt|rtf)$/i.test(n)) return { cls: 'doc', svg: SVG.doc };
    if (m.includes('spreadsheetml') || m.includes('ms-excel') || m === 'text/csv' || /\.(xlsx?|ods|csv)$/i.test(n)) return { cls: 'sheet', svg: SVG.sheet };
    if (m.includes('presentationml') || m.includes('ms-powerpoint') || /\.(pptx?|odp|key)$/i.test(n)) return { cls: 'slide', svg: SVG.slide };
    if (/\.(zip|rar|7z|tar|gz|bz2|xz)$/i.test(n) || m.includes('zip') || m.includes('compressed')) return { cls: 'archive', svg: SVG.archive };
    if (/\.(apk|exe|dmg|msi|deb|ipa|pkg)$/i.test(n)) return { cls: 'app', svg: SVG.app };
    if (/\.(js|ts|jsx|tsx|json|html|css|scss|py|sql|php|go|rs|java|c|cpp|h|sh|yml|yaml|xml)$/i.test(n) || m === 'application/json') return { cls: 'code', svg: SVG.code };
    if (m.startsWith('text/') || /\.(txt|md|log|ini|conf|env)$/i.test(n)) return { cls: 'text', svg: SVG.text };
    return { cls: 'file', svg: SVG.file };
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeHttpUrl(raw, base = AUTH_BASE) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(val)) return val;
    if (val.startsWith('//')) return `https:${val}`;
    if (val.startsWith('/') && !val.startsWith('//')) return `${base}${val}`;
    return '';
  }

  async function apiFetch(path, opts = {}) {
    const token = getAuthToken();
    const headers = new Headers(opts.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      clearLocalAuthOnly();
      resetSessionState();
    }
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function syncInternalUrl(folderId = state.folderId, fileId = state.previewFileId, push = false) {
    const params = new URLSearchParams(location.search);
    if (state.shareMode) {
      params.set('share', state.shareMode.token);
      if (folderId && state.shareMode.rootFolder && folderId !== state.shareMode.rootFolder.id) {
        params.set('folder', folderId);
      } else {
        params.delete('folder');
      }
      if (fileId) params.set('file', fileId);
      else params.delete('file');
    } else {
      params.delete('share');
      if (state.view === 'all' && folderId) params.set('folder', folderId);
      else params.delete('folder');
      if (fileId) params.set('file', fileId);
      else params.delete('file');
    }
    const qs = params.toString();
    const nextUrl = `${location.pathname}${qs ? `?${qs}` : ''}`;
    if (nextUrl !== `${location.pathname}${location.search}`) {
      if (push) history.pushState(null, '', nextUrl);
      else history.replaceState(null, '', nextUrl);
    }
  }

  function buildInternalItemUrl(type, id) {
    const base = `${location.origin}${location.pathname}`;
    if (type === 'folder') return `${base}?folder=${encodeURIComponent(id)}`;
    const fParam = state.folderId ? `folder=${encodeURIComponent(state.folderId)}&` : '';
    return `${base}?${fParam}file=${encodeURIComponent(id)}`;
  }

  /* -------------------- Public 3-Hour Share Mode (Drive View-Only) -------------------- */
  async function loadSharedFolder(folderId = null, silent = false) {
    if (!state.shareMode) return;
    const token = state.shareMode.token;
    const container = $('itemsContainer');
    const prevSig = itemsSignature(state.folders, state.files);
    if (!silent && container) {
      container.className = 'items-list';
      container.innerHTML = `<div class="card" style="padding:20px;text-align:center;color:var(--muted);">Loading shared drive...</div>`;
    }

    try {
      const qs = folderId ? `?folderId=${encodeURIComponent(folderId)}` : '';
      const res = await fetch(`${API_BASE}/api/shares/${encodeURIComponent(token)}${qs}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (silent && res.status >= 500) return;
        $('emptyState').classList.add('hidden');
        if (container) {
          container.className = 'items-list';
          container.innerHTML = `
            <div style="background:var(--surface-solid);border:0.5px solid var(--border);border-radius:22px;padding:36px 24px;text-align:center;max-width:460px;margin:32px auto;box-shadow:var(--shadow-sm);">
              <h2 style="margin:0 0 8px;font-size:18px;">Link Expired or Unavailable</h2>
              <p class="muted" style="margin:0 0 18px;">${escapeHtml(data.error || 'This shared link has expired (3-hour limit) or does not exist.')}</p>
              <a href="/" class="ios-btn-primary">Go to Spac2 File</a>
            </div>
          `;
        }
        return;
      }

      state.shareMode.targetType = data.targetType;
      state.shareMode.expiresAt = data.expiresAt;
      state.shareMode.rootFolder = data.rootFolder || null;
      state.shareMode.currentFolderId = data.currentFolderId || null;

      const nextFolders = data.targetType === 'file' ? [] : (data.folders || []);
      const nextFiles = data.targetType === 'file' ? (data.file ? [data.file] : []) : (data.files || []);
      const nextCrumbs = data.targetType === 'file'
        ? [{ id: '', name: `Shared: ${data.file?.name || 'File'}` }]
        : (data.breadcrumbs || (data.rootFolder ? [{ id: data.rootFolder.id, name: data.rootFolder.name }] : []));

      const expText = data.expiresAt ? `Expires ${new Date(data.expiresAt * 1000).toLocaleTimeString()}` : 'View-only';
      if ($('storageText')) $('storageText').textContent = expText;
      if ($('fileCountText')) $('fileCountText').textContent = 'Shared Drive (View-Only)';

      const nextSig = itemsSignature(nextFolders, nextFiles);
      if (!silent || nextSig !== prevSig) {
        state.folders = nextFolders;
        state.files = nextFiles;
        state.breadcrumbs = nextCrumbs;
        renderBreadcrumbs();
        renderItems();
      }
      if (!silent) syncInternalUrl(state.shareMode.currentFolderId, state.previewFileId, false);
    } catch (err) {
      if (!silent && container) {
        container.className = 'items-list';
        container.innerHTML = `<div style="padding:24px;text-align:center;color:var(--danger);">${escapeHtml(err.message)}</div>`;
      }
    }
  }

  async function saveSharedItemToMyDrive(itemType, itemId, label = 'item') {
    if (!state.shareMode) return;
    if (!getAuthToken()) {
      redirectToLogin();
      return;
    }
    try {
      await apiFetch(`/api/shares/${encodeURIComponent(state.shareMode.token)}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType, itemId }),
      });
      showToast(`Added "${label}" to My Drive`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function initShareView(token) {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (robotsMeta) robotsMeta.setAttribute('content', 'noindex, nofollow');

    state.shareMode = { token, targetType: null, rootFolder: null, currentFolderId: null, expiresAt: 0 };
    $('shareView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    $('authBanner')?.classList.add('hidden');
    $('btnNew')?.classList.add('hidden');
    $('mobileFabNew')?.classList.add('hidden');
    $('btnEmptyTrash')?.classList.add('hidden');

    bindEvents();
    loadProfile().catch(() => {});
    const initSubFolder = new URLSearchParams(location.search).get('folder');
    await loadSharedFolder(initSubFolder || null);
    const initShareFile = new URLSearchParams(location.search).get('file');
    if (initShareFile) {
      const sf = state.files.find((x) => x.id === initShareFile);
      if (sf) previewFile(sf, { pushHistory: false }).catch(() => {});
    }

    window.addEventListener('popstate', () => {
      const p = new URLSearchParams(location.search);
      const popFile = p.get('file');
      if (popFile) {
        const sf = state.files.find((x) => x.id === popFile);
        if (sf) previewFile(sf, { pushHistory: false }).catch(() => {});
        return;
      }
      if (!$('fileViewerPage')?.classList.contains('hidden')) {
        closeFileViewer({ fromPopstate: true });
      }
      loadSharedFolder(p.get('folder') || null, false);
    });

    const silentSyncShared = () => {
      if (!document.hidden && state.shareMode?.targetType === 'folder') {
        loadSharedFolder(state.shareMode.currentFolderId, true);
      }
    };
    window.addEventListener('focus', silentSyncShared);
    document.addEventListener('visibilitychange', silentSyncShared);
    setInterval(silentSyncShared, 15000);
  }

  /* -------------------- Auth & Profile -------------------- */
  async function loadProfile() {
    const token = getAuthToken();
    if (!token) {
      state.user = null;
      state.lastToken = '';
      syncAuthUI();
      return false;
    }

    try {
      state.lastToken = token;
      const data = await apiFetch('/api/me');
      state.user = data.user;
      if (state.user && (!state.user.avatar || !state.user.name)) {
        try {
          const pRes = await fetch(`${AUTH_BASE}/api/profile`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (pRes.ok) {
            const pData = await pRes.json().catch(() => ({}));
            const pu = pData?.user || pData?.data || pData;
            const av =
              pu?.avatar || pu?.avatar_url || pu?.avatarUrl || pu?.picture || pu?.photo_url || pu?.image || pu?.profile_image || pu?.icon || '';
            const safeAv = sanitizeHttpUrl(av);
            if (safeAv) state.user.avatar = safeAv;
            if (!state.user.name && (pu?.name || pu?.display_name || pu?.full_name)) {
              state.user.name = pu.name || pu.display_name || pu.full_name;
            }
            if (!state.user.username && pu?.username) state.user.username = pu.username;
            if (!state.user.email && pu?.email) state.user.email = pu.email;
          }
        } catch {
          // Ignore avatar fallback error
        }
      }
      const usedBytes = Number(data.storage?.usedBytes || 0);
      const trashedBytes = Number(data.storage?.trashedBytes || 0);
      const quotaBytes = Number(data.storage?.quotaBytes || 1073741824);
      const activeFiles = Number(data.storage?.fileCount || 0);
      const trashedFiles = Number(data.storage?.trashedCount || 0);
      if ($('storageText')) $('storageText').textContent = `${formatBytes(usedBytes)} / ${formatBytes(quotaBytes)}`;
      if ($('fileCountText')) {
        $('fileCountText').textContent = trashedFiles > 0
          ? `${activeFiles} files • ${trashedFiles} in Trash (${formatBytes(trashedBytes)})`
          : `${activeFiles} encrypted files`;
      }
      const pct = Math.min(100, (usedBytes / quotaBytes) * 100);
      if ($('storageFill')) $('storageFill').style.width = `${pct.toFixed(1)}%`;

      const unread = Number(data.unreadNotifications || 0);
      const badge = $('notifBadge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.classList.toggle('hidden', unread === 0);
      }

      syncAuthUI();
      return true;
    } catch {
      state.user = null;
      state.lastToken = '';
      syncAuthUI();
      return false;
    }
  }

  function syncAuthUI() {
    const signedIn = Boolean(state.user);
    $('authBanner').classList.toggle('hidden', signedIn || Boolean(state.shareMode));
    $('actLogout').classList.toggle('hidden', !signedIn);

    const avatarLetter = $('userAvatar');
    const avatarImg = $('userAvatarImg');

    if (signedIn) {
      const label = state.user.name || state.user.username || state.user.email || `User #${state.user.user_id}`;
      $('userName').textContent = label;
      $('userEmailLabel').textContent = state.user.email || state.user.username || 'spac2.com/acc';
      avatarLetter.textContent = label.slice(0, 1).toUpperCase();

      const safeAvatar = sanitizeHttpUrl(state.user.avatar);
      if (safeAvatar) {
        let triedSpac2Fallback = false;
        avatarImg.src = safeAvatar;
        avatarImg.classList.remove('hidden');
        avatarLetter.classList.add('hidden');
        avatarImg.onerror = () => {
          if (!triedSpac2Fallback && safeAvatar.startsWith(`${AUTH_BASE}/`)) {
            triedSpac2Fallback = true;
            avatarImg.src = safeAvatar.replace(AUTH_BASE, 'https://spac2.com');
            return;
          }
          avatarImg.classList.add('hidden');
          avatarLetter.classList.remove('hidden');
        };
      } else {
        avatarImg.classList.add('hidden');
        avatarLetter.classList.remove('hidden');
      }
    } else {
      $('userName').textContent = 'Sign in';
      $('userEmailLabel').textContent = 'Tap to sign in';
      avatarLetter.textContent = 'S';
      avatarImg.classList.add('hidden');
      avatarLetter.classList.remove('hidden');
      if (!state.shareMode) {
        $('itemsContainer').innerHTML = '';
        $('emptyState').classList.add('hidden');
      }
    }
  }

  /* -------------------- Encrypted IndexedDB Cache (TTL + Auto-Purge) -------------------- */
  const IDB_NAME = 'spac2_file_vault_cache';
  const IDB_STORE = 'views';
  const IDB_TTL_MS = 15 * 60 * 1000;
  const IDB_MAX_ENTRIES = 60;
  let idbPromise = null;

  function openCacheDb() {
    if (!('indexedDB' in window) || !window.crypto?.subtle) return Promise.resolve(null);
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function deriveCacheAesKey(token, userId) {
    const enc = new TextEncoder();
    const material = enc.encode(`${token}::spac2-idb::${userId}`);
    const digest = await crypto.subtle.digest('SHA-256', material);
    return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }

  async function idbGetDecrypted(cacheKey) {
    const token = getAuthToken();
    if (!token || !state.user?.user_id) return null;
    const db = await openCacheDb();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(cacheKey);
        req.onsuccess = async () => {
          const rec = req.result;
          if (!rec) return resolve(null);
          if (!rec.expiresAt || Date.now() > rec.expiresAt) {
            idbDeleteKey(cacheKey);
            return resolve(null);
          }
          try {
            const key = await deriveCacheAesKey(token, state.user.user_id);
            const plain = await crypto.subtle.decrypt(
              { name: 'AES-GCM', iv: new Uint8Array(rec.iv) },
              key,
              new Uint8Array(rec.cipher)
            );
            resolve(JSON.parse(new TextDecoder().decode(plain)));
          } catch {
            idbDeleteKey(cacheKey);
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function idbPutEncrypted(cacheKey, payloadObj) {
    const token = getAuthToken();
    if (!token || !state.user?.user_id) return;
    const db = await openCacheDb();
    if (!db) return;
    try {
      const key = await deriveCacheAesKey(token, state.user.user_id);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(JSON.stringify(payloadObj));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
      const now = Date.now();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({
        key: cacheKey,
        iv: Array.from(iv),
        cipher: Array.from(new Uint8Array(cipher)),
        updatedAt: now,
        expiresAt: now + IDB_TTL_MS,
      });
    } catch {
      // Ignore cache write errors
    }
  }

  async function idbDeleteKey(cacheKey) {
    const db = await openCacheDb();
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(cacheKey);
    } catch {
      // Ignore
    }
  }

  async function pruneIdbCache() {
    const db = await openCacheDb();
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = req.result || [];
        const now = Date.now();
        const valid = [];
        for (const item of all) {
          if (!item.expiresAt || now > item.expiresAt) {
            store.delete(item.key);
          } else {
            valid.push(item);
          }
        }
        if (valid.length > IDB_MAX_ENTRIES) {
          valid.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
          const excess = valid.length - IDB_MAX_ENTRIES;
          for (let i = 0; i < excess; i++) {
            store.delete(valid[i].key);
          }
        }
      };
    } catch {
      // Ignore
    }
  }

  async function clearIdbCache() {
    const db = await openCacheDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  function resetWorkspaceState() {
    workspaceState.items = [];
    workspaceState.visibleCount = WORKSPACE_PAGE_SIZE;
    workspaceState.appFilter = 'all';
    workspaceState.loading = false;
    workspaceState.loadingMore = false;
    workspaceState.fetchedAt = 0;
    workspaceState.userId = '';
    workspaceState.docOffset = 0;
    workspaceState.docHasMore = false;
    $('workspaceProjectsSection')?.classList.add('hidden');
    $('uploadedSectionHeader')?.classList.add('hidden');
    const wsContainer = $('workspaceProjectsContainer');
    if (wsContainer) wsContainer.innerHTML = '';
  }

  function resetSessionState() {
    state.user = null;
    state.lastToken = '';
    state.view = 'all';
    state.folderId = null;
    state.searchQuery = '';
    state.folders = [];
    state.files = [];
    state.breadcrumbs = [];
    state.uploadingItems = [];
    state.folderUploads.clear();
    state.syncingIds.clear();
    clearThumbCache();
    clearIdbCache();
    resetWorkspaceState();
    syncAuthUI();
  }

  function itemsSignature(folders, files) {
    const fSig = (folders || []).map((f) => `${f.id}:${f.name}:${f.color || ''}:${f.updated_at || ''}`).join('|');
    const iSig = (files || []).map((f) => `${f.id}:${f.name}:${f.is_starred ? 1 : 0}:${f.updated_at || ''}`).join('|');
    return `${fSig}::${iSig}`;
  }

  /* -------------------- Items & Rendering -------------------- */
  async function loadItems(forceNetwork = false) {
    if (!state.user) return;
    const reqView = state.view;
    const reqFolderId = reqView === 'all' ? (state.folderId || null) : null;
    const reqQuery = state.searchQuery || '';
    const cacheKey = `${state.user.user_id}:${reqView}:${reqFolderId || 'root'}:${reqQuery}`;

    let renderedSig = '';
    if (!forceNetwork) {
      const cached = await idbGetDecrypted(cacheKey);
      if (cached && state.user && state.view === reqView && (state.folderId || null) === reqFolderId && state.searchQuery === reqQuery) {
        state.folders = cached.folders || [];
        state.files = cached.files || [];
        state.breadcrumbs = cached.breadcrumbs || [];
        renderedSig = itemsSignature(state.folders, state.files);
        renderBreadcrumbs();
        renderItems();
      }
    }

    if (!renderedSig && !forceNetwork && state.folders.length === 0 && state.files.length === 0) {
      const container = $('itemsContainer');
      $('emptyState')?.classList.add('hidden');
      if (container) {
        container.className = 'items-list';
        container.innerHTML = '<div class="viewer-loading" style="padding:36px 16px;"><div class="viewer-spinner"></div><span>Loading files...</span></div>';
      }
    }

    const params = new URLSearchParams({ view: reqView });
    if (reqFolderId) params.set('folderId', reqFolderId);
    if (reqQuery) params.set('q', reqQuery);

    const data = await apiFetch(`/api/items?${params.toString()}`);
    if (!state.user) return;

    const payload = {
      folders: data.folders || [],
      files: data.files || [],
      breadcrumbs: data.breadcrumbs || [],
    };
    await idbPutEncrypted(cacheKey, payload);
    pruneIdbCache();

    if (state.view === reqView && (state.folderId || null) === reqFolderId && state.searchQuery === reqQuery) {
      const nextSig = itemsSignature(payload.folders, payload.files);
      state.folders = payload.folders;
      state.files = payload.files;
      state.breadcrumbs = payload.breadcrumbs;
      if (forceNetwork || !renderedSig || nextSig !== renderedSig) {
        renderBreadcrumbs();
        renderItems();
      }
    }

    if (shouldShowWorkspaceSection()) {
      loadWorkspaceProjects(forceNetwork).catch(() => {});
    } else {
      renderWorkspaceSection();
    }
  }

  function renderBreadcrumbs() {
    const el = $('breadcrumbs');
    const titleEl = $('topbarTitle');
    if (state.searchQuery) {
      if (titleEl) titleEl.textContent = 'Search';
      el.innerHTML = `<span class="crumb-btn active">Search: "${escapeHtml(state.searchQuery)}"</span>`;
      return;
    }
    if (state.view !== 'all') {
      const titles = { recent: 'Recent', starred: 'Starred', trash: 'Recently Deleted' };
      const t = titles[state.view] || 'Drive';
      if (titleEl) titleEl.textContent = t;
      el.innerHTML = `<span class="crumb-btn active">${t}</span>`;
      return;
    }

    const lastCrumb = state.breadcrumbs[state.breadcrumbs.length - 1];
    if (titleEl) titleEl.textContent = lastCrumb ? lastCrumb.name : 'My Drive';
    if (state.shareMode) {
      let html = '';
      state.breadcrumbs.forEach((c, idx) => {
        const isLast = idx === state.breadcrumbs.length - 1;
        html += `${idx > 0 ? '<span class="crumb-sep">/</span>' : ''}<button type="button" class="crumb-btn ${isLast ? 'active' : ''}" data-folder="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`;
      });
      el.innerHTML = html;
      return;
    }

    let html = `<button type="button" class="crumb-btn ${!state.folderId ? 'active' : ''}" data-folder="">My Drive</button>`;
    state.breadcrumbs.forEach((c, idx) => {
      const isLast = idx === state.breadcrumbs.length - 1;
      html += `<span class="crumb-sep">/</span><button type="button" class="crumb-btn ${isLast ? 'active' : ''}" data-folder="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`;
    });
    el.innerHTML = html;
  }

  function isPreviewableImage(mimeType, fileName) {
    const m = String(mimeType || '').toLowerCase();
    const n = String(fileName || '').toLowerCase();
    if (m === 'image/svg+xml' || n.endsWith('.svg')) return false;
    return m.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|ico|tiff?)$/i.test(n);
  }

  function isPreviewableVideo(mimeType, fileName) {
    const m = String(mimeType || '').toLowerCase();
    const n = String(fileName || '').toLowerCase();
    return m.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(n);
  }

  function isThumbSupported(mimeType, fileName) {
    return isPreviewableImage(mimeType, fileName) || isPreviewableVideo(mimeType, fileName);
  }

  function renderThumbMarkup(thumbUrl, alt, isVideo) {
    return `<img class="item-thumb" src="${thumbUrl}" alt="${escapeHtml(alt || '')}" loading="lazy" />${isVideo ? `<span class="item-thumb-play" aria-hidden="true">${SVG.playMini}</span>` : ''}`;
  }

  const thumbQueue = [];
  let thumbActive = 0;
  const THUMB_CONCURRENCY = 6;
  let thumbObserver = null;

  function pumpThumbQueue() {
    const token = getAuthToken();
    if (!state.shareMode && (!token || !state.user)) {
      thumbQueue.length = 0;
      return;
    }
    while (thumbActive < THUMB_CONCURRENCY && thumbQueue.length > 0) {
      const { id, isVideo } = thumbQueue.shift();
      if (!id || thumbCache.has(id) || thumbInFlight.has(id)) continue;
      thumbInFlight.add(id);
      thumbActive += 1;
      const url = state.shareMode
        ? (state.shareMode.targetType === 'file'
          ? `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download?thumb=1`
          : `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download?fileId=${encodeURIComponent(id)}&thumb=1`)
        : `${API_BASE}/api/files/${encodeURIComponent(id)}/download?thumb=1`;
      const headers = state.shareMode ? {} : { Authorization: `Bearer ${token}` };
      fetch(url, { headers })
        .then((res) => (res.status === 200 ? res.blob() : null))
        .then((blob) => {
          if (!blob || !blob.size) return;
          const bUrl = URL.createObjectURL(blob);
          thumbCache.set(id, bUrl);
          const target = document.querySelector(`[data-thumb-id="${CSS.escape(id)}"]`);
          if (target) {
            target.innerHTML = renderThumbMarkup(bUrl, '', isVideo);
          }
        })
        .catch(() => {})
        .finally(() => {
          thumbInFlight.delete(id);
          thumbActive -= 1;
          pumpThumbQueue();
        });
    }
  }

  function hydrateImageThumbnails() {
    const token = getAuthToken();
    if (!state.shareMode && (!token || !state.user)) return;
    if (thumbObserver) {
      thumbObserver.disconnect();
    }
    const targets = document.querySelectorAll('[data-thumb-id]');
    if (!targets.length) return;

    if (typeof IntersectionObserver === 'function') {
      thumbObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target;
            thumbObserver.unobserve(el);
            const id = el.dataset.thumbId;
            const isVideo = el.dataset.thumbKind === 'video';
            if (!id || thumbCache.has(id) || thumbInFlight.has(id)) continue;
            thumbQueue.push({ id, isVideo });
          }
          pumpThumbQueue();
        },
        { rootMargin: '240px' }
      );
      targets.forEach((el) => {
        const id = el.dataset.thumbId;
        if (id && !thumbCache.has(id) && !thumbInFlight.has(id)) {
          thumbObserver.observe(el);
        }
      });
    } else {
      targets.forEach((el) => {
        const id = el.dataset.thumbId;
        const isVideo = el.dataset.thumbKind === 'video';
        if (id && !thumbCache.has(id) && !thumbInFlight.has(id)) {
          thumbQueue.push({ id, isVideo });
        }
      });
      pumpThumbQueue();
    }
  }

  let renderRafId = 0;
  function scheduleRenderItems() {
    if (renderRafId) return;
    renderRafId = requestAnimationFrame(() => {
      renderRafId = 0;
      renderItems();
    });
  }

  function renderItems() {
    const container = $('itemsContainer');
    container.className = state.viewMode === 'list' ? 'items-list' : 'items-grid';

    const visibleUploads = state.uploadingItems.filter(
      (u) => state.view === 'all' && (u.targetFolderId || null) === (state.folderId || null)
    );
    const hasItems = visibleUploads.length > 0 || state.folders.length > 0 || state.files.length > 0;
    const showWorkspace = shouldShowWorkspaceSection();
    const emptyTrashBtn = $('btnEmptyTrash');
    if (emptyTrashBtn) {
      emptyTrashBtn.classList.toggle('hidden', !(state.view === 'trash' && (state.folders.length > 0 || state.files.length > 0)));
    }
    const hasWorkspaceContent = showWorkspace && (workspaceState.loading || workspaceState.items.length > 0);
    $('uploadedSectionHeader')?.classList.toggle('hidden', !(showWorkspace && hasItems));
    $('emptyState').classList.toggle('hidden', hasItems || hasWorkspaceContent);
    if (!hasItems) {
      container.innerHTML = '';
      renderWorkspaceSection();
      return;
    }

    const uploadingCards = visibleUploads.map((u) => {
      const meta = fileTypeMeta(u.mimeType, u.name);
      const r = 14;
      const circ = 2 * Math.PI * r;
      const pct = Math.max(0, Math.min(100, u.percent || 0));
      const offset = circ - (pct / 100) * circ;
      const thumbHtml = u.thumbUrl
        ? `<img class="item-thumb" src="${u.thumbUrl}" alt="${escapeHtml(u.name)}" />`
        : meta.svg;

      const isQueued = u.status === 'queued';
      const statusLabel = formatUploadStatusLabel(u, pct);

      const rightIndicator = isQueued
        ? `<div class="upload-wait-badge" data-upload-indicator title="Waiting in queue">${SVG.clock}</div>`
        : `<div class="upload-ring-wrap" data-upload-indicator title="${pct}%">
             <svg class="upload-ring-svg" viewBox="0 0 34 34">
               <circle class="upload-ring-track" cx="17" cy="17" r="${r}" />
               <circle class="upload-ring-fill" data-upload-ring cx="17" cy="17" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
             </svg>
             <span class="upload-ring-pct" data-upload-pct>${pct}%</span>
           </div>`;

      return `
        <div class="item-card is-uploading" data-upload-id="${escapeHtml(u.tempId)}">
          <div class="item-card-row">
            <div class="item-top">
              <span class="item-squircle ${meta.cls}">${thumbHtml}</span>
              <div class="item-info">
                <div class="item-name">${escapeHtml(u.name)}</div>
                <div class="item-meta" data-upload-meta>${statusLabel}</div>
              </div>
            </div>
            ${rightIndicator}
          </div>
        </div>
      `;
    });

    const isTouchOnly = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const sortList = (list, isFolder) => {
      const copy = [...list];
      copy.sort((a, b) => {
        if (state.sortBy === 'name_desc') return String(b.name || '').localeCompare(String(a.name || ''));
        if (state.sortBy === 'date_desc') {
          return new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0);
        }
        if (state.sortBy === 'size_desc' && !isFolder) {
          return Number(b.size_bytes || 0) - Number(a.size_bytes || 0);
        }
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
      return copy;
    };

    const folderCards = sortList(state.folders, true).map((f) => {
      const isTrash = state.view === 'trash';
      const canDrag = !isTrash && !isTouchOnly && !state.shareMode;
      const isSyncing = state.syncingIds.has(f.id);
      const isSelected = state.selectedKeys.has(`folder:${f.id}`);
      const folderUpload = !isTrash ? state.folderUploads.get(f.id) : null;
      const colorInfo = resolveFolderColors(f.color);
      const tagBadge = f.color && f.color !== 'orange'
        ? `<span style="width:7px;height:7px;border-radius:50%;background:${colorInfo.bottom};display:inline-block;"></span>`
        : '';

      let rightControl = `
        <button type="button" class="item-menu-btn" data-menu-type="folder" data-menu-id="${escapeHtml(f.id)}" aria-label="More options" title="Options">
          ${SVG.dots}
        </button>`;
      let metaHtml = `${tagBadge} Folder`;
      let progressBarHtml = '';

      if (folderUpload) {
        const pct = Math.max(0, Math.min(100, folderUpload.percent || 0));
        const r = 14;
        const circ = 2 * Math.PI * r;
        const offset = circ - (pct / 100) * circ;
        metaHtml = escapeHtml(formatFolderUploadMeta(folderUpload));
        rightControl = folderUpload.status === 'preparing'
          ? `<div class="upload-wait-badge" data-folder-upload-indicator title="Preparing...">${SVG.clock}</div>`
          : `<div class="upload-ring-wrap" data-folder-upload-indicator title="${pct}%">
               <svg class="upload-ring-svg" viewBox="0 0 34 34">
                 <circle class="upload-ring-track" cx="17" cy="17" r="${r}" />
                 <circle class="upload-ring-fill" data-folder-upload-ring cx="17" cy="17" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
               </svg>
               <span class="upload-ring-pct" data-folder-upload-pct>${pct}%</span>
             </div>`;
        progressBarHtml = `
          <div class="folder-upload-bar-wrap">
            <div class="folder-upload-bar-track">
              <div class="folder-upload-bar-fill ${folderUpload.status === 'preparing' ? 'is-indeterminate' : ''}" data-folder-upload-bar style="width:${pct}%"></div>
            </div>
          </div>`;
      }

      return `
        <div class="item-card ${isSyncing ? 'is-syncing' : ''} ${isSelected ? 'is-selected' : ''} ${folderUpload ? 'is-uploading' : ''}" ${canDrag ? 'draggable="true"' : ''} data-drag-type="folder" data-drag-id="${escapeHtml(f.id)}" data-drag-name="${escapeHtml(f.name)}" ${isTrash || state.shareMode ? '' : `data-drop-folder="${escapeHtml(f.id)}"`} ${folderUpload ? `data-folder-upload-id="${escapeHtml(f.id)}"` : ''}>
          ${isSelected ? '<span class="item-select-check">✓</span>' : ''}
          ${isSyncing ? '<span class="item-sync-badge" title="Syncing..."><span class="item-sync-spinner"></span></span>' : ''}
          <div class="item-card-row">
            <div class="item-top" data-open-folder="${escapeHtml(f.id)}">
              <span class="item-squircle folder">${renderFolderSvg(f.color, f.id)}</span>
              <div class="item-info">
                <div class="item-name">${escapeHtml(f.name)}</div>
                <div class="item-meta" data-folder-upload-meta>${metaHtml}</div>
              </div>
            </div>
            ${rightControl}
          </div>
          ${progressBarHtml}
        </div>
      `;
    });

    const fileCards = sortList(state.files, false).map((f) => {
      const meta = fileTypeMeta(f.mime_type, f.name);
      const isTrash = state.view === 'trash';
      const canDrag = !isTrash && !isTouchOnly && !state.shareMode;
      const isSyncing = state.syncingIds.has(f.id);
      const isSelected = state.selectedKeys.has(`file:${f.id}`);
      const isVideoThumb = isPreviewableVideo(f.mime_type, f.name);
      const canThumb = isThumbSupported(f.mime_type, f.name);
      const cachedThumb = canThumb ? thumbCache.get(f.id) : '';
      const squircleInner = cachedThumb
        ? renderThumbMarkup(cachedThumb, f.name, isVideoThumb)
        : meta.svg;
      const thumbAttr = canThumb && !cachedThumb
        ? `data-thumb-id="${escapeHtml(f.id)}" data-thumb-kind="${isVideoThumb ? 'video' : 'image'}"`
        : '';
      return `
        <div class="item-card ${isSyncing ? 'is-syncing' : ''} ${isSelected ? 'is-selected' : ''}" ${canDrag ? 'draggable="true"' : ''} data-drag-type="file" data-drag-id="${escapeHtml(f.id)}" data-drag-name="${escapeHtml(f.name)}">
          ${isSelected ? '<span class="item-select-check">✓</span>' : ''}
          ${isSyncing ? '<span class="item-sync-badge" title="Syncing..."><span class="item-sync-spinner"></span></span>' : ''}
          <div class="item-card-row">
            <div class="item-top" data-preview-file="${escapeHtml(f.id)}">
              <span class="item-squircle ${meta.cls}" ${thumbAttr}>${squircleInner}</span>
              <div class="item-info">
                <div class="item-name">${escapeHtml(f.name)}</div>
                <div class="item-meta">
                  ${formatBytes(f.size_bytes)} ${SVG.lock}
                  ${f.is_starred ? `<span class="item-star-dot" title="Starred">${SVG.starFill}</span>` : ''}
                </div>
              </div>
            </div>
            <button type="button" class="item-menu-btn" data-menu-type="file" data-menu-id="${escapeHtml(f.id)}" aria-label="More options" title="Options">
              ${SVG.dots}
            </button>
          </div>
        </div>
      `;
    });

    container.innerHTML = [...uploadingCards, ...folderCards, ...fileCards].join('');
    hydrateImageThumbnails();
    updateSelectionBar();
    renderWorkspaceSection();
  }

  /* -------------------- Spac2 Workspace Projects (Lazy + Infinite Scroll) -------------------- */
  function shouldShowWorkspaceSection() {
    if (!state.user || state.shareMode) return false;
    if (state.view === 'trash' || state.view === 'starred') return false;
    if (state.view === 'all' && state.folderId) return false;
    return true;
  }

  function getWorkspaceSyncHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const u = state.user;
    if (u) {
      const uid = u.user_id || u.id || u.sub;
      if (uid) headers['X-User-Id'] = String(uid);
      if (u.email) headers['X-User-Email'] = String(u.email);
      if (u.username || u.name) headers['X-User-Name'] = String(u.username || u.name);
    }
    return headers;
  }

  function parseTimestampMs(raw) {
    if (!raw) return 0;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw < 1e12 ? raw * 1000 : raw;
    }
    const asNum = Number(raw);
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum < 1e12 ? asNum * 1000 : asNum;
    }
    const parsed = Date.parse(String(raw));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatRelativeTime(ms) {
    if (!ms) return 'Recent';
    const diff = Date.now() - ms;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function normalizeWorkspaceItem(appType, raw) {
    if (!raw || !raw.id) return null;
    if (raw.is_deleted || raw.deleted || raw.inTrash || raw.in_trash) return null;
    const meta = WORKSPACE_APP_META[appType];
    if (!meta) return null;
    const id = String(raw.id);
    const defaultTitle = `Untitled ${meta.badge}`;
    const title = String(raw.title || raw.name || defaultTitle).trim() || defaultTitle;
    const updatedAt = parseTimestampMs(
      raw.updated || raw.updatedAt || raw.updated_at || raw.lastEdited || raw.created_at || raw.createdAt
    );
    return {
      key: `${appType}:${id}`,
      id,
      appType,
      appName: meta.name,
      badge: meta.badge,
      icon: meta.icon,
      title,
      updatedAt,
      url: meta.url(id),
    };
  }

  function mergeWorkspaceItems(existing, incoming) {
    const map = new Map();
    for (const item of existing) map.set(item.key, item);
    for (const item of incoming) {
      if (!item) continue;
      const prev = map.get(item.key);
      if (!prev || item.updatedAt >= prev.updatedAt) map.set(item.key, item);
    }
    return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function fetchWorkspaceAppProjects(appType, extraQuery = '') {
    const headers = getWorkspaceSyncHeaders();
    if (!headers['Authorization']) return { items: [], hasMore: false, nextOffset: 0 };
    const qs = `since_rev=0&check_session=1${extraQuery ? '&' + extraQuery : ''}`;
    const res = await fetch(`${SYNC_BASE}/api/sync/${appType}?${qs}`, { method: 'GET', headers });
    if (!res.ok) return { items: [], hasMore: false, nextOffset: 0 };
    const data = await res.json();
    if (data?.status !== 'success') return { items: [], hasMore: false, nextOffset: 0 };
    const rawList = Array.isArray(data.items)
      ? data.items
      : (Array.isArray(data.projects) ? data.projects : []);
    const items = [];
    for (const row of rawList) {
      const normalized = normalizeWorkspaceItem(appType, row);
      if (normalized) items.push(normalized);
    }
    return {
      items,
      hasMore: Boolean(data.has_more),
      nextOffset: Number(data.next_offset || rawList.length || 0),
    };
  }

  async function loadWorkspaceProjects(force = false) {
    if (!state.user || !getAuthToken()) return;
    const uid = String(state.user.user_id || state.user.id || '');
    const now = Date.now();
    if (
      !force &&
      workspaceState.userId === uid &&
      workspaceState.items.length > 0 &&
      now - workspaceState.fetchedAt < WORKSPACE_CACHE_TTL_MS
    ) {
      renderWorkspaceSection();
      return;
    }
    if (workspaceState.loading) return;

    workspaceState.loading = true;
    workspaceState.userId = uid;
    if (force) workspaceState.visibleCount = WORKSPACE_PAGE_SIZE;
    renderWorkspaceSection();

    try {
      const [docRes, tableRes, noteRes, mindmapRes, taskRes] = await Promise.allSettled([
        fetchWorkspaceAppProjects('doc', `limit=${WORKSPACE_PAGE_SIZE}&offset=0`),
        fetchWorkspaceAppProjects('table'),
        fetchWorkspaceAppProjects('note'),
        fetchWorkspaceAppProjects('mindmap'),
        fetchWorkspaceAppProjects('task'),
      ]);

      if (!state.user || String(state.user.user_id || state.user.id || '') !== uid) return;

      const collected = [];
      if (docRes.status === 'fulfilled') {
        collected.push(...docRes.value.items);
        workspaceState.docHasMore = docRes.value.hasMore;
        workspaceState.docOffset = docRes.value.nextOffset;
      }
      for (const r of [tableRes, noteRes, mindmapRes, taskRes]) {
        if (r.status === 'fulfilled') collected.push(...r.value.items);
      }

      workspaceState.items = mergeWorkspaceItems([], collected);
      workspaceState.fetchedAt = Date.now();
    } finally {
      workspaceState.loading = false;
      renderWorkspaceSection();
    }
  }

  async function loadMoreWorkspaceProjects() {
    if (workspaceState.loading || workspaceState.loadingMore || !state.user) return;
    const filtered = getFilteredWorkspaceItems();
    if (workspaceState.visibleCount < filtered.length) {
      workspaceState.visibleCount += WORKSPACE_PAGE_SIZE;
      renderWorkspaceSection();
      return;
    }

    const canFetchMoreDocs =
      workspaceState.docHasMore &&
      (workspaceState.appFilter === 'all' || workspaceState.appFilter === 'doc') &&
      !state.searchQuery;
    if (!canFetchMoreDocs) return;

    workspaceState.loadingMore = true;
    renderWorkspaceSection();
    try {
      const res = await fetchWorkspaceAppProjects(
        'doc',
        `limit=${WORKSPACE_PAGE_SIZE}&offset=${workspaceState.docOffset}`
      );
      workspaceState.docHasMore = res.hasMore;
      workspaceState.docOffset = res.nextOffset;
      if (res.items.length > 0) {
        workspaceState.items = mergeWorkspaceItems(workspaceState.items, res.items);
      }
      workspaceState.visibleCount += WORKSPACE_PAGE_SIZE;
    } finally {
      workspaceState.loadingMore = false;
      renderWorkspaceSection();
    }
  }

  function getFilteredWorkspaceItems() {
    const q = (state.searchQuery || '').trim().toLowerCase();
    const filter = workspaceState.appFilter;
    return workspaceState.items.filter((item) => {
      if (filter !== 'all' && item.appType !== filter) return false;
      if (q) {
        const hay = `${item.title} ${item.appName} ${item.badge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderWorkspaceSection() {
    const section = $('workspaceProjectsSection');
    const container = $('workspaceProjectsContainer');
    const emptyEl = $('workspaceEmptyState');
    const sentinel = $('workspaceLoadMoreSentinel');
    if (!section || !container) return;

    if (!shouldShowWorkspaceSection()) {
      section.classList.add('hidden');
      $('uploadedSectionHeader')?.classList.add('hidden');
      return;
    }

    const filtered = getFilteredWorkspaceItems();
    const hasUploaded = state.folders.length > 0 || state.files.length > 0 || state.uploadingItems.length > 0;
    $('uploadedSectionHeader')?.classList.toggle('hidden', !hasUploaded);
    $('emptyState')?.classList.toggle('hidden', hasUploaded || workspaceState.loading || workspaceState.items.length > 0);

    if (!workspaceState.loading && workspaceState.items.length === 0) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    container.className = state.viewMode === 'list' ? 'items-list' : 'items-grid';

    if (workspaceState.loading && workspaceState.items.length === 0) {
      emptyEl?.classList.add('hidden');
      sentinel?.classList.add('hidden');
      container.innerHTML =
        '<div class="viewer-loading" style="padding:20px 16px;grid-column:1/-1;"><div class="viewer-spinner"></div><span>Loading Spac2 Workspace projects...</span></div>';
      return;
    }

    const visibleItems = filtered.slice(0, workspaceState.visibleCount);
    if (visibleItems.length === 0) {
      container.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      sentinel?.classList.add('hidden');
      return;
    }

    emptyEl?.classList.add('hidden');
    container.innerHTML = visibleItems
      .map(
        (item) => `
      <div class="item-card workspace-card" data-ws-url="${escapeHtml(item.url)}" role="link" tabindex="0" title="Open in ${escapeHtml(item.appName)}">
        <div class="item-card-row">
          <div class="item-top">
            <span class="item-squircle workspace-app">
              <img class="workspace-app-icon" src="${escapeHtml(item.icon)}" alt="${escapeHtml(item.appName)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/apple-touch-icon.png';" />
            </span>
            <div class="item-info">
              <div class="item-name">${escapeHtml(item.title)}</div>
              <div class="item-meta">
                <span class="workspace-app-badge ${escapeHtml(item.appType)}">${escapeHtml(item.badge)}</span>
                <span>${escapeHtml(formatRelativeTime(item.updatedAt))}</span>
              </div>
            </div>
          </div>
          <span class="workspace-open-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </span>
        </div>
      </div>`
      )
      .join('');

    const hasMoreLocal = workspaceState.visibleCount < filtered.length;
    const hasMoreRemote =
      workspaceState.docHasMore &&
      (workspaceState.appFilter === 'all' || workspaceState.appFilter === 'doc') &&
      !state.searchQuery;
    sentinel?.classList.toggle('hidden', !(workspaceState.loadingMore || hasMoreLocal || hasMoreRemote));
  }

  function updateSelectionBar() {
    const bar = $('selectionBar');
    if (!bar) return;
    const count = state.selectedKeys.size;
    if (!state.selectMode && count === 0) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    $('selectionCount').textContent = `${count} selected`;

    const actionsEl = $('selectionActions');
    let html = `<button type="button" class="sel-btn" data-sel-act="select-all">All</button>`;
    if (state.shareMode) {
      if (count > 0) html += `<button type="button" class="sel-btn primary" data-sel-act="save-selected">Add to My Drive</button>`;
    } else if (state.view === 'trash') {
      if (count > 0) {
        html += `<button type="button" class="sel-btn primary" data-sel-act="restore-selected">Restore</button>`;
        html += `<button type="button" class="sel-btn danger" data-sel-act="purge-selected">Delete</button>`;
      }
    } else if (count > 0) {
      html += `<button type="button" class="sel-btn danger" data-sel-act="trash-selected">Trash</button>`;
    }
    actionsEl.innerHTML = html;
  }

  function clearSelection() {
    state.selectMode = false;
    state.selectedKeys.clear();
    state.focusedKey = null;
    state.anchorKey = null;
    document.querySelectorAll('.item-card.is-selected, .item-card.is-kb-focused').forEach((el) => {
      el.classList.remove('is-selected', 'is-kb-focused');
      el.querySelector('.item-select-check')?.remove();
    });
    updateSelectionBar();
  }

  /* -------------------- Actions -------------------- */
  function updateUploadingCardDom(item) {
    const card = document.querySelector(`[data-upload-id="${CSS.escape(item.tempId)}"]`);
    if (!card) return;
    const pct = Math.max(0, Math.min(100, item.percent || 0));
    const r = 14;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;

    const ring = card.querySelector('[data-upload-ring]');
    if (!ring && item.status === 'uploading') {
      const ind = card.querySelector('[data-upload-indicator]');
      if (ind) {
        ind.outerHTML = `
          <div class="upload-ring-wrap" data-upload-indicator title="${pct}%">
            <svg class="upload-ring-svg" viewBox="0 0 34 34">
              <circle class="upload-ring-track" cx="17" cy="17" r="${r}" />
              <circle class="upload-ring-fill" data-upload-ring cx="17" cy="17" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
            </svg>
            <span class="upload-ring-pct" data-upload-pct>${pct}%</span>
          </div>`;
      }
    }
    const ringEl = card.querySelector('[data-upload-ring]');
    const pctEl = card.querySelector('[data-upload-pct]');
    const metaEl = card.querySelector('[data-upload-meta]');
    if (ringEl) ringEl.style.strokeDashoffset = offset.toFixed(2);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (metaEl) {
      metaEl.textContent = formatUploadStatusLabel(item, pct);
    }
  }

  function computeFolderUploadLoadedBytes(fu) {
    let activeLoaded = 0;
    for (const v of fu.activeBytesMap.values()) activeLoaded += v;
    return Math.min(fu.totalBytes, fu.completedBytes + activeLoaded);
  }

  function formatFolderUploadMeta(fu) {
    if (fu.status === 'preparing') return 'Preparing folder...';
    const loaded = computeFolderUploadLoadedBytes(fu);
    return `${fu.completedFiles}/${fu.totalFiles} files • ${formatBytes(loaded)} / ${formatBytes(fu.totalBytes)}`;
  }

  function updateFolderUploadDom(fu) {
    if (!fu) return;
    const card = document.querySelector(`[data-folder-upload-id="${CSS.escape(fu.folderId)}"]`);
    if (!card) return;
    const pct = Math.max(0, Math.min(100, fu.percent || 0));
    const r = 14;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;

    const ring = card.querySelector('[data-folder-upload-ring]');
    if (!ring && fu.status === 'uploading') {
      const ind = card.querySelector('[data-folder-upload-indicator]');
      if (ind) {
        ind.outerHTML = `
          <div class="upload-ring-wrap" data-folder-upload-indicator title="${pct}%">
            <svg class="upload-ring-svg" viewBox="0 0 34 34">
              <circle class="upload-ring-track" cx="17" cy="17" r="${r}" />
              <circle class="upload-ring-fill" data-folder-upload-ring cx="17" cy="17" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
            </svg>
            <span class="upload-ring-pct" data-folder-upload-pct>${pct}%</span>
          </div>`;
      }
    }

    const ringEl = card.querySelector('[data-folder-upload-ring]');
    const pctEl = card.querySelector('[data-folder-upload-pct]');
    const metaEl = card.querySelector('[data-folder-upload-meta]');
    const barEl = card.querySelector('[data-folder-upload-bar]');
    if (ringEl) ringEl.style.strokeDashoffset = offset.toFixed(2);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (metaEl) metaEl.textContent = formatFolderUploadMeta(fu);
    if (barEl) {
      if (fu.status === 'uploading') barEl.classList.remove('is-indeterminate');
      barEl.style.width = `${pct}%`;
    }
  }

  async function generateVideoThumbnailBlob(file) {
    const maxDim = 160;
    const url = URL.createObjectURL(file);
    try {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.src = url;

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), 6000);
        const cleanup = () => clearTimeout(timer);
        video.onloadedmetadata = () => {
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
          const targetTime = dur > 0.4 ? Math.min(1, dur * 0.15) : 0;
          if (targetTime > 0) {
            video.onseeked = () => { cleanup(); resolve(); };
            try { video.currentTime = targetTime; } catch { cleanup(); resolve(); }
          } else {
            video.onloadeddata = () => { cleanup(); resolve(); };
          }
        };
        video.onerror = () => { cleanup(); reject(new Error('video error')); };
      });

      const vw = video.videoWidth || maxDim;
      const vh = video.videoHeight || maxDim;
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vw * scale));
      canvas.height = Math.max(1, Math.round(vh * scale));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/webp', 0.72));
    } catch {
      return null;
    } finally {
      try { URL.revokeObjectURL(url); } catch {}
    }
  }

  async function generateClientThumbnailBlob(file) {
    if (isPreviewableVideo(file.type, file.name)) {
      return generateVideoThumbnailBlob(file);
    }
    if (!isPreviewableImage(file.type, file.name)) return null;
    try {
      const maxDim = 160;
      const canvas = document.createElement('canvas');
      if (typeof createImageBitmap === 'function') {
        const bmp = await createImageBitmap(file, { resizeWidth: maxDim, resizeQuality: 'medium' });
        const scale = Math.min(1, maxDim / Math.max(bmp.width || 1, bmp.height || 1));
        canvas.width = Math.max(1, Math.round(bmp.width * scale));
        canvas.height = Math.max(1, Math.round(bmp.height * scale));
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        bmp.close?.();
      } else {
        const url = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = url;
        });
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        canvas.width = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
      }
      return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/webp', 0.72));
    } catch {
      return null;
    }
  }

  function bytesToB64Url(bytes) {
    let bin = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i += 0x8000) {
      bin += String.fromCharCode(...arr.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function bytesToHex(buf) {
    const arr = new Uint8Array(buf);
    let out = '';
    for (let i = 0; i < arr.length; i += 1) {
      out += arr[i].toString(16).padStart(2, '0');
    }
    return out;
  }

  async function encryptFileClientSide(file, userId, fileId) {
    const plainBuffer = await file.arrayBuffer();
    const rawDek = crypto.getRandomValues(new Uint8Array(32));
    const fileIv = crypto.getRandomValues(new Uint8Array(12));
    const aad = new TextEncoder().encode(`${userId}:${fileId}`);
    const dekKey = await crypto.subtle.importKey(
      'raw',
      rawDek,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    const [ciphertext, digest] = await Promise.all([
      crypto.subtle.encrypt({ name: 'AES-GCM', iv: fileIv, additionalData: aad }, dekKey, plainBuffer),
      crypto.subtle.digest('SHA-256', plainBuffer),
    ]);
    return {
      cipherBlob: new Blob([ciphertext], { type: 'application/octet-stream' }),
      encryptedSizeBytes: ciphertext.byteLength,
      rawDekB64: bytesToB64Url(rawDek),
      fileIv: bytesToB64Url(fileIv),
      sha256Plain: bytesToHex(digest),
    };
  }

  function putBlobToPresignedUrl(url, blob, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => {
        const total = e.lengthComputable && e.total > 0 ? e.total : blob.size;
        const loaded = Math.min(e.loaded, total);
        if (onProgress) onProgress(loaded, total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`Direct R2 PUT failed (HTTP ${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Direct R2 network/CORS error'));
      xhr.send(blob);
    });
  }

  function uploadFileProxyXhr(file, targetFolderId, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/files/upload`);
      const token = getAuthToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'file'));
      xhr.setRequestHeader('X-File-Mime', file.type || 'application/octet-stream');
      if (targetFolderId) xhr.setRequestHeader('X-Folder-Id', String(targetFolderId));

      xhr.upload.onprogress = (e) => {
        const total = e.lengthComputable && e.total > 0 ? e.total : file.size;
        const loaded = Math.min(e.loaded, total);
        if (onProgress) onProgress(loaded, total);
      };

      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status === 401) {
          clearLocalAuthOnly();
          resetSessionState();
        }
        if (xhr.status >= 200 && xhr.status < 300 && data.ok !== false) {
          resolve(data);
        } else {
          reject(new Error(data.error || `HTTP ${xhr.status}`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error while uploading'));
      xhr.send(file);
    });
  }

  let directR2DisabledForSession = false;

  async function uploadFileWithXhr(file, targetFolderId, onProgress) {
    if (!directR2DisabledForSession && window.crypto?.subtle && file.size > 0) {
      try {
        const presign = await apiFetch('/api/files/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sizeBytes: file.size }),
        });
        if (presign?.mode === 'direct' && presign.uploadUrl) {
          const encData = await encryptFileClientSide(file, presign.userId, presign.fileId);
          await putBlobToPresignedUrl(presign.uploadUrl, encData.cipherBlob, onProgress);
          return await apiFetch('/api/files/commit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileId: presign.fileId,
              r2Key: presign.r2Key,
              name: file.name || 'file',
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              encryptedSizeBytes: encData.encryptedSizeBytes,
              folderId: targetFolderId || null,
              rawDekB64: encData.rawDekB64,
              fileIv: encData.fileIv,
              sha256Plain: encData.sha256Plain,
            }),
          });
        }
        directR2DisabledForSession = true;
      } catch (err) {
        if (err && /quota|exceeds|401|unauthorized/i.test(String(err.message || ''))) {
          throw err;
        }
        directR2DisabledForSession = true;
      }
    }
    return uploadFileProxyXhr(file, targetFolderId, onProgress);
  }

  async function runWithConcurrency(items, limit, worker) {
    const queue = Array.from(items);
    const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length) {
        const next = queue.shift();
        await worker(next);
      }
    });
    await Promise.all(workers);
  }

  const bgUploadQueue = [];
  let bgActiveWorkers = 0;
  let bgPendingBatchCount = 0;
  const BG_UPLOAD_CONCURRENCY = 6;

  function createQueuedUploadItem(file, targetFolderId = null, folderUploadId = null) {
    const tempId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const thumbUrl = isPreviewableImage(file.type, file.name) ? URL.createObjectURL(file) : '';
    return {
      tempId,
      targetFolderId: targetFolderId || null,
      folderUploadId: folderUploadId || null,
      name: file.name,
      mimeType: file.type,
      loadedBytes: 0,
      totalBytes: file.size || 0,
      rawSize: file.size || 0,
      percent: 0,
      status: 'queued',
      thumbUrl,
    };
  }

  function updateFolderUploadProgress(uploadItem, loaded, total) {
    if (!uploadItem.folderUploadId) return;
    const fu = state.folderUploads.get(uploadItem.folderUploadId);
    if (!fu) return;
    const ratio = total > 0 ? Math.min(1, loaded / total) : 1;
    fu.activeBytesMap.set(uploadItem.tempId, Math.round(ratio * uploadItem.rawSize));
    const loadedBytes = computeFolderUploadLoadedBytes(fu);
    fu.percent = fu.totalBytes > 0
      ? Math.min(100, Math.round((loadedBytes / fu.totalBytes) * 100))
      : (fu.totalFiles > 0 ? Math.round((fu.completedFiles / fu.totalFiles) * 100) : 0);
    updateFolderUploadDom(fu);
  }

  function finishFolderUploadItem(uploadItem) {
    if (!uploadItem.folderUploadId) return;
    const fu = state.folderUploads.get(uploadItem.folderUploadId);
    if (!fu) return;
    fu.activeBytesMap.delete(uploadItem.tempId);
    fu.completedBytes += uploadItem.rawSize;
    fu.completedFiles += 1;
    if (fu.completedFiles >= fu.totalFiles) {
      state.folderUploads.delete(uploadItem.folderUploadId);
      return;
    }
    const loadedBytes = computeFolderUploadLoadedBytes(fu);
    fu.percent = fu.totalBytes > 0
      ? Math.min(100, Math.round((loadedBytes / fu.totalBytes) * 100))
      : Math.round((fu.completedFiles / fu.totalFiles) * 100);
    updateFolderUploadDom(fu);
  }

  async function processQueuedUpload(file, targetFolderId, uploadItem) {
    uploadItem.status = 'uploading';
    updateUploadingCardDom(uploadItem);

    try {
      const res = await uploadFileWithXhr(file, targetFolderId, (loaded, total) => {
        uploadItem.loadedBytes = loaded;
        uploadItem.totalBytes = total;
        uploadItem.percent = total > 0 ? Math.round((loaded / total) * 100) : 100;
        updateUploadingCardDom(uploadItem);
        updateFolderUploadProgress(uploadItem, loaded, total);
      });
      if (res?.file?.id && isThumbSupported(file.type, file.name)) {
        const isVid = isPreviewableVideo(file.type, file.name);
        if (uploadItem.thumbUrl) thumbCache.set(res.file.id, uploadItem.thumbUrl);
        generateClientThumbnailBlob(file)
          .then((thumbBlob) => {
            if (!thumbBlob) return;
            if (!uploadItem.thumbUrl) {
              const tUrl = URL.createObjectURL(thumbBlob);
              thumbCache.set(res.file.id, tUrl);
              const target = document.querySelector(`[data-thumb-id="${CSS.escape(res.file.id)}"]`);
              if (target) target.innerHTML = renderThumbMarkup(tUrl, file.name, isVid);
            }
            const fd = new FormData();
            fd.append('thumb', thumbBlob, 'thumb.webp');
            return apiFetch(`/api/files/${encodeURIComponent(res.file.id)}/thumb`, { method: 'POST', body: fd });
          })
          .catch(() => {});
      } else if (uploadItem.thumbUrl) {
        try { URL.revokeObjectURL(uploadItem.thumbUrl); } catch {}
      }
      if (res?.file && state.view === 'all' && (res.file.folder_id || null) === (state.folderId || null)) {
        state.files.unshift(res.file);
      }
      if (res?.file && bgUploadQueue.length === 0) {
        loadProfile().catch(() => {});
      }
      return res;
    } catch (err) {
      if (uploadItem.thumbUrl) {
        try { URL.revokeObjectURL(uploadItem.thumbUrl); } catch {}
      }
      showToast(err.message);
    } finally {
      finishFolderUploadItem(uploadItem);
      state.uploadingItems = state.uploadingItems.filter((x) => x.tempId !== uploadItem.tempId);
      scheduleRenderItems();
    }
  }

  function pumpBackgroundUploadQueue() {
    while (bgActiveWorkers < BG_UPLOAD_CONCURRENCY && bgUploadQueue.length > 0) {
      const job = bgUploadQueue.shift();
      bgActiveWorkers += 1;
      processQueuedUpload(job.file, job.targetFolderId, job.uploadItem)
        .finally(() => {
          bgActiveWorkers -= 1;
          bgPendingBatchCount = Math.max(0, bgPendingBatchCount - 1);
          if (bgUploadQueue.length > 0) {
            pumpBackgroundUploadQueue();
          } else if (bgActiveWorkers === 0 && bgPendingBatchCount === 0) {
            loadProfile().catch(() => {});
          }
        });
    }
  }

  function enqueueBackgroundUploads(entries) {
    if (!entries.length) return;
    const batch = entries.map((e) => ({
      file: e.file,
      targetFolderId: e.targetFolderId || null,
      uploadItem: createQueuedUploadItem(e.file, e.targetFolderId || null, e.folderUploadId || null),
    }));
    state.uploadingItems.unshift(...batch.map((b) => b.uploadItem));
    bgPendingBatchCount += batch.length;
    bgUploadQueue.push(...batch);
    renderItems();
    pumpBackgroundUploadQueue();
  }

  async function uploadFolderFileList(fileList, baseParentId = (state.view === 'all' ? state.folderId : null)) {
    if (!state.user) {
      redirectToLogin();
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const folderMap = new Map();
    const ensureFolderPath = (parts) => {
      let chain = Promise.resolve(baseParentId || null);
      let acc = '';
      for (const part of parts) {
        const curAcc = acc ? `${acc}/${part}` : part;
        acc = curAcc;
        chain = chain.then((parentId) => {
          if (folderMap.has(curAcc)) return folderMap.get(curAcc);
          const p = apiFetch('/api/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: part, parentId }),
          }).then((res) => {
            const folder = res?.folder;
            if (folder && !acc.includes('/') && state.view === 'all' && (baseParentId || null) === (state.folderId || null)) {
              if (!state.folders.some((f) => f.id === folder.id)) state.folders.push(folder);
            }
            return folder?.id || null;
          });
          folderMap.set(curAcc, p);
          return p;
        });
      }
      return chain;
    };

    const tasks = await Promise.all(
      files.map(async (file) => {
        const rel = file.webkitRelativePath || file.name;
        const segments = rel.split('/').filter(Boolean);
        const dirParts = segments.slice(0, -1);
        const targetFolderId = dirParts.length ? await ensureFolderPath(dirParts) : (baseParentId || null);
        const rootFolderId = dirParts.length ? await folderMap.get(dirParts[0]) : null;
        return { file, targetFolderId, folderUploadId: rootFolderId || null, rootName: dirParts[0] || '' };
      })
    );

    const byRoot = new Map();
    for (const t of tasks) {
      if (!t.folderUploadId) continue;
      let fu = byRoot.get(t.folderUploadId);
      if (!fu) {
        fu = {
          folderId: t.folderUploadId,
          name: t.rootName,
          totalFiles: 0,
          completedFiles: 0,
          totalBytes: 0,
          completedBytes: 0,
          activeBytesMap: new Map(),
          percent: 0,
          status: 'uploading',
        };
        byRoot.set(t.folderUploadId, fu);
        state.folderUploads.set(t.folderUploadId, fu);
      }
      fu.totalFiles += 1;
      fu.totalBytes += t.file.size || 0;
    }

    enqueueBackgroundUploads(tasks);
    loadItems(true).catch(() => {});
  }

  async function uploadFiles(fileList, targetFolderId = (state.view === 'all' ? state.folderId : null)) {
    if (!state.user) {
      redirectToLogin();
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;

    enqueueBackgroundUploads(files.map((file) => ({ file, targetFolderId })));
  }

  function readAllDirectoryEntries(dirReader) {
    return new Promise((resolve, reject) => {
      const entries = [];
      const readBatch = () => {
        dirReader.readEntries((batch) => {
          if (!batch.length) resolve(entries);
          else {
            entries.push(...batch);
            readBatch();
          }
        }, reject);
      };
      readBatch();
    });
  }

  function fileFromEntry(fileEntry) {
    return new Promise((resolve, reject) => fileEntry.file(resolve, reject));
  }

  async function collectEntryUploadTasks(entry, parentFolderId, tasks, folderUploadId = null) {
    if (entry.isFile) {
      const file = await fileFromEntry(entry);
      tasks.push({ file, targetFolderId: parentFolderId || null, folderUploadId: folderUploadId || null });
      return;
    }
    if (entry.isDirectory) {
      const res = await apiFetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: entry.name, parentId: parentFolderId || null }),
      });
      const createdId = res?.folder?.id || null;
      const children = await readAllDirectoryEntries(entry.createReader());
      await Promise.all(children.map((child) => collectEntryUploadTasks(child, createdId, tasks, folderUploadId || createdId)));
    }
  }

  async function uploadDroppedDataTransfer(dataTransfer, targetFolderId = (state.view === 'all' ? state.folderId : null)) {
    if (!state.user) {
      redirectToLogin();
      return;
    }
    const items = dataTransfer?.items ? Array.from(dataTransfer.items) : [];
    const entries = items
      .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
      .filter(Boolean);

    if (!entries.length) {
      if (dataTransfer?.files?.length) {
        await uploadFiles(dataTransfer.files, targetFolderId);
      }
      return;
    }

    const looseTasks = [];
    const folderBatches = [];

    await Promise.all(
      entries.map(async (entry) => {
        if (entry.isFile) {
          await collectEntryUploadTasks(entry, targetFolderId, looseTasks, null);
          return;
        }
        if (entry.isDirectory) {
          const res = await apiFetch('/api/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: entry.name, parentId: targetFolderId || null }),
          });
          const createdFolder = res?.folder;
          const rootFolderId = createdFolder?.id || null;
          let fu = null;
          if (rootFolderId) {
            if (state.view === 'all' && (targetFolderId || null) === (state.folderId || null)) {
              if (!state.folders.some((f) => f.id === rootFolderId)) {
                state.folders.push(createdFolder);
              }
            }
            fu = {
              folderId: rootFolderId,
              name: entry.name,
              totalFiles: 0,
              completedFiles: 0,
              totalBytes: 0,
              completedBytes: 0,
              activeBytesMap: new Map(),
              percent: 0,
              status: 'preparing',
            };
            state.folderUploads.set(rootFolderId, fu);
            renderItems();
          }

          const dirTasks = [];
          const children = await readAllDirectoryEntries(entry.createReader());
          await Promise.all(children.map((child) => collectEntryUploadTasks(child, rootFolderId, dirTasks, rootFolderId)));

          if (fu) {
            if (!dirTasks.length) {
              state.folderUploads.delete(rootFolderId);
              renderItems();
            } else {
              fu.totalFiles = dirTasks.length;
              fu.totalBytes = dirTasks.reduce((sum, t) => sum + (t.file.size || 0), 0);
              fu.status = 'uploading';
              updateFolderUploadDom(fu);
              folderBatches.push(...dirTasks);
            }
          } else {
            folderBatches.push(...dirTasks);
          }
        }
      })
    );

    const allTasks = [...looseTasks, ...folderBatches];
    if (allTasks.length) {
      enqueueBackgroundUploads(allTasks);
      loadItems(true).catch(() => {});
    } else if (entries.some((e) => e.isDirectory)) {
      loadItems(true).catch(() => {});
    }
  }

  function setItemSyncing(id, isSyncing) {
    if (!id) return;
    if (isSyncing) state.syncingIds.add(id);
    else state.syncingIds.delete(id);
    renderItems();
  }

  async function runWithCardSpinner(id, taskFn) {
    setItemSyncing(id, true);
    try {
      return await taskFn();
    } finally {
      setItemSyncing(id, false);
    }
  }

  async function moveItem(type, id, targetFolderId, targetLabel = 'folder') {
    if (!id || !type) return;
    if (type === 'folder' && id === targetFolderId) return;
    if (type === 'folder') state.folders = state.folders.filter((x) => x.id !== id);
    else state.files = state.files.filter((x) => x.id !== id);
    scheduleRenderItems();
    showToast(`Moved to ${targetLabel}`);

    try {
      if (type === 'folder') {
        await apiFetch(`/api/folders/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parentId: targetFolderId || null }),
        });
      } else {
        await apiFetch(`/api/files/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folderId: targetFolderId || null }),
        });
      }
      clearIdbCache().catch(() => {});
    } catch (err) {
      showToast(err.message);
      loadItems(true).catch(() => {});
    }
  }

  async function trashItem(type, id) {
    if (!id || !type) return;
    if (type === 'folder') state.folders = state.folders.filter((x) => x.id !== id);
    else state.files = state.files.filter((x) => x.id !== id);
    scheduleRenderItems();
    showToast('Moved to Trash');

    try {
      await apiFetch(`/api/${type === 'folder' ? 'folders' : 'files'}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isTrashed: true }),
      });
      clearIdbCache().catch(() => {});
      loadProfile().catch(() => {});
    } catch (err) {
      showToast(err.message);
      loadItems(true).catch(() => {});
    }
  }

  function openActionDialog({
    title = 'Confirm',
    message = '',
    label = '',
    placeholder = '',
    inputValue = '',
    hasInput = false,
    confirmText = 'OK',
    cancelText = 'Cancel',
    danger = false,
  }) {
    return new Promise((resolve) => {
      const modal = $('actionDialogModal');
      const form = $('actionDialogForm');
      const msgEl = $('actionDialogMessage');
      const labelEl = $('actionDialogLabel');
      const inputEl = $('actionDialogInput');
      const confirmBtn = $('actionDialogConfirm');
      const cancelBtn = $('actionDialogCancel');
      const closeBtn = $('actionDialogClose');

      $('actionDialogTitle').textContent = title;
      msgEl.textContent = message;
      msgEl.classList.toggle('hidden', !message);

      labelEl.textContent = label;
      labelEl.classList.toggle('hidden', !hasInput || !label);

      inputEl.classList.toggle('hidden', !hasInput);
      inputEl.required = hasInput;
      inputEl.placeholder = placeholder;
      inputEl.value = hasInput ? inputValue : '';

      confirmBtn.textContent = confirmText;
      confirmBtn.className = danger ? 'ios-btn-danger' : 'ios-btn-primary';
      cancelBtn.textContent = cancelText;

      const finish = (result) => {
        modal.classList.add('hidden');
        form.removeEventListener('submit', onSubmit);
        cancelBtn.removeEventListener('click', onCancel);
        closeBtn.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKeydown);
        resolve(result);
      };

      const onSubmit = (e) => {
        e.preventDefault();
        if (hasInput) {
          const val = inputEl.value.trim();
          if (!val) {
            inputEl.focus();
            return;
          }
          finish(val);
        } else {
          finish(true);
        }
      };

      const onCancel = () => finish(hasInput ? null : false);
      const onBackdrop = (e) => {
        if (e.target === modal) onCancel();
      };
      const onKeydown = (e) => {
        if (e.key === 'Escape') onCancel();
      };

      form.addEventListener('submit', onSubmit);
      cancelBtn.addEventListener('click', onCancel);
      closeBtn.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKeydown);

      modal.classList.remove('hidden');
      setTimeout(() => {
        if (hasInput) {
          inputEl.focus();
          inputEl.select();
        } else {
          confirmBtn.focus();
        }
      }, 20);
    });
  }

  async function createFolder() {
    if (!state.user) {
      redirectToLogin();
      return;
    }
    const name = await openActionDialog({
      title: 'New Folder',
      label: 'Folder name',
      placeholder: 'Untitled folder',
      hasInput: true,
      confirmText: 'Create',
    });
    if (!name) return;
    await apiFetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), parentId: state.view === 'all' ? state.folderId : null }),
    });
    showToast('Folder created');
    await loadItems();
  }

  async function openFolderColorModal(folder) {
    if (!folder) return;
    const modal = $('folderColorModal');
    const preview = $('folderColorPreview');
    const swatchesEl = $('folderColorSwatches');
    const customInput = $('folderCustomHex');
    let current = folder.color || 'orange';

    $('folderColorTitle').textContent = `Color: ${folder.name}`;
    const renderPreview = (c) => {
      preview.innerHTML = renderFolderSvg(c, 'preview');
      customInput.value = resolveFolderColors(c).bottom;
    };

    const applyColor = async (nextColor) => {
      current = nextColor;
      renderPreview(nextColor);
      swatchesEl.querySelectorAll('.color-swatch').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.color === nextColor);
      });
      await apiFetch(`/api/folders/${encodeURIComponent(folder.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ color: nextColor }),
      });
      folder.color = nextColor;
      renderItems();
    };

    swatchesEl.innerHTML = Object.entries(FOLDER_COLORS)
      .map(([key, c]) => `
        <button type="button" class="color-swatch ${current === key ? 'active' : ''}" data-color="${key}" style="background: linear-gradient(180deg, ${c.top}, ${c.bottom})" title="${c.name}">
          ${current === key ? '✓' : ''}
        </button>
      `)
      .join('');

    swatchesEl.onclick = (e) => {
      const btn = e.target.closest('.color-swatch');
      if (!btn) return;
      applyColor(btn.dataset.color).catch((err) => showToast(err.message));
    };

    customInput.onchange = () => {
      applyColor(customInput.value).catch((err) => showToast(err.message));
    };

    renderPreview(current);
    modal.classList.remove('hidden');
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
    const url = state.shareMode
      ? (state.shareMode.targetType === 'file'
        ? `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download`
        : `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download?fileId=${encodeURIComponent(id)}`)
      : `${API_BASE}/api/files/${encodeURIComponent(id)}/download`;
    const res = await fetch(url, {
      headers: state.shareMode ? {} : { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name || 'download';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  let activePreviewBlobUrl = '';

  function revokeActivePreview() {
    if (activePreviewBlobUrl) {
      try { URL.revokeObjectURL(activePreviewBlobUrl); } catch {}
      activePreviewBlobUrl = '';
    }
  }

  const viewerState = {
    file: null,
    pushedHistory: false,
    zoom: 1,
    rotate: 0,
    textWrap: false,
    jsonPretty: true,
    csvTable: true,
  };

  function getFileExtLabel(file) {
    const name = String(file?.name || '');
    const dot = name.lastIndexOf('.');
    if (dot > 0 && dot < name.length - 1) {
      return name.slice(dot + 1, dot + 7).toUpperCase();
    }
    const mime = String(file?.mime_type || '').toLowerCase();
    if (mime.startsWith('image/')) return 'IMG';
    if (mime.startsWith('video/')) return 'VIDEO';
    if (mime.startsWith('audio/')) return 'AUDIO';
    if (mime === 'application/pdf') return 'PDF';
    if (mime.startsWith('text/')) return 'TEXT';
    return 'FILE';
  }

  function parseCsvRows(text, maxRows = 300) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length && rows.length < maxRows; i += 1) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    if ((cell.length || row.length) && rows.length < maxRows) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function closeFileViewer(opts = {}) {
    const { fromPopstate = false } = opts;
    revokeActivePreview();
    state.previewFileId = null;
    viewerState.file = null;
    if ($('viewerContent')) $('viewerContent').innerHTML = '';
    if ($('viewerToolbar')) {
      $('viewerToolbar').innerHTML = '';
      $('viewerToolbar').classList.add('hidden');
    }
    $('fileViewerPage')?.classList.add('hidden');
    $('appShell')?.classList.remove('hidden');
    if (!state.shareMode) $('mobileFabNew')?.classList.remove('hidden');
    document.title = 'Spac2 File';

    if (!fromPopstate) {
      if (viewerState.pushedHistory) {
        viewerState.pushedHistory = false;
        history.back();
      } else {
        syncInternalUrl(state.shareMode ? state.shareMode.currentFolderId : state.folderId, null, false);
      }
    } else {
      viewerState.pushedHistory = false;
    }
  }

  async function resolveFileById(fileId) {
    const local = state.files.find((x) => x.id === fileId);
    if (local) return local;
    if (state.shareMode) return null;
    try {
      const data = await apiFetch(`/api/files/${encodeURIComponent(fileId)}`);
      return data?.file || null;
    } catch {
      return null;
    }
  }

  async function previewFile(file, opts = {}) {
    if (!file) return;
    revokeActivePreview();
    state.previewFileId = file.id;
    viewerState.file = file;
    viewerState.zoom = 1;
    viewerState.rotate = 0;

    const pushHistory = opts.pushHistory !== false;
    if (pushHistory) viewerState.pushedHistory = true;
    syncInternalUrl(state.shareMode ? state.shareMode.currentFolderId : state.folderId, file.id, pushHistory);

    const page = $('fileViewerPage');
    const content = $('viewerContent');
    const toolbar = $('viewerToolbar');
    if (!page || !content) return;

    $('appShell')?.classList.add('hidden');
    $('mobileFabNew')?.classList.add('hidden');
    page.classList.remove('hidden');
    document.title = `${file.name} — Spac2 File`;

    $('viewerTypeBadge').textContent = getFileExtLabel(file);
    $('viewerFileName').textContent = file.name;
    $('viewerFileName').title = file.name;
    $('viewerFileMeta').textContent = `${formatBytes(file.size_bytes)} • ${file.mime_type || 'Encrypted file'}`;
    if ($('btnViewerShare')) $('btnViewerShare').classList.toggle('hidden', Boolean(state.shareMode));

    const idx = state.files.findIndex((x) => x.id === file.id);
    if (idx !== -1 && state.files.length > 1) {
      $('viewerNavGroup')?.classList.remove('hidden');
      $('viewerCounter').textContent = `${idx + 1} / ${state.files.length}`;
      if ($('btnViewerPrev')) $('btnViewerPrev').disabled = idx <= 0;
      if ($('btnViewerNext')) $('btnViewerNext').disabled = idx >= state.files.length - 1;
    } else {
      $('viewerNavGroup')?.classList.add('hidden');
    }

    if (toolbar) {
      toolbar.innerHTML = '';
      toolbar.classList.add('hidden');
    }
    content.innerHTML = `
      <div class="viewer-loading">
        <div class="viewer-spinner"></div>
        <span>Decrypting file...</span>
      </div>
    `;

    const token = getAuthToken();
    const dlUrl = state.shareMode
      ? (state.shareMode.targetType === 'file'
        ? `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download?inline=1`
        : `${API_BASE}/api/shares/${encodeURIComponent(state.shareMode.token)}/download?fileId=${encodeURIComponent(file.id)}&inline=1`)
      : `${API_BASE}/api/files/${encodeURIComponent(file.id)}/download?inline=1`;

    let res;
    try {
      res = await fetch(dlUrl, {
        headers: state.shareMode ? {} : { Authorization: `Bearer ${token}` },
      });
    } catch {
      res = null;
    }
    if (!res || !res.ok) {
      content.innerHTML = `
        <div class="viewer-binary-card">
          <h2 class="viewer-binary-name">Unable to decrypt preview</h2>
          <p class="muted">Please check your connection or try downloading the file directly.</p>
          <button type="button" class="ios-btn-primary" id="viewerRetryBtn">Try Download</button>
        </div>
      `;
      $('viewerRetryBtn')?.addEventListener('click', () => downloadFile(file.id, file.name).catch((e) => showToast(e.message)));
      return;
    }
    if (state.previewFileId !== file.id) return;

    const mime = (file.mime_type || '').toLowerCase();
    const lowerName = (file.name || '').toLowerCase();

    if (isPreviewableImage(mime, lowerName)) {
      const blob = await res.blob();
      if (state.previewFileId !== file.id) return;
      activePreviewBlobUrl = URL.createObjectURL(blob);
      content.innerHTML = `
        <div class="viewer-image-wrap" id="viewerImageWrap">
          <img id="viewerImgEl" src="${activePreviewBlobUrl}" alt="${escapeHtml(file.name)}" />
        </div>
      `;
      const imgEl = $('viewerImgEl');
      const applyTransform = () => {
        if (!imgEl) return;
        imgEl.style.transform = `scale(${viewerState.zoom}) rotate(${viewerState.rotate}deg)`;
        imgEl.classList.toggle('zoomed', viewerState.zoom > 1);
        const pct = $('viewerZoomPct');
        if (pct) pct.textContent = `${Math.round(viewerState.zoom * 100)}%`;
      };
      imgEl?.addEventListener('click', () => {
        viewerState.zoom = viewerState.zoom > 1 ? 1 : 2;
        applyTransform();
      });
      $('viewerImageWrap')?.addEventListener('wheel', (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        const delta = ev.deltaY < 0 ? 0.2 : -0.2;
        viewerState.zoom = Math.min(4, Math.max(0.25, Number((viewerState.zoom + delta).toFixed(2))));
        applyTransform();
      }, { passive: false });

      if (toolbar) {
        toolbar.innerHTML = `
          <button type="button" class="ios-icon-btn sm" id="vZoomOut" title="Zoom out" aria-label="Zoom out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <span class="viewer-toolbar-val" id="viewerZoomPct">100%</span>
          <button type="button" class="ios-icon-btn sm" id="vZoomIn" title="Zoom in" aria-label="Zoom in">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <button type="button" class="ios-icon-btn sm" id="vRotate" title="Rotate 90°" aria-label="Rotate">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          </button>
          <button type="button" class="viewer-chip-btn" id="vZoomReset">Reset</button>
        `;
        toolbar.classList.remove('hidden');
        $('vZoomOut').onclick = () => { viewerState.zoom = Math.max(0.25, Number((viewerState.zoom - 0.25).toFixed(2))); applyTransform(); };
        $('vZoomIn').onclick = () => { viewerState.zoom = Math.min(4, Number((viewerState.zoom + 0.25).toFixed(2))); applyTransform(); };
        $('vRotate').onclick = () => { viewerState.rotate = (viewerState.rotate + 90) % 360; applyTransform(); };
        $('vZoomReset').onclick = () => { viewerState.zoom = 1; viewerState.rotate = 0; applyTransform(); };
      }

      if (!state.shareMode && !thumbCache.has(file.id)) {
        generateClientThumbnailBlob(new File([blob], file.name, { type: blob.type || mime || 'image/png' }))
          .then((thumbBlob) => {
            if (!thumbBlob) return;
            const thumbUrl = URL.createObjectURL(thumbBlob);
            thumbCache.set(file.id, thumbUrl);
            const target = document.querySelector(`[data-thumb-id="${CSS.escape(file.id)}"]`);
            if (target) target.innerHTML = `<img class="item-thumb" src="${thumbUrl}" alt="" loading="lazy" />`;
            const fd = new FormData();
            fd.append('thumb', thumbBlob, 'thumb.webp');
            return apiFetch(`/api/files/${encodeURIComponent(file.id)}/thumb`, { method: 'POST', body: fd });
          })
          .catch(() => {});
      }
    } else if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|ogv)$/i.test(lowerName)) {
      const blob = await res.blob();
      if (state.previewFileId !== file.id) return;
      activePreviewBlobUrl = URL.createObjectURL(blob);
      content.innerHTML = `
        <div class="viewer-video-wrap">
          <video controls playsinline autoplay src="${activePreviewBlobUrl}"></video>
        </div>
      `;
      if (!state.shareMode && !thumbCache.has(file.id)) {
        generateClientThumbnailBlob(new File([blob], file.name, { type: blob.type || mime || 'video/mp4' }))
          .then((thumbBlob) => {
            if (!thumbBlob) return;
            const thumbUrl = URL.createObjectURL(thumbBlob);
            thumbCache.set(file.id, thumbUrl);
            const target = document.querySelector(`[data-thumb-id="${CSS.escape(file.id)}"]`);
            if (target) target.innerHTML = renderThumbMarkup(thumbUrl, file.name, true);
            const fd = new FormData();
            fd.append('thumb', thumbBlob, 'thumb.webp');
            return apiFetch(`/api/files/${encodeURIComponent(file.id)}/thumb`, { method: 'POST', body: fd });
          })
          .catch(() => {});
      }
    } else if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(lowerName)) {
      const blob = await res.blob();
      if (state.previewFileId !== file.id) return;
      activePreviewBlobUrl = URL.createObjectURL(blob);
      content.innerHTML = `
        <div class="viewer-audio-card">
          <div class="viewer-audio-art">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
          </div>
          <h2 class="viewer-audio-title">${escapeHtml(file.name)}</h2>
          <p class="muted">${formatBytes(file.size_bytes)}</p>
          <audio controls autoplay src="${activePreviewBlobUrl}"></audio>
        </div>
      `;
    } else if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
      const blob = await res.blob();
      if (state.previewFileId !== file.id) return;
      const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      activePreviewBlobUrl = URL.createObjectURL(pdfBlob);
      content.innerHTML = `
        <div class="viewer-pdf-wrap">
          <iframe class="viewer-pdf-frame" src="${activePreviewBlobUrl}" title="${escapeHtml(file.name)}"></iframe>
        </div>
      `;
      if (toolbar) {
        toolbar.innerHTML = `
          <a class="viewer-chip-btn" href="${activePreviewBlobUrl}" target="_blank" rel="noopener">Open in New Tab</a>
        `;
        toolbar.classList.remove('hidden');
      }
    } else if (
      mime.startsWith('text/') ||
      mime === 'application/json' ||
      mime === 'image/svg+xml' ||
      /\.(md|json|js|ts|jsx|tsx|html|css|txt|svg|py|sql|csv|xml|log|yml|yaml|sh|env|ini|conf)$/i.test(lowerName)
    ) {
      const rawText = await res.text();
      if (state.previewFileId !== file.id) return;
      const isJson = mime === 'application/json' || lowerName.endsWith('.json');
      const isCsv = mime === 'text/csv' || lowerName.endsWith('.csv');
      const clipped = rawText.slice(0, 120000);
      const lineCount = clipped.split('\n').length;

      const renderTextBody = () => {
        const bodyEl = $('viewerCodeBody');
        if (!bodyEl) return;
        if (isCsv && viewerState.csvTable) {
          const rows = parseCsvRows(clipped);
          if (rows.length) {
            const head = rows[0].map((c) => `<th>${escapeHtml(c)}</th>`).join('');
            const bodyRows = rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
            bodyEl.innerHTML = `<div class="viewer-csv-wrap"><table class="viewer-csv-table"><thead><tr>${head}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
            return;
          }
        }
        let displayText = clipped;
        if (isJson && viewerState.jsonPretty) {
          try { displayText = JSON.stringify(JSON.parse(clipped), null, 2); } catch {}
        }
        bodyEl.innerHTML = `<pre class="viewer-code-pre ${viewerState.textWrap ? 'wrap' : ''}">${escapeHtml(displayText)}</pre>`;
      };

      content.innerHTML = `
        <div class="viewer-code-card">
          <div class="viewer-code-head">
            <span>${lineCount.toLocaleString()} lines • ${formatBytes(file.size_bytes)}${rawText.length > 120000 ? ' (preview truncated)' : ''}</span>
            <div class="viewer-code-actions">
              ${isJson ? `<button type="button" class="viewer-chip-btn ${viewerState.jsonPretty ? 'active' : ''}" id="vTogglePretty">Format JSON</button>` : ''}
              ${isCsv ? `<button type="button" class="viewer-chip-btn ${viewerState.csvTable ? 'active' : ''}" id="vToggleCsv">Table View</button>` : ''}
              <button type="button" class="viewer-chip-btn ${viewerState.textWrap ? 'active' : ''}" id="vToggleWrap">Wrap</button>
              <button type="button" class="viewer-chip-btn" id="vCopyCode">Copy</button>
            </div>
          </div>
          <div id="viewerCodeBody" style="display:flex;flex:1 1 auto;min-height:0;"></div>
        </div>
      `;
      renderTextBody();

      $('vToggleWrap')?.addEventListener('click', (ev) => {
        viewerState.textWrap = !viewerState.textWrap;
        ev.currentTarget.classList.toggle('active', viewerState.textWrap);
        renderTextBody();
      });
      $('vTogglePretty')?.addEventListener('click', (ev) => {
        viewerState.jsonPretty = !viewerState.jsonPretty;
        ev.currentTarget.classList.toggle('active', viewerState.jsonPretty);
        renderTextBody();
      });
      $('vToggleCsv')?.addEventListener('click', (ev) => {
        viewerState.csvTable = !viewerState.csvTable;
        ev.currentTarget.classList.toggle('active', viewerState.csvTable);
        renderTextBody();
      });
      $('vCopyCode')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(clipped);
          showToast('Copied text to clipboard');
        } catch {
          showToast('Copy failed');
        }
      });
    } else {
      content.innerHTML = `
        <div class="viewer-binary-card">
          <div class="viewer-binary-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
          <h2 class="viewer-binary-name">${escapeHtml(file.name)}</h2>
          <div class="viewer-binary-specs">
            <div><span>Type</span><strong>${escapeHtml(file.mime_type || 'Binary file')}</strong></div>
            <div><span>Size</span><strong>${formatBytes(file.size_bytes)}</strong></div>
            <div><span>Encryption</span><strong>AES-256-GCM</strong></div>
            ${file.sha256_plain ? `<div><span>SHA-256</span><strong>${escapeHtml(file.sha256_plain.slice(0, 16))}…</strong></div>` : ''}
          </div>
          <button type="button" class="ios-btn-primary viewer-dl-btn" id="vBinaryDownload">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Download File</span>
          </button>
        </div>
      `;
      $('vBinaryDownload')?.addEventListener('click', () => downloadFile(file.id, file.name).catch((e) => showToast(e.message)));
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
    if ($('actUploadFolder')) {
      $('actUploadFolder').onclick = () => { $('newDropdown').classList.add('hidden'); $('folderInput')?.click(); };
    }

    $('fileInput').onchange = (e) => {
      uploadFiles(e.target.files).catch((err) => showToast(err.message));
      e.target.value = '';
    };

    const folderInputEl = $('folderInput');
    if (folderInputEl) {
      folderInputEl.onchange = (e) => {
        uploadFolderFileList(e.target.files).catch((err) => showToast(err.message));
        e.target.value = '';
      };
    }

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
      if (state.shareMode) {
        window.location.href = '/';
        return;
      }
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
      if (state.shareMode) {
        if (btn.dataset.folder) loadSharedFolder(btn.dataset.folder);
        return;
      }
      state.folderId = btn.dataset.folder || null;
      syncInternalUrl(state.folderId, null, true);
      loadItems().catch((err) => showToast(err.message));
    };

    $('btnViewGrid').onclick = () => {
      state.viewMode = 'grid';
      localStorage.setItem('spac2_view_mode', 'grid');
      $('btnViewGrid').classList.add('active');
      $('btnViewList').classList.remove('active');
      renderItems();
    };

    $('btnViewList').onclick = () => {
      state.viewMode = 'list';
      localStorage.setItem('spac2_view_mode', 'list');
      $('btnViewList').classList.add('active');
      $('btnViewGrid').classList.remove('active');
      renderItems();
    };

    const applyTheme = (mode) => {
      state.theme = mode;
      localStorage.setItem('spac2_theme', mode);
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const effective = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode;
      document.documentElement.setAttribute('data-theme', effective);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', effective === 'dark' ? '#1c1c1e' : '#fc8424');
      document.querySelectorAll('#themeSeg .settings-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.themeVal === mode);
      });
    };

    const syncSettingsUI = () => {
      $('btnViewGrid').classList.toggle('active', state.viewMode === 'grid');
      $('btnViewList').classList.toggle('active', state.viewMode === 'list');
      document.querySelectorAll('#sortSeg .settings-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.sortVal === state.sortBy);
      });
      applyTheme(state.theme);
    };

    syncSettingsUI();

    $('btnSettings').onclick = (e) => {
      e.stopPropagation();
      syncSettingsUI();
      $('settingsModal').classList.remove('hidden');
    };

    if ($('btnOpenShortcuts')) {
      $('btnOpenShortcuts').onclick = (e) => {
        e.stopPropagation();
        $('settingsModal').classList.add('hidden');
        $('shortcutsModal')?.classList.remove('hidden');
      };
    }

    $('themeSeg').onclick = (e) => {
      const btn = e.target.closest('[data-theme-val]');
      if (btn) applyTheme(btn.dataset.themeVal);
    };

    $('sortSeg').onclick = (e) => {
      const btn = e.target.closest('[data-sort-val]');
      if (!btn) return;
      state.sortBy = btn.dataset.sortVal;
      localStorage.setItem('spac2_sort_by', state.sortBy);
      syncSettingsUI();
      renderItems();
    };

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (state.theme === 'auto') applyTheme('auto');
      });
    }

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

    if ($('btnReadAllNotif')) {
      $('btnReadAllNotif').onclick = async () => {
        await apiFetch('/api/notifications/read', { method: 'POST' });
        if ($('notifBadge')) $('notifBadge').classList.add('hidden');
      };
    }

    const openUserTarget = () => {
      window.location.href = getAccountPortalUrl();
    };

    $('sidebarUserCard').onclick = openUserTarget;
    $('sidebarUserCard').onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openUserTarget();
      }
    };
    $('btnBannerLogin').onclick = openUserTarget;

    $('actLogout').onclick = (e) => {
      e.stopPropagation();
      clearAuthToken();
      resetSessionState();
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

    const isMobileViewport = () => window.matchMedia && window.matchMedia('(max-width: 640px)').matches;

    function closeItemContextMenu() {
      const menu = $('itemContextMenu');
      const backdrop = $('ctxBackdrop');
      if (menu) menu.classList.add('hidden');
      if (backdrop) backdrop.classList.add('hidden');
    }

    if ($('ctxBackdrop')) {
      $('ctxBackdrop').onclick = closeItemContextMenu;
    }

    function openItemInfoModal(type, id) {
      const isFolder = type === 'folder';
      const item = (isFolder ? state.folders : state.files).find((x) => x.id === id);
      if (!item) return;

      $('itemInfoTitle').textContent = isFolder ? 'Folder Info' : 'File Info';
      const rows = [
        { label: 'Name', val: item.name },
        { label: 'Type', val: isFolder ? 'Folder' : (item.mime_type || 'File') },
      ];
      if (isFolder) {
        const c = resolveFolderColors(item.color);
        rows.push({
          label: 'Color Tag',
          html: `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:50%;background:${c.bottom};display:inline-block;"></span>${escapeHtml(c.name)}</span>`,
        });
      } else {
        rows.push({ label: 'Size', val: formatBytes(item.size_bytes) });
        rows.push({ label: 'Security', val: 'AES-256-GCM Encrypted' });
        if (item.sha256_plain) rows.push({ label: 'SHA-256', val: item.sha256_plain, mono: true });
      }
      if (item.created_at) rows.push({ label: 'Created', val: new Date(item.created_at).toLocaleString() });
      if (item.updated_at) rows.push({ label: 'Modified', val: new Date(item.updated_at).toLocaleString() });
      if (!state.shareMode) {
        const internalUrl = buildInternalItemUrl(type, id);
        rows.push({
          label: 'Internal URL',
          html: `<span style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end;flex-wrap:wrap;"><span class="mono" style="font-size:11px;">${escapeHtml(internalUrl)}</span><button type="button" class="text-btn" data-copy-internal="${escapeHtml(internalUrl)}">Copy</button></span>`,
        });
      }

      $('itemInfoBody').innerHTML = `
        <div class="info-list">
          ${rows
            .map(
              (r) => `
            <div class="info-row">
              <span class="info-label">${escapeHtml(r.label)}</span>
              <span class="info-val ${r.mono ? 'mono' : ''}">${r.html || escapeHtml(r.val)}</span>
            </div>`
            )
            .join('')}
        </div>
      `;
      $('itemInfoModal').classList.remove('hidden');
      $('itemInfoBody').onclick = async (ev) => {
        const copyBtn = ev.target.closest('[data-copy-internal]');
        if (!copyBtn) return;
        try {
          await navigator.clipboard.writeText(copyBtn.dataset.copyInternal);
          showToast('Internal URL copied (private)');
        } catch {}
      };
    }

    async function runItemAction(act, id) {
      try {
        if (act === 'open-folder') {
          const clickedFolder = state.folders.find((x) => x.id === id);
          if (clickedFolder && !state.breadcrumbs.some((b) => b.id === id)) {
            state.breadcrumbs = [...state.breadcrumbs, { id: clickedFolder.id, name: clickedFolder.name }];
            renderBreadcrumbs();
          }
          state.folders = [];
          state.files = [];
          $('emptyState')?.classList.add('hidden');
          const container = $('itemsContainer');
          if (container) {
            container.className = 'items-list';
            container.innerHTML = '<div class="viewer-loading" style="padding:36px 16px;"><div class="viewer-spinner"></div><span>Loading files...</span></div>';
          }
          if (state.shareMode) {
            state.shareMode.currentFolderId = id;
            syncInternalUrl(id, null, true);
            await loadSharedFolder(id);
            return;
          }
          state.view = 'all';
          state.folderId = id;
          syncInternalUrl(id, null, true);
          await loadItems();
        } else if (act === 'save-to-drive-folder' || act === 'save-to-drive-file') {
          const isFolder = act === 'save-to-drive-folder';
          const item = (isFolder ? state.folders : state.files).find((x) => x.id === id);
          await saveSharedItemToMyDrive(isFolder ? 'folder' : 'file', id, item?.name || 'item');
        } else if (act === 'preview-file') {
          const f = state.files.find((x) => x.id === id);
          if (f) await previewFile(f);
        } else if (act === 'info-folder' || act === 'info-file') {
          openItemInfoModal(act === 'info-folder' ? 'folder' : 'file', id);
        } else if (act === 'download-file') {
          const f = state.files.find((x) => x.id === id);
          await runWithCardSpinner(id, () => downloadFile(id, f?.name));
        } else if (act === 'color-folder') {
          const folder = state.folders.find((x) => x.id === id);
          await openFolderColorModal(folder);
        } else if (act === 'share-file') {
          await runWithCardSpinner(id, () => createShareLink('file', id));
        } else if (act === 'share-folder') {
          await runWithCardSpinner(id, () => createShareLink('folder', id));
        } else if (act === 'star-file') {
          const f = state.files.find((x) => x.id === id);
          if (!f) return;
          const prev = f.is_starred;
          f.is_starred = prev ? 0 : 1;
          try {
            await runWithCardSpinner(id, () =>
              apiFetch(`/api/files/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isStarred: !prev }),
              })
            );
            if (state.view === 'starred' && !f.is_starred) {
              state.files = state.files.filter((x) => x.id !== id);
              renderItems();
            }
          } catch (err) {
            f.is_starred = prev;
            renderItems();
            throw err;
          }
        } else if (act === 'rename-file' || act === 'rename-folder') {
          const isFolder = act === 'rename-folder';
          const list = isFolder ? state.folders : state.files;
          const cur = list.find((x) => x.id === id);
          const nextName = await openActionDialog({
            title: isFolder ? 'Rename Folder' : 'Rename File',
            label: 'New name',
            inputValue: cur?.name || '',
            hasInput: true,
            confirmText: 'Save',
          });
          if (!nextName || !cur) return;
          const prevName = cur.name;
          cur.name = nextName.trim();
          try {
            await runWithCardSpinner(id, () =>
              apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: cur.name }),
              })
            );
          } catch (err) {
            cur.name = prevName;
            renderItems();
            throw err;
          }
        } else if (act === 'trash-file' || act === 'restore-file' || act === 'trash-folder' || act === 'restore-folder') {
          const isFolder = act.endsWith('folder');
          const isTrashed = act.startsWith('trash');
          await runWithCardSpinner(id, async () => {
            await apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ isTrashed }),
            });
            if (isFolder) state.folders = state.folders.filter((x) => x.id !== id);
            else state.files = state.files.filter((x) => x.id !== id);
          });
          showToast(isTrashed ? 'Moved to Trash' : 'Restored');
          loadProfile().catch(() => {});
        } else if (act === 'purge-file' || act === 'purge-folder') {
          const confirmed = await openActionDialog({
            title: 'Permanently Delete',
            message: 'Are you sure you want to permanently delete this item? This cannot be undone.',
            confirmText: 'Delete',
            danger: true,
          });
          if (!confirmed) return;
          const isFolder = act === 'purge-folder';
          await runWithCardSpinner(id, async () => {
            await apiFetch(`/api/${isFolder ? 'folders' : 'files'}/${encodeURIComponent(id)}`, { method: 'DELETE' });
            if (isFolder) state.folders = state.folders.filter((x) => x.id !== id);
            else state.files = state.files.filter((x) => x.id !== id);
          });
          showToast('Permanently deleted');
          loadProfile().catch(() => {});
        }
      } catch (err) {
        showToast(err.message);
      }
    }

    function openItemContextMenu(type, id, anchorEl, clientX, clientY) {
      const isFolder = type === 'folder';
      const item = (isFolder ? state.folders : state.files).find((x) => x.id === id);
      if (!item) return;

      const menu = $('itemContextMenu');
      const isTrash = state.view === 'trash';
      let itemsHtml = `<div class="ctx-handle"></div><div class="ctx-header">${escapeHtml(item.name)}</div>`;

      if (state.shareMode) {
        if (isFolder) {
          itemsHtml += `
            <div class="ctx-group">
              <button type="button" class="ctx-item" data-ctx-act="open-folder">${SVG.folder}<span>Open Folder</span></button>
              <button type="button" class="ctx-item" data-ctx-act="save-to-drive-folder">${SVG.folderPlus}<span>Add to My Drive</span></button>
              <button type="button" class="ctx-item" data-ctx-act="select-multi-folder">${SVG.checkCircle}<span>Select Multiple</span></button>
              <button type="button" class="ctx-item" data-ctx-act="info-folder">${SVG.info}<span>Folder Info</span></button>
            </div>
          `;
        } else {
          itemsHtml += `
            <div class="ctx-group">
              <button type="button" class="ctx-item" data-ctx-act="preview-file">${SVG.file}<span>Preview</span></button>
              <button type="button" class="ctx-item" data-ctx-act="download-file">${SVG.download}<span>Download</span></button>
              <button type="button" class="ctx-item" data-ctx-act="save-to-drive-file">${SVG.folderPlus}<span>Add to My Drive</span></button>
              <button type="button" class="ctx-item" data-ctx-act="select-multi-file">${SVG.checkCircle}<span>Select Multiple</span></button>
              <button type="button" class="ctx-item" data-ctx-act="info-file">${SVG.info}<span>File Info</span></button>
            </div>
          `;
        }
      } else if (isTrash) {
        itemsHtml += `
          <div class="ctx-group">
            <button type="button" class="ctx-item" data-ctx-act="${isFolder ? 'restore-folder' : 'restore-file'}">${SVG.restore}<span>Restore</span></button>
            <button type="button" class="ctx-item" data-ctx-act="${isFolder ? 'select-multi-folder' : 'select-multi-file'}">${SVG.checkCircle}<span>Select Multiple</span></button>
            <button type="button" class="ctx-item" data-ctx-act="${isFolder ? 'info-folder' : 'info-file'}">${SVG.info}<span>Get Info</span></button>
          </div>
          <div class="ctx-group">
            <button type="button" class="ctx-item danger" data-ctx-act="${isFolder ? 'purge-folder' : 'purge-file'}">${SVG.trash}<span>Delete Permanently</span></button>
          </div>
        `;
      } else if (isFolder) {
        const curColor = item.color || 'orange';
        const colorDots = Object.entries(FOLDER_COLORS)
          .map(
            ([key, c]) =>
              `<button type="button" class="ctx-color-dot ${curColor === key ? 'active' : ''}" data-ctx-color="${key}" style="background:${c.bottom}" title="${c.name}"></button>`
          )
          .join('');

        itemsHtml += `
          <div class="ctx-group">
            <button type="button" class="ctx-item" data-ctx-act="open-folder">${SVG.folder}<span>Open Folder</span></button>
            <button type="button" class="ctx-item" data-ctx-act="select-multi-folder">${SVG.checkCircle}<span>Select Multiple</span></button>
            <button type="button" class="ctx-item" data-ctx-act="share-folder">${SVG.share}<span>Share (3h Link)</span></button>
            <button type="button" class="ctx-item" data-ctx-act="rename-folder">${SVG.edit}<span>Rename</span></button>
            <button type="button" class="ctx-item" data-ctx-act="info-folder">${SVG.info}<span>Folder Info</span></button>
          </div>
          <div class="ctx-group">
            <div class="ctx-colors">${colorDots}</div>
            <button type="button" class="ctx-item" data-ctx-act="color-folder">${SVG.palette}<span>Custom Color...</span></button>
          </div>
          <div class="ctx-group">
            <button type="button" class="ctx-item danger" data-ctx-act="trash-folder">${SVG.trash}<span>Move to Trash</span></button>
          </div>
        `;
      } else {
        itemsHtml += `
          <div class="ctx-group">
            <button type="button" class="ctx-item" data-ctx-act="preview-file">${SVG.file}<span>Preview</span></button>
            <button type="button" class="ctx-item" data-ctx-act="download-file">${SVG.download}<span>Download</span></button>
            <button type="button" class="ctx-item" data-ctx-act="select-multi-file">${SVG.checkCircle}<span>Select Multiple</span></button>
            <button type="button" class="ctx-item" data-ctx-act="share-file">${SVG.share}<span>Share (3h Link)</span></button>
            <button type="button" class="ctx-item" data-ctx-act="star-file">${item.is_starred ? SVG.starFill : SVG.star}<span>${item.is_starred ? 'Unstar' : 'Add to Starred'}</span></button>
            <button type="button" class="ctx-item" data-ctx-act="rename-file">${SVG.edit}<span>Rename</span></button>
            <button type="button" class="ctx-item" data-ctx-act="info-file">${SVG.info}<span>File Info</span></button>
          </div>
          <div class="ctx-group">
            <button type="button" class="ctx-item danger" data-ctx-act="trash-file">${SVG.trash}<span>Move to Trash</span></button>
          </div>
        `;
      }

      itemsHtml += `<button type="button" class="ctx-cancel-btn" data-ctx-cancel>Cancel</button>`;

      menu.innerHTML = itemsHtml;
      menu.classList.remove('hidden');

      if (isMobileViewport()) {
        menu.style.left = '';
        menu.style.top = '';
        if ($('ctxBackdrop')) $('ctxBackdrop').classList.remove('hidden');
      } else {
        if ($('ctxBackdrop')) $('ctxBackdrop').classList.add('hidden');
        let left = clientX;
        let top = clientY;
        if (anchorEl && (left == null || top == null)) {
          const rect = anchorEl.getBoundingClientRect();
          left = rect.right - 230;
          top = rect.bottom + 6;
        }

        const mw = menu.offsetWidth || 235;
        const mh = menu.offsetHeight || 280;
        const maxLeft = window.innerWidth - mw - 12;
        const maxTop = window.innerHeight - mh - 12;
        menu.style.left = `${Math.max(12, Math.min(left ?? 16, maxLeft))}px`;
        menu.style.top = `${Math.max(12, Math.min(top ?? 16, maxTop))}px`;
      }

      menu.onclick = async (ev) => {
        ev.stopPropagation();
        if (ev.target.closest('[data-ctx-cancel]')) {
          closeItemContextMenu();
          return;
        }
        const colorDot = ev.target.closest('[data-ctx-color]');
        if (colorDot && isFolder) {
          const nextColor = colorDot.dataset.ctxColor;
          const prevColor = item.color;
          closeItemContextMenu();
          item.color = nextColor;
          try {
            await runWithCardSpinner(id, () =>
              apiFetch(`/api/folders/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ color: nextColor }),
              })
            );
          } catch (err) {
            item.color = prevColor;
            renderItems();
            showToast(err.message);
          }
          return;
        }
        const btn = ev.target.closest('[data-ctx-act]');
        if (!btn) return;
        const act = btn.dataset.ctxAct;
        closeItemContextMenu();
        if (act === 'select-multi-folder' || act === 'select-multi-file') {
          state.selectMode = true;
          state.selectedKeys.add(`${isFolder ? 'folder' : 'file'}:${id}`);
          renderItems();
          return;
        }
        await runItemAction(act, id);
      };
    }

    let longPressTimer = null;
    let suppressNextClick = false;
    let pressStart = null;
    let touchDrag = null;

    const createTouchGhost = (label, x, y) => {
      const ghost = document.createElement('div');
      ghost.className = 'touch-drag-ghost';
      ghost.textContent = label || 'Moving...';
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
      document.body.appendChild(ghost);
      return ghost;
    };

    const resolveDropTargetAt = (x, y, dragType, dragId) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return null;
      const folderCard = el.closest('.item-card[data-drop-folder]');
      if (folderCard) {
        const targetId = folderCard.dataset.dropFolder;
        if (!(dragType === 'folder' && dragId === targetId)) {
          return { kind: 'folder', el: folderCard, targetId, label: `"${folderCard.dataset.dragName || 'folder'}"` };
        }
      }
      const crumb = el.closest('.crumb-btn[data-folder]');
      if (crumb) {
        const targetId = crumb.dataset.folder || null;
        if (targetId !== (state.folderId || null)) {
          return { kind: 'crumb', el: crumb, targetId, label: `"${crumb.textContent.trim()}"` };
        }
      }
      const trashEl = el.closest('[data-view="trash"]');
      if (trashEl) {
        return { kind: 'trash', el: trashEl };
      }
      return null;
    };

    const cleanupTouchDrag = () => {
      if (!touchDrag) return;
      if (touchDrag.ghost) touchDrag.ghost.remove();
      if (touchDrag.card) touchDrag.card.classList.remove('is-dragging');
      clearDropHighlights();
      touchDrag = null;
    };

    const itemsContainerEl = $('itemsContainer');
    itemsContainerEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('.item-menu-btn')) return;
      const card = e.target.closest('.item-card');
      if (!card) return;
      const type = card.dataset.dragType;
      const id = card.dataset.dragId;
      const name = card.dataset.dragName || 'item';
      if (!type || !id) return;

      pressStart = { x: e.clientX, y: e.clientY, pointerType: e.pointerType };
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(() => {
        suppressNextClick = true;
        if (pressStart.pointerType === 'touch' && state.view !== 'trash') {
          try { navigator.vibrate?.(15); } catch {}
          card.classList.add('is-dragging');
          touchDrag = {
            type,
            id,
            name,
            card,
            startX: pressStart.x,
            startY: pressStart.y,
            moved: false,
            ghost: createTouchGhost(name, pressStart.x, pressStart.y),
          };
        } else {
          openItemContextMenu(type, id, null, pressStart.x, pressStart.y);
        }
      }, 360);
    });

    const cancelLongPress = () => {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    };

    document.addEventListener('pointermove', (e) => {
      if (touchDrag) {
        touchDrag.ghost.style.left = `${e.clientX}px`;
        touchDrag.ghost.style.top = `${e.clientY}px`;
        if (Math.hypot(e.clientX - touchDrag.startX, e.clientY - touchDrag.startY) > 10) {
          touchDrag.moved = true;
        }
        clearDropHighlights();
        const hit = resolveDropTargetAt(e.clientX, e.clientY, touchDrag.type, touchDrag.id);
        if (hit?.el) hit.el.classList.add('drop-target');
        return;
      }
      if (!longPressTimer || !pressStart) return;
      if (Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 8) {
        cancelLongPress();
      }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (touchDrag) e.preventDefault();
    }, { passive: false });

    const finishPointer = (e) => {
      cancelLongPress();
      if (!touchDrag) return;
      const active = touchDrag;
      const hit = active.moved ? resolveDropTargetAt(e.clientX, e.clientY, active.type, active.id) : null;
      cleanupTouchDrag();
      if (hit) {
        if (hit.kind === 'trash') {
          trashItem(active.type, active.id).catch((err) => showToast(err.message));
        } else {
          moveItem(active.type, active.id, hit.targetId, hit.label).catch((err) => showToast(err.message));
        }
      } else if (!active.moved) {
        openItemContextMenu(active.type, active.id, null, active.startX, active.startY);
      }
    };

    document.addEventListener('pointerup', finishPointer);
    document.addEventListener('pointercancel', () => {
      cancelLongPress();
      cleanupTouchDrag();
    });

    itemsContainerEl.addEventListener('contextmenu', (e) => {
      const card = e.target.closest('.item-card');
      if (!card) return;
      const type = card.dataset.dragType;
      const id = card.dataset.dragId;
      if (!type || !id) return;
      e.preventDefault();
      cancelLongPress();
      openItemContextMenu(type, id, null, e.clientX, e.clientY);
    });

    const syncSelectionDomInPlace = () => {
      itemsContainerEl.querySelectorAll('.item-card').forEach((el) => {
        const type = el.dataset.dragType;
        const id = el.dataset.dragId;
        if (!type || !id) return;
        const selected = state.selectedKeys.has(`${type}:${id}`);
        el.classList.toggle('is-selected', selected);
        let badge = el.querySelector('.item-select-check');
        if (selected && !badge) {
          badge = document.createElement('span');
          badge.className = 'item-select-check';
          badge.textContent = '✓';
          el.prepend(badge);
        } else if (!selected && badge) {
          badge.remove();
        }
      });
      updateSelectionBar();
    };

    itemsContainerEl.onclick = async (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const menuBtn = e.target.closest('[data-menu-btn], .item-menu-btn');
      if (menuBtn) {
        e.stopPropagation();
        openItemContextMenu(menuBtn.dataset.menuType, menuBtn.dataset.menuId, menuBtn, null, null);
        return;
      }

      const card = e.target.closest('.item-card');
      if (card && (state.selectMode || e.ctrlKey || e.metaKey)) {
        const type = card.dataset.dragType;
        const id = card.dataset.dragId;
        if (type && id) {
          e.preventDefault();
          const key = `${type}:${id}`;
          if (state.selectedKeys.has(key)) state.selectedKeys.delete(key);
          else state.selectedKeys.add(key);
          if (state.selectedKeys.size > 0) state.selectMode = true;
          else state.selectMode = false;
          syncSelectionDomInPlace();
          return;
        }
      }

      const folderOpen = e.target.closest('[data-open-folder]');
      if (folderOpen) {
        await runItemAction('open-folder', folderOpen.dataset.openFolder);
        return;
      }

      const filePrev = e.target.closest('[data-preview-file]');
      if (filePrev) {
        await runItemAction('preview-file', filePrev.dataset.previewFile);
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

    if ($('btnViewerBack')) {
      $('btnViewerBack').onclick = () => closeFileViewer({ fromPopstate: false });
    }
    if ($('btnViewerDownload')) {
      $('btnViewerDownload').onclick = () => {
        const f = viewerState.file || state.files.find((x) => x.id === state.previewFileId);
        if (f) downloadFile(f.id, f.name).catch((err) => showToast(err.message));
      };
    }
    if ($('btnViewerCopyLink')) {
      $('btnViewerCopyLink').onclick = async () => {
        const f = viewerState.file || state.files.find((x) => x.id === state.previewFileId);
        if (!f) return;
        const url = state.shareMode ? location.href : buildInternalItemUrl('file', f.id);
        try {
          await navigator.clipboard.writeText(url);
          showToast('File link copied');
        } catch {
          showToast('Unable to copy link');
        }
      };
    }
    if ($('btnViewerShare')) {
      $('btnViewerShare').onclick = () => {
        const f = viewerState.file || state.files.find((x) => x.id === state.previewFileId);
        if (f && !state.shareMode) createShareLink('file', f.id).catch((err) => showToast(err.message));
      };
    }
    if ($('btnViewerPrev')) {
      $('btnViewerPrev').onclick = () => {
        const idx = state.files.findIndex((x) => x.id === state.previewFileId);
        if (idx > 0) previewFile(state.files[idx - 1], { pushHistory: false }).catch(() => {});
      };
    }
    if ($('btnViewerNext')) {
      $('btnViewerNext').onclick = () => {
        const idx = state.files.findIndex((x) => x.id === state.previewFileId);
        if (idx !== -1 && idx < state.files.length - 1) {
          previewFile(state.files[idx + 1], { pushHistory: false }).catch(() => {});
        }
      };
    }
    document.addEventListener('keydown', (e) => {
      if ($('fileViewerPage')?.classList.contains('hidden')) return;
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'Escape') {
        closeFileViewer({ fromPopstate: false });
      } else if (e.key === 'ArrowLeft') {
        $('btnViewerPrev')?.click();
      } else if (e.key === 'ArrowRight') {
        $('btnViewerNext')?.click();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        $('btnViewerDownload')?.click();
      }
    });

    const closeModalById = (id) => {
      $(id)?.classList.add('hidden');
    };

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.onclick = () => closeModalById(btn.dataset.close);
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      if (backdrop.id === 'actionDialogModal') return;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModalById(backdrop.id);
      });
    });

    const emptyTrashBtn = $('btnEmptyTrash');
    if (emptyTrashBtn) {
      emptyTrashBtn.onclick = async () => {
        const confirmed = await openActionDialog({
          title: 'Empty Trash',
          message: 'Permanently delete all items in Trash from D1 & R2? This cannot be undone.',
          confirmText: 'Empty Trash',
          danger: true,
        });
        if (!confirmed) return;

        const prevFolders = [...state.folders];
        const prevFiles = [...state.files];
        state.folders = [];
        state.files = [];
        state.selectedKeys.clear();
        state.selectMode = false;
        renderItems();
        updateSelectionBar();
        showToast('Trash emptied');

        apiFetch('/api/trash', { method: 'DELETE' })
          .then(() => {
            clearIdbCache().catch(() => {});
            return loadProfile().catch(() => {});
          })
          .catch((err) => {
            if (state.view === 'trash') {
              state.folders = prevFolders;
              state.files = prevFiles;
              renderItems();
            }
            showToast(`Failed to empty Trash: ${err.message}`);
            loadItems(true).catch(() => {});
          });
      };
    }

    const isEditable = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    document.addEventListener('contextmenu', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });

    document.addEventListener('selectstart', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });

    document.addEventListener('copy', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });

    document.addEventListener('cut', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });

    document.addEventListener('dragstart', (e) => {
      if (e.target && e.target.tagName === 'IMG') e.preventDefault();
    });

    const getOrderedCards = () => Array.from(document.querySelectorAll('#itemsContainer .item-card[data-drag-id]'));

    const getCardKey = (card) => (card ? `${card.dataset.dragType}:${card.dataset.dragId}` : null);

    const syncKeyboardSelectionDom = () => {
      document.querySelectorAll('#itemsContainer .item-card[data-drag-id]').forEach((el) => {
        const key = getCardKey(el);
        const selected = state.selectedKeys.has(key);
        const focused = state.focusedKey === key;
        el.classList.toggle('is-selected', selected);
        el.classList.toggle('is-kb-focused', focused);
        let badge = el.querySelector('.item-select-check');
        if (selected && !badge) {
          badge = document.createElement('span');
          badge.className = 'item-select-check';
          badge.textContent = '✓';
          el.prepend(badge);
        } else if (!selected && badge) {
          badge.remove();
        }
      });
      updateSelectionBar();
    };

    const getGridColumnCount = (cards) => {
      if (state.viewMode === 'list' || cards.length <= 1) return 1;
      const firstTop = cards[0].offsetTop;
      let cols = 0;
      for (const c of cards) {
        if (Math.abs(c.offsetTop - firstTop) <= 4) cols++;
        else break;
      }
      return Math.max(1, cols);
    };

    const focusAndSelectIndex = (cards, nextIdx, extend = false) => {
      if (!cards.length) return;
      const clamped = Math.max(0, Math.min(cards.length - 1, nextIdx));
      const targetCard = cards[clamped];
      const targetKey = getCardKey(targetCard);
      state.focusedKey = targetKey;

      if (extend) {
        if (!state.anchorKey) state.anchorKey = targetKey;
        const anchorIdx = Math.max(0, cards.findIndex((c) => getCardKey(c) === state.anchorKey));
        const lo = Math.min(anchorIdx, clamped);
        const hi = Math.max(anchorIdx, clamped);
        state.selectedKeys.clear();
        for (let i = lo; i <= hi; i++) {
          const k = getCardKey(cards[i]);
          if (k) state.selectedKeys.add(k);
        }
        state.selectMode = state.selectedKeys.size > 0;
      } else {
        state.anchorKey = targetKey;
        state.selectedKeys.clear();
        state.selectedKeys.add(targetKey);
        state.selectMode = false;
      }

      syncKeyboardSelectionDom();
      targetCard.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    const resolveSingleTarget = () => {
      let key = null;
      if (state.selectedKeys.size === 1) {
        key = Array.from(state.selectedKeys)[0];
      } else if (state.selectedKeys.size === 0 && state.focusedKey) {
        key = state.focusedKey;
      }
      if (!key) return null;
      const idx = key.indexOf(':');
      if (idx === -1) return null;
      return { type: key.slice(0, idx), id: key.slice(idx + 1) };
    };

    const goUpParentFolder = () => {
      if (state.view !== 'all' || state.searchQuery) return false;
      if (state.shareMode) {
        if (state.breadcrumbs.length > 1) {
          const parent = state.breadcrumbs[state.breadcrumbs.length - 2];
          if (parent?.id) loadSharedFolder(parent.id);
          return true;
        }
        return false;
      }
      if (!state.folderId && state.breadcrumbs.length === 0) return false;
      const parentId = state.breadcrumbs.length > 1 ? state.breadcrumbs[state.breadcrumbs.length - 2].id : null;
      state.folderId = parentId || null;
      syncInternalUrl(state.folderId, null, true);
      loadItems().catch((err) => showToast(err.message));
      return true;
    };

    const deleteSelectedWithKeyboard = async () => {
      if (state.shareMode) return;
      const keys = state.selectedKeys.size > 0
        ? Array.from(state.selectedKeys)
        : (state.focusedKey ? [state.focusedKey] : []);
      if (!keys.length) return;

      if (keys.length === 1) {
        const idx = keys[0].indexOf(':');
        const type = keys[0].slice(0, idx);
        const id = keys[0].slice(idx + 1);
        const act = state.view === 'trash'
          ? (type === 'folder' ? 'purge-folder' : 'purge-file')
          : (type === 'folder' ? 'trash-folder' : 'trash-file');
        await runItemAction(act, id);
        clearSelection();
        return;
      }

      const items = keys.map((k) => {
        const idx = k.indexOf(':');
        return { type: k.slice(0, idx), id: k.slice(idx + 1) };
      });
      if (state.view === 'trash') {
        const ok = await openActionDialog({
          title: 'Delete Permanently',
          message: `Permanently delete ${items.length} selected item(s) from D1 & R2?`,
          confirmText: 'Delete',
          danger: true,
        });
        if (!ok) return;
        const removeSet = new Set(keys);
        state.folders = state.folders.filter((f) => !removeSet.has(`folder:${f.id}`));
        state.files = state.files.filter((f) => !removeSet.has(`file:${f.id}`));
        clearSelection();
        renderItems();
        showToast(`Deleted ${items.length} item(s)`);
        runWithConcurrency(items, 5, (it) =>
          apiFetch(`/api/${it.type === 'folder' ? 'folders' : 'files'}/${encodeURIComponent(it.id)}`, { method: 'DELETE' })
        ).then(() => {
          clearIdbCache().catch(() => {});
          return loadProfile().catch(() => {});
        }).catch((err) => {
          showToast(`Delete failed: ${err.message}`);
          loadItems(true).catch(() => {});
        });
      } else {
        const removeSet = new Set(keys);
        state.folders = state.folders.filter((f) => !removeSet.has(`folder:${f.id}`));
        state.files = state.files.filter((f) => !removeSet.has(`file:${f.id}`));
        clearSelection();
        renderItems();
        showToast(`Moved ${items.length} item(s) to Trash`);
        runWithConcurrency(items, 5, (it) =>
          apiFetch(`/api/${it.type === 'folder' ? 'folders' : 'files'}/${encodeURIComponent(it.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isTrashed: true }),
          })
        ).then(() => {
          clearIdbCache().catch(() => {});
          return loadProfile().catch(() => {});
        }).catch((err) => {
          showToast(err.message);
          loadItems(true).catch(() => {});
        });
      }
    };

    document.addEventListener('keydown', (e) => {
      if (!$('fileViewerPage')?.classList.contains('hidden')) return;

      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (openModals.length > 0) {
        if (e.key === 'Escape') {
          const topModal = openModals[openModals.length - 1];
          if (topModal.id !== 'actionDialogModal') {
            closeModalById(topModal.id);
          }
        }
        return;
      }

      if (isEditable(e.target)) {
        if (e.target.id === 'searchInput' && e.key === 'Escape') {
          e.preventDefault();
          if ($('searchInput').value) {
            $('btnClearSearch')?.click();
          } else {
            e.target.blur();
          }
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();

      if (mod && ['c', 'x', 'u', 's'].includes(keyLower)) {
        e.preventDefault();
        return;
      }

      if (e.key === '?' || (mod && keyLower === '/')) {
        e.preventDefault();
        $('shortcutsModal')?.classList.remove('hidden');
        return;
      }

      if ((mod && keyLower === 'f') || (!mod && !e.shiftKey && !e.altKey && e.key === '/')) {
        e.preventDefault();
        const searchEl = $('searchInput');
        if (searchEl) {
          searchEl.focus();
          searchEl.select();
        }
        return;
      }

      if (mod && keyLower === 'a') {
        e.preventDefault();
        const cards = getOrderedCards();
        if (!cards.length) return;
        state.selectMode = true;
        cards.forEach((c) => {
          const k = getCardKey(c);
          if (k) state.selectedKeys.add(k);
        });
        syncKeyboardSelectionDom();
        return;
      }

      if (e.key === 'Escape') {
        if (!$('itemContextMenu')?.classList.contains('hidden')) {
          closeItemContextMenu();
          return;
        }
        if (!$('newDropdown')?.classList.contains('hidden')) {
          $('newDropdown').classList.add('hidden');
          return;
        }
        if (state.selectedKeys.size > 0 || state.selectMode || state.focusedKey) {
          clearSelection();
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (e.altKey && e.key === 'ArrowLeft') {
          e.preventDefault();
          goUpParentFolder();
          return;
        }
        const cards = getOrderedCards();
        if (!cards.length) return;
        e.preventDefault();
        const cols = getGridColumnCount(cards);
        const curKey = state.focusedKey || (state.selectedKeys.size === 1 ? Array.from(state.selectedKeys)[0] : null);
        const curIdx = curKey ? cards.findIndex((c) => getCardKey(c) === curKey) : -1;
        let nextIdx = 0;
        if (curIdx === -1) {
          nextIdx = (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? cards.length - 1 : 0;
        } else if (e.key === 'ArrowRight') {
          nextIdx = curIdx + 1;
        } else if (e.key === 'ArrowLeft') {
          nextIdx = curIdx - 1;
        } else if (e.key === 'ArrowDown') {
          nextIdx = curIdx + cols;
        } else if (e.key === 'ArrowUp') {
          nextIdx = curIdx - cols;
        }
        focusAndSelectIndex(cards, nextIdx, e.shiftKey);
        return;
      }

      if (e.key === 'Home' || e.key === 'End') {
        const cards = getOrderedCards();
        if (!cards.length) return;
        e.preventDefault();
        focusAndSelectIndex(cards, e.key === 'Home' ? 0 : cards.length - 1, e.shiftKey);
        return;
      }

      if (e.key === 'Enter' && !mod) {
        const target = resolveSingleTarget();
        if (!target) return;
        e.preventDefault();
        if (e.altKey) {
          runItemAction(target.type === 'folder' ? 'info-folder' : 'info-file', target.id);
        } else {
          runItemAction(target.type === 'folder' ? 'open-folder' : 'preview-file', target.id);
        }
        return;
      }

      if (e.key === ' ' && !mod && !e.shiftKey && !e.altKey) {
        const target = resolveSingleTarget();
        if (!target) return;
        e.preventDefault();
        runItemAction(target.type === 'folder' ? 'info-folder' : 'preview-file', target.id);
        return;
      }

      if (e.key === 'Backspace' && !mod) {
        if (goUpParentFolder()) e.preventDefault();
        return;
      }

      if (e.key === 'F2' && !mod) {
        if (state.shareMode || state.view === 'trash') return;
        const target = resolveSingleTarget();
        if (!target) return;
        e.preventDefault();
        runItemAction(target.type === 'folder' ? 'rename-folder' : 'rename-file', target.id);
        return;
      }

      if (e.key === 'Delete' && !mod) {
        e.preventDefault();
        deleteSelectedWithKeyboard().catch((err) => showToast(err.message));
        return;
      }

      if (e.shiftKey && !mod && !e.altKey && keyLower === 'n') {
        if (state.shareMode || state.view !== 'all') return;
        e.preventDefault();
        createFolder().catch((err) => showToast(err.message));
        return;
      }

      if (e.shiftKey && !mod && !e.altKey && keyLower === 'u') {
        if (state.shareMode || state.view !== 'all') return;
        e.preventDefault();
        $('fileInput')?.click();
        return;
      }

      if ((mod || e.shiftKey) && !e.altKey && keyLower === 'd') {
        const target = resolveSingleTarget();
        if (!target || target.type !== 'file') return;
        e.preventDefault();
        runItemAction('download-file', target.id);
        return;
      }

      if (!mod && !e.shiftKey && !e.altKey) {
        if (keyLower === 'v') {
          e.preventDefault();
          if (state.viewMode === 'grid') $('btnViewList')?.click();
          else $('btnViewGrid')?.click();
        } else if (keyLower === 'r') {
          e.preventDefault();
          loadItems(true).catch((err) => showToast(err.message));
        } else if (keyLower === 's' && !state.shareMode) {
          const target = resolveSingleTarget();
          if (target && target.type === 'file') {
            e.preventDefault();
            runItemAction('star-file', target.id);
          }
        } else if (keyLower === 'i') {
          const target = resolveSingleTarget();
          if (target) {
            e.preventDefault();
            runItemAction(target.type === 'folder' ? 'info-folder' : 'info-file', target.id);
          }
        }
      }
    });

    const clearDropHighlights = () => {
      document.querySelectorAll('.drop-target').forEach((el) => el.classList.remove('drop-target'));
    };

    const isExternalFileDrag = (e) => {
      if (state.dragItem) return false;
      const types = e.dataTransfer?.types;
      return Boolean(types && Array.from(types).includes('Files'));
    };

    const itemsEl = $('itemsContainer');
    itemsEl.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.item-card[draggable="true"]');
      if (!card) return;
      state.dragItem = {
        type: card.dataset.dragType,
        id: card.dataset.dragId,
        name: card.dataset.dragName || 'item',
      };
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', `${state.dragItem.type}:${state.dragItem.id}`);
      }
    });

    itemsEl.addEventListener('dragend', () => {
      state.dragItem = null;
      document.querySelectorAll('.item-card.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
      clearDropHighlights();
      $('dropOverlay').classList.add('hidden');
    });

    itemsEl.addEventListener('dragover', (e) => {
      const folderCard = e.target.closest('.item-card[data-drop-folder]');
      if (!folderCard) return;
      const targetId = folderCard.dataset.dropFolder;
      if (state.dragItem && state.dragItem.type === 'folder' && state.dragItem.id === targetId) return;
      if (!state.dragItem && !isExternalFileDrag(e)) return;

      e.preventDefault();
      e.stopPropagation();
      $('dropOverlay').classList.add('hidden');
      if (e.dataTransfer) e.dataTransfer.dropEffect = state.dragItem ? 'move' : 'copy';
      clearDropHighlights();
      folderCard.classList.add('drop-target');
    });

    itemsEl.addEventListener('dragleave', (e) => {
      const folderCard = e.target.closest('.item-card[data-drop-folder]');
      if (folderCard && !folderCard.contains(e.relatedTarget)) {
        folderCard.classList.remove('drop-target');
      }
    });

    itemsEl.addEventListener('drop', (e) => {
      const folderCard = e.target.closest('.item-card[data-drop-folder]');
      if (!folderCard) return;
      e.preventDefault();
      e.stopPropagation();
      clearDropHighlights();
      $('dropOverlay').classList.add('hidden');

      const targetId = folderCard.dataset.dropFolder;
      const targetName = folderCard.dataset.dragName || 'folder';

      if (state.dragItem) {
        const dragged = state.dragItem;
        state.dragItem = null;
        if (dragged.type === 'folder' && dragged.id === targetId) return;
        moveItem(dragged.type, dragged.id, targetId, `"${targetName}"`).catch((err) => showToast(err.message));
      } else if (isExternalFileDrag(e)) {
        uploadDroppedDataTransfer(e.dataTransfer, targetId).catch((err) => showToast(err.message));
      }
    });

    const breadcrumbsEl = $('breadcrumbs');
    breadcrumbsEl.addEventListener('dragover', (e) => {
      if (!state.dragItem) return;
      const crumb = e.target.closest('.crumb-btn[data-folder]');
      if (!crumb) return;
      const targetId = crumb.dataset.folder || null;
      if (targetId === (state.folderId || null)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      clearDropHighlights();
      crumb.classList.add('drop-target');
    });

    breadcrumbsEl.addEventListener('dragleave', (e) => {
      const crumb = e.target.closest('.crumb-btn[data-folder]');
      if (crumb && !crumb.contains(e.relatedTarget)) crumb.classList.remove('drop-target');
    });

    breadcrumbsEl.addEventListener('drop', (e) => {
      if (!state.dragItem) return;
      const crumb = e.target.closest('.crumb-btn[data-folder]');
      if (!crumb) return;
      e.preventDefault();
      clearDropHighlights();
      const targetId = crumb.dataset.folder || null;
      if (targetId === (state.folderId || null)) return;
      const dragged = state.dragItem;
      state.dragItem = null;
      moveItem(dragged.type, dragged.id, targetId, `"${crumb.textContent.trim()}"`).catch((err) => showToast(err.message));
    });

    document.querySelectorAll('[data-view="trash"]').forEach((trashEl) => {
      trashEl.addEventListener('dragover', (e) => {
        if (!state.dragItem) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearDropHighlights();
        trashEl.classList.add('drop-target');
      });
      trashEl.addEventListener('dragleave', (e) => {
        if (!trashEl.contains(e.relatedTarget)) trashEl.classList.remove('drop-target');
      });
      trashEl.addEventListener('drop', (e) => {
        if (!state.dragItem) return;
        e.preventDefault();
        clearDropHighlights();
        const dragged = state.dragItem;
        state.dragItem = null;
        trashItem(dragged.type, dragged.id).catch((err) => showToast(err.message));
      });
    });

    function openStageContextMenu(clientX, clientY) {
      const menu = $('itemContextMenu');
      const sorts = [
        { key: 'name_asc', label: 'Name (A → Z)', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5h10"/><path d="M11 9h7"/><path d="M11 13h4"/><path d="M3 17l3 3 3-3"/><path d="M6 18V4"/></svg>' },
        { key: 'name_desc', label: 'Name (Z → A)', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5h4"/><path d="M11 9h7"/><path d="M11 13h10"/><path d="M3 7l3-3 3 3"/><path d="M6 6v14"/></svg>' },
        { key: 'date_desc', label: 'Newest First', icon: SVG.clock },
        { key: 'size_desc', label: 'Largest Size', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>' },
      ];

      const sortItems = sorts
        .map(
          (s) => `
          <button type="button" class="ctx-item ${state.sortBy === s.key ? 'is-active' : ''}" data-stage-sort="${s.key}">
            ${s.icon}
            <span>${s.label}</span>
            <span class="ctx-item-check">${state.sortBy === s.key ? '✓' : ''}</span>
          </button>`
        )
        .join('');

      menu.innerHTML = `
        <div class="ctx-handle"></div>
        <div class="ctx-header">${state.view === 'all' ? 'Current Folder' : 'Drive Actions'}</div>
        <div class="ctx-group">
          <button type="button" class="ctx-item" data-stage-act="new-folder">${SVG.folderPlus}<span>New Folder</span></button>
          <button type="button" class="ctx-item" data-stage-act="upload-file">${SVG.uploadFile}<span>Upload Files</span></button>
          <button type="button" class="ctx-item" data-stage-act="upload-folder">${SVG.uploadFolder}<span>Upload Folder</span></button>
        </div>
        <div class="ctx-group">${sortItems}</div>
        <div class="ctx-group">
          <button type="button" class="ctx-item" data-stage-act="refresh">${SVG.restore}<span>Sync with Cloud</span></button>
        </div>
        <button type="button" class="ctx-cancel-btn" data-ctx-cancel>Cancel</button>
      `;

      menu.classList.remove('hidden');
      if (isMobileViewport()) {
        menu.style.left = '';
        menu.style.top = '';
        if ($('ctxBackdrop')) $('ctxBackdrop').classList.remove('hidden');
      } else {
        if ($('ctxBackdrop')) $('ctxBackdrop').classList.add('hidden');
        const mw = menu.offsetWidth || 235;
        const mh = menu.offsetHeight || 320;
        const maxLeft = window.innerWidth - mw - 12;
        const maxTop = window.innerHeight - mh - 12;
        menu.style.left = `${Math.max(12, Math.min(clientX, maxLeft))}px`;
        menu.style.top = `${Math.max(12, Math.min(clientY, maxTop))}px`;
      }

      menu.onclick = (ev) => {
        ev.stopPropagation();
        if (ev.target.closest('[data-ctx-cancel]')) {
          closeItemContextMenu();
          return;
        }
        const sortBtn = ev.target.closest('[data-stage-sort]');
        if (sortBtn) {
          state.sortBy = sortBtn.dataset.stageSort;
          closeItemContextMenu();
          renderItems();
          return;
        }
        const actBtn = ev.target.closest('[data-stage-act]');
        if (!actBtn) return;
        const act = actBtn.dataset.stageAct;
        closeItemContextMenu();
        if (act === 'new-folder') createFolder().catch((err) => showToast(err.message));
        else if (act === 'upload-file') $('fileInput').click();
        else if (act === 'upload-folder') $('folderInput')?.click();
        else if (act === 'refresh') loadItems(true).catch((err) => showToast(err.message));
      };
    }

    const mobileFab = $('mobileFabNew');
    if (mobileFab) {
      mobileFab.onclick = (e) => {
        e.stopPropagation();
        openStageContextMenu(0, 0);
      };
    }

    const stage = $('driveStage');
    let marqueeState = null;

    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest('.item-card, button, a, input, .auth-banner-simple')) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const baseKeys = (e.ctrlKey || e.metaKey || e.shiftKey) ? new Set(state.selectedKeys) : new Set();

      marqueeState = {
        startX,
        startY,
        baseKeys,
        box: null,
      };
    });

    document.addEventListener('pointermove', (e) => {
      if (!marqueeState) return;
      const dx = e.clientX - marqueeState.startX;
      const dy = e.clientY - marqueeState.startY;
      if (!marqueeState.box && Math.hypot(dx, dy) < 6) return;

      if (!marqueeState.box) {
        const box = document.createElement('div');
        box.className = 'marquee-box';
        document.body.appendChild(box);
        marqueeState.box = box;
      }

      const left = Math.min(marqueeState.startX, e.clientX);
      const top = Math.min(marqueeState.startY, e.clientY);
      const width = Math.abs(dx);
      const height = Math.abs(dy);
      marqueeState.box.style.left = `${left}px`;
      marqueeState.box.style.top = `${top}px`;
      marqueeState.box.style.width = `${width}px`;
      marqueeState.box.style.height = `${height}px`;

      const right = left + width;
      const bottom = top + height;
      const nextKeys = new Set(marqueeState.baseKeys);

      document.querySelectorAll('#itemsContainer .item-card[data-drag-id]').forEach((card) => {
        const r = card.getBoundingClientRect();
        const hits = !(r.right < left || r.left > right || r.bottom < top || r.top > bottom);
        const key = `${card.dataset.dragType}:${card.dataset.dragId}`;
        if (hits) nextKeys.add(key);
        const isSel = nextKeys.has(key);
        card.classList.toggle('is-selected', isSel);
        const badge = card.querySelector('.item-select-check');
        if (isSel && !badge) {
          const b = document.createElement('span');
          b.className = 'item-select-check';
          b.textContent = '✓';
          card.prepend(b);
        } else if (!isSel && badge) {
          badge.remove();
        }
      });
      state.selectedKeys = nextKeys;
      updateSelectionBar();
    });

    document.addEventListener('pointerup', () => {
      if (!marqueeState) return;
      if (marqueeState.box) {
        marqueeState.box.remove();
        if (state.selectedKeys.size > 0) state.selectMode = true;
        updateSelectionBar();
      } else if (state.selectedKeys.size > 0 && !state.selectMode) {
        clearSelection();
      }
      marqueeState = null;
    });

    if ($('btnClearSelection')) {
      $('btnClearSelection').onclick = clearSelection;
    }

    if ($('selectionActions')) {
      $('selectionActions').onclick = async (e) => {
        const btn = e.target.closest('[data-sel-act]');
        if (!btn) return;
        const act = btn.dataset.selAct;

        if (act === 'select-all') {
          state.selectMode = true;
          state.folders.forEach((f) => state.selectedKeys.add(`folder:${f.id}`));
          state.files.forEach((f) => state.selectedKeys.add(`file:${f.id}`));
          renderItems();
          return;
        }

        const items = Array.from(state.selectedKeys).map((k) => {
          const idx = k.indexOf(':');
          return { type: k.slice(0, idx), id: k.slice(idx + 1) };
        });
        if (!items.length) return;

        try {
          if (act === 'save-selected') {
            for (const it of items) {
              await saveSharedItemToMyDrive(it.type, it.id, it.type);
            }
            clearSelection();
          } else if (act === 'trash-selected' || act === 'restore-selected') {
            const isTrashed = act === 'trash-selected';
            const prevFolders = [...state.folders];
            const prevFiles = [...state.files];
            const prevView = state.view;
            const prevFolderId = state.folderId;
            const removeSet = new Set(items.map((it) => `${it.type}:${it.id}`));
            state.folders = state.folders.filter((f) => !removeSet.has(`folder:${f.id}`));
            state.files = state.files.filter((f) => !removeSet.has(`file:${f.id}`));
            clearSelection();
            renderItems();
            showToast(isTrashed ? `Moved ${items.length} item(s) to Trash` : `Restored ${items.length} item(s)`);

            runWithConcurrency(items, 5, (it) =>
              apiFetch(`/api/${it.type === 'folder' ? 'folders' : 'files'}/${encodeURIComponent(it.id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isTrashed }),
              })
            )
              .then(() => {
                clearIdbCache().catch(() => {});
                return loadProfile().catch(() => {});
              })
              .catch((err) => {
                if (state.view === prevView && state.folderId === prevFolderId) {
                  state.folders = prevFolders;
                  state.files = prevFiles;
                  renderItems();
                }
                showToast(err.message);
                loadItems(true).catch(() => {});
              });
          } else if (act === 'purge-selected') {
            const ok = await openActionDialog({
              title: 'Delete Permanently',
              message: `Permanently delete ${items.length} selected item(s) from D1 & R2?`,
              confirmText: 'Delete',
              danger: true,
            });
            if (!ok) return;
            const prevFolders = [...state.folders];
            const prevFiles = [...state.files];
            const prevView = state.view;
            const prevFolderId = state.folderId;
            const removeSet = new Set(items.map((it) => `${it.type}:${it.id}`));
            state.folders = state.folders.filter((f) => !removeSet.has(`folder:${f.id}`));
            state.files = state.files.filter((f) => !removeSet.has(`file:${f.id}`));
            clearSelection();
            renderItems();
            showToast(`Deleted ${items.length} item(s)`);

            runWithConcurrency(items, 5, (it) =>
              apiFetch(`/api/${it.type === 'folder' ? 'folders' : 'files'}/${encodeURIComponent(it.id)}`, {
                method: 'DELETE',
              })
            )
              .then(() => {
                clearIdbCache().catch(() => {});
                return loadProfile().catch(() => {});
              })
              .catch((err) => {
                if (state.view === prevView && state.folderId === prevFolderId) {
                  state.folders = prevFolders;
                  state.files = prevFiles;
                  renderItems();
                }
                showToast(`Delete failed: ${err.message}`);
                loadItems(true).catch(() => {});
              });
          }
        } catch (err) {
          showToast(err.message);
        }
      };
    }

    stage.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.item-card')) return;
      e.preventDefault();
      openStageContextMenu(e.clientX, e.clientY);
    });
    stage.addEventListener('dragover', (e) => {
      if (!isExternalFileDrag(e)) return;
      e.preventDefault();
      $('dropOverlay').classList.remove('hidden');
    });
    stage.addEventListener('dragleave', (e) => {
      if (!stage.contains(e.relatedTarget)) $('dropOverlay').classList.add('hidden');
    });
    stage.addEventListener('drop', (e) => {
      if (!isExternalFileDrag(e)) return;
      e.preventDefault();
      $('dropOverlay').classList.add('hidden');
      uploadDroppedDataTransfer(e.dataTransfer).catch((err) => showToast(err.message));
    });

    document.addEventListener('click', () => {
      $('newDropdown').classList.add('hidden');
      closeItemContextMenu();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeItemContextMenu();
    });

    const wsFilterBar = $('workspaceFilterBar');
    if (wsFilterBar) {
      wsFilterBar.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-ws-filter]');
        if (!pill) return;
        const nextFilter = pill.dataset.wsFilter || 'all';
        workspaceState.appFilter = nextFilter;
        workspaceState.visibleCount = WORKSPACE_PAGE_SIZE;
        wsFilterBar.querySelectorAll('.workspace-filter-pill').forEach((btn) => {
          btn.classList.toggle('active', btn === pill);
        });
        renderWorkspaceSection();
      });
    }

    const wsContainer = $('workspaceProjectsContainer');
    if (wsContainer) {
      wsContainer.addEventListener('click', (e) => {
        const card = e.target.closest('[data-ws-url]');
        if (!card) return;
        window.open(card.dataset.wsUrl, '_blank', 'noopener,noreferrer');
      });
      wsContainer.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest('[data-ws-url]');
        if (!card) return;
        e.preventDefault();
        window.open(card.dataset.wsUrl, '_blank', 'noopener,noreferrer');
      });
    }

    const wsSentinel = $('workspaceLoadMoreSentinel');
    if (wsSentinel && 'IntersectionObserver' in window) {
      workspaceState.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            loadMoreWorkspaceProjects().catch(() => {});
          }
        },
        { rootMargin: '160px 0px' }
      );
      workspaceState.observer.observe(wsSentinel);
    }

    let syncInFlight = false;
    const syncSharedSession = async () => {
      if (syncInFlight) return;
      syncInFlight = true;
      try {
        const currentToken = getAuthToken();
        if (currentToken && currentToken !== state.lastToken) {
          await clearIdbCache();
          state.view = 'all';
          state.folderId = null;
          state.searchQuery = '';
          const ok = await loadProfile();
          if (ok) await loadItems(true);
        } else if (!currentToken && (state.user || state.lastToken)) {
          resetSessionState();
        }
      } finally {
        syncInFlight = false;
      }
    };

    window.addEventListener('focus', () => { syncSharedSession(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncSharedSession();
    });
    window.addEventListener('storage', () => { syncSharedSession(); });
    if (authBroadcast) {
      authBroadcast.onmessage = () => { syncSharedSession(); };
    }

    window.addEventListener('message', (e) => {
      if (e.origin !== 'https://spac2.com' && e.origin !== 'https://sever.spac2.com') return;
      const msg = e.data;
      if (msg && msg.type === 'spac2_auth' && typeof msg.token === 'string' && msg.token.trim()) {
        setAuthToken(msg.token.trim());
        syncSharedSession();
      }
    });
  }

  async function initWebGpuAmbient() {
    const canvas = $('webgpuAmbient');
    if (!canvas || !navigator.gpu) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' });
      if (!adapter) return;
      const device = await adapter.requestDevice();
      const context = canvas.getContext('webgpu');
      if (!context) return;

      const format = navigator.gpu.getPreferredCanvasFormat();
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.max(1, Math.floor(window.innerWidth * 0.5 * dpr));
        canvas.height = Math.max(1, Math.floor(window.innerHeight * 0.5 * dpr));
        context.configure({ device, format, alphaMode: 'premultiplied' });
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });

      const shaderCode = `
        struct Uniforms { time: f32, aspect: f32, isDark: f32, _p2: f32 };
        @group(0) @binding(0) var<uniform> u: Uniforms;

        struct VsOut { @builtin(position) pos: vec4<f32>, @location(0) uv: vec2<f32> };
        @vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
          var pts = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
          var out: VsOut;
          out.pos = vec4<f32>(pts[i], 0.0, 1.0);
          out.uv = pts[i] * 0.5 + 0.5;
          return out;
        }

        @fragment fn fs(in: VsOut) -> @location(0) vec4<f32> {
          let t = u.time * 0.22;
          let p = vec2<f32>((in.uv.x - 0.5) * u.aspect, in.uv.y - 0.5);
          let c1 = vec2<f32>(0.36 * sin(t), 0.24 * cos(t * 0.8));
          let c2 = vec2<f32>(-0.34 * cos(t * 0.7), -0.26 * sin(t * 0.9));
          let g1 = exp(-dot(p - c1, p - c1) * 3.2);
          let g2 = exp(-dot(p - c2, p - c2) * 3.6);
          let lightBase = vec3<f32>(0.949, 0.949, 0.969);
          let darkBase = vec3<f32>(0.047, 0.047, 0.059);
          let base = mix(lightBase, darkBase, u.isDark);
          let warm = vec3<f32>(0.988, 0.518, 0.141);
          let cool = mix(vec3<f32>(0.88, 0.91, 0.98), vec3<f32>(0.12, 0.14, 0.22), u.isDark);
          let col = mix(base, warm, g1 * mix(0.11, 0.14, u.isDark)) + (cool - base) * (g2 * 0.16);
          return vec4<f32>(col, 1.0);
        }
      `;

      const module = device.createShaderModule({ code: shaderCode });
      const pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format }] },
        primitive: { topology: 'triangle-list' },
      });

      const uniformBuffer = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const bindGroup = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
      });

      canvas.classList.add('ready');
      const start = performance.now();
      let rafId = 0;

      const frame = (now) => {
        if (document.hidden) {
          rafId = 0;
          return;
        }
        const t = (now - start) * 0.001;
        const aspect = canvas.width / Math.max(1, canvas.height);
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1.0 : 0.0;
        device.queue.writeBuffer(uniformBuffer, 0, new Float32Array([t, aspect, isDark, 0]));
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginRenderPass({
          colorAttachments: [{
            view: context.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: { r: 0.949, g: 0.949, b: 0.969, a: 1 },
          }],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);
        rafId = requestAnimationFrame(frame);
      };

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !rafId) rafId = requestAnimationFrame(frame);
      });
      rafId = requestAnimationFrame(frame);
    } catch {
      // Graceful CSS fallback
    }
  }

  async function init() {
    initWebGpuAmbient();
    consumeUrlAuthToken();
    const shareToken = new URLSearchParams(location.search).get('share');
    if (shareToken) {
      await initShareView(shareToken);
      return;
    }

    bindEvents();
    pruneIdbCache();

    const initParams = new URLSearchParams(location.search);
    const initFolder = initParams.get('folder');
    const initFile = initParams.get('file');
    if (initFolder) state.folderId = initFolder;

    window.addEventListener('popstate', () => {
      const p = new URLSearchParams(location.search);
      if (state.shareMode) return;
      if (!state.user) return;

      const popFile = p.get('file');
      if (popFile) {
        resolveFileById(popFile).then((f) => {
          if (f) previewFile(f, { pushHistory: false }).catch(() => {});
        });
        return;
      }
      if (!$('fileViewerPage')?.classList.contains('hidden')) {
        closeFileViewer({ fromPopstate: true });
      }

      state.view = 'all';
      state.folderId = p.get('folder') || null;
      loadItems();
    });

    const ok = await loadProfile();
    if (ok) {
      await loadItems();
      if (initFile) {
        const targetFile = await resolveFileById(initFile);
        if (targetFile) previewFile(targetFile, { pushHistory: false }).catch(() => {});
      }
    } else {
      await clearIdbCache();
    }
  }

  init();
})();
