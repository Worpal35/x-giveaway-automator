document.addEventListener('DOMContentLoaded', () => {
    const statusDiv = document.getElementById('status');
    const textarea = document.getElementById('usernames');
  
    // Load saved usernames
    chrome.storage.local.get(['usernames'], (result) => {
      if (result.usernames) textarea.value = result.usernames;
    });
  
    // Save usernames
    document.getElementById('save-btn').addEventListener('click', () => {
      chrome.storage.local.set({ usernames: textarea.value }, () => {
        showStatus('List saved!', '#00ba7c');
      });
    });
  
    // Logic Handler
    const handleAction = (actionType, data = {}) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0].url.includes("x.com") && !tabs[0].url.includes("twitter.com")) {
          showStatus('Go to X.com first!', '#f4212e');
          return;
        }
  
        chrome.tabs.sendMessage(tabs[0].id, { action: actionType, ...data }, (response) => {
          if (chrome.runtime.lastError) {
             showStatus('Refresh page & wait.', '#f4212e');
          } else {
             showStatus('Running...', '#1d9bf0');
          }
        });
      });
    };
  
    // Event Listeners
    document.getElementById('btn-video').addEventListener('click', () => 
        handleAction('START_VIDEO_TASK'));
        
    document.getElementById('btn-tag-1').addEventListener('click', () => 
        handleAction('START_TAG_TASK', { count: 1 }));
        
    document.getElementById('btn-tag-2').addEventListener('click', () => 
        handleAction('START_TAG_TASK', { count: 2 }));
  
    function showStatus(text, color) {
      statusDiv.textContent = text;
      statusDiv.style.color = color || '#8899a6';
      setTimeout(() => {
        statusDiv.textContent = 'Ready';
        statusDiv.style.color = '#8899a6';
      }, 3000);
    }
  });