/**
 * TabNotes Utility Functions
 * Helper functions to manage tabs, data, and UI elements
 */

class TabNotesUtils {
    /**
     * Generate a unique ID for a saved tab
     * @returns {string} A unique ID
     */
    static generateId() {
      return 'tab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
  
    /**
     * Format a date for display in the UI
     * @param {Date} date - The date to format
     * @returns {string} Formatted date string
     */
    static formatDate(date) {
      const options = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
      return date.toLocaleDateString(undefined, options);
    }
  
    /**
     * Format a date for datetime-local input
     * @param {Date} date - The date to format
     * @returns {string} Formatted date string for input
     */
    static formatDateTimeForInput(date) {
      return date.toISOString().slice(0, 16);
    }
  
    /**
     * Calculate when a tab was saved relative to now (e.g., "2 hours ago")
     * @param {string} dateString - ISO date string
     * @returns {string} Relative time string
     */
    static getRelativeTimeString(dateString) {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now - date;
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);
      
      if (diffDay > 0) {
        return diffDay === 1 ? '1 day ago' : `${diffDay} days ago`;
      } else if (diffHour > 0) {
        return diffHour === 1 ? '1 hour ago' : `${diffHour} hours ago`;
      } else if (diffMin > 0) {
        return diffMin === 1 ? '1 minute ago' : `${diffMin} minutes ago`;
      } else {
        return 'Just now';
      }
    }
  
    /**
     * Extract domain from URL
     * @param {string} url - The URL to process
     * @returns {string} Domain name
     */
    static extractDomain(url) {
      try {
        const urlObj = new URL(url);
        return urlObj.hostname;
      } catch (e) {
        return url;
      }
    }
  
    /**
     * Truncate text to a specific length
     * @param {string} text - Text to truncate
     * @param {number} maxLength - Maximum length
     * @returns {string} Truncated text
     */
    static truncateText(text, maxLength) {
      if (!text || text.length <= maxLength) return text;
      return text.substring(0, maxLength) + '...';
    }
  
    /**
     * Get a color for a tag based on its name (consistently)
     * @param {string} tag - Tag name
     * @returns {Object} Color object with background and text colors
     */
    static getTagColor(tag) {
      // Simple hash function for consistent colors
      const hash = Array.from(tag).reduce((h, c) => {
        return ((h << 5) - h) + c.charCodeAt(0) | 0;
      }, 0);
      
      // Predefined color pairs (background, text)
      const colors = [
        { bg: '#e3f2fd', text: '#1565c0' }, // Blue
        { bg: '#e8f5e9', text: '#2e7d32' }, // Green
        { bg: '#fff3e0', text: '#e65100' }, // Orange
        { bg: '#f3e5f5', text: '#7b1fa2' }, // Purple
        { bg: '#e0f7fa', text: '#00838f' }, // Cyan
        { bg: '#fce4ec', text: '#c2185b' }, // Pink
        { bg: '#fffde7', text: '#f9a825' }, // Yellow
        { bg: '#efebe9', text: '#5d4037' }  // Brown
      ];
      
      // Get a color pair based on the hash
      const colorIndex = Math.abs(hash) % colors.length;
      return colors[colorIndex];
    }
  
    /**
     * Extract most used tags from saved tabs
     * @param {Array} tabs - Array of saved tabs
     * @param {number} limit - Maximum number of tags to return
     * @returns {Array} Array of tag objects with name and count
     */
    static getPopularTags(tabs, limit = 10) {
      const tagCounts = {};
      
      // Count occurrences of each tag
      tabs.forEach(tab => {
        tab.tags.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      });
      
      // Convert to array and sort by count
      const sortedTags = Object.keys(tagCounts)
        .map(tag => ({ name: tag, count: tagCounts[tag] }))
        .sort((a, b) => b.count - a.count);
      
      return sortedTags.slice(0, limit);
    }
  
    /**
     * Group tabs by domain
     * @param {Array} tabs - Array of saved tabs
     * @returns {Object} Object with domains as keys and arrays of tabs as values
     */
    static groupTabsByDomain(tabs) {
      const groups = {};
      
      tabs.forEach(tab => {
        const domain = this.extractDomain(tab.url);
        if (!groups[domain]) {
          groups[domain] = [];
        }
        groups[domain].push(tab);
      });
      
      return groups;
    }
  
    /**
     * Export tabs to JSON file
     * @param {Array} tabs - Array of saved tabs to export
     */
    static exportTabsToJson(tabs) {
      const dataStr = JSON.stringify(tabs, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const downloadLink = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      downloadLink.download = `tabnotes_export_${date}.json`;
      downloadLink.href = url;
      downloadLink.click();
      
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 100);
    }
  
    /**
     * Import tabs from JSON file
     * @param {File} file - JSON file to import
     * @returns {Promise} Promise that resolves with the imported tabs
     */
    static importTabsFromJson(file) {
      return new Promise((resolve, reject) => {
        if (file.size > 5 * 1024 * 1024) {
          reject(new Error('The import file is larger than 5 MB'));
          return;
        }
        const reader = new FileReader();
        
        reader.onload = (event) => {
          try {
            const importedTabs = JSON.parse(event.target.result);
            
            if (!Array.isArray(importedTabs)) {
              throw new Error('Invalid format: Expected an array of tabs');
            }
            
            const normalised = importedTabs.map((tab, index) => {
              if (!TabNotesStore.validUrl(tab?.url)) {
                throw new Error(`Invalid web address at item ${index + 1}`);
              }
              return TabNotesStore.normalise(tab);
            });
            resolve(TabNotesStore.normaliseAll(normalised));
          } catch (error) {
            reject(error);
          }
        };
        
        reader.onerror = () => {
          reject(new Error('Error reading file'));
        };
        
        reader.readAsText(file);
      });
    }
  
    /**
     * Show a toast notification in the UI
     * @param {string} message - Message to display
     * @param {string} type - Type of toast (success, error, warning)
     * @param {HTMLElement} container - Container to append toast to
     */
    static showToast(message, type = 'success', container) {
      // Remove existing toast if any
      const existingToast = container.querySelector('.toast-message');
      if (existingToast) {
        existingToast.remove();
      }
      
      // Create toast element
      const toast = document.createElement('div');
      toast.classList.add('toast-message', type);
      toast.textContent = message;
      
      // Add to container
      container.insertBefore(toast, container.firstChild);
      
      // Show with animation
      setTimeout(() => {
        toast.classList.add('show');
      }, 100);
      
      // Remove after animation
      setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => {
          toast.remove();
        }, 500);
      }, 3000);
    }
  }
  
  // Export for use in other files
  if (typeof module !== 'undefined') {
    module.exports = TabNotesUtils;
  }
