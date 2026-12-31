/* TemplateMenu v5.0.0 — Shared core helpers (zero external deps, ATN-safe DOM) */
(function (global) {
  'use strict';

  const EXTENSION_VERSION = '5.0.0';

  const SUPPORTED_LANGS = [
    { code: 'ar', label: 'العربية (Arabic)', rtl: true },
    { code: 'az', label: 'Azərbaycanca' },
    { code: 'de', label: 'Deutsch' },
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' },
    { code: 'hi', label: 'हिन्दी (Hindi)' },
    { code: 'id', label: 'Bahasa Indonesia' },
    { code: 'it', label: 'Italiano' },
    { code: 'ja', label: '日本語 (Japanese)' },
    { code: 'kk', label: 'Қазақша' },
    { code: 'ko', label: '한국어 (Korean)' },
    { code: 'ky', label: 'Кыргызча' },
    { code: 'pt_BR', label: 'Português (BR)' },
    { code: 'ru', label: 'Русский' },
    { code: 'tr', label: 'Türkçe' },
    { code: 'uk', label: 'Українська' },
    { code: 'zh_CN', label: '中文 (Simplified)' },
    { code: 'zh_TW', label: '繁體中文 (Traditional)' }
  ];

  const DEFAULT_SETTINGS = {
    lang: 'auto',
    darkMode: false,
    compactMode: false,
    rememberFolders: true,
    defaultFoldersOpen: false,
    sortOrder: 'default',       // 'default' | 'az' | 'za' | 'newest'
    pinnedRecentsCount: 2,      // 0..10
    showRecents: true,
    maxRecents: 10,             // 3..30
    showFavs: true,
    maxFavs: 0,                 // 0 = unlimited
    showOpenNewBtn: true,
    recipientMode: 'merge',     // 'merge' | 'keep' | 'replace'
    subjectMode: 'ifEmpty',     // 'ifEmpty' | 'replace' | 'keep'
    bodyPosition: 'top',        // 'top' | 'bottom' | 'replaceKeepSig'
    separatorMode: 'blank',     // 'none' | 'blank' | 'line'
    enablePlaceholders: true,
    customVars: [],             // [{ key, value }]
    templateRules: {},          // { [templateKey]: { recipientMode, subjectMode, bodyPosition, separatorMode } }
    customTemplates: [],        // [{ id, subject, to, cc, bcc, body, updatedAt }]
    recents: [],                // array of template keys (or legacy subjects)
    favorites: [],              // array of template keys (or legacy subjects)
    collapsedFolders: {}        // { [folderKey]: boolean }
  };

  let activeDict = null;
  let fallbackEnDict = null;
  let activeLangCode = 'en';

  async function loadSettings() {
    const raw = await messenger.storage.local.get(DEFAULT_SETTINGS);
    const merged = Object.assign({}, DEFAULT_SETTINGS, raw);
    merged.pinnedRecentsCount = clampInt(merged.pinnedRecentsCount, 0, 10, 2);
    merged.maxRecents = clampInt(merged.maxRecents, 3, 30, 10);
    merged.maxFavs = clampInt(merged.maxFavs, 0, 50, 0);
    if (!Array.isArray(merged.customVars)) merged.customVars = [];
    if (!Array.isArray(merged.customTemplates)) merged.customTemplates = [];
    if (!Array.isArray(merged.recents)) merged.recents = [];
    if (!Array.isArray(merged.favorites)) merged.favorites = [];
    if (!merged.templateRules || typeof merged.templateRules !== 'object') merged.templateRules = {};
    if (!merged.collapsedFolders || typeof merged.collapsedFolders !== 'object') merged.collapsedFolders = {};
    return merged;
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function resolveEffectiveLang(langSetting) {
    if (langSetting && langSetting !== 'auto') return langSetting;
    try {
      const ui = (messenger.i18n.getUILanguage() || 'en').replace('-', '_');
      if (SUPPORTED_LANGS.some(l => l.code === ui)) return ui;
      const base = ui.split('_')[0];
      const match = SUPPORTED_LANGS.find(l => l.code === base || l.code.startsWith(base + '_'));
      if (match) return match.code;
    } catch (_) {}
    return 'en';
  }

  async function fetchLocaleDict(code) {
    try {
      const url = messenger.runtime.getURL(`_locales/${code}/messages.json`);
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch (e) {
      console.error('Locale load error:', code, e);
    }
    return null;
  }

  async function initLocale(langSetting) {
    activeLangCode = resolveEffectiveLang(langSetting);
    if (!fallbackEnDict) {
      fallbackEnDict = await fetchLocaleDict('en');
    }
    if (langSetting && langSetting !== 'auto') {
      activeDict = await fetchLocaleDict(langSetting);
    } else {
      activeDict = await fetchLocaleDict(activeLangCode);
    }
    const langInfo = SUPPORTED_LANGS.find(l => l.code === activeLangCode);
    const isRtl = Boolean(langInfo && langInfo.rtl);
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = activeLangCode.replace('_', '-');
    return activeLangCode;
  }

  function t(key, subs) {
    let msg = '';
    if (activeDict && activeDict[key] && activeDict[key].message) {
      msg = activeDict[key].message;
    } else {
      try {
        msg = messenger.i18n.getMessage(key) || '';
      } catch (_) {}
    }
    if (!msg && fallbackEnDict && fallbackEnDict[key] && fallbackEnDict[key].message) {
      msg = fallbackEnDict[key].message;
    }
    if (!msg) msg = key;

    if (subs !== undefined && subs !== null) {
      const list = Array.isArray(subs) ? subs : [subs];
      list.forEach((val, idx) => {
        msg = msg.replace(new RegExp(`\\{${idx}\\}`, 'g'), String(val));
      });
    }
    return msg;
  }

  function getActiveLangTag() {
    return activeLangCode.replace('_', '-');
  }

  /* ---------- Safe Inline SVG Icons (pure DOM NS elements) ---------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICON_PATHS = {
    search: [
      ['circle', { cx: '11', cy: '11', r: '7' }],
      ['line', { x1: '20', y1: '20', x2: '16.65', y2: '16.65' }]
    ],
    x: [
      ['line', { x1: '18', y1: '6', x2: '6', y2: '18' }],
      ['line', { x1: '6', y1: '6', x2: '18', y2: '18' }]
    ],
    'chevron-down': [
      ['polyline', { points: '6 9 12 15 18 9' }]
    ],
    'chevron-right': [
      ['polyline', { points: '9 6 15 12 9 18' }]
    ],
    folder: [
      ['path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z' }]
    ],
    clock: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['polyline', { points: '12 7 12 12 15.5 14' }]
    ],
    star: [
      ['polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }]
    ],
    'star-filled': [
      ['polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2', fill: 'currentColor' }]
    ],
    paperclip: [
      ['path', { d: 'M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48' }]
    ],
    'external-link': [
      ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }],
      ['polyline', { points: '15 3 21 3 21 9' }],
      ['line', { x1: '10', y1: '14', x2: '21', y2: '3' }]
    ],
    settings: [
      ['circle', { cx: '12', cy: '12', r: '3' }],
      ['path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' }]
    ],
    sliders: [
      ['line', { x1: '4', y1: '21', x2: '4', y2: '14' }],
      ['line', { x1: '4', y1: '10', x2: '4', y2: '3' }],
      ['line', { x1: '12', y1: '21', x2: '12', y2: '12' }],
      ['line', { x1: '12', y1: '8', x2: '12', y2: '3' }],
      ['line', { x1: '20', y1: '21', x2: '20', y2: '16' }],
      ['line', { x1: '20', y1: '12', x2: '20', y2: '3' }],
      ['line', { x1: '1', y1: '14', x2: '7', y2: '14' }],
      ['line', { x1: '9', y1: '8', x2: '15', y2: '8' }],
      ['line', { x1: '17', y1: '16', x2: '23', y2: '16' }]
    ],
    list: [
      ['line', { x1: '8', y1: '6', x2: '21', y2: '6' }],
      ['line', { x1: '8', y1: '12', x2: '21', y2: '12' }],
      ['line', { x1: '8', y1: '18', x2: '21', y2: '18' }],
      ['line', { x1: '3', y1: '6', x2: '3.01', y2: '6' }],
      ['line', { x1: '3', y1: '12', x2: '3.01', y2: '12' }],
      ['line', { x1: '3', y1: '18', x2: '3.01', y2: '18' }]
    ],
    zap: [
      ['polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }]
    ],
    'file-plus': [
      ['path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' }],
      ['polyline', { points: '14 2 14 8 20 8' }],
      ['line', { x1: '12', y1: '18', x2: '12', y2: '12' }],
      ['line', { x1: '9', y1: '15', x2: '15', y2: '15' }]
    ],
    target: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['circle', { cx: '12', cy: '12', r: '5' }],
      ['circle', { cx: '12', cy: '12', r: '1.5', fill: 'currentColor' }]
    ],
    info: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['line', { x1: '12', y1: '16', x2: '12', y2: '12' }],
      ['line', { x1: '12', y1: '8', x2: '12.01', y2: '8' }]
    ],
    'help-circle': [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['path', { d: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3' }],
      ['line', { x1: '12', y1: '17', x2: '12.01', y2: '17' }]
    ],
    keyboard: [
      ['rect', { x: '2', y: '5', width: '20', height: '14', rx: '2' }],
      ['line', { x1: '6', y1: '9', x2: '6.01', y2: '9' }],
      ['line', { x1: '10', y1: '9', x2: '10.01', y2: '9' }],
      ['line', { x1: '14', y1: '9', x2: '14.01', y2: '9' }],
      ['line', { x1: '18', y1: '9', x2: '18.01', y2: '9' }],
      ['line', { x1: '6', y1: '13', x2: '6.01', y2: '13' }],
      ['line', { x1: '18', y1: '13', x2: '18.01', y2: '13' }],
      ['line', { x1: '9', y1: '15', x2: '15', y2: '15' }]
    ],
    plus: [
      ['line', { x1: '12', y1: '5', x2: '12', y2: '19' }],
      ['line', { x1: '5', y1: '12', x2: '19', y2: '12' }]
    ],
    edit: [
      ['path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }],
      ['path', { d: 'M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' }]
    ],
    trash: [
      ['polyline', { points: '3 6 5 6 21 6' }],
      ['path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }],
      ['path', { d: 'M10 11v6' }],
      ['path', { d: 'M14 11v6' }],
      ['path', { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' }]
    ],
    download: [
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
      ['polyline', { points: '7 10 12 15 17 10' }],
      ['line', { x1: '12', y1: '15', x2: '12', y2: '3' }]
    ],
    upload: [
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
      ['polyline', { points: '17 8 12 3 7 8' }],
      ['line', { x1: '12', y1: '3', x2: '12', y2: '15' }]
    ],
    'rotate-ccw': [
      ['polyline', { points: '1 4 1 10 7 10' }],
      ['path', { d: 'M3.51 15a9 9 0 1 0 2.13-9.36L1 10' }]
    ],
    check: [
      ['polyline', { points: '20 6 9 17 4 12' }]
    ],
    clipboard: [
      ['path', { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' }],
      ['rect', { x: '8', y: '2', width: '8', height: '4', rx: '1' }]
    ]
  };

  function createIcon(name, size) {
    const px = size || 16;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(px));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('tm-icon');
    const shapes = ICON_PATHS[name] || [];
    for (const [tag, attrs] of shapes) {
      const el = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, v);
      }
      svg.appendChild(el);
    }
    return svg;
  }

  /* ---------- Thunderbird Template Loading (with continueList pagination) ---------- */
  async function listAllMessagesInFolder(folder) {
    const all = [];
    let page = await messenger.messages.list(folder);
    while (page) {
      if (Array.isArray(page.messages)) {
        all.push(...page.messages);
      }
      if (page.id) {
        page = await messenger.messages.continueList(page.id);
      } else {
        break;
      }
    }
    return all;
  }

  function makeThunderbirdTemplateKey(folder, msg, subject) {
    if (msg.headerMessageId) {
      return `mid:${msg.headerMessageId}`;
    }
    return `sub:${folder.accountId || ''}:${folder.path || ''}::${subject}`;
  }

  async function loadAllTemplates(settings) {
    const untitled = t('untitledTemplate');
    const defaultFolderLabel = t('defaultTemplatesFolder');
    const folderGroups = [];
    const byKey = new Map();
    const byLegacySubject = new Map();

    // 1. User-created custom templates stored in TemplateMenu
    const customList = Array.isArray(settings.customTemplates) ? settings.customTemplates : [];
    if (customList.length > 0) {
      const items = customList.map(tpl => {
        const subject = (tpl.subject || '').trim() || untitled;
        const entry = {
          key: `custom:${tpl.id}`,
          source: 'custom',
          id: tpl.id,
          subject,
          folderKey: 'folder:custom',
          folderName: t('customTemplatesFolder'),
          date: tpl.updatedAt ? new Date(tpl.updatedAt).getTime() : 0,
          customData: tpl,
          msg: null
        };
        byKey.set(entry.key, entry);
        if (!byLegacySubject.has(subject)) byLegacySubject.set(subject, entry);
        return entry;
      });
      folderGroups.push({
        folderKey: 'folder:custom',
        folderName: t('customTemplatesFolder'),
        isCustom: true,
        items
      });
    }

    // 2. Thunderbird native template folders
    let accounts = [];
    try {
      accounts = await messenger.accounts.list();
    } catch (e) {
      console.error('accounts.list error:', e);
    }

    const templateFolders = [];
    function addSubFolders(folders, accountName) {
      if (!Array.isArray(folders)) return;
      for (const folder of folders) {
        templateFolders.push({ folder, accountName });
        if (folder.subFolders && folder.subFolders.length) {
          addSubFolders(folder.subFolders, accountName);
        }
      }
    }
    function findTemplateRoots(folders, accountName) {
      if (!Array.isArray(folders)) return;
      for (const folder of folders) {
        if (folder.type === 'templates') {
          templateFolders.push({ folder, accountName });
          if (folder.subFolders && folder.subFolders.length) {
            addSubFolders(folder.subFolders, accountName);
          }
        } else if (folder.subFolders && folder.subFolders.length) {
          findTemplateRoots(folder.subFolders, accountName);
        }
      }
    }

    for (const acc of accounts) {
      findTemplateRoots(acc.folders, acc.name || '');
    }

    const multipleAccounts = new Set(templateFolders.map(x => x.folder.accountId)).size > 1;

    for (const { folder, accountName } of templateFolders) {
      let messages = [];
      try {
        messages = await listAllMessagesInFolder(folder);
      } catch (e) {
        console.error('messages.list error:', folder, e);
        continue;
      }
      if (!messages.length) continue;

      const baseName = folder.name || defaultFolderLabel;
      const folderName = multipleAccounts && accountName ? `${baseName} (${accountName})` : baseName;
      const folderKey = `folder:tb:${folder.accountId || ''}:${folder.path || baseName}`;

      const items = messages.map(msg => {
        const subject = (msg.subject || '').trim() || untitled;
        const key = makeThunderbirdTemplateKey(folder, msg, subject);
        const entry = {
          key,
          source: 'thunderbird',
          id: msg.id,
          subject,
          folderKey,
          folderName,
          date: msg.date ? new Date(msg.date).getTime() : 0,
          msg,
          customData: null
        };
        byKey.set(entry.key, entry);
        if (!byLegacySubject.has(subject)) byLegacySubject.set(subject, entry);
        return entry;
      });

      folderGroups.push({
        folderKey,
        folderName,
        isCustom: false,
        items
      });
    }

    // Apply sort order to folder items
    const sortOrder = settings.sortOrder || 'default';
    if (sortOrder !== 'default') {
      const langTag = getActiveLangTag();
      const collator = new Intl.Collator(langTag, { sensitivity: 'base', numeric: true });
      for (const group of folderGroups) {
        group.items.sort((a, b) => {
          if (sortOrder === 'az') return collator.compare(a.subject, b.subject);
          if (sortOrder === 'za') return collator.compare(b.subject, a.subject);
          if (sortOrder === 'newest') return (b.date || 0) - (a.date || 0);
          return 0;
        });
      }
    }

    function resolveEntry(storedKey) {
      return byKey.get(storedKey) || byLegacySubject.get(storedKey) || null;
    }

    return {
      folderGroups,
      byKey,
      byLegacySubject,
      resolveEntry,
      totalCount: byKey.size
    };
  }

  /* ---------- MIME Body Extraction (fixes multipart/alternative bug) ---------- */
  function extractBodiesFromFullMessage(fullMsg) {
    let htmlBody = '';
    let plainBody = '';

    function walk(part) {
      if (!part) return;
      const ct = (part.contentType || '').toLowerCase();
      if (part.body) {
        if (ct.includes('text/html') && !htmlBody) {
          htmlBody = part.body;
        } else if (ct.includes('text/plain') && !plainBody) {
          plainBody = part.body;
        }
      }
      if (Array.isArray(part.parts)) {
        for (const child of part.parts) {
          walk(child);
        }
      }
    }

    walk(fullMsg);
    if (!htmlBody && !plainBody && fullMsg && fullMsg.body) {
      plainBody = fullMsg.body;
    }
    return { htmlBody, plainBody };
  }

  /* ---------- Address Helpers (dedupe & merge) ---------- */
  function parseAddressString(str) {
    if (!str) return [];
    if (Array.isArray(str)) return str.map(s => String(s || '').trim()).filter(Boolean);
    return String(str)
      .split(/[;,]/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  function extractEmailAddress(addr) {
    const raw = String(addr || '').trim();
    const m = raw.match(/<([^>]+)>/);
    return (m ? m[1] : raw).trim().toLowerCase();
  }

  function extractDisplayName(addr) {
    const raw = String(addr || '').trim();
    if (!raw) return '';
    const m = raw.match(/^(.*?)\s*<([^>]+)>$/);
    if (m) {
      const name = m[1].replace(/^["']|["']$/g, '').trim();
      if (name) return name;
      return m[2].split('@')[0];
    }
    return raw.includes('@') ? raw.split('@')[0] : raw;
  }

  function mergeRecipients(existingList, templateList) {
    const existing = parseAddressString(existingList);
    const incoming = parseAddressString(templateList);
    const seen = new Set(existing.map(extractEmailAddress));
    const result = [...existing];
    for (const addr of incoming) {
      const norm = extractEmailAddress(addr);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        result.push(addr);
      }
    }
    return result;
  }

  function computeRecipients(existingList, templateList, mode) {
    const existing = parseAddressString(existingList);
    const incoming = parseAddressString(templateList);

    if (mode === 'clear') {
      return incoming.length > 0 ? incoming : [];
    }
    if (mode === 'keep') {
      return existing.length > 0 ? existing : incoming;
    }
    if (mode === 'replace') {
      return incoming.length > 0 ? incoming : existing;
    }
    // default: 'merge'
    if (incoming.length === 0) return existing;
    return mergeRecipients(existing, incoming);
  }

  /* ---------- Dynamic & Interactive Placeholders ---------- */
  function findInteractivePlaceholders(texts) {
    const seen = new Map();
    const regex = /\{\{\?([^}|]+?)(?:\|([^}]*))?\}\}/g;
    for (const txt of texts) {
      if (!txt) continue;
      let m;
      while ((m = regex.exec(txt)) !== null) {
        const label = m[1].trim();
        const defVal = m[2] !== undefined ? m[2] : '';
        if (label && !seen.has(label)) {
          seen.set(label, defVal);
        }
      }
    }
    return Array.from(seen.entries()).map(([label, defaultValue]) => ({ label, defaultValue }));
  }

  function escapeHtmlText(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildAutoVariableMap(context, customVars) {
    const now = new Date();
    const langTag = getActiveLangTag();
    const pad = n => String(n).padStart(2, '0');
    const firstTo = parseAddressString(context.to)[0] || '';

    let dateStr;
    let timeStr;
    let weekdayStr;
    try {
      dateStr = new Intl.DateTimeFormat(langTag, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
      timeStr = new Intl.DateTimeFormat(langTag, { hour: '2-digit', minute: '2-digit' }).format(now);
      weekdayStr = new Intl.DateTimeFormat(langTag, { weekday: 'long' }).format(now);
    } catch (_) {
      dateStr = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;
      timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      weekdayStr = '';
    }

    const map = {
      date: dateStr,
      time: timeStr,
      year: String(now.getFullYear()),
      month: pad(now.getMonth() + 1),
      day: pad(now.getDate()),
      weekday: weekdayStr,
      to_name: extractDisplayName(firstTo),
      to_email: firstTo ? extractEmailAddress(firstTo) : '',
      subject: (context.subject || '').trim()
    };

    if (Array.isArray(customVars)) {
      for (const cv of customVars) {
        if (cv && cv.key) {
          const cleanKey = String(cv.key).trim().toLowerCase();
          if (cleanKey) map[cleanKey] = String(cv.value || '');
        }
      }
    }
    return map;
  }

  function replacePlaceholders(text, autoMap, interactiveValues, isHtml) {
    if (!text) return text;
    const formatVal = v => {
      const s = String(v === undefined || v === null ? '' : v);
      return isHtml ? escapeHtmlText(s).replace(/\r?\n/g, '<br>') : s;
    };

    let out = text.replace(/\{\{\?([^}|]+?)(?:\|[^}]*)?\}\}/g, (full, label) => {
      const key = label.trim();
      if (interactiveValues && Object.prototype.hasOwnProperty.call(interactiveValues, key)) {
        return formatVal(interactiveValues[key]);
      }
      return full;
    });

    out = out.replace(/\{\{([a-zA-Z0-9_\-]+)\}\}/g, (full, key) => {
      const lower = key.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(autoMap, lower)) {
        return formatVal(autoMap[lower]);
      }
      return full;
    });

    return out;
  }

  /* ---------- Clean Body Merging (HTML DOMParser + PlainText) ---------- */
  function plainToHtmlFragment(plainText) {
    if (!plainText) return '';
    return escapeHtmlText(plainText).replace(/\r?\n/g, '<br>');
  }

  function htmlToPlainText(html) {
    if (!html) return '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return (doc.body && doc.body.textContent) ? doc.body.textContent.trim() : '';
  }

  function hasMeaningfulHtmlContent(bodyEl) {
    if (!bodyEl) return false;
    const text = (bodyEl.textContent || '').replace(/\u00a0/g, ' ').trim();
    if (text.length > 0) return true;
    return Boolean(bodyEl.querySelector('img, table, hr, .moz-signature, blockquote'));
  }

  function createHtmlSeparatorNodes(doc, separatorMode) {
    if (separatorMode === 'none') return [];
    if (separatorMode === 'line') {
      const hr = doc.createElement('hr');
      return [hr];
    }
    // 'blank'
    const p = doc.createElement('p');
    p.appendChild(doc.createElement('br'));
    return [p];
  }

  function mergeHtmlBodies(existingHtml, templateHtml, bodyPosition, separatorMode) {
    const parser = new DOMParser();
    const existingDoc = parser.parseFromString(
      existingHtml || '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>',
      'text/html'
    );
    const tplDoc = parser.parseFromString(
      templateHtml || '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>',
      'text/html'
    );

    // Copy any <style> tags from template head into compose head
    if (tplDoc.head && existingDoc.head) {
      const styles = tplDoc.head.querySelectorAll('style');
      styles.forEach(st => {
        existingDoc.head.appendChild(existingDoc.importNode(st, true));
      });
    }

    const existingBody = existingDoc.body;
    const tplBody = tplDoc.body;
    const tplNodes = Array.from(tplBody.childNodes).map(n => existingDoc.importNode(n, true));
    const existingHasContent = hasMeaningfulHtmlContent(existingBody);

    if (!existingHasContent) {
      while (existingBody.firstChild) existingBody.removeChild(existingBody.firstChild);
      tplNodes.forEach(n => existingBody.appendChild(n));
    } else if (bodyPosition === 'replaceKeepSig') {
      const sigEl = existingBody.querySelector('.moz-signature');
      const sigClone = sigEl ? sigEl.cloneNode(true) : null;
      while (existingBody.firstChild) existingBody.removeChild(existingBody.firstChild);
      tplNodes.forEach(n => existingBody.appendChild(n));
      if (sigClone) {
        createHtmlSeparatorNodes(existingDoc, separatorMode).forEach(n => existingBody.appendChild(n));
        existingBody.appendChild(sigClone);
      }
    } else if (bodyPosition === 'bottom') {
      const sigEl = existingBody.querySelector('.moz-signature');
      const sepNodes = createHtmlSeparatorNodes(existingDoc, separatorMode);
      if (sigEl && sigEl.parentNode === existingBody) {
        sepNodes.forEach(n => existingBody.insertBefore(n, sigEl));
        tplNodes.forEach(n => existingBody.insertBefore(n, sigEl));
        if (separatorMode !== 'none') {
          createHtmlSeparatorNodes(existingDoc, separatorMode).forEach(n => existingBody.insertBefore(n, sigEl));
        }
      } else {
        sepNodes.forEach(n => existingBody.appendChild(n));
        tplNodes.forEach(n => existingBody.appendChild(n));
      }
    } else {
      // 'top' (default): insert template above existing content / signature / reply quote
      const firstExisting = existingBody.firstChild;
      const frag = existingDoc.createDocumentFragment();
      tplNodes.forEach(n => frag.appendChild(n));
      createHtmlSeparatorNodes(existingDoc, separatorMode).forEach(n => frag.appendChild(n));
      existingBody.insertBefore(frag, firstExisting);
    }

    const serializer = new XMLSerializer();
    let htmlOut = serializer.serializeToString(existingDoc.documentElement);
    // Keep clean HTML without redundant XHTML namespace attribute
    htmlOut = htmlOut.replace(/\s+xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '');
    return '<!DOCTYPE html>' + htmlOut;
  }

  function mergePlainBodies(existingPlain, templatePlain, bodyPosition, separatorMode) {
    const existing = (existingPlain || '');
    const tpl = (templatePlain || '');
    if (!existing.trim()) return tpl;

    const sep = separatorMode === 'none' ? '\n' : (separatorMode === 'line' ? '\n\n---\n\n' : '\n\n');

    if (bodyPosition === 'replaceKeepSig') {
      const sigIdx = existing.search(/(^|\r?\n)-- \r?\n/);
      if (sigIdx !== -1) {
        const sig = existing.slice(sigIdx).replace(/^\r?\n/, '');
        return tpl + sep + sig;
      }
      return tpl;
    }

    if (bodyPosition === 'bottom') {
      const sigIdx = existing.search(/(^|\r?\n)-- \r?\n/);
      if (sigIdx !== -1) {
        const beforeSig = existing.slice(0, sigIdx).trimEnd();
        const sig = existing.slice(sigIdx).replace(/^\r?\n/, '');
        const mainPart = beforeSig ? (beforeSig + sep + tpl) : tpl;
        return mainPart + sep + sig;
      }
      return existing.trimEnd() + sep + tpl;
    }

    // 'top'
    return tpl + sep + existing.replace(/^\r?\n+/, '');
  }

  function resolveEffectiveRules(settings, templateKey) {
    const override = (settings.templateRules && settings.templateRules[templateKey]) || {};
    return {
      recipientMode: (override.recipientMode && override.recipientMode !== 'inherit') ? override.recipientMode : settings.recipientMode,
      subjectMode: (override.subjectMode && override.subjectMode !== 'inherit') ? override.subjectMode : settings.subjectMode,
      bodyPosition: (override.bodyPosition && override.bodyPosition !== 'inherit') ? override.bodyPosition : settings.bodyPosition,
      separatorMode: (override.separatorMode && override.separatorMode !== 'inherit') ? override.separatorMode : settings.separatorMode,
      hasCustomRule: Boolean(
        (override.recipientMode && override.recipientMode !== 'inherit') ||
        (override.subjectMode && override.subjectMode !== 'inherit') ||
        (override.bodyPosition && override.bodyPosition !== 'inherit') ||
        (override.separatorMode && override.separatorMode !== 'inherit')
      )
    };
  }

  global.TM = {
    EXTENSION_VERSION,
    SUPPORTED_LANGS,
    DEFAULT_SETTINGS,
    loadSettings,
    clampInt,
    initLocale,
    t,
    getActiveLangTag,
    createIcon,
    loadAllTemplates,
    extractBodiesFromFullMessage,
    parseAddressString,
    extractEmailAddress,
    extractDisplayName,
    computeRecipients,
    findInteractivePlaceholders,
    buildAutoVariableMap,
    replacePlaceholders,
    plainToHtmlFragment,
    htmlToPlainText,
    mergeHtmlBodies,
    mergePlainBodies,
    resolveEffectiveRules
  };
})(window);
