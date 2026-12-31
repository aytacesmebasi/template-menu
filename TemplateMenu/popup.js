/* TemplateMenu v5.0.0 — Popup Logic (keyboard-first, ATN-safe DOM, full placeholders & rules) */
(function () {
  'use strict';

  const {
    loadSettings,
    initLocale,
    t,
    createIcon,
    loadAllTemplates,
    extractBodiesFromFullMessage,
    parseAddressString,
    computeRecipients,
    findInteractivePlaceholders,
    buildAutoVariableMap,
    replacePlaceholders,
    plainToHtmlFragment,
    htmlToPlainText,
    mergeHtmlBodies,
    mergePlainBodies,
    resolveEffectiveRules
  } = window.TM;

  let settings = null;
  let loadedData = null;
  let activeIndex = -1;
  let pendingPromptContext = null;

  document.addEventListener('DOMContentLoaded', async () => {
    const mainScroll = document.getElementById('main-scroll');
    const container = document.getElementById('menu-container');
    const topRecentsContainer = document.getElementById('top-recents');
    const searchBox = document.getElementById('search-box');
    const searchClear = document.getElementById('search-clear');
    const searchIconSlot = document.getElementById('search-icon-slot');
    const lblLoading = document.getElementById('lbl-loading');
    const lblSettings = document.getElementById('lbl-settings');
    const settingsIconSlot = document.getElementById('settings-icon-slot');
    const settingsBar = document.getElementById('settings-bar');
    const addTplBtn = document.getElementById('add-tpl-btn');
    const promptView = document.getElementById('prompt-view');
    const promptTitle = document.getElementById('prompt-title');
    const promptSubtitle = document.getElementById('prompt-subtitle');
    const promptForm = document.getElementById('prompt-form');
    const promptFields = document.getElementById('prompt-fields');
    const promptCancel = document.getElementById('prompt-cancel');
    const promptApply = document.getElementById('prompt-apply');

    settings = await loadSettings();
    if (settings.darkMode) document.body.classList.add('dark-mode');
    if (settings.compactMode) document.body.classList.add('compact-mode');

    await initLocale(settings.lang);

    // Mount icons safely
    searchIconSlot.appendChild(createIcon('search', 15));
    searchClear.appendChild(createIcon('x', 14));
    searchClear.setAttribute('aria-label', t('clearSearch'));
    searchClear.title = t('clearSearch');
    settingsIconSlot.appendChild(createIcon('settings', 15));
    addTplBtn.appendChild(createIcon('plus', 14));
    const addSpan = document.createElement('span');
    addSpan.textContent = t('newTemplateShort');
    addTplBtn.appendChild(addSpan);
    addTplBtn.title = t('openCustomTemplates');

    searchBox.placeholder = t('search');
    lblLoading.textContent = t('loading');
    lblSettings.textContent = t('settings');
    promptCancel.textContent = t('cancel');
    promptApply.textContent = t('applyTemplate');

    settingsBar.addEventListener('click', () => {
      messenger.runtime.openOptionsPage();
      window.close();
    });

    addTplBtn.addEventListener('click', async () => {
      const url = messenger.runtime.getURL('options.html#custom-templates');
      try {
        await messenger.tabs.create({ url });
      } catch (_) {
        messenger.runtime.openOptionsPage();
      }
      window.close();
    });

    // Prompt cancel / submit handlers
    function closePromptView() {
      pendingPromptContext = null;
      promptView.classList.add('hidden');
      mainScroll.classList.remove('hidden');
      document.querySelector('.search-wrap').classList.remove('hidden');
      searchBox.focus();
    }

    promptCancel.addEventListener('click', closePromptView);

    promptForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!pendingPromptContext) return;
      const values = {};
      promptFields.querySelectorAll('input[data-ph-label]').forEach(inp => {
        values[inp.dataset.phLabel] = inp.value;
      });
      const ctx = pendingPromptContext;
      pendingPromptContext = null;
      await executeApplyTemplate(ctx.entry, ctx.openAsNew, ctx.prepared, values);
    });

    function showPromptView(entry, openAsNew, prepared, placeholders) {
      pendingPromptContext = { entry, openAsNew, prepared };
      promptTitle.textContent = entry.subject;
      promptSubtitle.textContent = t('promptFillFields');
      promptFields.textContent = '';

      placeholders.forEach((ph, idx) => {
        const fieldWrap = document.createElement('div');
        fieldWrap.className = 'prompt-field';
        const lbl = document.createElement('label');
        const inputId = `ph-input-${idx}`;
        lbl.setAttribute('for', inputId);
        lbl.textContent = ph.label;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.id = inputId;
        inp.dataset.phLabel = ph.label;
        inp.value = ph.defaultValue || '';
        inp.autocomplete = 'off';
        fieldWrap.appendChild(lbl);
        fieldWrap.appendChild(inp);
        promptFields.appendChild(fieldWrap);
      });

      mainScroll.classList.add('hidden');
      document.querySelector('.search-wrap').classList.add('hidden');
      promptView.classList.remove('hidden');

      const firstInput = promptFields.querySelector('input');
      if (firstInput) firstInput.focus();
    }

    // Load templates
    try {
      loadedData = await loadAllTemplates(settings);
      renderMenu();
    } catch (err) {
      console.error(err);
      container.textContent = '';
      const errDiv = document.createElement('div');
      errDiv.className = 'info-text';
      errDiv.textContent = t('errLoadTemplates');
      container.appendChild(errDiv);
      return;
    }

    function isFavorite(entry) {
      return settings.favorites.includes(entry.key) || settings.favorites.includes(entry.subject);
    }

    async function toggleFavorite(entry) {
      const exists = isFavorite(entry);
      if (exists) {
        settings.favorites = settings.favorites.filter(k => k !== entry.key && k !== entry.subject);
      } else {
        settings.favorites.push(entry.key);
      }
      await messenger.storage.local.set({ favorites: settings.favorites });
      renderMenu(searchBox.value);
    }

    function isFolderCollapsed(folderKey) {
      if (settings.rememberFolders && Object.prototype.hasOwnProperty.call(settings.collapsedFolders, folderKey)) {
        return Boolean(settings.collapsedFolders[folderKey]);
      }
      return !settings.defaultFoldersOpen;
    }

    async function toggleFolderState(folderKey, folderDiv) {
      const nowCollapsed = folderDiv.classList.toggle('collapsed');
      if (settings.rememberFolders) {
        settings.collapsedFolders[folderKey] = nowCollapsed;
        await messenger.storage.local.set({ collapsedFolders: settings.collapsedFolders });
      }
      syncActiveAfterLayout();
    }

    function createFolderEl(folderKey, iconName, titleText, count) {
      const startCollapsed = isFolderCollapsed(folderKey);
      const folderDiv = document.createElement('div');
      folderDiv.className = startCollapsed ? 'folder collapsed' : 'folder';
      folderDiv.dataset.folderKey = folderKey;

      const header = document.createElement('div');
      header.className = 'folder-name';
      header.setAttribute('role', 'button');
      header.setAttribute('aria-expanded', String(!startCollapsed));

      const left = document.createElement('div');
      left.className = 'folder-name-left';
      left.appendChild(createIcon(iconName, 14));
      const titleSpan = document.createElement('span');
      titleSpan.className = 'folder-title-text';
      titleSpan.textContent = titleText;
      left.appendChild(titleSpan);

      const right = document.createElement('div');
      right.className = 'folder-name-right';
      if (typeof count === 'number') {
        const countSpan = document.createElement('span');
        countSpan.className = 'folder-count';
        countSpan.textContent = String(count);
        right.appendChild(countSpan);
      }
      const chev = document.createElement('span');
      chev.className = 'folder-chevron';
      chev.appendChild(createIcon('chevron-down', 14));
      right.appendChild(chev);

      header.appendChild(left);
      header.appendChild(right);

      header.addEventListener('click', () => {
        toggleFolderState(folderKey, folderDiv);
        header.setAttribute('aria-expanded', String(!folderDiv.classList.contains('collapsed')));
      });

      const content = document.createElement('div');
      content.className = 'folder-content';

      folderDiv.appendChild(header);
      folderDiv.appendChild(content);
      return { folderDiv, content };
    }

    function createMenuItemEl(entry) {
      const item = document.createElement('div');
      item.className = 'menu-item';
      item.dataset.subject = entry.subject.toLowerCase();
      item.dataset.templateKey = entry.key;

      const leftDiv = document.createElement('div');
      leftDiv.className = 'menu-item-left';

      const effRules = resolveEffectiveRules(settings, entry.key);
      if (effRules.hasCustomRule) {
        const dot = document.createElement('span');
        dot.className = 'rule-dot';
        dot.title = t('hasCustomRuleTip');
        leftDiv.appendChild(dot);
      }

      const textSpan = document.createElement('span');
      textSpan.className = 'menu-item-text';
      textSpan.textContent = entry.subject;
      textSpan.title = entry.subject;
      leftDiv.appendChild(textSpan);

      const rightDiv = document.createElement('div');
      rightDiv.className = 'menu-item-right';

      if (settings.showOpenNewBtn) {
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'row-action-btn new-mail-btn';
        newBtn.title = t('openAsNewEmail');
        newBtn.setAttribute('aria-label', t('openAsNewEmail'));
        newBtn.appendChild(createIcon('external-link', 13));
        newBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleSelectTemplate(entry, true);
        });
        rightDiv.appendChild(newBtn);
      }

      const favActive = isFavorite(entry);
      const starBtn = document.createElement('button');
      starBtn.type = 'button';
      starBtn.className = favActive ? 'row-action-btn star-btn active' : 'row-action-btn star-btn';
      starBtn.title = favActive ? t('removeFavorite') : t('addFavorite');
      starBtn.setAttribute('aria-label', starBtn.title);
      starBtn.appendChild(createIcon(favActive ? 'star-filled' : 'star', 14));
      starBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(entry);
      });
      rightDiv.appendChild(starBtn);

      item.appendChild(leftDiv);
      item.appendChild(rightDiv);

      // Attachment badge for Thunderbird templates
      if (entry.source === 'thunderbird' && entry.msg) {
        messenger.messages.listAttachments(entry.msg.id).then(atts => {
          if (atts && atts.length > 0) {
            const attSpan = document.createElement('span');
            attSpan.className = 'attach-icon';
            attSpan.title = t('hasAttachments', atts.length);
            attSpan.appendChild(createIcon('paperclip', 13));
            leftDiv.appendChild(attSpan);
          }
        }).catch(() => {});
      }

      item.addEventListener('click', (e) => {
        const openAsNew = e.ctrlKey || e.metaKey;
        handleSelectTemplate(entry, openAsNew);
      });

      return item;
    }

    function renderMenu(preserveFilterTerm) {
      container.textContent = '';
      topRecentsContainer.textContent = '';
      topRecentsContainer.classList.add('hidden');
      activeIndex = -1;

      if (!loadedData || loadedData.totalCount === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'info-text';
        emptyMsg.textContent = t('noTemp');
        container.appendChild(emptyMsg);
        return;
      }

      // Resolve valid recents & favorites (supporting legacy v4.0 subjects)
      const resolvedRecents = [];
      const seenRec = new Set();
      for (const k of settings.recents) {
        const ent = loadedData.resolveEntry(k);
        if (ent && !seenRec.has(ent.key)) {
          seenRec.add(ent.key);
          resolvedRecents.push(ent);
        }
      }

      const resolvedFavs = [];
      const seenFav = new Set();
      for (const k of settings.favorites) {
        const ent = loadedData.resolveEntry(k);
        if (ent && !seenFav.has(ent.key)) {
          seenFav.add(ent.key);
          resolvedFavs.push(ent);
        }
      }

      // 1. Pinned Top Recents (configurable 0..10)
      const pinCount = settings.pinnedRecentsCount;
      const topEntries = resolvedRecents.slice(0, pinCount);
      if (topEntries.length > 0) {
        topRecentsContainer.classList.remove('hidden');
        for (const ent of topEntries) {
          topRecentsContainer.appendChild(createMenuItemEl(ent));
        }
      }

      // 2. Recents Folder (remaining recents up to maxRecents)
      if (settings.showRecents) {
        const restRecents = resolvedRecents.slice(pinCount, settings.maxRecents);
        const recFolder = createFolderEl('sys:recents', 'clock', t('recent'), restRecents.length);
        if (restRecents.length > 0) {
          for (const ent of restRecents) {
            recFolder.content.appendChild(createMenuItemEl(ent));
          }
        } else {
          const emptyDiv = document.createElement('div');
          emptyDiv.className = 'empty-row';
          emptyDiv.textContent = t('empty');
          recFolder.content.appendChild(emptyDiv);
        }
        container.appendChild(recFolder.folderDiv);
      }

      // 3. Favorites Folder (configurable maxFavs, 0 = all)
      if (settings.showFavs) {
        const displayedFavs = settings.maxFavs > 0 ? resolvedFavs.slice(0, settings.maxFavs) : resolvedFavs;
        const favFolder = createFolderEl('sys:favorites', 'star', t('fav'), displayedFavs.length);
        if (displayedFavs.length > 0) {
          for (const ent of displayedFavs) {
            favFolder.content.appendChild(createMenuItemEl(ent));
          }
        } else {
          const emptyDiv = document.createElement('div');
          emptyDiv.className = 'empty-row';
          emptyDiv.textContent = t('empty');
          favFolder.content.appendChild(emptyDiv);
        }
        container.appendChild(favFolder.folderDiv);
      }

      // 4. Custom & Thunderbird Template Folders
      for (const group of loadedData.folderGroups) {
        const iconName = group.isCustom ? 'file-plus' : 'folder';
        const folderEl = createFolderEl(group.folderKey, iconName, group.folderName, group.items.length);
        for (const ent of group.items) {
          folderEl.content.appendChild(createMenuItemEl(ent));
        }
        container.appendChild(folderEl.folderDiv);
      }

      // Empty search state placeholder
      const noSearchEl = document.createElement('div');
      noSearchEl.id = 'no-search-results';
      noSearchEl.className = 'info-text hidden';
      noSearchEl.textContent = t('noSearchResults');
      container.appendChild(noSearchEl);

      if (preserveFilterTerm) {
        applySearchFilter(preserveFilterTerm);
      }
    }

    function applySearchFilter(rawTerm) {
      const term = (rawTerm || '').trim().toLowerCase();
      searchClear.classList.toggle('hidden', term.length === 0);

      let anyVisible = false;
      document.querySelectorAll('.menu-item').forEach(item => {
        const sub = item.dataset.subject || '';
        const match = !term || sub.includes(term);
        item.classList.toggle('hidden', !match);
        if (match) anyVisible = true;
      });

      // Top recents hide if all its items are hidden during search
      if (topRecentsContainer.children.length > 0) {
        const topHasVisible = Array.from(topRecentsContainer.querySelectorAll('.menu-item'))
          .some(i => !i.classList.contains('hidden'));
        topRecentsContainer.classList.toggle('hidden', !topHasVisible);
      }

      document.querySelectorAll('.folder').forEach(folder => {
        const items = Array.from(folder.querySelectorAll('.menu-item'));
        const hasVisible = items.some(i => !i.classList.contains('hidden'));
        if (term.length > 0) {
          folder.classList.toggle('hidden', !hasVisible);
          if (hasVisible) folder.classList.remove('collapsed');
        } else {
          folder.classList.remove('hidden');
          const fk = folder.dataset.folderKey;
          folder.classList.toggle('collapsed', isFolderCollapsed(fk));
        }
      });

      const noSearchEl = document.getElementById('no-search-results');
      if (noSearchEl) {
        noSearchEl.classList.toggle('hidden', !(term.length > 0 && !anyVisible));
      }

      activeIndex = -1;
      clearActiveHighlight();
      if (term.length > 0) {
        const visible = getVisibleItems();
        if (visible.length > 0) setActiveIndex(0);
      }
    }

    function getVisibleItems() {
      return Array.from(document.querySelectorAll('.menu-item')).filter(el => {
        if (el.classList.contains('hidden')) return false;
        const folder = el.closest('.folder');
        if (folder && (folder.classList.contains('hidden') || folder.classList.contains('collapsed'))) {
          return false;
        }
        const top = el.closest('.top-recents');
        if (top && top.classList.contains('hidden')) return false;
        return true;
      });
    }

    function clearActiveHighlight() {
      document.querySelectorAll('.menu-item.is-active').forEach(el => el.classList.remove('is-active'));
    }

    function setActiveIndex(idx) {
      const items = getVisibleItems();
      clearActiveHighlight();
      if (items.length === 0) {
        activeIndex = -1;
        return;
      }
      activeIndex = ((idx % items.length) + items.length) % items.length;
      const target = items[activeIndex];
      target.classList.add('is-active');
      target.scrollIntoView({ block: 'nearest' });
    }

    function syncActiveAfterLayout() {
      const items = getVisibleItems();
      if (activeIndex >= items.length) {
        activeIndex = -1;
        clearActiveHighlight();
      }
    }

    searchBox.addEventListener('input', (e) => {
      applySearchFilter(e.target.value);
    });

    searchClear.addEventListener('click', () => {
      searchBox.value = '';
      applySearchFilter('');
      searchBox.focus();
    });

    // Global keyboard navigation in popup
    document.addEventListener('keydown', (e) => {
      // When interactive placeholder prompt is open
      if (!promptView.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closePromptView();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(activeIndex <= 0 ? getVisibleItems().length - 1 : activeIndex - 1);
      } else if (e.key === 'Enter') {
        const items = getVisibleItems();
        if (items.length > 0) {
          e.preventDefault();
          const chosenEl = activeIndex >= 0 && items[activeIndex] ? items[activeIndex] : items[0];
          const key = chosenEl.dataset.templateKey;
          const entry = loadedData.byKey.get(key);
          if (entry) {
            handleSelectTemplate(entry, e.ctrlKey || e.metaKey);
          }
        }
      } else if (e.key === 'Escape') {
        if (searchBox.value.length > 0) {
          e.preventDefault();
          searchBox.value = '';
          applySearchFilter('');
          searchBox.focus();
        } else {
          window.close();
        }
      }
    });

    // Prepare template data & check interactive placeholders
    async function handleSelectTemplate(entry, openAsNew) {
      try {
        let tplTo = [];
        let tplCc = [];
        let tplBcc = [];
        let tplSubject = entry.subject;
        let htmlBody = '';
        let plainBody = '';
        let attachments = [];

        if (entry.source === 'custom') {
          const d = entry.customData;
          tplTo = parseAddressString(d.to);
          tplCc = parseAddressString(d.cc);
          tplBcc = parseAddressString(d.bcc);
          tplSubject = d.subject || '';
          plainBody = d.body || '';
          htmlBody = plainToHtmlFragment(plainBody);
        } else {
          const msg = entry.msg;
          tplTo = parseAddressString(msg.recipients);
          tplCc = parseAddressString(msg.ccList);
          tplBcc = parseAddressString(msg.bccList);
          tplSubject = msg.subject || '';
          const fullMsg = await messenger.messages.getFull(msg.id);
          const bodies = extractBodiesFromFullMessage(fullMsg);
          htmlBody = bodies.htmlBody;
          plainBody = bodies.plainBody;
          attachments = await messenger.messages.listAttachments(msg.id).catch(() => []);
        }

        const prepared = { tplTo, tplCc, tplBcc, tplSubject, htmlBody, plainBody, attachments };

        if (settings.enablePlaceholders) {
          const interactive = findInteractivePlaceholders([tplSubject, htmlBody, plainBody]);
          if (interactive.length > 0) {
            showPromptView(entry, openAsNew, prepared, interactive);
            return;
          }
        }

        await executeApplyTemplate(entry, openAsNew, prepared, {});
      } catch (err) {
        console.error('handleSelectTemplate error:', err);
      }
    }

    async function executeApplyTemplate(entry, openAsNew, prepared, interactiveValues) {
      try {
        // Update recents list (keep up to max(30, maxRecents))
        const keepLimit = Math.max(30, settings.maxRecents);
        const newRecents = [
          entry.key,
          ...settings.recents.filter(k => k !== entry.key && k !== entry.subject)
        ].slice(0, keepLimit);
        settings.recents = newRecents;
        await messenger.storage.local.set({ recents: newRecents });

        const tabs = await messenger.tabs.query({ active: true, currentWindow: true });
        const currentTab = tabs && tabs[0];
        const applyToCompose = !openAsNew && currentTab && currentTab.type === 'messageCompose';

        if (applyToCompose) {
          const currentDetails = await messenger.compose.getComposeDetails(currentTab.id);
          const rules = resolveEffectiveRules(settings, entry.key);
          const isPlain = currentDetails.isPlainText === true;

          // Compute recipients (fixes v4.0 [] truthy bug!)
          const finalTo = computeRecipients(currentDetails.to, prepared.tplTo, rules.recipientMode);
          const finalCc = computeRecipients(currentDetails.cc, prepared.tplCc, rules.recipientMode);
          const finalBcc = computeRecipients(currentDetails.bcc, prepared.tplBcc, rules.recipientMode);

          // Build auto placeholder context using resolved To + current Subject
          const autoMap = buildAutoVariableMap(
            { to: finalTo, subject: currentDetails.subject || prepared.tplSubject },
            settings.customVars
          );

          // Resolve subject
          let resolvedTplSubject = prepared.tplSubject;
          if (settings.enablePlaceholders) {
            resolvedTplSubject = replacePlaceholders(resolvedTplSubject, autoMap, interactiveValues, false);
          }

          let finalSubject = currentDetails.subject || '';
          if (rules.subjectMode === 'replace') {
            if (resolvedTplSubject) finalSubject = resolvedTplSubject;
          } else if (rules.subjectMode === 'ifEmpty') {
            if (!finalSubject.trim() && resolvedTplSubject) finalSubject = resolvedTplSubject;
          }
          // 'keep': always preserve currentDetails.subject

          // Resolve body (clean HTML DOM merge OR PlainText merge)
          const detailsPatch = {
            to: finalTo,
            cc: finalCc,
            bcc: finalBcc,
            subject: finalSubject
          };

          if (isPlain) {
            let tplPlain = prepared.plainBody || htmlToPlainText(prepared.htmlBody);
            if (settings.enablePlaceholders) {
              tplPlain = replacePlaceholders(tplPlain, autoMap, interactiveValues, false);
            }
            detailsPatch.plainTextBody = mergePlainBodies(
              currentDetails.plainTextBody || '',
              tplPlain,
              rules.bodyPosition,
              rules.separatorMode
            );
          } else {
            let tplHtml = prepared.htmlBody || plainToHtmlFragment(prepared.plainBody);
            if (settings.enablePlaceholders) {
              tplHtml = replacePlaceholders(tplHtml, autoMap, interactiveValues, true);
            }
            detailsPatch.body = mergeHtmlBodies(
              currentDetails.body || '',
              tplHtml,
              rules.bodyPosition,
              rules.separatorMode
            );
          }

          await messenger.compose.setComposeDetails(currentTab.id, detailsPatch);

          // Add attachments from Thunderbird template
          if (entry.source === 'thunderbird' && prepared.attachments.length > 0) {
            for (const att of prepared.attachments) {
              try {
                const file = await messenger.messages.getAttachmentFile(entry.msg.id, att.partName);
                await messenger.compose.addAttachment(currentTab.id, { file });
              } catch (attErr) {
                console.error('Attachment add error:', attErr);
              }
            }
          }
        } else {
          // Open as a brand-new compose window
          const hasAnyPlaceholder = settings.enablePlaceholders && (
            /\{\{[^}]+\}\}/.test(prepared.tplSubject || '') ||
            /\{\{[^}]+\}\}/.test(prepared.htmlBody || '') ||
            /\{\{[^}]+\}\}/.test(prepared.plainBody || '')
          );

          if (entry.source === 'thunderbird' && !hasAnyPlaceholder) {
            await messenger.compose.beginNew(entry.msg.id);
          } else {
            const autoMap = buildAutoVariableMap(
              { to: prepared.tplTo, subject: prepared.tplSubject },
              settings.customVars
            );
            const subj = settings.enablePlaceholders
              ? replacePlaceholders(prepared.tplSubject, autoMap, interactiveValues, false)
              : prepared.tplSubject;

            const newDetails = {
              to: prepared.tplTo,
              cc: prepared.tplCc,
              bcc: prepared.tplBcc,
              subject: subj
            };

            if (prepared.htmlBody) {
              newDetails.body = settings.enablePlaceholders
                ? replacePlaceholders(prepared.htmlBody, autoMap, interactiveValues, true)
                : prepared.htmlBody;
            } else {
              const plain = settings.enablePlaceholders
                ? replacePlaceholders(prepared.plainBody, autoMap, interactiveValues, false)
                : prepared.plainBody;
              newDetails.body = plainToHtmlFragment(plain);
            }

            const newTab = await messenger.compose.beginNew(newDetails);
            if (newTab && entry.source === 'thunderbird' && prepared.attachments.length > 0) {
              for (const att of prepared.attachments) {
                try {
                  const file = await messenger.messages.getAttachmentFile(entry.msg.id, att.partName);
                  await messenger.compose.addAttachment(newTab.id, { file });
                } catch (attErr) {
                  console.error('Attachment add error (new window):', attErr);
                }
              }
            }
          }
        }

        window.close();
      } catch (err) {
        console.error('executeApplyTemplate error:', err);
      }
    }

    searchBox.focus();
  });
})();
