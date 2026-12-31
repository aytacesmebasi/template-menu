/* TemplateMenu v5.0.0 — Options Page Logic (Instant Save, Live Locale/Theme, Rules & Custom Templates) */
(function () {
  'use strict';

  const {
    EXTENSION_VERSION,
    SUPPORTED_LANGS,
    DEFAULT_SETTINGS,
    loadSettings,
    clampInt,
    initLocale,
    t,
    createIcon,
    loadAllTemplates
  } = window.TM;

  let settings = null;
  let allTemplatesCache = null;
  let toastTimer = null;

  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message || t('saved');
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 1800);
  }

  async function savePartial(patch) {
    Object.assign(settings, patch);
    await messenger.storage.local.set(patch);
    showToast(t('saved'));
  }

  function applyTheme() {
    document.body.classList.toggle('dark-mode', Boolean(settings.darkMode));
  }

  function mountStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach(slot => {
      slot.textContent = '';
      slot.appendChild(createIcon(slot.dataset.icon, 16));
    });
  }

  function populateLanguageSelect() {
    const sel = document.getElementById('lang');
    sel.textContent = '';

    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = t('optAuto');
    sel.appendChild(autoOpt);

    for (const item of SUPPORTED_LANGS) {
      const opt = document.createElement('option');
      opt.value = item.code;
      opt.textContent = item.label;
      sel.appendChild(opt);
    }
    sel.value = settings.lang || 'auto';
  }

  function translateStaticDom() {
    document.title = t('optTitle');
    document.getElementById('brand-version').textContent = `v${EXTENSION_VERSION}`;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (key) el.textContent = t(key);
    });

    document.getElementById('cv-key').placeholder = t('customVarKeyPh');
    document.getElementById('cv-val').placeholder = t('customVarValPh');
    const addCvBtn = document.getElementById('btn-add-cv');
    addCvBtn.textContent = '';
    addCvBtn.appendChild(createIcon('plus', 14));
    const addCvSpan = document.createElement('span');
    addCvSpan.textContent = t('addBtn');
    addCvBtn.appendChild(addCvSpan);

    document.getElementById('rules-search').placeholder = t('search');
    document.getElementById('about-compat-line').textContent = t('aboutCompatLine', EXTENSION_VERSION);

    const expBtn = document.getElementById('btn-export-json');
    expBtn.textContent = '';
    expBtn.appendChild(createIcon('download', 14));
    const expSpan = document.createElement('span');
    expSpan.textContent = t('exportBtn');
    expBtn.appendChild(expSpan);

    const impBtn = document.getElementById('btn-import-json');
    impBtn.textContent = '';
    impBtn.appendChild(createIcon('upload', 14));
    const impSpan = document.createElement('span');
    impSpan.textContent = t('importBtn');
    impBtn.appendChild(impSpan);

    updateTplFormModeLabels();
    renderBuiltinVars();
    renderCustomVarsList();
    renderPlaceholderChips();
    renderCustomTemplatesList();
    renderChangelog();
    renderFaq();
    renderShortcuts();
  }

  function syncFormValues() {
    document.getElementById('lang').value = settings.lang;
    document.getElementById('darkMode').checked = Boolean(settings.darkMode);
    document.getElementById('compactMode').checked = Boolean(settings.compactMode);
    document.getElementById('rememberFolders').checked = Boolean(settings.rememberFolders);
    document.getElementById('defaultFoldersOpen').checked = Boolean(settings.defaultFoldersOpen);
    document.getElementById('sortOrder').value = settings.sortOrder;

    document.getElementById('pinnedRecentsCount').value = String(settings.pinnedRecentsCount);
    document.getElementById('showRecents').checked = Boolean(settings.showRecents);
    document.getElementById('maxRecents').value = String(settings.maxRecents);
    document.getElementById('showFavs').checked = Boolean(settings.showFavs);
    document.getElementById('maxFavs').value = String(settings.maxFavs);
    document.getElementById('showOpenNewBtn').checked = Boolean(settings.showOpenNewBtn);

    document.getElementById('recipientMode').value = settings.recipientMode;
    document.getElementById('subjectMode').value = settings.subjectMode;
    document.getElementById('bodyPosition').value = settings.bodyPosition;
    document.getElementById('separatorMode').value = settings.separatorMode;
    document.getElementById('enablePlaceholders').checked = Boolean(settings.enablePlaceholders);
  }

  /* ---------- Built-in & Custom Variables ---------- */
  function renderBuiltinVars() {
    const grid = document.getElementById('builtin-vars-grid');
    grid.textContent = '';
    const items = [
      ['{{date}}', t('varDescDate')],
      ['{{time}}', t('varDescTime')],
      ['{{year}}', t('varDescYear')],
      ['{{month}}', t('varDescMonth')],
      ['{{day}}', t('varDescDay')],
      ['{{weekday}}', t('varDescWeekday')],
      ['{{to_name}}', t('varDescToName')],
      ['{{to_email}}', t('varDescToEmail')],
      ['{{subject}}', t('varDescSubject')],
      ['{{?Field}}', t('varDescPrompt')],
      ['{{?Field|Default}}', t('varDescPromptDefault')]
    ];
    for (const [token, desc] of items) {
      const row = document.createElement('div');
      row.className = 'var-chip-row';
      const code = document.createElement('span');
      code.className = 'code-pill';
      code.textContent = token;
      const d = document.createElement('span');
      d.className = 'var-desc';
      d.textContent = desc;
      row.appendChild(code);
      row.appendChild(d);
      grid.appendChild(row);
    }
  }

  function renderCustomVarsList() {
    const list = document.getElementById('custom-vars-list');
    list.textContent = '';
    if (!settings.customVars.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('customVarsEmpty');
      list.appendChild(empty);
      return;
    }

    settings.customVars.forEach((cv, idx) => {
      const row = document.createElement('div');
      row.className = 'list-card-row';

      const main = document.createElement('div');
      main.className = 'list-card-main';
      const code = document.createElement('span');
      code.className = 'code-pill';
      code.textContent = `{{${cv.key}}}`;
      const valSpan = document.createElement('div');
      valSpan.className = 'list-card-meta';
      valSpan.textContent = cv.value;
      main.appendChild(code);
      main.appendChild(valSpan);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-outline btn-sm';
      delBtn.title = t('deleteBtn');
      delBtn.setAttribute('aria-label', t('deleteBtn'));
      delBtn.appendChild(createIcon('trash', 13));
      delBtn.addEventListener('click', async () => {
        const next = settings.customVars.filter((_, i) => i !== idx);
        await savePartial({ customVars: next });
        renderCustomVarsList();
        renderPlaceholderChips();
      });

      row.appendChild(main);
      row.appendChild(delBtn);
      list.appendChild(row);
    });
  }

  /* ---------- Custom Templates CRUD ---------- */
  function updateTplFormModeLabels() {
    const editId = document.getElementById('tpl-edit-id').value;
    document.getElementById('tpl-editor-title').textContent = editId ? t('editCustomTplTitle') : t('addCustomTplTitle');
    document.getElementById('btn-tpl-save').textContent = editId ? t('updateTemplateBtn') : t('saveTemplateBtn');
    document.getElementById('btn-tpl-reset-form').classList.toggle('hidden', !editId);
  }

  function resetTplForm() {
    document.getElementById('tpl-edit-id').value = '';
    document.getElementById('tpl-subject').value = '';
    document.getElementById('tpl-to').value = '';
    document.getElementById('tpl-cc').value = '';
    document.getElementById('tpl-bcc').value = '';
    document.getElementById('tpl-body').value = '';
    updateTplFormModeLabels();
  }

  function insertAtCursor(textarea, text) {
    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const val = textarea.value;
    textarea.value = val.slice(0, start) + text + val.slice(end);
    const nextPos = start + text.length;
    textarea.focus();
    textarea.setSelectionRange(nextPos, nextPos);
  }

  function renderPlaceholderChips() {
    const bar = document.getElementById('tpl-placeholder-chips');
    bar.textContent = '';
    const tokens = ['{{date}}', '{{time}}', '{{to_name}}', `{{?${t('samplePromptField')}}}`];
    settings.customVars.slice(0, 4).forEach(cv => tokens.push(`{{${cv.key}}}`));

    for (const tok of tokens) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'insert-chip';
      btn.textContent = tok;
      btn.addEventListener('click', () => {
        insertAtCursor(document.getElementById('tpl-body'), tok);
      });
      bar.appendChild(btn);
    }
  }

  function renderCustomTemplatesList() {
    const list = document.getElementById('custom-templates-list');
    list.textContent = '';
    if (!settings.customTemplates.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('customTemplatesEmpty');
      list.appendChild(empty);
      return;
    }

    for (const tpl of settings.customTemplates) {
      const row = document.createElement('div');
      row.className = 'list-card-row';

      const main = document.createElement('div');
      main.className = 'list-card-main';
      const title = document.createElement('div');
      title.className = 'list-card-title';
      title.textContent = tpl.subject || t('untitledTemplate');
      const meta = document.createElement('div');
      meta.className = 'list-card-meta';
      const preview = (tpl.body || '').replace(/\s+/g, ' ').trim();
      meta.textContent = tpl.to ? `${tpl.to} — ${preview}` : preview;
      main.appendChild(title);
      main.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'btn-group';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.title = t('editBtn');
      editBtn.setAttribute('aria-label', t('editBtn'));
      editBtn.appendChild(createIcon('edit', 13));
      editBtn.addEventListener('click', () => {
        document.getElementById('tpl-edit-id').value = tpl.id;
        document.getElementById('tpl-subject').value = tpl.subject || '';
        document.getElementById('tpl-to').value = tpl.to || '';
        document.getElementById('tpl-cc').value = tpl.cc || '';
        document.getElementById('tpl-bcc').value = tpl.bcc || '';
        document.getElementById('tpl-body').value = tpl.body || '';
        updateTplFormModeLabels();
        document.getElementById('tpl-subject').focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-outline btn-sm';
      delBtn.title = t('deleteBtn');
      delBtn.setAttribute('aria-label', t('deleteBtn'));
      delBtn.appendChild(createIcon('trash', 13));
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(t('confirmDeleteTemplate', tpl.subject || t('untitledTemplate')))) return;
        const next = settings.customTemplates.filter(x => x.id !== tpl.id);
        const key = `custom:${tpl.id}`;
        const nextRules = Object.assign({}, settings.templateRules);
        delete nextRules[key];
        await savePartial({
          customTemplates: next,
          templateRules: nextRules,
          favorites: settings.favorites.filter(k => k !== key),
          recents: settings.recents.filter(k => k !== key)
        });
        if (document.getElementById('tpl-edit-id').value === tpl.id) resetTplForm();
        renderCustomTemplatesList();
        allTemplatesCache = null;
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(main);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }

  /* ---------- Per-Template Rules ---------- */
  async function loadAndRenderRules(forceReload) {
    const listEl = document.getElementById('rules-list');
    listEl.textContent = '';

    if (!allTemplatesCache || forceReload) {
      const loadingEl = document.createElement('div');
      loadingEl.className = 'empty-state';
      loadingEl.textContent = t('loading');
      listEl.appendChild(loadingEl);
      allTemplatesCache = await loadAllTemplates(settings);
      listEl.textContent = '';
    }

    const searchTerm = (document.getElementById('rules-search').value || '').trim().toLowerCase();
    const entries = Array.from(allTemplatesCache.byKey.values()).filter(e =>
      !searchTerm || e.subject.toLowerCase().includes(searchTerm) || e.folderName.toLowerCase().includes(searchTerm)
    );

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = searchTerm ? t('noSearchResults') : t('noTemp');
      listEl.appendChild(empty);
      return;
    }

    function makeRuleSelect(optionsList, currentVal, onChange) {
      const sel = document.createElement('select');
      sel.className = 'control-select';
      for (const [val, label] of optionsList) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = label;
        sel.appendChild(opt);
      }
      sel.value = currentVal || 'inherit';
      sel.addEventListener('change', () => onChange(sel.value));
      return sel;
    }

    const recOptions = [
      ['inherit', t('ruleInherit')],
      ['merge', t('recModeMerge')],
      ['keep', t('recModeKeep')],
      ['replace', t('recModeReplace')],
      ['clear', t('recModeClear')]
    ];
    const subjOptions = [
      ['inherit', t('ruleInherit')],
      ['ifEmpty', t('subjModeIfEmpty')],
      ['replace', t('subjModeReplace')],
      ['keep', t('subjModeKeep')]
    ];
    const bodyOptions = [
      ['inherit', t('ruleInherit')],
      ['top', t('bodyPosTop')],
      ['bottom', t('bodyPosBottom')],
      ['replaceKeepSig', t('bodyPosReplaceKeepSig')]
    ];
    const sepOptions = [
      ['inherit', t('ruleInherit')],
      ['none', t('sepNone')],
      ['blank', t('sepBlank')],
      ['line', t('sepLine')]
    ];

    for (const entry of entries) {
      const rule = settings.templateRules[entry.key] || {};
      const hasOverride = Boolean(
        (rule.recipientMode && rule.recipientMode !== 'inherit') ||
        (rule.subjectMode && rule.subjectMode !== 'inherit') ||
        (rule.bodyPosition && rule.bodyPosition !== 'inherit') ||
        (rule.separatorMode && rule.separatorMode !== 'inherit')
      );

      const card = document.createElement('div');
      card.className = hasOverride ? 'rule-card has-override' : 'rule-card';

      const head = document.createElement('div');
      head.className = 'rule-card-head';
      const titleBox = document.createElement('div');
      const titleEl = document.createElement('div');
      titleEl.className = 'rule-card-title';
      titleEl.textContent = entry.subject;
      const folderEl = document.createElement('div');
      folderEl.className = 'rule-card-folder';
      folderEl.textContent = entry.folderName;
      titleBox.appendChild(titleEl);
      titleBox.appendChild(folderEl);

      head.appendChild(titleBox);

      if (hasOverride) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn btn-secondary btn-sm';
        resetBtn.appendChild(createIcon('rotate-ccw', 12));
        const sp = document.createElement('span');
        sp.textContent = t('resetRuleBtn');
        resetBtn.appendChild(sp);
        resetBtn.addEventListener('click', async () => {
          const next = Object.assign({}, settings.templateRules);
          delete next[entry.key];
          await savePartial({ templateRules: next });
          loadAndRenderRules(false);
        });
        head.appendChild(resetBtn);
      }

      const grid = document.createElement('div');
      grid.className = 'rule-grid';

      async function updateField(fieldName, val) {
        const next = Object.assign({}, settings.templateRules);
        const cur = Object.assign({}, next[entry.key] || {});
        if (val === 'inherit') delete cur[fieldName];
        else cur[fieldName] = val;

        if (Object.keys(cur).length === 0) delete next[entry.key];
        else next[entry.key] = cur;

        await savePartial({ templateRules: next });
        loadAndRenderRules(false);
      }

      const fields = [
        [t('ruleColRecipients'), recOptions, rule.recipientMode, 'recipientMode'],
        [t('ruleColSubject'), subjOptions, rule.subjectMode, 'subjectMode'],
        [t('ruleColBody'), bodyOptions, rule.bodyPosition, 'bodyPosition'],
        [t('ruleColSeparator'), sepOptions, rule.separatorMode, 'separatorMode']
      ];

      for (const [labelText, opts, val, fieldKey] of fields) {
        const cell = document.createElement('div');
        cell.className = 'rule-cell';
        const lbl = document.createElement('label');
        lbl.textContent = labelText;
        cell.appendChild(lbl);
        cell.appendChild(makeRuleSelect(opts, val, v => updateField(fieldKey, v)));
        grid.appendChild(cell);
      }

      card.appendChild(head);
      card.appendChild(grid);
      listEl.appendChild(card);
    }
  }

  /* ---------- Changelog (Screenshot 2 style, 19 languages) ---------- */
  function renderChangelog() {
    const card = document.getElementById('changelog-card');
    card.textContent = '';

    const entries = [
      {
        version: 'v5.0.0',
        date: '31.12.2026',
        titleKey: 'cl_v500_title',
        bullets: ['cl_v500_b1', 'cl_v500_b2', 'cl_v500_b3', 'cl_v500_b4', 'cl_v500_b5']
      },
      {
        version: 'v4.0.0',
        date: '25.05.2026',
        titleKey: 'cl_v400_title',
        bullets: ['cl_v400_b1', 'cl_v400_b2', 'cl_v400_b3']
      },
      {
        version: 'v1.2.0',
        date: '05.03.2026',
        titleKey: 'cl_v120_title',
        bullets: ['cl_v120_b1', 'cl_v120_b2']
      }
    ];

    for (const e of entries) {
      const wrap = document.createElement('div');
      wrap.className = 'changelog-entry';

      const head = document.createElement('div');
      head.className = 'changelog-entry-head';

      const title = document.createElement('div');
      title.className = 'changelog-entry-title';
      title.textContent = `${e.version} — ${t(e.titleKey)}`;

      const date = document.createElement('div');
      date.className = 'changelog-entry-date';
      date.textContent = e.date;

      head.appendChild(title);
      head.appendChild(date);

      const ul = document.createElement('ul');
      ul.className = 'changelog-bullets';
      for (const bk of e.bullets) {
        const li = document.createElement('li');
        li.textContent = t(bk);
        ul.appendChild(li);
      }

      wrap.appendChild(head);
      wrap.appendChild(ul);
      card.appendChild(wrap);
    }
  }

  /* ---------- FAQ ---------- */
  function renderFaq() {
    const list = document.getElementById('faq-list');
    list.textContent = '';

    const pairs = [
      ['faq1_q', 'faq1_a'],
      ['faq2_q', 'faq2_a'],
      ['faq3_q', 'faq3_a'],
      ['faq4_q', 'faq4_a'],
      ['faq5_q', 'faq5_a'],
      ['faq6_q', 'faq6_a']
    ];

    pairs.forEach(([qk, ak], idx) => {
      const details = document.createElement('details');
      details.className = 'faq-item';
      if (idx === 0) details.open = true;

      const summary = document.createElement('summary');
      const qSpan = document.createElement('span');
      qSpan.textContent = t(qk);
      summary.appendChild(qSpan);
      summary.appendChild(createIcon('chevron-down', 15));

      const ans = document.createElement('div');
      ans.className = 'faq-answer';
      ans.textContent = t(ak);

      details.appendChild(summary);
      details.appendChild(ans);
      list.appendChild(details);
    });
  }

  /* ---------- Keyboard Shortcuts ---------- */
  function renderShortcuts() {
    const table = document.getElementById('shortcuts-table');
    table.textContent = '';

    const rows = [
      [['Alt', 'Shift', 'T'], 'scOpenMenu'],
      [['↑', '↓'], 'scNavigate'],
      [['Enter'], 'scApply'],
      [['Ctrl', 'Enter'], 'scOpenNew'],
      [['Esc'], 'scEscape']
    ];

    for (const [keys, descKey] of rows) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';

      const desc = document.createElement('div');
      desc.className = 'shortcut-desc';
      desc.textContent = t(descKey);

      const group = document.createElement('div');
      group.className = 'kbd-group';
      keys.forEach((k, idx) => {
        if (idx > 0 && k !== '↓') {
          const plus = document.createElement('span');
          plus.textContent = '+';
          plus.style.color = 'var(--text-muted)';
          group.appendChild(plus);
        }
        const kbd = document.createElement('kbd');
        kbd.textContent = k;
        group.appendChild(kbd);
      });

      row.appendChild(desc);
      row.appendChild(group);
      table.appendChild(row);
    }
  }

  /* ---------- Section Switching ---------- */
  function switchSection(sectionId) {
    const valid = ['appearance', 'menu', 'behavior', 'custom-templates', 'template-rules', 'about', 'faq', 'shortcuts'];
    const target = valid.includes(sectionId) ? sectionId : 'appearance';

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.section === target);
    });
    document.querySelectorAll('.panel').forEach(p => {
      p.classList.toggle('active', p.id === `sec-${target}`);
    });

    if (target === 'template-rules') {
      loadAndRenderRules(false);
    }
  }

  /* ---------- Init & Event Wiring ---------- */
  document.addEventListener('DOMContentLoaded', async () => {
    settings = await loadSettings();
    applyTheme();
    await initLocale(settings.lang);

    mountStaticIcons();
    populateLanguageSelect();
    syncFormValues();
    translateStaticDom();

    // Sidebar click handlers
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const sec = btn.dataset.section;
        if (window.location.hash !== `#${sec}`) {
          history.replaceState(null, '', `#${sec}`);
        }
        switchSection(sec);
      });
    });

    const initialHash = (window.location.hash || '').replace(/^#/, '');
    if (initialHash) switchSection(initialHash);

    // Language change (live re-render without reload!)
    document.getElementById('lang').addEventListener('change', async (e) => {
      const val = e.target.value;
      await initLocale(val);
      await savePartial({ lang: val });
      populateLanguageSelect();
      translateStaticDom();
      if (document.getElementById('sec-template-rules').classList.contains('active')) {
        allTemplatesCache = null;
        loadAndRenderRules(true);
      }
    });

    // Appearance toggles & selects
    document.getElementById('darkMode').addEventListener('change', async (e) => {
      await savePartial({ darkMode: e.target.checked });
      applyTheme();
    });
    document.getElementById('compactMode').addEventListener('change', (e) => savePartial({ compactMode: e.target.checked }));
    document.getElementById('rememberFolders').addEventListener('change', (e) => savePartial({ rememberFolders: e.target.checked }));
    document.getElementById('defaultFoldersOpen').addEventListener('change', (e) => savePartial({ defaultFoldersOpen: e.target.checked }));
    document.getElementById('sortOrder').addEventListener('change', (e) => {
      allTemplatesCache = null;
      savePartial({ sortOrder: e.target.value });
    });

    // Menu & counts
    document.getElementById('pinnedRecentsCount').addEventListener('change', (e) => {
      const val = clampInt(e.target.value, 0, 10, 2);
      e.target.value = String(val);
      savePartial({ pinnedRecentsCount: val });
    });
    document.getElementById('showRecents').addEventListener('change', (e) => savePartial({ showRecents: e.target.checked }));
    document.getElementById('maxRecents').addEventListener('change', (e) => {
      const val = clampInt(e.target.value, 3, 30, 10);
      e.target.value = String(val);
      savePartial({ maxRecents: val });
    });
    document.getElementById('showFavs').addEventListener('change', (e) => savePartial({ showFavs: e.target.checked }));
    document.getElementById('maxFavs').addEventListener('change', (e) => {
      const val = clampInt(e.target.value, 0, 50, 0);
      e.target.value = String(val);
      savePartial({ maxFavs: val });
    });
    document.getElementById('showOpenNewBtn').addEventListener('change', (e) => savePartial({ showOpenNewBtn: e.target.checked }));

    document.getElementById('btn-clear-recents').addEventListener('click', async () => {
      if (!window.confirm(t('confirmClearRecents'))) return;
      await savePartial({ recents: [] });
    });

    // Application behavior rules
    document.getElementById('recipientMode').addEventListener('change', (e) => savePartial({ recipientMode: e.target.value }));
    document.getElementById('subjectMode').addEventListener('change', (e) => savePartial({ subjectMode: e.target.value }));
    document.getElementById('bodyPosition').addEventListener('change', (e) => savePartial({ bodyPosition: e.target.value }));
    document.getElementById('separatorMode').addEventListener('change', (e) => savePartial({ separatorMode: e.target.value }));
    document.getElementById('enablePlaceholders').addEventListener('change', (e) => savePartial({ enablePlaceholders: e.target.checked }));

    // Custom variables add
    document.getElementById('btn-add-cv').addEventListener('click', async () => {
      const keyInp = document.getElementById('cv-key');
      const valInp = document.getElementById('cv-val');
      const cleanKey = keyInp.value.trim().replace(/[^a-zA-Z0-9_\-]/g, '');
      const val = valInp.value.trim();
      if (!cleanKey) {
        keyInp.focus();
        return;
      }
      const next = settings.customVars.filter(x => x.key.toLowerCase() !== cleanKey.toLowerCase());
      next.push({ key: cleanKey, value: val });
      await savePartial({ customVars: next });
      keyInp.value = '';
      valInp.value = '';
      renderCustomVarsList();
      renderPlaceholderChips();
    });

    // Custom templates form submit
    document.getElementById('custom-tpl-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = document.getElementById('tpl-edit-id').value;
      const subject = document.getElementById('tpl-subject').value.trim();
      if (!subject) return;

      const record = {
        id: editId || `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        subject,
        to: document.getElementById('tpl-to').value.trim(),
        cc: document.getElementById('tpl-cc').value.trim(),
        bcc: document.getElementById('tpl-bcc').value.trim(),
        body: document.getElementById('tpl-body').value,
        updatedAt: new Date().toISOString()
      };

      let next;
      if (editId) {
        next = settings.customTemplates.map(x => (x.id === editId ? record : x));
      } else {
        next = [record, ...settings.customTemplates];
      }

      await savePartial({ customTemplates: next });
      resetTplForm();
      renderCustomTemplatesList();
      allTemplatesCache = null;
    });

    document.getElementById('btn-tpl-reset-form').addEventListener('click', resetTplForm);

    // Per-template rules toolbar
    document.getElementById('rules-search').addEventListener('input', () => loadAndRenderRules(false));
    document.getElementById('btn-refresh-rules').addEventListener('click', () => loadAndRenderRules(true));
    document.getElementById('btn-reset-all-rules').addEventListener('click', async () => {
      if (!Object.keys(settings.templateRules).length) return;
      if (!window.confirm(t('confirmResetAllRules'))) return;
      await savePartial({ templateRules: {} });
      loadAndRenderRules(false);
    });

    // Backup Export / Import JSON
    document.getElementById('btn-export-json').addEventListener('click', () => {
      const payload = {
        app: 'TemplateMenu',
        version: EXTENSION_VERSION,
        exportedAt: new Date().toISOString(),
        settings
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `template-menu-backup-v${EXTENSION_VERSION}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    const importFileInput = document.getElementById('import-file-input');
    document.getElementById('btn-import-json').addEventListener('click', () => {
      importFileInput.value = '';
      importFileInput.click();
    });

    importFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const imported = parsed && parsed.settings ? parsed.settings : parsed;
        if (!imported || typeof imported !== 'object') throw new Error('Invalid backup');

        const safePatch = {};
        for (const key of Object.keys(DEFAULT_SETTINGS)) {
          if (Object.prototype.hasOwnProperty.call(imported, key)) {
            safePatch[key] = imported[key];
          }
        }
        await savePartial(safePatch);
        settings = await loadSettings();
        applyTheme();
        await initLocale(settings.lang);
        populateLanguageSelect();
        syncFormValues();
        translateStaticDom();
        allTemplatesCache = null;
        showToast(t('importSuccess'));
      } catch (err) {
        console.error('Import error:', err);
        showToast(t('importError'));
      }
    });
  });
})();
