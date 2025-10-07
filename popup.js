document.addEventListener('DOMContentLoaded', () => {
    // Get DOM elements
    const saveTabBtn = document.getElementById('save-tab-btn');
    const myTabsBtn = document.getElementById('my-tabs-btn');
    const saveTabPanel = document.getElementById('save-tab-panel');
    const myTabsPanel = document.getElementById('my-tabs-panel');
    const currentUrlElement = document.getElementById('current-url');
    const currentTitleElement = document.getElementById('current-title');
    const tabNoteInput = document.getElementById('tab-note');
    const tabTagsInput = document.getElementById('tab-tags');
    const reminderToggle = document.getElementById('reminder-toggle');
    const reminderOptions = document.getElementById('reminder-options');
    const reminderDate = document.getElementById('reminder-date');
    const saveBtn = document.getElementById('save-btn');
    const editingTabIdInput = document.getElementById('editing-tab-id');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    const repeatReminderToggle = document.getElementById('repeat-reminder-toggle');
    const repeatOptions = document.getElementById('repeat-options');
    const repeatFrequencySelect = document.getElementById('repeat-frequency');
    const searchTabsInput = document.getElementById('search-tabs');
    const filterBySelect = document.getElementById('filter-by');
    const tagsFilterContainer = document.getElementById('tags-filter');
    const tabsListContainer = document.getElementById('tabs-list');
  
    // Initialize current tab info
    getCurrentTab();
    
    // Set default reminder date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    reminderDate.value = formatDateTimeForInput(tomorrow);
  
    // Tab switching functionality
    saveTabBtn.addEventListener('click', () => {
      saveTabBtn.classList.add('active');
      myTabsBtn.classList.remove('active');
      saveTabPanel.classList.add('active');
      myTabsPanel.classList.remove('active');
    });
  
    myTabsBtn.addEventListener('click', () => {
      myTabsBtn.classList.add('active');
      saveTabBtn.classList.remove('active');
      myTabsPanel.classList.add('active');
      saveTabPanel.classList.remove('active');
      loadSavedTabs();
    });
  
    // Toggle reminder options
    reminderToggle.addEventListener('change', () => {
      if (reminderToggle.checked) {
        reminderOptions.classList.remove('hidden');
      } else {
        reminderOptions.classList.add('hidden');
      }
    });
  
    // Toggle repeat reminder options
    repeatReminderToggle.addEventListener('change', () => {
      if (repeatReminderToggle.checked) {
        repeatOptions.classList.remove('hidden');
      } else {
        repeatOptions.classList.add('hidden');
      }
    });
  
    // Save tab button click handler
    saveBtn.addEventListener('click', saveCurrentTab);
  
    // Cancel edit button handler
    cancelEditBtn.addEventListener('click', cancelEditing);
  
    // Search and filter functionality
    searchTabsInput.addEventListener('input', () => {
      loadSavedTabs();
    });
  
    filterBySelect.addEventListener('change', () => {
      loadSavedTabs();
    });
  
    // Export/Import button opens the export-import.html page
    const exportImportBtn = document.getElementById('export-import-btn');
    if (exportImportBtn) {
      exportImportBtn.addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('export-import.html') });
      });
    }

    // Test notification button
    const testNotificationBtn = document.getElementById('test-notification-btn');
    if (testNotificationBtn) {
      testNotificationBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'testNotification' }, (response) => {
          if (chrome.runtime.lastError) {
            console.error('Error sending test notification:', chrome.runtime.lastError);
          } else {
            console.log('Test notification sent successfully');
          }
        });
      });
    }
  
    // Function to get current tab
    function getCurrentTab() {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) {
          const currentTab = tabs[0];
          currentUrlElement.textContent = currentTab.url;
          currentTitleElement.textContent = currentTab.title;
        }
      });
    }
  
    // Function to save current tab
    function saveCurrentTab() {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) {
          const currentTab = tabs[0];
          const tabData = {
            id: editingTabIdInput.value || generateId(),
            url: currentTab.url,
            title: currentTab.title,
            notes: tabNoteInput.value.trim(),
            tags: tabTagsInput.value.split(',').map(tag => tag.trim()).filter(tag => tag !== ''),
            createdAt: editingTabIdInput.value ? tabData.createdAt : new Date().toISOString(),
            reminder: reminderToggle.checked ? reminderDate.value : null,
            repeatReminder: reminderToggle.checked && repeatReminderToggle.checked ? repeatFrequencySelect.value : null
          };
  
          // Save to Chrome storage
          chrome.storage.sync.get({ savedTabs: [] }, (data) => {
            const savedTabs = data.savedTabs;
            
            if (editingTabIdInput.value) {
              // Update existing tab
              const tabIndex = savedTabs.findIndex(t => t.id === editingTabIdInput.value);
              if (tabIndex > -1) {
                // Preserve original createdAt if it exists and the new tabData doesn't have it
                if (savedTabs[tabIndex].createdAt && !tabData.createdAt) {
                    tabData.createdAt = savedTabs[tabIndex].createdAt;
                }
                savedTabs[tabIndex] = tabData;
                chrome.storage.sync.set({ savedTabs }, () => {
                  showSuccessMessage('Tab updated successfully!');
                  cancelEditing(); // Reset form after update

                  // If a reminder was set or updated, create/update the alarm
                  if (tabData.reminder) {
                    const reminderTime = new Date(tabData.reminder).getTime();
                    const alarmInfo = {
                      when: reminderTime
                    };

                    // Add repeating logic
                    if (tabData.repeatReminder === 'daily') {
                      alarmInfo.periodInMinutes = 24 * 60; // Daily
                    } else if (tabData.repeatReminder === 'weekly') {
                      alarmInfo.periodInMinutes = 7 * 24 * 60; // Weekly
                    } else if (tabData.repeatReminder === 'monthly') {
                      console.warn('Monthly reminders are not fully supported with chrome.alarms. Setting a single reminder.');
                    }

                    chrome.alarms.create(tabData.id, alarmInfo);

                    // No need to send message to background here, alarm listener in background handles notifications
                    // chrome.runtime.sendMessage({
                    //   action: 'setReminder',
                    //   id: tabData.id,
                    //   title: tabData.title,
                    //   time: reminderTime,
                    //   repeat: tabData.repeatReminder // Include repeat info in message
                    // });
                  } else {
                     // If reminder was removed during edit, cancel the alarm
                    chrome.runtime.sendMessage({
                       action: 'cancelReminder',
                       id: tabData.id
                     });
                  }
                });
              }
            } else {
              // Add new tab
              savedTabs.push(tabData);
              chrome.storage.sync.set({ savedTabs }, () => {
                showSuccessMessage('Tab saved successfully!');
                // Reset form
                tabNoteInput.value = '';
                tabTagsInput.value = '';
                reminderToggle.checked = false;
                reminderOptions.classList.add('hidden');
                repeatReminderToggle.checked = false;
                repeatOptions.classList.add('hidden');
                reminderDate.value = formatDateTimeForInput(new Date(Date.now() + 24 * 60 * 60 * 1000)); // Reset to tomorrow

                // If a reminder was set, create an alarm
                if (tabData.reminder) {
                  const reminderTime = new Date(tabData.reminder).getTime();
                  const alarmInfo = {
                    when: reminderTime
                  };

                  // Add repeating logic
                  if (tabData.repeatReminder === 'daily') {
                    alarmInfo.periodInMinutes = 24 * 60; // Daily
                  } else if (tabData.repeatReminder === 'weekly') {
                    alarmInfo.periodInMinutes = 7 * 24 * 60; // Weekly
                  } else if (tabData.repeatReminder === 'monthly') {
                     console.warn('Monthly reminders are not fully supported with chrome.alarms. Setting a single reminder.');
                  }

                  chrome.alarms.create(tabData.id, alarmInfo);

                  // No need to send message to background here, alarm listener in background handles notifications
                  // chrome.runtime.sendMessage({
                  //   action: 'setReminder',
                  //   id: tabData.id,
                  //   title: tabData.title,
                  //   time: reminderTime,
                  //   repeat: tabData.repeatReminder // Include repeat info in message
                  // });
                }
              });
            }
          });
        }
      });
    }
  
    // Function to load saved tabs
    function loadSavedTabs() {
      chrome.storage.sync.get({ savedTabs: [] }, (data) => {
        const savedTabs = data.savedTabs;
        
        // Apply filters
        let filteredTabs = savedTabs;
        
        // Apply search filter
        const searchTerm = searchTabsInput.value.toLowerCase();
        if (searchTerm) {
          filteredTabs = filteredTabs.filter(tab => 
            tab.title.toLowerCase().includes(searchTerm) || 
            tab.url.toLowerCase().includes(searchTerm) || 
            tab.notes.toLowerCase().includes(searchTerm) || 
            tab.tags.some(tag => tag.toLowerCase().includes(searchTerm))
          );
        }
        
        // Apply dropdown filter
        const filterValue = filterBySelect.value;
        if (filterValue === 'today') {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          filteredTabs = filteredTabs.filter(tab => {
            const tabDate = new Date(tab.createdAt);
            return tabDate >= today;
          });
        } else if (filterValue === 'reminders') {
          filteredTabs = filteredTabs.filter(tab => tab.reminder !== null);
        }
        
        // Get all unique tags
        const allTags = new Set();
        savedTabs.forEach(tab => {
          tab.tags.forEach(tag => allTags.add(tag));
        });
        
        // Render tags filter
        renderTagsFilter(Array.from(allTags));
        
        // Render tabs
        renderTabs(filteredTabs);
      });
    }
  
    // Function to render tags filter
    function renderTagsFilter(tags) {
      tagsFilterContainer.innerHTML = '';
      
      if (tags.length === 0) {
        return;
      }
      
      tags.forEach(tag => {
        const tagElement = document.createElement('div');
        tagElement.classList.add('tag');
        tagElement.textContent = tag;
        
        tagElement.addEventListener('click', () => {
          tagElement.classList.toggle('active');
          loadSavedTabs();
        });
        
        tagsFilterContainer.appendChild(tagElement);
      });
    }
  
    // Function to render tabs
    function renderTabs(tabs) {
      tabsListContainer.innerHTML = '';
      
      if (tabs.length === 0) {
        const emptyState = document.createElement('div');
        emptyState.classList.add('empty-state');
        emptyState.innerHTML = `
          <i class="fas fa-bookmark"></i>
          <p>No saved tabs match your search criteria.</p>
        `;
        tabsListContainer.appendChild(emptyState);
        return;
      }
      
      // Sort tabs by creation date, newest first
      tabs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      tabs.forEach(tab => {
        const tabElement = document.createElement('div');
        tabElement.classList.add('saved-tab');
        
        const hasReminder = tab.reminder !== null;
        const reminderDate = hasReminder ? new Date(tab.reminder) : null;
        const isPastReminder = hasReminder && reminderDate < new Date();
        
        tabElement.innerHTML = `
          <div class="saved-tab-title">${tab.title}</div>
          <div class="saved-tab-url">${tab.url}</div>
          ${tab.notes ? `<div class="saved-tab-notes">${tab.notes}</div>` : ''}
          <div class="saved-tab-meta">
            <div class="saved-tab-tags">
              ${tab.tags.map(tag => `<span class="saved-tab-tag">${tag}</span>`).join('')}
            </div>
            ${hasReminder ? `
              <div class="saved-tab-reminder" style="color: ${isPastReminder ? 'var(--error)' : 'var(--warning)'}">
                <i class="fas ${isPastReminder ? 'fa-bell-slash' : 'fa-bell'}"></i>
                ${formatDate(reminderDate)}
              </div>
            ` : ''}
          </div>
          <div class="saved-tab-actions">
            <button class="tab-action-btn open-btn" data-id="${tab.id}">
              <i class="fas fa-external-link-alt"></i> Open
            </button>
            <button class="tab-action-btn delete-btn" data-id="${tab.id}">
              <i class="fas fa-trash"></i> Delete
            </button>
            <button class="tab-action-btn edit-btn" data-id="${tab.id}">
              <i class="fas fa-edit"></i> Edit
            </button>
          </div>
        `;
        
        // Add event listeners to buttons
        tabElement.querySelector('.open-btn').addEventListener('click', () => {
          // Extract root domain (protocol + host)
          const urlObj = new URL(tab.url);
          const rootDomain = urlObj.origin + '/';

          chrome.tabs.query({}, (allTabs) => {
            // Find all tabs under the same root domain
            const matchingTabs = allTabs.filter(t => t.url && t.url.startsWith(rootDomain));
            if (matchingTabs.length === 1) {
              // Focus the single matching tab
              const existingTab = matchingTabs[0];
              chrome.windows.update(existingTab.windowId, { focused: true }, () => {
                chrome.tabs.update(existingTab.id, { active: true });
              });
            } else if (matchingTabs.length > 1) {
              // Multiple matches: show a chooser (see feature 2 below)
              showTabChooser(matchingTabs, tab.url);
            } else {
              // No match: open a new tab
              chrome.tabs.create({ url: tab.url });
            }
          });
        });
        
        tabElement.querySelector('.delete-btn').addEventListener('click', () => {
          deleteTab(tab.id);
        });
        
        tabElement.querySelector('.edit-btn').addEventListener('click', () => {
          editTab(tab.id);
        });
        
        tabsListContainer.appendChild(tabElement);
      });
    }
  
    // Function to delete a tab
    function deleteTab(id) {
      chrome.storage.sync.get({ savedTabs: [] }, (data) => {
        const savedTabs = data.savedTabs;
        const updatedTabs = savedTabs.filter(tab => tab.id !== id);
        
        chrome.storage.sync.set({ savedTabs: updatedTabs }, () => {
          // Cancel any associated alarm
          chrome.runtime.sendMessage({
            action: 'cancelReminder',
            id: id
          });
          
          loadSavedTabs();
        });
      });
    }
  
    // Function to edit a tab
    function editTab(id) {
      chrome.storage.sync.get({ savedTabs: [] }, (data) => {
        const savedTabs = data.savedTabs;
        const tab = savedTabs.find(t => t.id === id);
        
        if (tab) {
          editingTabIdInput.value = tab.id;
          tabNoteInput.value = tab.notes;
          tabTagsInput.value = tab.tags.join(',');
          reminderToggle.checked = tab.reminder !== null;
          repeatReminderToggle.checked = tab.repeatReminder !== null;
          if (tab.reminder) {
            reminderDate.value = formatDateTimeForInput(new Date(tab.reminder));
            reminderOptions.classList.remove('hidden');
            if (tab.repeatReminder) {
              repeatOptions.classList.remove('hidden');
              repeatFrequencySelect.value = tab.repeatReminder;
            } else {
              repeatOptions.classList.add('hidden');
            }
          } else {
            reminderDate.value = '';
            reminderOptions.classList.add('hidden');
            repeatReminderToggle.checked = false;
            repeatOptions.classList.add('hidden');
          }
          saveTabBtn.classList.add('active');
          myTabsBtn.classList.remove('active');
          saveTabPanel.classList.add('active');
          myTabsPanel.classList.remove('active');
          saveBtn.textContent = 'Update Tab';
          cancelEditBtn.classList.remove('hidden');
        }
      });
    }
  
    // Helper function to generate a unique ID
    function generateId() {
      return 'tab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
  
    // Helper function to format date for display
    function formatDate(date) {
      const options = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
      return date.toLocaleDateString(undefined, options);
    }
  
    // Helper function to format date for datetime-local input
    function formatDateTimeForInput(date) {
      return date.toISOString().slice(0, 16);
    }
  
    // Helper function to show success message
    function showSuccessMessage(message) {
      // Remove existing message if any
      const existingMessage = document.querySelector('.success-message');
      if (existingMessage) {
        existingMessage.remove();
      }
      
      // Create and append new message
      const messageElement = document.createElement('div');
      messageElement.classList.add('success-message');
      messageElement.textContent = message;
      saveTabPanel.insertBefore(messageElement, saveTabPanel.firstChild);
      
      // Show the message with animation
      setTimeout(() => {
        messageElement.classList.add('show');
      }, 100);
      
      // Remove the message after animation completes
      setTimeout(() => {
        messageElement.remove();
      }, 5000);
    }

    // Add this function inside your main script
    function showTabChooser(tabs, defaultUrl) {
      // Remove any existing chooser
      let existing = document.getElementById('tab-chooser-modal');
      if (existing) existing.remove();
    
      // Create modal
      const modal = document.createElement('div');
      modal.id = 'tab-chooser-modal';
      modal.style.position = 'fixed';
      modal.style.top = '0';
      modal.style.left = '0';
      modal.style.width = '100vw';
      modal.style.height = '100vh';
      modal.style.background = 'rgba(0, 0, 0, 0.6)';
      modal.style.zIndex = '9999';
      modal.style.display = 'flex';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      modal.style.backdropFilter = 'blur(8px)';
    
      const box = document.createElement('div');
      box.style.background = '#ffffff';
      box.style.padding = '30px';
      box.style.borderRadius = '12px';
      box.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.2)';
      box.style.maxWidth = '600px';
      box.style.width = '90%';
      box.style.maxHeight = '80vh';
      box.style.overflowY = 'auto';
      box.style.fontFamily = 'Arial, sans-serif';
    
      const title = document.createElement('h3');
      title.textContent = 'Choose a tab to focus';
      title.style.marginBottom = '20px';
      title.style.fontSize = '1.5rem';
      title.style.color = '#333';
      title.style.textAlign = 'center';
      box.appendChild(title);
    
      tabs.forEach(t => {
      const btn = document.createElement('button');
      btn.style.display = 'block';
      btn.style.margin = '10px 0';
      btn.style.width = '100%';
      btn.style.padding = '10px 15px';
      btn.style.border = '1px solid #ddd';
      btn.style.borderRadius = '8px';
      btn.style.background = '#f9f9f9';
      btn.style.color = '#333';
      btn.style.fontSize = '1rem';
      btn.style.cursor = 'pointer';
      btn.style.transition = 'background 0.3s, transform 0.2s';
      btn.textContent = `${t.title} (${t.url})`;
      btn.onmouseover = () => {
        btn.style.background = '#f0f0f0';
        btn.style.transform = 'scale(1.02)';
      };
      btn.onmouseout = () => {
        btn.style.background = '#f9f9f9';
        btn.style.transform = 'scale(1)';
      };
      btn.onclick = () => {
        chrome.windows.update(t.windowId, { focused: true }, () => {
        chrome.tabs.update(t.id, { active: true });
        });
        modal.remove();
      };
      box.appendChild(btn);
      });
    
      // Option to open a new tab anyway
      const newTabBtn = document.createElement('button');
      newTabBtn.textContent = 'Open new tab with saved URL';
      newTabBtn.style.marginTop = '20px';
      newTabBtn.style.width = '100%';
      newTabBtn.style.padding = '10px 15px';
      newTabBtn.style.border = 'none';
      newTabBtn.style.borderRadius = '8px';
      newTabBtn.style.background = '#007bff';
      newTabBtn.style.color = '#fff';
      newTabBtn.style.fontSize = '1rem';
      newTabBtn.style.cursor = 'pointer';
      newTabBtn.style.transition = 'background 0.3s, transform 0.2s';
      newTabBtn.onmouseover = () => {
      newTabBtn.style.background = '#0056b3';
      newTabBtn.style.transform = 'scale(1.02)';
      };
      newTabBtn.onmouseout = () => {
      newTabBtn.style.background = '#007bff';
      newTabBtn.style.transform = 'scale(1)';
      };
      newTabBtn.onclick = () => {
      chrome.tabs.create({ url: defaultUrl });
      modal.remove();
      };
      box.appendChild(newTabBtn);
    
      // Cancel button
      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.marginTop = '10px';
      cancelBtn.style.width = '100%';
      cancelBtn.style.padding = '10px 15px';
      cancelBtn.style.border = '1px solid #ddd';
      cancelBtn.style.borderRadius = '8px';
      cancelBtn.style.background = '#f9f9f9';
      cancelBtn.style.color = '#333';
      cancelBtn.style.fontSize = '1rem';
      cancelBtn.style.cursor = 'pointer';
      cancelBtn.style.transition = 'background 0.3s, transform 0.2s';
      cancelBtn.onmouseover = () => {
      cancelBtn.style.background = '#f0f0f0';
      cancelBtn.style.transform = 'scale(1.02)';
      };
      cancelBtn.onmouseout = () => {
      cancelBtn.style.background = '#f9f9f9';
      cancelBtn.style.transform = 'scale(1)';
      };
      cancelBtn.onclick = () => modal.remove();
      box.appendChild(cancelBtn);
    
      modal.appendChild(box);
      document.body.appendChild(modal);
    }

    // Function to cancel editing
    function cancelEditing() {
      editingTabIdInput.value = '';
      tabNoteInput.value = '';
      tabTagsInput.value = '';
      reminderToggle.checked = false;
      reminderOptions.classList.add('hidden');
      repeatReminderToggle.checked = false;
      repeatOptions.classList.add('hidden');
      // Reset reminder date to tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      reminderDate.value = formatDateTimeForInput(tomorrow);

      saveBtn.textContent = 'Save Tab';
      cancelEditBtn.classList.add('hidden');

      // Optionally switch back to the 'My Tabs' view or stay on 'Save Tab'
      // myTabsBtn.classList.add('active');
      // saveTabBtn.classList.remove('active');
      // myTabsPanel.classList.add('active');
      // saveTabPanel.classList.remove('hidden'); // Assuming saveTabPanel is shown by default
      // loadSavedTabs(); // Reload list if switched to 'My Tabs'
    }
  });