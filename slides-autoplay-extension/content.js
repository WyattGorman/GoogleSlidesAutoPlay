(function() {
  'use strict';

  const isPresentMode = window.location.pathname.endsWith('/present');
  const isEditMode = window.location.pathname.endsWith('/edit');

  function getAutoPlayUrl() {
    let currentUrl = window.location.href;
    if (isEditMode) {
      currentUrl = currentUrl.replace('/edit', '/present');
    }

    const url = new URL(currentUrl);
    url.searchParams.set('start', 'true');
    url.searchParams.set('loop', 'true');
    url.searchParams.set('delayms', '15000');
    return url.toString();
  }

  function handlePresentMode() {
    // We need to wait for the native navbar to be rendered
    const observer = new MutationObserver((mutations) => {
      const navbar = document.querySelector('.punch-viewer-navbar');
      if (navbar && !document.getElementById('slides-autoplay-extension-btn')) {
        injectIntoNavbar(navbar);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    // Also observe documentElement in case body isn't ready
    observer.observe(document.documentElement, { childList: true, subtree: true });

    // Check if it's already there
    const navbar = document.querySelector('.punch-viewer-navbar');
    if (navbar && !document.getElementById('slides-autoplay-extension-btn')) {
      injectIntoNavbar(navbar);
    }
  }

  function injectIntoNavbar(navbar) {
    const urlParams = new URLSearchParams(window.location.search);
    const isPlaying = urlParams.get('start') === 'true' && urlParams.get('loop') === 'true' && urlParams.get('delayms') === '15000';

    const button = document.createElement('div');
    button.id = 'slides-autoplay-extension-btn';
    // Match Google's classes for styling and hover effects
    button.className = 'punch-viewer-navbar-autoplay goog-inline-block goog-flat-button';
    button.setAttribute('role', 'button');
    button.setAttribute('title', isPlaying ? 'Stop Auto-play' : 'Auto-play (15s loop)');
    button.style.userSelect = 'none';

    // We'll use text since we don't have a specific icon SVG, but styled nicely
    const iconContainer = document.createElement('div');
    iconContainer.className = 'docs-icon goog-inline-block docs-icon-24';
    iconContainer.style.display = 'flex';
    iconContainer.style.alignItems = 'center';
    iconContainer.style.justifyContent = 'center';
    iconContainer.style.width = 'auto'; // allow text
    iconContainer.style.padding = '0 8px';
    iconContainer.style.fontSize = '12px';
    iconContainer.style.fontWeight = '500';
    iconContainer.style.color = isPlaying ? '#1a73e8' : '#e8eaed';

    iconContainer.textContent = isPlaying ? 'Stop Auto-play' : 'Auto-play';

    button.appendChild(iconContainer);

    if (isPlaying) {
      button.onclick = () => {
        const newUrlParams = new URLSearchParams(window.location.search);
        newUrlParams.delete('start');
        newUrlParams.delete('loop');
        newUrlParams.delete('delayms');

        let newSearch = newUrlParams.toString();
        if (newSearch.length > 0) {
          newSearch = '?' + newSearch;
        }

        window.location.search = newSearch;
      };
    } else {
      button.onclick = () => {
        window.location.href = getAutoPlayUrl();
      };
    }

    // Append it to the navbar's inner div
    const innerDiv = navbar.querySelector('div');
    if (innerDiv) {
      innerDiv.appendChild(button);
    }
  }

  function handleEditMode() {
    // We need to use a MutationObserver to watch for the dropdown menus being added to the DOM
    const observer = new MutationObserver((mutations) => {
      let hasChildListMutation = false;
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          hasChildListMutation = true;
          break;
        }
      }

      if (hasChildListMutation) {
        // Look for Google Docs menu containers once per batch
        const menus = document.querySelectorAll('.goog-menu');

        menus.forEach(menu => {
            // Avoid adding multiple times to the same menu
            if (menu.querySelector('.slides-autoplay-injected')) return;

            // Check if this is the "Presentation display options" or "Slideshow" menu
            // We can infer this by looking at existing menu items
            const menuText = menu.textContent || '';
            const isTargetMenu = menuText.includes('Presenter view') ||
                                 menuText.includes('Start from beginning') ||
                                 menuText.includes('Present on another screen');

            if (isTargetMenu) {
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
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    if (isPresentMode) {
      handlePresentMode();
    } else if (isEditMode) {
      handleEditMode();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();