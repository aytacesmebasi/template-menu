let dict = null;

async function t(key) {
  if (dict && dict[key]) return dict[key].message;
  return messenger.i18n.getMessage(key) || key;
}

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('menu-container');
  const topRecentsContainer = document.getElementById('top-recents');
  const searchBox = document.getElementById('search-box');
  const lblLoading = document.getElementById('lbl-loading');
  const lblSettings = document.getElementById('lbl-settings');
  const settingsBar = document.getElementById('settings-bar');

  let storage = await messenger.storage.local.get({
    recents: [], favorites: [],
    darkMode: false, compactMode: false,
    showRecents: true, showFavs: true,
    lang: 'auto'
  });

  let recents = storage.recents || [];
  let favorites = storage.favorites || [];

  if (storage.darkMode) document.body.classList.add('dark-mode');
  if (storage.compactMode) document.body.classList.add('compact-mode');

  if (storage.lang !== 'auto') {
    try {
      let url = messenger.runtime.getURL(`_locales/${storage.lang}/messages.json`);
      let res = await fetch(url);
      dict = await res.json();
    } catch (e) { 
      console.error("Dil yüklenemedi", e); 
    }
  }

  searchBox.placeholder = await t('search');
  lblLoading.textContent = await t('loading');
  lblSettings.textContent = await t('settings');

  settingsBar.addEventListener('click', () => {
    messenger.runtime.openOptionsPage();
    window.close();
  });

  try {
    const accounts = await messenger.accounts.list();
    let templateFolders = [], allTemplates = [], templateBySubject = {};

    function findTemplateRoot(folders) {
      if (!folders) return;
      for (let folder of folders) {
        if (folder.type === 'templates') {
          templateFolders.push(folder);
          if (folder.subFolders) addSubFolders(folder.subFolders);
        } else if (folder.subFolders) findTemplateRoot(folder.subFolders);
      }
    }
    function addSubFolders(folders) {
      for (let folder of folders) {
        templateFolders.push(folder);
        if (folder.subFolders) addSubFolders(folder.subFolders);
      }
    }

    for (let account of accounts) findTemplateRoot(account.folders);

    for (let folder of templateFolders) {
      let page = await messenger.messages.list(folder);
      if (page && page.messages) {
        allTemplates.push(...page.messages);
        page.messages.forEach(m => {
          let sub = m.subject || "İsimsiz Şablon";
          if (!templateBySubject[sub]) templateBySubject[sub] = m;
        });
      }
    }

    // innerHTML yerine textContent kullanıldı
    container.textContent = '';
    topRecentsContainer.textContent = '';

    if (allTemplates.length === 0) {
      let emptyMsg = document.createElement('div');
      emptyMsg.className = 'info-text';
      emptyMsg.textContent = await t('noTemp');
      container.appendChild(emptyMsg);
      return;
    }

    function createFolderDiv(title, startCollapsed = true) {
      let folderDiv = document.createElement('div');
      folderDiv.className = startCollapsed ? 'folder collapsed' : 'folder';
      let folderNameDiv = document.createElement('div');
      folderNameDiv.className = 'folder-name';
      folderNameDiv.textContent = title;
      folderNameDiv.addEventListener('click', () => folderDiv.classList.toggle('collapsed'));
      let folderContentDiv = document.createElement('div');
      folderContentDiv.className = 'folder-content';
      folderDiv.appendChild(folderNameDiv);
      folderDiv.appendChild(folderContentDiv);
      return { folderDiv, folderContentDiv };
    }

    async function createMenuItem(templateMsg) {
      let subject = templateMsg.subject || "İsimsiz Şablon";
      let item = document.createElement('div');
      item.className = 'menu-item';
      item.dataset.subject = subject.toLowerCase();

      let leftDiv = document.createElement('div');
      leftDiv.className = 'menu-item-left';
      let textSpan = document.createElement('span');
      textSpan.textContent = subject;
      leftDiv.appendChild(textSpan);

      let rightDiv = document.createElement('div');
      rightDiv.className = 'menu-item-right';
      
      let starBtn = document.createElement('span');
      starBtn.className = favorites.includes(subject) ? 'star-btn active' : 'star-btn';
      starBtn.textContent = favorites.includes(subject) ? '★' : '☆';
      
      starBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        let isFav = favorites.includes(subject);
        if (isFav) {
          favorites = favorites.filter(s => s !== subject);
          starBtn.className = 'star-btn'; starBtn.textContent = '☆';
        } else {
          favorites.push(subject);
          starBtn.className = 'star-btn active'; starBtn.textContent = '★';
        }
        await messenger.storage.local.set({ favorites });
      });

      rightDiv.appendChild(starBtn);
      item.appendChild(leftDiv);
      item.appendChild(rightDiv);

      messenger.messages.listAttachments(templateMsg.id).then(atts => {
        if (atts && atts.length > 0) {
          let attachIcon = document.createElement('span');
          attachIcon.className = 'attach-icon'; attachIcon.textContent = '📎';
          leftDiv.appendChild(attachIcon);
        }
      });

      item.addEventListener('click', async () => { await applyTemplate(templateMsg, subject, recents); });
      return item;
    }

    if (storage.showRecents) {
      let topTwo = recents.slice(0, 2);
      for(let sub of topTwo) {
        if (templateBySubject[sub]) topRecentsContainer.appendChild(await createMenuItem(templateBySubject[sub]));
      }

      let restRecents = recents.slice(2, 10);
      let recFolder = createFolderDiv(await t('recent'));
      if (restRecents.length > 0) {
        for(let sub of restRecents) {
          if (templateBySubject[sub]) recFolder.folderContentDiv.appendChild(await createMenuItem(templateBySubject[sub]));
        }
      } else {
        let emptyDiv = document.createElement('div');
        emptyDiv.className = 'menu-item'; emptyDiv.style = 'color:#999;font-style:italic;cursor:default;';
        emptyDiv.textContent = await t('empty');
        recFolder.folderContentDiv.appendChild(emptyDiv);
      }
      container.appendChild(recFolder.folderDiv);
    }

    if (storage.showFavs) {
      let favFolder = createFolderDiv(await t('fav'));
      if (favorites.length > 0) {
        for(let sub of favorites) {
          if (templateBySubject[sub]) favFolder.folderContentDiv.appendChild(await createMenuItem(templateBySubject[sub]));
        }
      } else {
        let emptyDiv = document.createElement('div');
        emptyDiv.className = 'menu-item'; emptyDiv.style = 'color:#999;font-style:italic;cursor:default;';
        emptyDiv.textContent = await t('empty');
        favFolder.folderContentDiv.appendChild(emptyDiv);
      }
      container.appendChild(favFolder.folderDiv);
    }

    for (let folder of templateFolders) {
      let page = await messenger.messages.list(folder);
      if (!page || !page.messages || page.messages.length === 0) continue;

      let folderName = folder.name || "Şablonlar";
      let normFolder = createFolderDiv("📂 " + folderName);
      
      for(let m of page.messages) {
        normFolder.folderContentDiv.appendChild(await createMenuItem(m));
      }
      container.appendChild(normFolder.folderDiv);
    }

    searchBox.addEventListener('input', (e) => {
      const term = e.target.value.toLowerCase();
      document.querySelectorAll('.menu-item').forEach(item => {
        if (item.dataset.subject && item.dataset.subject.includes(term)) item.classList.remove('hidden');
        else if (item.dataset.subject) item.classList.add('hidden');
      });
      document.querySelectorAll('.folder').forEach(folder => {
        let hasVisible = Array.from(folder.querySelectorAll('.menu-item')).some(i => !i.classList.contains('hidden'));
        if (term.length > 0) {
          if (hasVisible) folder.classList.remove('hidden', 'collapsed');
          else folder.classList.add('hidden');
        } else {
          folder.classList.remove('hidden'); folder.classList.add('collapsed');
        }
      });
    });

    searchBox.focus();
  } catch (error) {
    console.error(error);
    container.textContent = '';
    let errDiv = document.createElement('div');
    errDiv.className = 'info-text';
    errDiv.textContent = 'Error loading templates.';
    container.appendChild(errDiv);
  }
});

async function applyTemplate(templateMsg, subject, currentRecents) {
  try {
    let newRecents = [subject, ...currentRecents.filter(s => s !== subject)].slice(0, 10);
    await messenger.storage.local.set({ recents: newRecents });

    let tabs = await messenger.tabs.query({ active: true, currentWindow: true });
    let currentTab = tabs[0];

    if (currentTab && currentTab.type === 'messageCompose') {
      let currentDetails = await messenger.compose.getComposeDetails(currentTab.id);
      let existingBody = currentDetails.body || "";

      let fullMsg = await messenger.messages.getFull(templateMsg.id);
      let templateBodyText = "";
      function getBody(part) {
        if (part.contentType && (part.contentType.includes("text/html") || part.contentType.includes("text/plain"))) return part.body;
        if (part.parts) { for (let p of part.parts) { let res = getBody(p); if (res) return res; } } return "";
      }
      templateBodyText = fullMsg.body ? fullMsg.body : getBody(fullMsg);

      let isHtml = currentDetails.isPlainText === false;
      let finalBody = existingBody ? templateBodyText + (isHtml ? "<br><br><hr><br>" : "\n\n---\n\n") + existingBody : templateBodyText;

      await messenger.compose.setComposeDetails(currentTab.id, {
        to: templateMsg.recipients || currentDetails.to,
        subject: templateMsg.subject || currentDetails.subject,
        body: finalBody
      });

      let attachments = await messenger.messages.listAttachments(templateMsg.id);
      for (let att of attachments) {
        let file = await messenger.messages.getAttachmentFile(templateMsg.id, att.partName);
        await messenger.compose.addAttachment(currentTab.id, { file: file });
      }
    } else {
      await messenger.compose.beginNew(templateMsg.id);
    }
    window.close(); 
  } catch (err) { console.error(err); }
}