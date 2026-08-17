# Contact Forms Guide

## Overview

The Novumdesk contact form system allows you to create custom forms for public access, enabling customers to submit inquiries that automatically convert to support tickets.

## Features

### 🎨 **Advanced Form Builder**
- **Drag & Drop Interface**: Easy form creation with visual field management
- **Multiple Field Types**: Text, Email, Textarea, Select, Radio, Checkbox, Number, Phone, URL, Date
- **Field Validation**: Required fields, email validation, custom patterns
- **Help Text**: Add guidance for form users
- **Field Options**: Configure dropdown and radio button options

### 🌐 **Public Access**
- **Public URLs**: Direct links to forms for customers
- **Embed Widgets**: iframe embed codes for external websites
- **Responsive Design**: Works on all devices
- **Organization Branding**: Custom colors and logos

### 📧 **Automatic Ticket Creation**
- **Smart Conversion**: Form submissions automatically become support tickets
- **Email Notifications**: Instant notifications to support team
- **Customer Confirmation**: Success messages and email confirmations

## How to Create Contact Forms

### 1. Access the Form Builder
1. Log into your Novumdesk admin panel
2. Navigate to **Contact Forms** in the sidebar
3. Click **"New Form"** button

### 2. Configure Form Details
- **Form Name**: Internal name for your reference
- **Form Title**: Public title shown to customers
- **Description**: Optional description for customers

### 3. Add Form Fields
Click **"Add Field"** to add different field types:

#### Field Types Available:
- **Text Input**: Single-line text fields
- **Email**: Email validation included
- **Text Area**: Multi-line text for messages
- **Dropdown**: Select from predefined options
- **Radio Buttons**: Single choice selection
- **Checkbox**: True/false options
- **Number**: Numeric input with validation
- **Phone**: Phone number input
- **URL**: Website URL input
- **Date**: Date picker

#### Field Configuration:
- **Field Name**: Internal identifier (e.g., "customer_name")
- **Field Label**: Public label (e.g., "Full Name")
- **Required**: Make field mandatory
- **Placeholder**: Hint text for users
- **Help Text**: Additional guidance
- **Options**: For dropdown and radio fields

### 4. Configure Form Settings
- **Submit Button Text**: Customize button text
- **Success Message**: Thank you message after submission
- **Email Notifications**: Enable/disable email alerts
- **Form Status**: Active/Inactive

### 5. Preview and Save
- Use the **Form Preview** to see how it looks
- Click **"Save Form"** when ready

## Using Contact Forms

### Public URLs
Each form gets a public URL that customers can visit directly:
```
https://your-domain.com/public/contact/your-org?form=form-id
```

### Embed Codes
Copy the embed code to add forms to your website:
```html
<iframe src="https://your-domain.com/embed/form/form-id" 
        width="100%" 
        height="600" 
        frameborder="0" 
        style="border: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
</iframe>
```

### Form Submission Process
1. Customer fills out the form
2. Form validates all required fields
3. Submission creates a support ticket automatically
4. Customer sees success message
5. Support team receives email notification
6. Ticket appears in your ticket queue

## Best Practices

### Form Design
- **Keep it Simple**: Only ask for necessary information
- **Clear Labels**: Use descriptive field labels
- **Logical Order**: Put important fields first
- **Help Text**: Guide users with helpful descriptions

### Field Types
- **Use Email Fields**: For email addresses (includes validation)
- **Text Areas**: For longer messages or descriptions
- **Dropdowns**: For predefined options (e.g., "Issue Type")
- **Checkboxes**: For agreements or preferences

### User Experience
- **Required Fields**: Mark clearly with asterisks (*)
- **Placeholder Text**: Provide helpful examples
- **Success Messages**: Thank users for their submission
- **Mobile Friendly**: Test on mobile devices

## Form Management

### Viewing Forms
- See all forms in the Contact Forms dashboard
- View submission counts and statistics
- Check form status (Active/Inactive)

### Editing Forms
- Click the **Settings** button on any form
- Modify fields, settings, and configuration
- Changes take effect immediately

### Analytics
- Track form submission rates
- Monitor conversion metrics
- View submission trends

## Integration Examples

### Website Integration
```html
<!-- Add to your website -->
<div class="contact-form-container">
  <iframe src="https://your-domain.com/embed/form/your-form-id" 
          width="100%" 
          height="600" 
          frameborder="0">
  </iframe>
</div>
```

### Custom Styling
```css
/* Style the embedded form */
.contact-form-container iframe {
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}
```

## Troubleshooting

### Common Issues

**Form Not Loading**
- Check if form is marked as "Active"
- Verify the form ID in the URL
- Ensure organization subdomain is correct

**Submissions Not Creating Tickets**
- Check email notification settings
- Verify organization email configuration
- Review server logs for errors

**Embed Code Not Working**
- Ensure iframe is not blocked by website security
- Check if the form URL is accessible
- Verify form is active and public

### Support
If you encounter issues:
1. Check the form status and settings
2. Review the browser console for errors
3. Contact support with specific error messages

## Advanced Features

### Custom Validation
- Email fields automatically validate email format
- Required fields prevent empty submissions
- Number fields validate numeric input

### Multi-Step Forms
- Create complex forms with multiple sections
- Use conditional logic for dynamic fields
- Guide users through the submission process

### API Integration
- Forms automatically create tickets via API
- Webhook support for custom integrations
- JSON data format for easy processing

---

**Need Help?** Contact our support team or check the help center for more detailed guides.
