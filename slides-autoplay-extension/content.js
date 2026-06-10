(function() {
  'use strict';

  function getAutoPlayUrl() {
    let currentUrl = window.location.href;
    if (currentUrl.includes('/edit')) {
      currentUrl = currentUrl.replace('/edit', '/present');
    }

    const url = new URL(currentUrl);
    url.searchParams.set('start', 'true');
    url.searchParams.set('loop', 'true');
    url.searchParams.set('delayms', '15000');
    return url.toString();
  }

  function injectIntoNavbar() {
    // 1. Locate the toolbar's inner container
    const toolbarContainer = document.querySelector('.punch-viewer-navbar > div');

    if (toolbarContainer && !document.getElementById('slides-autoplay-extension-btn')) {
      const urlParams = new URLSearchParams(window.location.search);
      const isPlaying = urlParams.get('start') === 'true' && urlParams.get('loop') === 'true' && urlParams.get('delayms') === '15000';

      // 2. Create the new button element
      const newButton = document.createElement('div');
      newButton.id = 'slides-autoplay-extension-btn';

      // Use existing classes for consistent styling
      newButton.className = 'goog-inline-block punch-viewer-navbar-button goog-flat-button';
      newButton.setAttribute('role', 'button');
      newButton.setAttribute('title', isPlaying ? 'Stop Auto-play' : 'Auto-play (15s loop)');
      newButton.style.userSelect = 'none';

      // Add content
      const color = isPlaying ? '#1a73e8' : '#e8eaed';
      const text = isPlaying ? 'Stop Auto-play' : 'Auto-play';
      newButton.innerHTML = `<span style="color: ${color}; padding: 0 8px; font-family: 'Google Sans', Roboto, Arial, sans-serif; font-size: 13px; font-weight: 500; display: flex; align-items: center; height: 100%;">${text}</span>`;

      // 3. Define the button's action
      newButton.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent the toolbar from hiding immediately

        if (isPlaying) {
          const newUrlParams = new URLSearchParams(window.location.search);
          newUrlParams.delete('start');
          newUrlParams.delete('loop');
          newUrlParams.delete('delayms');

          let newSearch = newUrlParams.toString();
          if (newSearch.length > 0) {
            newSearch = '?' + newSearch;
          }

          window.location.search = newSearch;
        } else {
          window.location.href = getAutoPlayUrl();
        }
      });

      // 4. Insert it before the "More" (three-dots) menu button
      const moreButton = toolbarContainer.querySelector('.punch-viewer-navbar-more');
      if (moreButton) {
        toolbarContainer.insertBefore(newButton, moreButton);
      } else {
        toolbarContainer.appendChild(newButton);
      }
    }
  }

  function injectIntoMenus() {
    const menus = document.querySelectorAll('.goog-menu');

    menus.forEach(menu => {
      // Avoid adding multiple times to the same menu
      if (menu.querySelector('.slides-autoplay-injected')) return;

      // Check if this is the "Presentation display options", "Slideshow", or "More" (presentation options) menu
      const menuText = menu.textContent || '';
      const isTargetMenu = menuText.includes('Presenter view') ||
                           menuText.includes('Start from beginning') ||
                           menuText.includes('Present on another screen') ||
                           menuText.includes('Open speaker notes'); // The three-dots menu in presentation mode has this

      // Make sure the menu is actually visible
      const isVisible = menu.style.display !== 'none' && menu.style.visibility !== 'hidden';

      if (isTargetMenu && isVisible) {
        const menuItem = document.createElement('div');
        menuItem.className = 'goog-menuitem slides-autoplay-injected slides-autoplay-menu-item';
        menuItem.setAttribute('role', 'menuitem');

        const content = document.createElement('div');
        content.className = 'goog-menuitem-content';
        content.textContent = 'Auto-play Mode (15s loop)';

        menuItem.appendChild(content);

        // Handle hover states to match Google Docs standard
        menuItem.addEventListener('mouseenter', () => {
          menuItem.classList.add('goog-menuitem-highlight');
        });
        menuItem.addEventListener('mouseleave', () => {
          menuItem.classList.remove('goog-menuitem-highlight');
        });

        menuItem.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = getAutoPlayUrl();
        });

        menu.appendChild(menuItem);
      }
    });
  }

  function init() {
    // Polling mechanism is more robust than MutationObserver for these deeply nested Google Docs elements
    setInterval(() => {
      // Run both injections unconditionally. The functions check for DOM element existence themselves.
      injectIntoNavbar();
      injectIntoMenus();
    }, 500); // Check every 500ms
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();