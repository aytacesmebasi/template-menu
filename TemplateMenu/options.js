let dict = null;
async function t(key) {
  if (dict && dict[key]) return dict[key].message;
  return messenger.i18n.getMessage(key) || key;
}

document.addEventListener('DOMContentLoaded', async () => {
  let storage = await messenger.storage.local.get({
    darkMode: false, compactMode: false,
    showRecents: true, showFavs: true, lang: 'auto'
  });

  document.getElementById('darkMode').checked = storage.darkMode;
  document.getElementById('compactMode').checked = storage.compactMode;
  document.getElementById('showRecents').checked = storage.showRecents;
  document.getElementById('showFavs').checked = storage.showFavs;
  document.getElementById('lang').value = storage.lang;

  // Dili yükle ve arayüzü çevir
  if (storage.lang !== 'auto') {
    try {
      let url = messenger.runtime.getURL(`_locales/${storage.lang}/messages.json`);
      let res = await fetch(url);
      dict = await res.json();
    } catch (e) { console.error("Ayar sayfası dil hatası:", e); }
  }

  document.getElementById('lbl-title').textContent = await t('optTitle') || "Settings";
  document.getElementById('lbl-lang').textContent = await t('optLang') || "Language";
  document.getElementById('lbl-auto').textContent = await t('optAuto') || "Auto (System)";
  document.getElementById('lbl-dark').textContent = await t('optDark') || "Dark Mode";
  document.getElementById('lbl-compact').textContent = await t('optComp') || "Compact Mode";
  document.getElementById('lbl-recents').textContent = await t('optRec') || "Show Recent Templates";
  document.getElementById('lbl-favs').textContent = await t('optFav') || "Show Favorites";
  document.getElementById('saveBtn').textContent = await t('save') || "Save";
});

document.getElementById('saveBtn').addEventListener('click', async () => {
  await messenger.storage.local.set({
    darkMode: document.getElementById('darkMode').checked,
    compactMode: document.getElementById('compactMode').checked,
    showRecents: document.getElementById('showRecents').checked,
    showFavs: document.getElementById('showFavs').checked,
    lang: document.getElementById('lang').value
  });
  
  let status = document.getElementById('status');
  status.textContent = await t('saved') || "Saved!";
  status.style.display = 'block';
  setTimeout(() => { status.style.display = 'none'; location.reload(); }, 1500);
});