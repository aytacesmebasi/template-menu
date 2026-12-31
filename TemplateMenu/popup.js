document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('menu-container');

  try {
    // Betterbird'deki tüm hesapları çek
    const accounts = await messenger.accounts.list();
    let templateFolders = [];

    // İç içe klasörlerde "templates" (Şablonlar) türündeki klasörü bulan fonksiyon
    function findTemplates(folders) {
      if (!folders) return;
      for (let folder of folders) {
        if (folder.type === 'templates') {
          templateFolders.push(folder);
        }
        if (folder.subFolders) {
          findTemplates(folder.subFolders);
        }
      }
    }

    // Her e-posta hesabı için şablon klasörlerini bul
    for (let account of accounts) {
      findTemplates(account.folders);
    }

    let allTemplates = [];

    // Bulunan şablon klasörlerindeki mailleri (şablonları) listeye al
    for (let folder of templateFolders) {
      let page = await messenger.messages.list(folder);
      if (page && page.messages) {
        allTemplates.push(...page.messages);
      }
    }

    // Yükleniyor yazısını temizle
    container.innerHTML = '';
    
    // Eğer hiç şablon yoksa uyarı ver
    if (allTemplates.length === 0) {
      container.innerHTML = '<div class="info-text" style="color:#d9534f;">Hiç şablon bulunamadı. Lütfen önce Betterbird içinde bir şablon kaydedin.</div>';
      return;
    }

    // Her bir şablon için menüye tıklanabilir bir seçenek (div) ekle
    allTemplates.forEach(templateMsg => {
      let item = document.createElement('div');
      item.className = 'menu-item';
      
      // Şablonun Betterbird'deki "Konu" başlığını menü ismi yapıyoruz
      item.textContent = templateMsg.subject || "İsimsiz Şablon";
      
      item.addEventListener('click', async () => {
        // Seçilen şablonun ID'sini kullanarak yeni mail penceresini o şablonla başlat
        await messenger.compose.beginNew(templateMsg.id);
        window.close(); // Tıklandıktan sonra menüyü kapat
      });
      
      container.appendChild(item);
    });

  } catch (error) {
    console.error("Şablonlar yüklenirken hata:", error);
    container.innerHTML = '<div class="info-text" style="color:#d9534f;">Şablonlar okunurken bir hata oluştu.</div>';
  }
});