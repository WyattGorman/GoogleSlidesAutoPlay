(function() {
  'use strict';

  // Check if we are in present mode
  if (!window.location.pathname.endsWith('/present')) {
    return;
  }

  function injectButton() {
    // Avoid injecting multiple times
    if (document.getElementById('slides-autoplay-extension-btn')) {
      return;
    }

    const button = document.createElement('button');
    button.id = 'slides-autoplay-extension-btn';
    button.className = 'slides-autoplay-button';

    const urlParams = new URLSearchParams(window.location.search);
    const isPlaying = urlParams.get('start') === 'true' && urlParams.get('loop') === 'true' && urlParams.get('delayms') === '15000';

    if (isPlaying) {
      button.textContent = 'Stop Auto-play';
      button.classList.add('is-playing');
      button.onclick = () => {
        // Remove auto-play params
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
        // Add auto-play params
        const newUrlParams = new URLSearchParams(window.location.search);
        newUrlParams.set('start', 'true');
        newUrlParams.set('loop', 'true');
        newUrlParams.set('delayms', '15000');

        window.location.search = '?' + newUrlParams.toString();
      };
    }

    document.body.appendChild(button);
  }

  // Inject when the DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectButton);
  } else {
    injectButton();
  }
})();