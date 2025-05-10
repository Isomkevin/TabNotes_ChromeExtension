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
      chrome.storage.sync.get({ savedTabs: [] }, (data) => {
        if (chrome.runtime.lastError) {
          console.error('Error retrieving saved tabs:', chrome.runtime.lastError);
          tabCountElement.textContent = 'Error';
          return;
        }
        const tabs = data.savedTabs;
        tabCountElement.textContent = tabs.length;
      });
    }
    
    // Function to export tabs
    function exportTabs() {
      chrome.storage.sync.get({ savedTabs: [] }, (data) => {
        const tabs = data.savedTabs;
        
        if (tabs.length === 0) {
          alert('You have no saved tabs to export.');
          return;
        }
        
        TabNotesUtils.exportTabsToJson(tabs);
      });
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
      
      if (file.type !== 'application/json') {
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
          chrome.storage.sync.get({ savedTabs: [] }, (data) => {
            const currentTabs = data.savedTabs;
            
            // Deduplicate tabs by URL
            const existingUrls = new Set(currentTabs.map(tab => tab.url));
            const newTabs = importedTabs.filter(tab => !existingUrls.has(tab.url));
            const duplicateCount = importedTabs.length - newTabs.length;
            
            // Merge tabs
            const mergedTabs = [...currentTabs, ...newTabs];
            
            // Save merged tabs
            chrome.storage.sync.set({ savedTabs: mergedTabs }, () => {
              const totalImported = newTabs.length;
              
              if (totalImported > 0) {
                alert(`Successfully imported ${totalImported} new tabs! (${duplicateCount} duplicate tabs were skipped)`);
              } else {
                alert(`No new tabs imported. All ${duplicateCount} tabs already exist in your saved tabs.`);
              }
              
              // Reset UI
              importFileInput.value = '';
              selectedFileDisplay.textContent = 'No file selected';
              importBtn.disabled = true;
              importDetails.style.display = 'none';
              
              // Update tab count
              loadTabCount();
            });
          });
        })
        .catch(error => {
          alert(`Error importing tabs: ${error.message}`);
        });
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