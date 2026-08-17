/**
 * Novumdesk Contact Form Widget
 * Easy-to-embed contact form widget for external websites
 * 
 * Usage:
 * <script src="https://your-domain.com/widget.js" data-form-id="your-form-id" data-org="your-org"></script>
 */

(function() {
  'use strict';

  // Configuration
  const CONFIG = {
    baseUrl: window.location.protocol + '//' + window.location.host,
    widgetVersion: '1.0.0',
    defaultStyles: {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      width: '350px',
      height: '500px',
      border: 'none',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)',
      zIndex: '999999',
      backgroundColor: '#ffffff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }
  };

  // Widget class
  class NovumdeskWidget {
    constructor(options = {}) {
      this.options = {
        formId: options.formId || this.getFormIdFromScript(),
        org: options.org || this.getOrgFromScript(),
        position: options.position || 'bottom-right',
        theme: options.theme || 'light',
        language: options.language || 'en',
        autoOpen: options.autoOpen || false,
        showBranding: options.showBranding !== false,
        customStyles: options.customStyles || {},
        onOpen: options.onOpen || null,
        onClose: options.onClose || null,
        onSubmit: options.onSubmit || null,
        onSuccess: options.onSuccess || null,
        onError: options.onError || null,
        ...options
      };

      this.isOpen = false;
      this.isLoaded = false;
      this.widget = null;
      this.trigger = null;
      this.iframe = null;

      this.init();
    }

    getFormIdFromScript() {
      const script = document.querySelector('script[src*="widget.js"]');
      return script ? script.getAttribute('data-form-id') : null;
    }

    getOrgFromScript() {
      const script = document.querySelector('script[src*="widget.js"]');
      return script ? script.getAttribute('data-org') : null;
    }

    init() {
      if (!this.options.formId || !this.options.org) {
        console.error('Novumdesk Widget: formId and org are required');
        return;
      }

      this.createWidget();
      this.createTrigger();
      this.loadForm();
    }

    createWidget() {
      // Create widget container
      this.widget = document.createElement('div');
      this.widget.id = 'novumdesk-widget';
      this.widget.style.cssText = this.getWidgetStyles();

      // Create iframe
      this.iframe = document.createElement('iframe');
      this.iframe.src = `${CONFIG.baseUrl}/embed/form/${this.options.formId}?org=${this.options.org}&theme=${this.options.theme}&lang=${this.options.language}`;
      this.iframe.style.cssText = `
        width: 100%;
        height: 100%;
        border: none;
        border-radius: 12px;
        background: transparent;
      `;

      // Create close button
      const closeButton = document.createElement('button');
      closeButton.innerHTML = '×';
      closeButton.style.cssText = `
        position: absolute;
        top: 10px;
        right: 10px;
        width: 30px;
        height: 30px;
        border: none;
        background: rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        cursor: pointer;
        font-size: 18px;
        font-weight: bold;
        color: #666;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000000;
        transition: all 0.2s ease;
      `;

      closeButton.addEventListener('click', () => this.close());
      closeButton.addEventListener('mouseenter', () => {
        closeButton.style.background = 'rgba(0, 0, 0, 0.2)';
      });
      closeButton.addEventListener('mouseleave', () => {
        closeButton.style.background = 'rgba(0, 0, 0, 0.1)';
      });

      this.widget.appendChild(this.iframe);
      this.widget.appendChild(closeButton);
      document.body.appendChild(this.widget);

      // Listen for messages from iframe
      window.addEventListener('message', (event) => {
        if (event.origin !== CONFIG.baseUrl) return;
        
        switch (event.data.type) {
          case 'widget:loaded':
            this.isLoaded = true;
            break;
          case 'widget:submit':
            this.handleSubmit(event.data);
            break;
          case 'widget:success':
            this.handleSuccess(event.data);
            break;
          case 'widget:error':
            this.handleError(event.data);
            break;
          case 'widget:resize':
            this.handleResize(event.data);
            break;
        }
      });
    }

    createTrigger() {
      if (this.options.autoOpen) return;

      this.trigger = document.createElement('button');
      this.trigger.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M3 8L10.89 13.26C11.2187 13.4793 11.6049 13.5963 12 13.5963C12.3951 13.5963 12.7813 13.4793 13.11 13.26L21 8M5 19H19C19.5304 19 20.0391 18.7893 20.4142 18.4142C20.7893 18.0391 21 17.5304 21 17V7C21 6.46957 20.7893 5.96086 20.4142 5.58579C20.0391 5.21071 19.5304 5 19 5H5C4.46957 5 3.96086 5.21071 3.58579 5.58579C3.21071 5.96086 3 6.46957 3 7V17C3 17.5304 3.21071 18.0391 3.58579 18.4142C3.96086 18.7893 4.46957 19 5 19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>Contact Us</span>
      `;
      
      this.trigger.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 60px;
        height: 60px;
        border: none;
        border-radius: 50%;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 600;
        z-index: 999998;
        transition: all 0.3s ease;
        font-family: ${CONFIG.defaultStyles.fontFamily};
      `;

      this.trigger.addEventListener('click', () => this.open());
      this.trigger.addEventListener('mouseenter', () => {
        this.trigger.style.transform = 'scale(1.1)';
        this.trigger.style.boxShadow = '0 6px 25px rgba(102, 126, 234, 0.6)';
      });
      this.trigger.addEventListener('mouseleave', () => {
        this.trigger.style.transform = 'scale(1)';
        this.trigger.style.boxShadow = '0 4px 20px rgba(102, 126, 234, 0.4)';
      });

      document.body.appendChild(this.trigger);
    }

    getWidgetStyles() {
      const baseStyles = { ...CONFIG.defaultStyles };
      
      // Apply position
      switch (this.options.position) {
        case 'bottom-left':
          baseStyles.bottom = '20px';
          baseStyles.right = 'auto';
          baseStyles.left = '20px';
          break;
        case 'top-right':
          baseStyles.top = '20px';
          baseStyles.bottom = 'auto';
          baseStyles.right = '20px';
          break;
        case 'top-left':
          baseStyles.top = '20px';
          baseStyles.bottom = 'auto';
          baseStyles.right = 'auto';
          baseStyles.left = '20px';
          break;
        case 'center':
          baseStyles.top = '50%';
          baseStyles.left = '50%';
          baseStyles.bottom = 'auto';
          baseStyles.right = 'auto';
          baseStyles.transform = 'translate(-50%, -50%)';
          break;
      }

      // Apply custom styles
      Object.assign(baseStyles, this.options.customStyles);

      // Convert to CSS string
      return Object.entries(baseStyles)
        .map(([key, value]) => `${key.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value}`)
        .join('; ');
    }

    loadForm() {
      // The form will load automatically when iframe is created
      // This method can be used for additional loading logic
    }

    open() {
      if (this.isOpen) return;
      
      this.isOpen = true;
      this.widget.style.display = 'block';
      this.widget.style.opacity = '0';
      this.widget.style.transform = 'scale(0.8) translateY(20px)';
      
      // Animate in
      requestAnimationFrame(() => {
        this.widget.style.transition = 'all 0.3s ease';
        this.widget.style.opacity = '1';
        this.widget.style.transform = 'scale(1) translateY(0)';
      });

      if (this.trigger) {
        this.trigger.style.display = 'none';
      }

      if (this.options.onOpen) {
        this.options.onOpen();
      }
    }

    close() {
      if (!this.isOpen) return;
      
      this.widget.style.transition = 'all 0.3s ease';
      this.widget.style.opacity = '0';
      this.widget.style.transform = 'scale(0.8) translateY(20px)';
      
      setTimeout(() => {
        this.widget.style.display = 'none';
        this.isOpen = false;
        
        if (this.trigger) {
          this.trigger.style.display = 'flex';
        }
      }, 300);

      if (this.options.onClose) {
        this.options.onClose();
      }
    }

    handleSubmit(data) {
      if (this.options.onSubmit) {
        this.options.onSubmit(data);
      }
    }

    handleSuccess(data) {
      if (this.options.onSuccess) {
        this.options.onSuccess(data);
      }
      
      // Auto-close after success (optional)
      setTimeout(() => {
        this.close();
      }, 3000);
    }

    handleError(data) {
      if (this.options.onError) {
        this.options.onError(data);
      }
    }

    handleResize(data) {
      if (data.height) {
        this.widget.style.height = data.height + 'px';
      }
    }

    // Public API methods
    show() {
      this.open();
    }

    hide() {
      this.close();
    }

    destroy() {
      if (this.widget) {
        this.widget.remove();
      }
      if (this.trigger) {
        this.trigger.remove();
      }
    }
  }

  // Auto-initialize if script has data attributes
  function autoInit() {
    const script = document.querySelector('script[src*="widget.js"]');
    if (script && script.getAttribute('data-form-id') && script.getAttribute('data-org')) {
      const options = {
        formId: script.getAttribute('data-form-id'),
        org: script.getAttribute('data-org'),
        position: script.getAttribute('data-position') || 'bottom-right',
        theme: script.getAttribute('data-theme') || 'light',
        language: script.getAttribute('data-language') || 'en',
        autoOpen: script.getAttribute('data-auto-open') === 'true',
        showBranding: script.getAttribute('data-show-branding') !== 'false'
      };

      window.novumdeskWidget = new NovumdeskWidget(options);
    }
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  // Expose widget class globally
  window.NovumdeskWidget = NovumdeskWidget;

  // Expose global methods
  window.Novumdesk = {
    init: function(options) {
      return new NovumdeskWidget(options);
    },
    show: function() {
      if (window.novumdeskWidget) {
        window.novumdeskWidget.show();
      }
    },
    hide: function() {
      if (window.novumdeskWidget) {
        window.novumdeskWidget.hide();
      }
    },
    destroy: function() {
      if (window.novumdeskWidget) {
        window.novumdeskWidget.destroy();
      }
    }
  };

})();
