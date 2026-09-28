document.addEventListener('DOMContentLoaded', () => {
    // Get DOM elements
    const backBtn = document.getElementById('back-btn');
    const exportBtn = document.getElementById('export-btn');
    const importFileInput = document.getElementById('import-file');
    const importBtn = document.getElementById('import-btn');
    const selectedFileDisplay = document.getElementById('selected-file');
    const tabCountElement = document.getElementById('tab-count');
    const importDetails = document.getElementById('import-details');
    const importSummary = document.getElementById('import-summary');
    const importList = document.getElementById('import-list');
    
    // Initialize - get current tab count
    loadTabCount();
    
    // Back button
    backBtn.addEventListener('click', () => {
      window.location.href = 'popup.html';
    });
    
    // Export button
    exportBtn.addEventListener('click', exportTabs);
    
    // File input change
    importFileInput.addEventListener('change', handleFileSelect);
    
    // Import button
    importBtn.addEventListener('click', importTabs);
    
    // Function to load tab count
    function loadTabCount() {
      TabNotesStore.getTabs().then(tabs => { tabCountElement.textContent = tabs.length; }).catch(() => { tabCountElement.textContent = 'Error'; });
    }
    
    // Function to export tabs
    function exportTabs() {
      TabNotesStore.getTabs().then(tabs => {
        if (tabs.length === 0) { selectedFileDisplay.textContent = 'Nothing to export yet — save a tab first.'; return; }
        TabNotesUtils.exportTabsToJson(tabs);
        selectedFileDisplay.textContent = `Exported ${tabs.length} saved ${tabs.length === 1 ? 'tab' : 'tabs'}.`;
      }).catch(error => { selectedFileDisplay.textContent = `Could not export: ${error.message}`; });
    }
    
    // Function to handle file selection
    function handleFileSelect(e) {
      const file = e.target.files[0];
      
      if (!file) {
        selectedFileDisplay.textContent = 'No file selected';
        importBtn.disabled = true;
        importDetails.style.display = 'none';
        return;
      }
      
      if (!file.name.toLowerCase().endsWith('.json')) {
        selectedFileDisplay.textContent = 'Error: Please select a JSON file';
        importBtn.disabled = true;
        importDetails.style.display = 'none';
        return;
      }
      
      selectedFileDisplay.textContent = `Selected: ${file.name} (${formatFileSize(file.size)})`;
      importBtn.disabled = false;
      
      // Preview file contents
      previewImportFile(file);
    }
    
    // Function to preview import file
    function previewImportFile(file) {
      TabNotesUtils.importTabsFromJson(file)
        .then(tabs => {
          importDetails.style.display = 'block';
          importSummary.textContent = `Found ${tabs.length} tabs to import.`;
          
          // Clear previous preview
          importList.innerHTML = '';
          
          // Show first 10 tabs as preview
          const previewTabs = tabs.slice(0, 10);
          previewTabs.forEach(tab => {
            const item = document.createElement('div');
            item.classList.add('import-item');
            
            const title = document.createElement('div');
            title.classList.add('import-title');
            title.textContent = tab.title;
            
            const url = document.createElement('div');
            url.classList.add('import-url');
            url.textContent = tab.url;
            
            item.appendChild(title);
            item.appendChild(url);
            importList.appendChild(item);
          });
          
          if (tabs.length > 10) {
            const moreItem = document.createElement('div');
            moreItem.classList.add('import-item');
            moreItem.textContent = `...and ${tabs.length - 10} more tabs`;
            importList.appendChild(moreItem);
          }
        })
        .catch(error => {
          importDetails.style.display = 'block';
          importSummary.textContent = `Error: ${error.message}`;
          importList.innerHTML = '';
        });
    }
    
    // Function to import tabs
    function importTabs() {
      const file = importFileInput.files[0];
      
      if (!file) {
        return;
      }
      
      TabNotesUtils.importTabsFromJson(file)
        .then(importedTabs => {
          return TabNotesStore.getTabs().then(currentTabs => {
            const knownUrls = new Set(currentTabs.map(tab => tab.url));
            const newTabs = importedTabs.filter(tab => !knownUrls.has(tab.url));
            return TabNotesStore.setTabs([...currentTabs, ...newTabs]).then(() => ({ added: newTabs.length, duplicates: importedTabs.length - newTabs.length }));
          }).then(result => {
            selectedFileDisplay.textContent = result.added ? `Imported ${result.added} tabs. ${result.duplicates} existing URLs were kept.` : `No new tabs imported. ${result.duplicates} existing URLs were kept.`;
            importFileInput.value = ''; importBtn.disabled = true; importDetails.style.display = 'none'; loadTabCount();
          });
        })
        .catch(error => { selectedFileDisplay.textContent = `Could not import: ${error.message}`; });
    }
    
    // Helper function to format file size
    function formatFileSize(bytes) {
      if (bytes < 1024) {
        return bytes + ' bytes';
      } else if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(1) + ' KB';
      } else {
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
      }
    }
  });
