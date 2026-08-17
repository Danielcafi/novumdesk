# Novumdesk Widget Integration Guide

## Overview

The Novumdesk widget system allows you to easily embed contact forms on any external website with just a few lines of code. The widget provides a floating contact button that opens a beautiful, responsive form overlay.

## 🚀 Quick Start

### 1. Basic Widget Integration

Add this single line to your website's HTML:

```html
<script src="https://your-domain.com/widget.js" 
        data-form-id="your-form-id" 
        data-org="your-org-subdomain">
</script>
```

### 2. What You Get

- **Floating Contact Button**: Appears in the bottom-right corner
- **Responsive Form Overlay**: Opens when clicked
- **Auto Ticket Creation**: Submissions become support tickets
- **Email Notifications**: Instant alerts to your team
- **Mobile Optimized**: Works perfectly on all devices

## 📋 Widget Configuration

### Required Attributes

| Attribute | Description | Example |
|-----------|-------------|---------|
| `data-form-id` | Your contact form ID | `"form_123"` |
| `data-org` | Your organization subdomain | `"mycompany"` |

### Optional Attributes

| Attribute | Description | Options | Default |
|-----------|-------------|---------|---------|
| `data-position` | Widget position | `bottom-right`, `bottom-left`, `top-right`, `top-left`, `center` | `bottom-right` |
| `data-theme` | Color theme | `light`, `dark` | `light` |
| `data-language` | Form language | `en`, `es`, `fr`, etc. | `en` |
| `data-auto-open` | Auto-open form | `true`, `false` | `false` |
| `data-show-branding` | Show Novumdesk branding | `true`, `false` | `true` |

### Complete Example

```html
<script src="https://your-domain.com/widget.js" 
        data-form-id="contact-form-123" 
        data-org="mycompany"
        data-position="bottom-right"
        data-theme="light"
        data-language="en"
        data-auto-open="false"
        data-show-branding="true">
</script>
```

## 🎨 Customization Options

### 1. Custom Styling

You can customize the widget appearance using CSS:

```css
/* Customize the floating button */
#novumdesk-widget {
  bottom: 30px !important;
  right: 30px !important;
  width: 400px !important;
  height: 600px !important;
}

/* Customize the trigger button */
#novumdesk-widget + button {
  background: linear-gradient(135deg, #ff6b6b, #ee5a24) !important;
  width: 70px !important;
  height: 70px !important;
}
```

### 2. JavaScript API

The widget exposes a JavaScript API for advanced control:

```javascript
// Initialize widget programmatically
const widget = Novumdesk.init({
  formId: 'your-form-id',
  org: 'your-org',
  position: 'bottom-right',
  theme: 'light',
  onOpen: function() {
    console.log('Form opened');
  },
  onClose: function() {
    console.log('Form closed');
  },
  onSubmit: function(data) {
    console.log('Form submitted:', data);
  },
  onSuccess: function(result) {
    console.log('Success:', result);
  },
  onError: function(error) {
    console.log('Error:', error);
  }
});

// Control widget programmatically
Novumdesk.show();    // Open the form
Novumdesk.hide();    // Close the form
Novumdesk.destroy(); // Remove widget completely
```

## 🔧 Integration Methods

### 1. Simple Script Tag (Recommended)

```html
<!DOCTYPE html>
<html>
<head>
    <title>My Website</title>
</head>
<body>
    <!-- Your website content -->
    
    <!-- Novumdesk Widget -->
    <script src="https://your-domain.com/widget.js" 
            data-form-id="contact-form-123" 
            data-org="mycompany">
    </script>
</body>
</html>
```

### 2. WordPress Integration

Add to your theme's `footer.php`:

```php
<!-- Novumdesk Widget -->
<script src="https://your-domain.com/widget.js" 
        data-form-id="<?php echo get_option('novumdesk_form_id'); ?>" 
        data-org="<?php echo get_option('novumdesk_org'); ?>">
</script>
```

### 3. React Integration

```jsx
import { useEffect } from 'react';

function App() {
  useEffect(() => {
    // Load the widget script
    const script = document.createElement('script');
    script.src = 'https://your-domain.com/widget.js';
    script.setAttribute('data-form-id', 'your-form-id');
    script.setAttribute('data-org', 'your-org');
    document.body.appendChild(script);

    return () => {
      // Cleanup
      document.body.removeChild(script);
      if (window.Novumdesk) {
        window.Novumdesk.destroy();
      }
    };
  }, []);

  return (
    <div>
      {/* Your app content */}
    </div>
  );
}
```

### 4. Vue.js Integration

```vue
<template>
  <div>
    <!-- Your app content -->
  </div>
</template>

<script>
export default {
  mounted() {
    // Load the widget script
    const script = document.createElement('script');
    script.src = 'https://your-domain.com/widget.js';
    script.setAttribute('data-form-id', 'your-form-id');
    script.setAttribute('data-org', 'your-org');
    document.body.appendChild(script);
  },
  beforeUnmount() {
    // Cleanup
    if (window.Novumdesk) {
      window.Novumdesk.destroy();
    }
  }
}
</script>
```

## 📱 Mobile Optimization

The widget is fully responsive and optimized for mobile devices:

- **Touch-friendly**: Large tap targets
- **Responsive design**: Adapts to screen size
- **Fast loading**: Optimized for mobile networks
- **Native feel**: Smooth animations and transitions

## 🔒 Security Features

- **CORS Protection**: Only allows requests from authorized domains
- **Form Validation**: Client and server-side validation
- **Rate Limiting**: Prevents spam submissions
- **Secure Transmission**: All data sent over HTTPS

## 📊 Analytics & Tracking

The widget automatically tracks:

- **Form Views**: How many times the form is opened
- **Submission Rate**: Percentage of views that result in submissions
- **Conversion Funnel**: Track user journey from button click to submission
- **Device Analytics**: Mobile vs desktop usage

## 🛠️ Troubleshooting

### Common Issues

**Widget Not Loading**
```javascript
// Check if script loaded
if (typeof Novumdesk === 'undefined') {
  console.error('Novumdesk widget failed to load');
}
```

**Form Not Submitting**
- Verify `data-form-id` and `data-org` are correct
- Check browser console for errors
- Ensure form is active in admin panel

**Styling Issues**
- Check for CSS conflicts
- Use `!important` for custom styles
- Verify widget container isn't hidden

### Debug Mode

Enable debug mode to see detailed logs:

```html
<script src="https://your-domain.com/widget.js" 
        data-form-id="your-form-id" 
        data-org="your-org"
        data-debug="true">
</script>
```

## 🎯 Best Practices

### 1. Placement
- **Bottom-right**: Most common, doesn't interfere with content
- **Bottom-left**: Good for left-to-right reading languages
- **Center**: Use sparingly, can be intrusive

### 2. Timing
- **Don't auto-open**: Let users choose when to contact
- **Consider page load**: Wait for content to load before showing
- **Respect user intent**: Don't show on every page

### 3. Customization
- **Match your brand**: Use custom colors and styling
- **Keep it simple**: Don't over-customize
- **Test thoroughly**: Check on different devices and browsers

## 📈 Performance

The widget is optimized for performance:

- **Lightweight**: ~15KB gzipped
- **Fast loading**: Loads asynchronously
- **No dependencies**: Pure JavaScript, no frameworks required
- **Cached**: Browser caching for repeat visits

## 🔄 Updates & Maintenance

- **Automatic updates**: Widget updates automatically
- **Backward compatible**: Old integrations continue to work
- **Version tracking**: Monitor widget version in analytics
- **Feature flags**: New features can be enabled gradually

## 📞 Support

Need help with widget integration?

1. **Check the documentation**: This guide covers most scenarios
2. **Browser console**: Look for error messages
3. **Test in isolation**: Create a simple HTML page to test
4. **Contact support**: Reach out with specific error messages

## 🚀 Advanced Features

### Custom Event Handling

```javascript
// Listen for widget events
window.addEventListener('message', function(event) {
  if (event.data.type === 'novumdesk:form-submitted') {
    // Track in your analytics
    gtag('event', 'form_submit', {
      'form_id': event.data.formId,
      'ticket_id': event.data.ticketId
    });
  }
});
```

### Conditional Loading

```javascript
// Only load widget on specific pages
if (window.location.pathname === '/contact') {
  const script = document.createElement('script');
  script.src = 'https://your-domain.com/widget.js';
  script.setAttribute('data-form-id', 'your-form-id');
  script.setAttribute('data-org', 'your-org');
  document.body.appendChild(script);
}
```

### A/B Testing

```javascript
// Load different forms based on user segment
const formId = Math.random() > 0.5 ? 'form-a' : 'form-b';
const script = document.createElement('script');
script.src = 'https://your-domain.com/widget.js';
script.setAttribute('data-form-id', formId);
script.setAttribute('data-org', 'your-org');
document.body.appendChild(script);
```

---

**Ready to get started?** Copy the widget code from your Novumdesk admin panel and add it to your website today!
