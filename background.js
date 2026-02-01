chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    
    // 1. OPEN VIDEO
    if (request.action === "OPEN_VIDEO_TASK") {
        const videoUrl = request.url;
        const originalTabId = sender.tab.id;

        chrome.storage.local.set({ 'parent_tab_id': originalTabId }, () => {
            chrome.tabs.create({ url: videoUrl, active: true });
        });
        
        sendResponse({ status: "opening" });
    }

    // 2. CAPTURE TRIGGERED BY RED BUTTON
    else if (request.action === "CAPTURE_TRIGGERED_BY_USER") {
        const youtubeTabId = sender.tab.id;
        const windowId = sender.tab.windowId; // TARGET THE SPECIFIC WINDOW
        
        // Pass windowId to ensure we capture the correct screen
        chrome.tabs.captureVisibleTab(windowId, { format: "png" }, (dataUrl) => {
            
            // DETAILED ERROR LOGGING
            if (chrome.runtime.lastError || !dataUrl) {
                const errorMsg = chrome.runtime.lastError ? chrome.runtime.lastError.message : "No Data";
                console.error("KERNEL CAPTURE ERROR:", errorMsg);
                
                // Send specific error back to the button
                chrome.tabs.sendMessage(youtubeTabId, { 
                    action: "CAPTURE_FAILED",
                    reason: errorMsg
                });
                return;
            }

            // Success: Save to storage
            chrome.storage.local.set({ 
                'temp_screenshot': dataUrl,
                'force_paste_trigger': Date.now() 
            }, () => {
                
                setTimeout(() => {
                    chrome.storage.local.get(['parent_tab_id'], (result) => {
                        const parentTabId = result.parent_tab_id;

                        chrome.tabs.remove(youtubeTabId, () => {
                            if (parentTabId) {
                                chrome.tabs.update(parentTabId, { active: true });
                            }
                        });
                    });
                }, 500);
            });
        });
    }
    
    return true; 
});