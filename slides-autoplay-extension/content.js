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
    if (document.getElementById('slides-autoplay-extension-container')) {
      return;
    }

    const container = document.createElement('div');
    container.id = 'slides-autoplay-extension-container';
    container.className = 'slides-autoplay-container';

    const button = document.createElement('div');
    button.id = 'slides-autoplay-extension-btn';
    button.className = 'slides-autoplay-button';

    const urlParams = new URLSearchParams(window.location.search);
    const isPlaying = urlParams.get('start') === 'true' && urlParams.get('loop') === 'true' && urlParams.get('delayms') === '15000';

    if (isPlaying) {
      button.textContent = 'Stop Auto-play';
      button.classList.add('is-playing');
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
      button.textContent = 'Auto-play (15s loop)';
      button.onclick = () => {
        window.location.href = getAutoPlayUrl();
      };
    }

    container.appendChild(button);
    document.body.appendChild(container);

    // Track mouse movement to show/hide the button without blocking native controls
    document.addEventListener('mousemove', (e) => {
      // Check if mouse is in the bottom left area (e.g., bottom 100px, left 400px)
      const isBottomLeft = e.clientY > window.innerHeight - 100 && e.clientX < 400;
      if (isBottomLeft) {
        container.classList.add('is-hovered');
      } else {
        container.classList.remove('is-hovered');
      }
    });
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