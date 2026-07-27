'use strict';

// Default configuration constants
const DEFAULT_SETTINGS = {
  delayms: '15000',
  customDelaySec: '15',
  targetDisplay: 'current',
  launchTarget: 'current-tab',
  startPosition: 'beginning',
  fullscreen: true,
  loop: true,
  start: true
};

let activeTab = null;
let savedDefaults = { ...DEFAULT_SETTINGS };
let availableDisplays = [];

// DOM Element References
const statusBadge = document.getElementById('status-badge');
const presentationInfo = document.getElementById('presentation-info');
const presentationTitle = document.getElementById('presentation-title');
const notSlidesWarning = document.getElementById('not-slides-warning');

const stopAutoplaySection = document.getElementById('stop-autoplay-section');
const stopAutoplayBtn = document.getElementById('stop-autoplay-btn');

const quickLaunchSection = document.getElementById('quick-launch-section');
const quickLaunchBtn = document.getElementById('quick-launch-btn');
const quickLaunchSummary = document.getElementById('quick-launch-summary');

const slideDelaySelect = document.getElementById('slide-delay');
const customDelayGroup = document.getElementById('custom-delay-group');
const customDelayInput = document.getElementById('custom-delay-input');
const targetDisplaySelect = document.getElementById('target-display');
const launchTargetSelect = document.getElementById('launch-target');
const startPositionSelect = document.getElementById('start-position');
const fullscreenToggle = document.getElementById('fullscreen-toggle');
const loopToggle = document.getElementById('loop-toggle');
const startToggle = document.getElementById('start-toggle');

const customLaunchBtn = document.getElementById('custom-launch-btn');
const saveDefaultsBtn = document.getElementById('save-defaults-btn');
const resetDefaultsBtn = document.getElementById('reset-defaults-btn');
const saveStatus = document.getElementById('save-status');

/**
 * Check if a URL is a valid Google Slides presentation
 */
function isGoogleSlidesUrl(url) {
  if (!url) return false;
  return /^https:\/\/docs\.google\.com\/presentation\/(?:u\/\d+\/)?d\/[^\/\?\#]+/i.test(url);
}

/**
 * Check if a URL is in presentation (/present) mode
 */
function isPresentModeUrl(url) {
  return isGoogleSlidesUrl(url) && /\/present\b/i.test(url);
}

/**
 * Load available system displays and populate dropdown
 */
async function loadDisplays() {
  if (chrome.system && chrome.system.display && chrome.system.display.getInfo) {
    try {
      availableDisplays = await chrome.system.display.getInfo();
    } catch (e) {
      console.warn('Could not query system displays:', e);
      availableDisplays = [];
    }
  }

  // Clear current options except "current"
  targetDisplaySelect.innerHTML = '<option value="current">Current / Active Monitor</option>';

  if (availableDisplays && availableDisplays.length > 0) {
    availableDisplays.forEach((display, idx) => {
      const option = document.createElement('option');
      option.value = display.id;
      
      const name = display.name || `Monitor ${idx + 1}`;
      const bounds = display.bounds ? ` (${display.bounds.width}×${display.bounds.height})` : '';
      const primaryTag = display.isPrimary ? ' ★ Primary' : '';
      
      option.textContent = `${name}${bounds}${primaryTag}`;
      targetDisplaySelect.appendChild(option);
    });
  }
}

/**
 * Update the UI based on whether the active tab is Google Slides (and edit vs present mode)
 */
async function detectActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs && tabs.length > 0) {
      activeTab = tabs[0];
      const isSlides = isGoogleSlidesUrl(activeTab.url);
      const isPresenting = isPresentModeUrl(activeTab.url);

      if (isSlides) {
        let cleanTitle = activeTab.title || 'Google Slides Presentation';
        cleanTitle = cleanTitle.replace(/ - Google Slides$/i, '');
        presentationTitle.textContent = cleanTitle;
        presentationInfo.classList.remove('hidden');
        notSlidesWarning.classList.add('hidden');

        customLaunchBtn.disabled = false;

        if (isPresenting) {
          statusBadge.textContent = 'Autoplay Active';
          statusBadge.className = 'status-badge status-playing';
          stopAutoplaySection.classList.remove('hidden');
          quickLaunchSection.classList.add('hidden');
        } else {
          statusBadge.textContent = 'Slides Tab Active';
          statusBadge.className = 'status-badge status-active';
          stopAutoplaySection.classList.add('hidden');
          quickLaunchSection.classList.remove('hidden');
          quickLaunchBtn.disabled = false;
        }
      } else {
        statusBadge.textContent = 'No Slides Tab';
        statusBadge.className = 'status-badge status-inactive';
        presentationInfo.classList.add('hidden');
        notSlidesWarning.classList.remove('hidden');
        stopAutoplaySection.classList.add('hidden');
        quickLaunchSection.classList.remove('hidden');

        quickLaunchBtn.disabled = true;
        customLaunchBtn.disabled = true;
      }
    }
  } catch (err) {
    console.error('Error querying active tab:', err);
    statusBadge.textContent = 'Error';
  }
}

/**
 * Format summary string for Quick Launch subtitle
 */
function updateQuickLaunchSummary(settings) {
  let delayText = '15s';
  if (settings.delayms === 'custom') {
    delayText = `${settings.customDelaySec}s`;
  } else {
    const sec = parseInt(settings.delayms, 10) / 1000;
    delayText = sec >= 60 ? `${sec / 60}m` : `${sec}s`;
  }

  const fullscreenText = settings.fullscreen !== false ? 'Fullscreen' : 'Windowed';
  const loopText = settings.loop ? 'Loop' : 'No-loop';
  const startText = settings.start ? 'Auto-start' : 'Manual-start';

  quickLaunchSummary.textContent = `Defaults: ${delayText} • ${fullscreenText} • ${loopText} • ${startText}`;
}

/**
 * Load settings from storage and populate form
 */
async function loadSettings() {
  try {
    const stored = await chrome.storage.sync.get('slidesAutoplaySettings');
    if (stored && stored.slidesAutoplaySettings) {
      savedDefaults = { ...DEFAULT_SETTINGS, ...stored.slidesAutoplaySettings };
    } else {
      savedDefaults = { ...DEFAULT_SETTINGS };
    }
  } catch (e) {
    console.warn('Storage sync failed, using default settings', e);
    savedDefaults = { ...DEFAULT_SETTINGS };
  }

  applySettingsToForm(savedDefaults);
  updateQuickLaunchSummary(savedDefaults);
}

/**
 * Apply a settings object to the HTML form fields
 */
function applySettingsToForm(settings) {
  slideDelaySelect.value = settings.delayms || '15000';
  customDelayInput.value = settings.customDelaySec || '15';
  targetDisplaySelect.value = settings.targetDisplay || 'current';
  launchTargetSelect.value = settings.launchTarget || 'current-tab';
  startPositionSelect.value = settings.startPosition || 'beginning';
  fullscreenToggle.checked = settings.fullscreen !== false;
  loopToggle.checked = settings.loop !== false;
  startToggle.checked = settings.start !== false;

  toggleCustomDelayInput();
}

/**
 * Read current settings from the form fields
 */
function getSettingsFromForm() {
  return {
    delayms: slideDelaySelect.value,
    customDelaySec: customDelayInput.value || '15',
    targetDisplay: targetDisplaySelect.value,
    launchTarget: launchTargetSelect.value,
    startPosition: startPositionSelect.value,
    fullscreen: fullscreenToggle.checked,
    loop: loopToggle.checked,
    start: startToggle.checked
  };
}

/**
 * Toggle custom delay text box visibility
 */
function toggleCustomDelayInput() {
  if (slideDelaySelect.value === 'custom') {
    customDelayGroup.classList.remove('hidden');
  } else {
    customDelayGroup.classList.add('hidden');
  }
}

/**
 * Stop presentation autoplay and return to Google Slides edit mode
 */
function stopAutoplayAndReturnToEdit() {
  if (!activeTab || !isGoogleSlidesUrl(activeTab.url)) {
    return;
  }

  chrome.runtime.sendMessage({
    action: 'stopAutoplay',
    tabId: activeTab.id,
    windowId: activeTab.windowId,
    sourceUrl: activeTab.url
  });

  window.close();
}

/**
 * Launch the presentation autoplay via background worker and close popup immediately
 */
function executeLaunch(options) {
  if (!activeTab || !isGoogleSlidesUrl(activeTab.url)) {
    return;
  }

  let selectedBounds = null;
  if (options.targetDisplay && options.targetDisplay !== 'current' && availableDisplays.length > 0) {
    const found = availableDisplays.find(d => String(d.id) === String(options.targetDisplay)) ||
                  availableDisplays[parseInt(options.targetDisplay, 10)];
    if (found && found.bounds) {
      selectedBounds = found.bounds;
    }
  }

  chrome.runtime.sendMessage({
    action: 'launchAutoplay',
    tabId: activeTab.id,
    windowId: activeTab.windowId,
    sourceUrl: activeTab.url,
    options: options,
    displayBounds: selectedBounds
  });

  window.close();
}

/**
 * Event Listeners and Initializers
 */
document.addEventListener('DOMContentLoaded', async () => {
  await loadDisplays();
  await loadSettings();
  await detectActiveTab();

  // Show/Hide custom delay input on selection change
  slideDelaySelect.addEventListener('change', toggleCustomDelayInput);

  // Stop Autoplay / Return to Edit Button
  stopAutoplayBtn.addEventListener('click', () => {
    stopAutoplayAndReturnToEdit();
  });

  // Quick Launch (uses saved defaults)
  quickLaunchBtn.addEventListener('click', () => {
    executeLaunch(savedDefaults);
  });

  // Custom Launch (uses current form selections)
  customLaunchBtn.addEventListener('click', () => {
    const currentSettings = getSettingsFromForm();
    executeLaunch(currentSettings);
  });

  // Save Defaults
  saveDefaultsBtn.addEventListener('click', async () => {
    const currentSettings = getSettingsFromForm();
    savedDefaults = { ...currentSettings };
    try {
      await chrome.storage.sync.set({ slidesAutoplaySettings: savedDefaults });
      updateQuickLaunchSummary(savedDefaults);
      
      saveStatus.textContent = '✓ Defaults saved!';
      setTimeout(() => {
        saveStatus.textContent = '';
      }, 2500);
    } catch (e) {
      console.error('Failed to save settings:', e);
      saveStatus.textContent = 'Error saving';
    }
  });

  // Reset Factory Defaults
  resetDefaultsBtn.addEventListener('click', async () => {
    savedDefaults = { ...DEFAULT_SETTINGS };
    applySettingsToForm(savedDefaults);
    try {
      await chrome.storage.sync.set({ slidesAutoplaySettings: savedDefaults });
      updateQuickLaunchSummary(savedDefaults);
      saveStatus.textContent = '✓ Reset to factory defaults';
      setTimeout(() => {
        saveStatus.textContent = '';
      }, 2500);
    } catch (e) {
      console.error('Failed to reset defaults:', e);
    }
  });
});
