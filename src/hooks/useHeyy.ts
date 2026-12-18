import { useEffect } from 'react';

export const useHeyy = (widgetId?: string, userName?: string, userEmail?: string): void => {
  useEffect(() => {
    if (!widgetId || !userName || !userEmail) {
      console.log('Heyy: Missing required parameters', { widgetId: !!widgetId, userName, userEmail });
      return;
    }

    console.log('Heyy: Initializing widget', { widgetId, userName, userEmail });

    // Heyy's official implementation
    function loadHeyy() {
      window.heyySettings = {
        widgetId: widgetId as string,
        baseUrl: "https://live-chat.heyy.io"
      };
      
      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.async = true;
      script.src = 'https://assets.heyy.io/live-chat/live-chat.js';
      script.id = 'heyy-widget-script';
      
      script.onload = () => {
        console.log('Heyy: Script loaded successfully');
        // Wait a bit for Heyy to initialize, then identify user
        setTimeout(() => {
          if (window.Heyy && window.Heyy.identify) {
            console.log('Heyy: Identifying user', { userName, userEmail });
            window.Heyy.identify({
              name: userName,
              email: userEmail
            });
          } else {
            console.error('Heyy: Heyy object not found on window');
          }
        }, 1000);
      };

      script.onerror = (error) => {
        console.error('Heyy: Failed to load script', error);
      };

      // Check if script already exists
      const existingScript = document.getElementById('heyy-widget-script');
      if (existingScript) {
        console.log('Heyy: Script already exists, removing old one');
        existingScript.remove();
      }

      document.head.appendChild(script);
      console.log('Heyy: Script added to head');
    }

    // Use requestIdleCallback if available, otherwise setTimeout
    if ('requestIdleCallback' in window) {
      requestIdleCallback(loadHeyy);
    } else {
      setTimeout(loadHeyy, 1000);
    }

    // Cleanup on unmount
    return () => {
      console.log('Heyy: Cleaning up');
      const scriptToRemove = document.getElementById('heyy-widget-script');
      if (scriptToRemove && document.head.contains(scriptToRemove)) {
        document.head.removeChild(scriptToRemove);
      }
      // Clean up Heyy objects
      if (window.heyySettings) {
        delete window.heyySettings;
      }
      if (window.Heyy) {
        delete window.Heyy;
      }
    };
  }, [widgetId, userName, userEmail]);
};