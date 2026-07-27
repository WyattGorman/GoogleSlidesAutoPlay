'use strict';

const ACTIVE_ICONS = {
  "16": "icons/icon16.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
};

const INACTIVE_ICONS = {
  "16": "icons/icon16_inactive.png",
  "48": "icons/icon48_inactive.png",
  "128": "icons/icon128_inactive.png"
};

/**
 * Check if a given URL is a valid Google Slides presentation
 */
function isGoogleSlidesUrl(url) {
  if (!url) return false;
  return /^https:\/\/docs\.google\.com\/presentation\/(?:u\/\d+\/)?d\/[^\/\?\#]+/i.test(url);
}

/**
 * Check if a URL is currently in presentation mode (/present)
 */
function isPresentModeUrl(url) {
  return isGoogleSlidesUrl(url) && /\/present\b/i.test(url);
}

/**
 * Convert a /present presentation URL back to /edit mode
 */
function convertToEditUrl(sourceUrl) {
  let editUrl = sourceUrl.replace(/\/present\b/i, '/edit');
  try {
    const urlObj = new URL(editUrl);
    urlObj.searchParams.delete('start');
    urlObj.searchParams.delete('loop');
    urlObj.searchParams.delete('delayms');
    return urlObj.toString();
  } catch (e) {
    return editUrl;
  }
}

/**
 * Convert an /edit URL to /present autoplay URL with options
 */
function convertToAutoplayUrl(sourceUrl, options = {}) {
  const match = sourceUrl.match(/^(https:\/\/docs\.google\.com\/presentation\/(?:u\/\d+\/)?d\/[^\/\?\#]+)/i);
  if (!match) return sourceUrl;

  const basePresentationUrl = match[1];
  const url = new URL(`${basePresentationUrl}/present`);

  let delayMs = options.delayms || '15000';
  if (options.delayms === 'custom') {
    const sec = parseInt(options.customDelaySec, 10) || 15;
    delayMs = (sec * 1000).toString();
  }

  url.searchParams.set('start', options.start !== false ? 'true' : 'false');
  url.searchParams.set('loop', options.loop !== false ? 'true' : 'false');
  url.searchParams.set('delayms', delayMs);

  if (options.startPosition === 'current') {
    try {
      const srcObj = new URL(sourceUrl);
      if (srcObj.searchParams.has('slide')) {
        url.searchParams.set('slide', srcObj.searchParams.get('slide'));
      }
      if (srcObj.hash && srcObj.hash.includes('slide=')) {
        url.hash = srcObj.hash;
      }
    } catch (e) {
      console.warn('Could not parse slide position from source URL', e);
    }
  }

  return url.toString();
}

/**
 * Find target display matching ID or index flexibly across types
 */
function findTargetDisplay(displays, targetDisplayId) {
  if (!displays || displays.length === 0 || !targetDisplayId || targetDisplayId === 'current') {
    return null;
  }

  // String / Number ID match
  let found = displays.find(d => String(d.id) === String(targetDisplayId));
  if (found) return found;

  // Fallback index match if ID was passed as array index
  const idx = parseInt(targetDisplayId, 10);
  if (!isNaN(idx) && displays[idx]) {
    return displays[idx];
  }

  return null;
}

/**
 * Update the extension action icon, badge, and title dynamically for a specific tab
 */
async function updateIconForTab(tabId, url) {
  if (!tabId) return;
  const isSlides = isGoogleSlidesUrl(url);
  const isPresenting = isPresentModeUrl(url);

  const iconPath = isSlides ? ACTIVE_ICONS : INACTIVE_ICONS;
  let title = "Google Slides Auto-Player (Inactive)";
  let badgeText = "";

  if (isPresenting) {
    title = "Google Slides Auto-Player (Autoplay Active - Click to stop)";
    badgeText = "PLAY";
  } else if (isSlides) {
    title = "Google Slides Auto-Player (Edit Mode - Click to launch)";
    badgeText = "";
  }

  try {
    await chrome.action.setIcon({ path: iconPath, tabId: tabId });
    await chrome.action.setTitle({ title: title, tabId: tabId });
    await chrome.action.setBadgeText({ text: badgeText, tabId: tabId });
    await chrome.action.setBadgeBackgroundColor({ color: '#1a73e8', tabId: tabId });
  } catch (e) {
    // Ignore errors if tab was closed or not ready
  }
}

/**
 * Handle Launch Autoplay Action in the Background Service Worker
 */
async function handleLaunchAutoplay(data) {
  const { tabId, windowId, sourceUrl, options, displayBounds } = data;
  const targetUrl = convertToAutoplayUrl(sourceUrl, options);

  let displays = [];
  if (chrome.system && chrome.system.display) {
    try {
      displays = await chrome.system.display.getInfo();
    } catch (e) {
      console.warn("Could not query displays in background:", e);
    }
  }

  const targetDisplay = findTargetDisplay(displays, options.targetDisplay);
  const bounds = (targetDisplay && targetDisplay.bounds) ? targetDisplay.bounds : displayBounds;

  if (bounds || options.launchTarget === 'new-window' || options.launchTarget === 'clean-popup') {
    const isPopupType = options.launchTarget === 'clean-popup';
    let createParams = {
      url: targetUrl,
      focused: true,
      type: isPopupType ? 'popup' : 'normal'
    };

    if (bounds) {
      // Position window inside selected target monitor coordinates
      createParams.left = Math.round(bounds.left + 20);
      createParams.top = Math.round(bounds.top + 20);
      createParams.width = Math.round(Math.min(bounds.width - 40, 1280));
      createParams.height = Math.round(Math.min(bounds.height - 40, 720));
    }

    const newWin = await chrome.windows.create(createParams);

    if (options.fullscreen && newWin && newWin.id) {
      // Pause briefly for OS window manager to register window handle on target screen before setting fullscreen
      await new Promise(resolve => setTimeout(resolve, 200));
      try {
        await chrome.windows.update(newWin.id, { state: 'fullscreen' });
      } catch (e) {
        console.warn("Could not set fullscreen on new window:", e);
      }
    }
  } else if (options.launchTarget === 'new-tab') {
    await chrome.tabs.create({ url: targetUrl });
    if (options.fullscreen && windowId) {
      try {
        await chrome.windows.update(windowId, { state: 'fullscreen' });
      } catch (e) {}
    }
  } else {
    // Current tab
    await chrome.tabs.update(tabId, { url: targetUrl });
    if (options.fullscreen && windowId) {
      try {
        await chrome.windows.update(windowId, { state: 'fullscreen' });
      } catch (e) {}
    }
  }
}

/**
 * Handle Stop Autoplay & Return to Edit Mode in Background Service Worker
 */
async function handleStopAutoplay(data) {
  const { tabId, windowId, sourceUrl } = data;
  const editUrl = convertToEditUrl(sourceUrl);

  if (windowId) {
    try {
      const win = await chrome.windows.get(windowId);
      if (win && win.state === 'fullscreen') {
        await chrome.windows.update(windowId, { state: 'normal' });
      }
    } catch (e) {
      console.warn("Could not exit fullscreen in background:", e);
    }
  }

  await chrome.tabs.update(tabId, { url: editUrl });
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === 'launchAutoplay') {
    handleLaunchAutoplay(message);
  } else if (message.action === 'stopAutoplay') {
    handleStopAutoplay(message);
  }
});

// Listen for tab switching
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab) {
      updateIconForTab(tab.id, tab.url);
    }
  } catch (e) {}
});

// Listen for tab navigation/URL updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    updateIconForTab(tabId, tab.url);
  }
});

// Listen for window focus changes
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, windowId: windowId });
    if (tab) {
      updateIconForTab(tab.id, tab.url);
    }
  } catch (e) {}
});

// Listen for Keyboard Shortcut (Alt+Shift+P)
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-autoplay') {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !isGoogleSlidesUrl(tab.url)) return;

      if (isPresentModeUrl(tab.url)) {
        handleStopAutoplay({ tabId: tab.id, windowId: tab.windowId, sourceUrl: tab.url });
      } else {
        const stored = await chrome.storage.sync.get('slidesAutoplaySettings');
        const settings = stored?.slidesAutoplaySettings || { delayms: '15000', fullscreen: true, loop: true, start: true };
        handleLaunchAutoplay({ tabId: tab.id, windowId: tab.windowId, sourceUrl: tab.url, options: settings });
      }
    } catch (e) {
      console.error('Error executing toggle-autoplay shortcut:', e);
    }
  }
});

// Initialize on install or startup
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id && tab.url) {
        updateIconForTab(tab.id, tab.url);
      }
    }
  } catch (e) {}
});
