// --- UTILITIES ---

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const waitForElement = async (selector, timeout = 5000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el;
    await sleep(500);
  }
  return null;
};

const simulateTyping = (element, text) => {
    element.focus();
    document.execCommand('insertText', false, text);
};

// ==========================================
// 1. YOUTUBE AUTOMATION LOGIC
// ==========================================
if (window.location.hostname.includes('youtube.com')) {
    (async () => {
        console.log("KERNEL: YouTube automation active.");
        
        // A. SMART SUBSCRIBE
        try {
            await sleep(2500); 
            const subBtns = document.querySelectorAll('button');
            
            for (let btn of subBtns) {
                const label = (btn.getAttribute('aria-label') || "").toLowerCase();
                const text = btn.innerText.trim().toLowerCase();

                if (label.includes('subscribe to') || text === 'subscribe') {
                    if (label.includes('unsubscribe') || text.includes('subscribed')) {
                        console.log("KERNEL: Already subscribed.");
                        break;
                    } 
                    btn.click();
                    break;
                }
            }

            await sleep(1000);
            const likeBtn = document.querySelector('button[aria-label*="like this video"]') ||
                            document.querySelector('#segmented-like-button button');
            if (likeBtn && likeBtn.getAttribute('aria-pressed') !== 'true') {
                 likeBtn.click();
            }

        } catch (e) { console.log("Auto-action error:", e); }

        // B. INJECT "SMALL SQUARE" BUTTON
        const btn = document.createElement('button');
        btn.innerHTML = "📸"; // Icon only
        btn.title = "P"; // Tooltip on hover
        btn.style.cssText = `
            position: fixed; bottom: 20px; right: 20px; z-index: 999999;
            width: 10px; height: 10px;
            background: #ff0000; color: white; 
            font-size: 1px; border: 0.1px solid white;
            border-radius: 12px; cursor: pointer; 
            box-shadow: 0 4px 15px rgba(0,0,0,0.5);
            display: flex; justify-content: center; align-items: center;
            transition: transform 0.2s;
        `;
        
        // Hover effect
        btn.onmouseover = () => btn.style.transform = "scale(1.1)";
        btn.onmouseout = () => btn.style.transform = "scale(1.0)";
        
        document.body.appendChild(btn);

        btn.onclick = () => {
            // Visual feedback: Loading state
            btn.innerHTML = "⌛";
            btn.style.background = "#555";
            chrome.runtime.sendMessage({ action: "CAPTURE_TRIGGERED_BY_USER" });
        };
        
        // Error Feedback (Icon changes to X)
        chrome.runtime.onMessage.addListener((req) => {
            if(req.action === "CAPTURE_FAILED") {
                btn.innerHTML = "❌";
                btn.style.background = "orange";
                btn.title = "Error: " + (req.reason || "Unknown");
            }
        });

    })();
}

// ==========================================
// 2. X.COM AUTOMATION LOGIC
// ==========================================
else {

    // --- CORE ACTIONS ---

    const performLikeAndRetweet = async () => {
        const likeBtn = document.querySelector('[data-testid="like"]');
        if (likeBtn) likeBtn.click();
        await sleep(500);

        const retweetBtn = document.querySelector('[data-testid="retweet"]');
        if (retweetBtn) {
            retweetBtn.click();
            await sleep(500);
            const confirmRetweet = await waitForElement('[data-testid="retweetConfirm"]');
            if (confirmRetweet) confirmRetweet.click();
        }
    };

    const handleTagFriends = async (count) => {
        await performLikeAndRetweet();
        await sleep(1000);
        const replyBtn = document.querySelector('[data-testid="reply"]');
        if (replyBtn) { replyBtn.click(); await sleep(2000); }

        chrome.storage.local.get(['usernames'], async (result) => {
            if (!result.usernames) return alert("No usernames saved!");
            
            const lines = result.usernames.split('\n').filter(u => u.trim() !== '');
            if (lines.length < count) return alert(`Need ${count} usernames.`);

            const shuffled = lines.sort(() => 0.5 - Math.random());
            const selectedUsers = shuffled.slice(0, count).join(' ');
            
            const editor = await waitForElement('[data-testid="tweetTextarea_0"]');
            if (editor) {
                simulateTyping(editor, selectedUsers);
                await sleep(1500);
                const submitBtn = document.querySelector('[data-testid="tweetButton"]');
                if (submitBtn) submitBtn.click();
            }
        });
    };

    const handleVideoTask = async () => {
        await performLikeAndRetweet();
        
        let targetUrl = null;
        const card = document.querySelector('[data-testid="card.wrapper"]');
        if (card) {
            const link = card.querySelector('a');
            if (link) targetUrl = link.href;
        }

        if (!targetUrl) {
            const textLinks = document.querySelectorAll('[data-testid="tweetText"] a');
            for (const link of textLinks) {
                const href = link.getAttribute('href');
                if (href && (href.startsWith('http') || href.includes('t.co'))) {
                    targetUrl = link.href;
                    break;
                }
            }
        }
        
        if (!targetUrl) return alert("No external video/link found.");

        chrome.runtime.sendMessage({
            action: "OPEN_VIDEO_TASK",
            url: targetUrl
        });
    };

    // --- MANUAL MESSAGES ---
    chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
        if (request.action === "START_TAG_TASK") {
            handleTagFriends(request.count || 2);
        } 
        else if (request.action === "START_VIDEO_TASK") {
            handleVideoTask();
        }
    });

    // --- STORAGE LISTENER ---
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'local' && changes.force_paste_trigger) {
            executePasteFlow();
        }
    });

    const executePasteFlow = async () => {
        chrome.storage.local.get(['temp_screenshot'], async (result) => {
            if (result.temp_screenshot) {
                const replyBtn = document.querySelector('[data-testid="reply"]');
                if (replyBtn) replyBtn.click();
                await sleep(2000);
                createManualCopyButton(result.temp_screenshot);
                chrome.storage.local.remove(['temp_screenshot', 'force_paste_trigger']);
            }
        });
    };

    function createManualCopyButton(base64Image) {
        const existing = document.getElementById('kernel-copy-btn');
        if (existing) existing.remove();

        const btn = document.createElement('button');
        btn.id = 'kernel-copy-btn';
        btn.innerHTML = "📸 CLICK TO COPY & PASTE";
        btn.style.cssText = `
            position: fixed; top: 20%; left: 50%; transform: translateX(-50%);
            background: #00ba7c; color: white; padding: 25px 40px; z-index: 2147483647;
            border-radius: 50px; font-family: sans-serif; font-weight: 900; font-size: 20px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.6); border: 4px solid white; cursor: pointer;
        `;
        document.body.appendChild(btn);

        btn.onclick = async () => {
            try {
                const res = await fetch(base64Image);
                const blob = await res.blob();
                const item = new ClipboardItem({ "image/png": blob });
                await navigator.clipboard.write([item]);

                btn.innerHTML = "✅ COPIED! PRESS CTRL+V NOW";
                btn.style.background = "#1d9bf0";

                const editor = document.querySelector('[data-testid="tweetTextarea_0"]');
                if (editor) {
                    editor.focus();
                    editor.click(); 
                    editor.style.outline = "4px solid #1d9bf0";
                }

                setTimeout(() => {
                    btn.remove();
                    if(editor) editor.style.outline = "none";
                }, 4000);

            } catch (err) {
                alert("Clipboard failed: " + err.message);
            }
        };
    }
}