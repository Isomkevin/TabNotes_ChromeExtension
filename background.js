// Handle extension installation
chrome.runtime.onInstalled.addListener(() => {
    console.log('TabNotes extension installed');
    
    // Initialize storage with empty array if needed
    chrome.storage.sync.get({ savedTabs: [] }, (data) => {
      if (!data.savedTabs) {
        chrome.storage.sync.set({ savedTabs: [] });
      }
    });
  });
  
  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'setReminder') {
      // Create an alarm for the reminder
      chrome.alarms.create(message.id, {
        when: message.time
      });
      
      console.log(`Reminder set for tab "${message.title}" at ${new Date(message.time)}`);
      sendResponse({ success: true });
    } 
    else if (message.action === 'cancelReminder') {
      // Cancel the alarm
      chrome.alarms.clear(message.id);
      
      console.log(`Reminder canceled for tab ID: ${message.id}`);
      sendResponse({ success: true });
    }
    else if (message.action === 'testNotification') {
      // Test notification function with longer display time
      chrome.notifications.create('test_notification', {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'TabNotes Test',
        message: 'This is a test notification to check if notifications are working',
        requireInteraction: true,
        priority: 2
      });
      
      console.log('Test notification sent');
      sendResponse({ success: true });
    }
    
    return true; // Required to use sendResponse asynchronously
  });
  
  // Listen for alarms
  chrome.alarms.onAlarm.addListener((alarm) => {
    const tabId = alarm.name;
    
    console.log(`Alarm triggered for tab ID: ${tabId}`);
    
    // Get the tab data from storage
    chrome.storage.sync.get({ savedTabs: [] }, (data) => {
      const tab = data.savedTabs.find(t => t.id === tabId);
      
      if (tab) {
        console.log(`Creating notification for tab: ${tab.title}`);
        
        // Show notification with longer display time
        chrome.notifications.create(`reminder_${tabId}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: 'TabNotes Reminder',
          message: `Reminder to check: ${tab.title}`,
          contextMessage: tab.notes ? tab.notes.substring(0, 50) + (tab.notes.length > 50 ? '...' : '') : '',
          buttons: [
            { title: 'Open Tab' },
            { title: 'Dismiss' }
          ],
          requireInteraction: true,
          priority: 2
        }, (notificationId) => {
          if (chrome.runtime.lastError) {
            console.error('Notification creation failed:', chrome.runtime.lastError);
          } else {
            console.log('Notification created successfully:', notificationId);
          }
        });
      } else {
        console.error(`Tab not found for ID: ${tabId}`);
      }
    });
  });
  
  // Listen for notification button clicks
  chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
    if (notificationId.startsWith('reminder_')) {
      const tabId = notificationId.replace('reminder_', '');
      
      if (buttonIndex === 0) {
        // Open Tab button clicked
        chrome.storage.sync.get({ savedTabs: [] }, (data) => {
          const tab = data.savedTabs.find(t => t.id === tabId);
          
          if (tab) {
            chrome.tabs.create({ url: tab.url });
          }
        });
      }
      
      // Close the notification
      chrome.notifications.clear(notificationId);
    }
  });
  
  // Check if there are any missed reminders when browser starts
  chrome.runtime.onStartup.addListener(() => {
    chrome.storage.sync.get({ savedTabs: [] }, (data) => {
      const now = new Date();
      
      // Find tabs with reminders in the past
      const missedReminders = data.savedTabs.filter(tab => 
        tab.reminder && new Date(tab.reminder) < now && new Date(tab.reminder) > new Date(now - 24 * 60 * 60 * 1000)
      );
      
      // Show notifications for missed reminders within the last 24 hours
      missedReminders.forEach(tab => {
        chrome.notifications.create(`missed_${tab.id}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: 'Missed TabNotes Reminder',
          message: `You missed a reminder for: ${tab.title}`,
          contextMessage: `Set for ${new Date(tab.reminder).toLocaleString()}`,
          buttons: [
            { title: 'Open Tab' },
            { title: 'Dismiss' }
          ],
          requireInteraction: true,
          priority: 2
        });
      });
    });
  });