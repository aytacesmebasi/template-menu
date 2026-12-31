document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('menu-container');

  try {
    const accounts = await messenger.accounts.list();
    let templateFolders = [];

    // Şablon klasörlerini bul
    function findTemplates(folders) {
      if (!folders) return;
      for (let folder of folders) {
        if (folder.type === 'templates') templateFolders.push(folder);
        if (folder.subFolders) findTemplates(folder.subFolders);
      }
    }

    for (let account of accounts) {
      findTemplates(account.folders);
    }

    let allTemplates = [];
    for (let folder of templateFolders) {
      let page = await messenger.messages.list(folder);
      if (page && page.messages) allTemplates.push(...page.messages);
    }

    container.innerHTML = '';
    
    if (allTemplates.length === 0) {
      container.innerHTML = '<div class="info-text" style="color:#d9534f;">Hiç şablon bulunamadı.</div>';
      return;
    }

    allTemplates.forEach(templateMsg => {
      let item = document.createElement('div');
      item.className = 'menu-item';
      item.textContent = templateMsg.subject || "İsimsiz Şablon";
      
      item.addEventListener('click', async () => {
        // 1. O an açık olan mail yazma sekmesini bul
        let tabs = await messenger.tabs.query({ active: true, currentWindow: true });
        let currentTab = tabs[0];

        // 2. Şablonun içeriğini (HTML veya Düz Metin) ağaç yapısından çıkar
        let fullMsg = await messenger.messages.getFull(templateMsg.id);
        let bodyText = "";
        
        function findBody(part) {
          if (part.contentType && (part.contentType.includes("text/html") || part.contentType.includes("text/plain"))) {
            return part.body;
          }
          if (part.parts) {
            for (let p of part.parts) {
              let res = findBody(p);
              if (res) return res;
            }
          }
          return "";
        }
        
        bodyText = fullMsg.body ? fullMsg.body : findBody(fullMsg);

        // 3. Mevcut e-posta penceresindeki alanları şablonla doldur
        await messenger.compose.setComposeDetails(currentTab.id, {
          to: templateMsg.recipients,
          cc: templateMsg.ccList,
          subject: templateMsg.subject,
          body: bodyText
        });
        
        // İşlem bitince menüyü kapat
        window.close(); 
      });
      
      container.appendChild(item);
    });

  } catch (error) {
    console.error("Şablonlar yüklenirken hata:", error);
    container.innerHTML = '<div class="info-text" style="color:#d9534f;">Hata oluştu.</div>';
  }
});