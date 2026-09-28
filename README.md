# TabNotes Extension File Structure

Here's the organization of files in the TabNotes Chrome extension:

```md
TabNotes/
├── manifest.json       # Extension configuration and metadata
├── popup.html          # Main popup interface
├── popup.js            # Popup functionality and user interactions
├── styles.css          # CSS styling for the popup
├── background.js       # Background service worker for events and notifications
└── icons/              # Extension icons directory
    ├── icon16.png      # 16x16 icon for extension list
    ├── icon48.png      # 48x48 icon for Chrome Web Store
    └── icon128.png     # 128x128 high-resolution icon
```

## How to Install the Extension

1. Download and extract all files into a folder named "TabNotes"
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" using the toggle in the top-right corner
4. Click "Load unpacked" and select the TabNotes folder
5. The extension should now appear in your Chrome toolbar

## Usage Guide

### Saving Tabs

- Click the TabNotes icon in your Chrome toolbar
- The current tab's URL and title will be automatically loaded
- Add custom notes about why this tab is important
- Add tags (comma-separated) to categorize the tab
- Optionally set a reminder to revisit the tab later
- Click "Save This Tab" to store it

### Managing Saved Tabs

- Click the "My Tabs" tab in the popup
- Search for specific tabs using the search box
- Filter tabs by date added or reminder status
- Click on tags to filter by specific categories
- Use the "Open" button to open saved tabs in a new tab
- Use the "Delete" button to remove tabs you no longer need

### Reminders

- When you set a reminder for a tab, you'll receive a Chrome notification at the specified time
- Clicking "Open Tab" on the notification will open the tab immediately
- If you miss a reminder while your browser was closed, you'll be notified when Chrome starts up again

## Data and privacy

- TabNotes only saves data in Chrome extension storage on the current device. It does not send browsing data to a server.
- Existing 1.0 data is migrated from Chrome Sync to local extension storage on first run of version 1.1. This avoids Sync's small quota for a notes library.
- Use Export regularly to create a portable JSON backup. Imports accept only valid HTTP/HTTPS tab records and safely skip duplicate URLs.

## Development Notes

The extension uses the following Chrome Extension APIs:

- `chrome.storage.local` - For a larger, reliable local saved-tab library
- `chrome.tabs` - For accessing tab information and opening tabs
- `chrome.notifications` - For displaying reminders
- `chrome.alarms` - For scheduling reminders

The extension asks only for storage, tabs, notifications, and alarms permissions. It does not require access to page content or all websites.
