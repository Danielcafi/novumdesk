import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Plus, 
  Trash2, 
  GripVertical, 
  Settings, 
  Eye, 
  Copy,
  Type,
  Mail,
  FileText,
  List,
  CheckSquare,
  Circle,
  Hash
} from "lucide-react";

const fieldTypeSchema = z.enum([
  "text", 
  "email", 
  "textarea", 
  "select", 
  "checkbox", 
  "radio", 
  "number",
  "phone",
  "url",
  "date"
]);

const formFieldSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Field name is required"),
  label: z.string().min(1, "Field label is required"),
  type: fieldTypeSchema,
  required: z.boolean().default(false),
  placeholder: z.string().optional(),
  options: z.array(z.string()).optional(),
  validation: z.object({
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    pattern: z.string().optional(),
  }).optional(),
  helpText: z.string().optional(),
});

const contactFormBuilderSchema = z.object({
  name: z.string().min(1, "Form name is required"),
  title: z.string().min(1, "Form title is required"),
  description: z.string().optional(),
  fields: z.array(formFieldSchema).min(1, "At least one field is required"),
  settings: z.object({
    submitButtonText: z.string().default("Submit"),
    successMessage: z.string().default("Thank you! Your message has been sent successfully."),
    redirectUrl: z.string().optional(),
    collectIpAddress: z.boolean().default(false),
    sendEmailNotification: z.boolean().default(true),
    emailNotificationTo: z.string().email().optional(),
  }).optional(),
  isActive: z.boolean().default(true),
});

type ContactFormBuilderData = z.infer<typeof contactFormBuilderSchema>;
type FormField = z.infer<typeof formFieldSchema>;

interface ContactFormBuilderProps {
  initialData?: Partial<ContactFormBuilderData>;
  onSubmit: (data: ContactFormBuilderData) => void;
  onCancel?: () => void;
  isLoading?: boolean;
}

const fieldTypeOptions = [
  { value: "text", label: "Text Input", icon: Type, description: "Single line text input" },
  { value: "email", label: "Email", icon: Mail, description: "Email address input with validation" },
  { value: "textarea", label: "Text Area", icon: FileText, description: "Multi-line text input" },
  { value: "select", label: "Dropdown", icon: List, description: "Select from predefined options" },
  { value: "radio", label: "Radio Buttons", icon: Circle, description: "Single choice from options" },
  { value: "checkbox", label: "Checkbox", icon: CheckSquare, description: "True/false checkbox" },
  { value: "number", label: "Number", icon: Hash, description: "Numeric input" },
  { value: "phone", label: "Phone", icon: Type, description: "Phone number input" },
  { value: "url", label: "URL", icon: Type, description: "Website URL input" },
  { value: "date", label: "Date", icon: Type, description: "Date picker" },
];

export default function ContactFormBuilder({ 
  initialData, 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: ContactFormBuilderProps) {
  const [selectedField, setSelectedField] = useState<FormField | null>(null);
  const [isFieldDialogOpen, setIsFieldDialogOpen] = useState(false);

  const form = useForm<ContactFormBuilderData>({
    resolver: zodResolver(contactFormBuilderSchema),
    defaultValues: {
      name: initialData?.name || "",
      title: initialData?.title || "",
      description: initialData?.description || "",
      fields: initialData?.fields || [
        {
          id: "name",
          name: "name",
          label: "Full Name",
          type: "text",
          required: true,
          placeholder: "Enter your full name",
        },
        {
          id: "email",
          name: "email",
          label: "Email Address",
          type: "email",
          required: true,
          placeholder: "Enter your email address",
        },
        {
          id: "message",
          name: "message",
          label: "Message",
          type: "textarea",
          required: true,
          placeholder: "Describe your question or issue...",
        },
      ],
      settings: {
        submitButtonText: "Submit",
        successMessage: "Thank you! Your message has been sent successfully.",
        collectIpAddress: false,
        sendEmailNotification: true,
        ...initialData?.settings,
      },
      isActive: initialData?.isActive ?? true,
    },
  });

  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "fields",
  });

  const addField = (type: string) => {
    const fieldType = type as FormField["type"];
    const newField: FormField = {
      id: `field_${Date.now()}`,
      name: `field_${fields.length + 1}`,
      label: `Field ${fields.length + 1}`,
      type: fieldType,
      required: false,
      placeholder: "",
      options: fieldType === "select" || fieldType === "radio" ? ["Option 1", "Option 2"] : undefined,
    };
    append(newField);
  };

  const editField = (index: number) => {
    setSelectedField(fields[index]);
    setIsFieldDialogOpen(true);
  };

  const updateField = (index: number, fieldData: Partial<FormField>) => {
    form.setValue(`fields.${index}`, { ...fields[index], ...fieldData });
    setSelectedField(null);
    setIsFieldDialogOpen(false);
  };

  const duplicateField = (index: number) => {
    const field = fields[index];
    const newField: FormField = {
      ...field,
      id: `field_${Date.now()}`,
      name: `${field.name}_copy`,
      label: `${field.label} (Copy)`,
    };
    append(newField);
  };

  const handleSubmit = (data: ContactFormBuilderData) => {
    onSubmit(data);
  };

  const generatePreview = () => {
    const formData = form.getValues();
    return (
      <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
        <h4 className="font-medium">{formData.title}</h4>
        {formData.description && (
          <p className="text-sm text-muted-foreground">{formData.description}</p>
        )}
        {formData.fields.map((field, index) => (
          <div key={field.id} className="space-y-2">
            <Label className="text-sm">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            {field.type === "textarea" ? (
              <Textarea placeholder={field.placeholder} disabled />
            ) : field.type === "select" ? (
              <Select disabled>
                <SelectTrigger>
                  <SelectValue placeholder={field.placeholder || `Select ${field.label}`} />
                </SelectTrigger>
              </Select>
            ) : field.type === "checkbox" ? (
              <div className="flex items-center space-x-2">
                <input type="checkbox" disabled />
                <Label className="text-sm">{field.label}</Label>
              </div>
            ) : (
              <Input
                type={field.type}
                placeholder={field.placeholder}
                disabled
              />
            )}
            {field.helpText && (
              <p className="text-xs text-muted-foreground">{field.helpText}</p>
            )}
          </div>
        ))}
        <Button disabled className="w-full">
          {formData.settings?.submitButtonText || "Submit"}
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          {/* Form Basic Info */}
          <Card>
            <CardHeader>
              <CardTitle>Form Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Form Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Main Contact Form" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Form Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Get in Touch" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Brief description of the form purpose" 
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Form Fields */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Form Fields</CardTitle>
                <div className="flex space-x-2">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Field
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Add New Field</DialogTitle>
                      </DialogHeader>
                      <div className="grid grid-cols-2 gap-4">
                        {fieldTypeOptions.map((option) => {
                          const Icon = option.icon;
                          return (
                            <Button
                              key={option.value}
                              variant="outline"
                              className="h-auto p-4 flex flex-col items-start space-y-2"
                              onClick={() => addField(option.value)}
                            >
                              <div className="flex items-center space-x-2">
                                <Icon className="w-4 h-4" />
                                <span className="font-medium">{option.label}</span>
                              </div>
                              <p className="text-xs text-muted-foreground text-left">
                                {option.description}
                              </p>
                            </Button>
                          );
                        })}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {fields.map((field, index) => {
                    const fieldType = fieldTypeOptions.find(opt => opt.value === field.type);
                    const Icon = fieldType?.icon || Type;
                    
                    return (
                      <div
                        key={field.id}
                        className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border"
                      >
                        <div className="flex items-center space-x-3">
                          <GripVertical className="w-4 h-4 text-muted-foreground cursor-move" />
                          <Icon className="w-4 h-4" />
                          <div>
                            <p className="font-medium">{field.label}</p>
                            <p className="text-sm text-muted-foreground">
                              {fieldType?.label} • {field.required ? "Required" : "Optional"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline">{field.type}</Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => editField(index)}
                          >
                            <Settings className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => duplicateField(index)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => remove(index)}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Form Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Form Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="settings.submitButtonText"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Submit Button Text</FormLabel>
                    <FormControl>
                      <Input placeholder="Submit" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="settings.successMessage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Success Message</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Thank you! Your message has been sent successfully." 
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="settings.sendEmailNotification"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Email Notifications</FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Send email notifications when form is submitted
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Active</FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Make this form available for submissions
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Form Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Eye className="w-5 h-5 mr-2" />
                Form Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              {generatePreview()}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex justify-end space-x-4">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving..." : "Save Form"}
            </Button>
          </div>
        </form>
      </Form>

      {/* Field Editor Dialog */}
      <Dialog open={isFieldDialogOpen} onOpenChange={setIsFieldDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Field</DialogTitle>
          </DialogHeader>
          {selectedField && (
            <FieldEditor
              field={selectedField}
              onSave={(fieldData) => {
                const index = fields.findIndex(f => f.id === selectedField.id);
                if (index !== -1) {
                  updateField(index, fieldData);
                }
              }}
              onCancel={() => {
                setSelectedField(null);
                setIsFieldDialogOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Field Editor Component
interface FieldEditorProps {
  field: FormField;
  onSave: (fieldData: Partial<FormField>) => void;
  onCancel: () => void;
}

function FieldEditor({ field, onSave, onCancel }: FieldEditorProps) {
  const [fieldData, setFieldData] = useState<Partial<FormField>>(field);
  const [options, setOptions] = useState<string[]>(field.options || []);

  const handleSave = () => {
    onSave({
      ...fieldData,
      options: fieldData.type === "select" || fieldData.type === "radio" ? options : undefined,
    });
  };

  const addOption = () => {
    setOptions([...options, `Option ${options.length + 1}`]);
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const removeOption = (index: number) => {
    setOptions(options.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="field-name">Field Name</Label>
          <Input
            id="field-name"
            value={fieldData.name || ""}
            onChange={(e) => setFieldData({ ...fieldData, name: e.target.value })}
            placeholder="e.g., customer_name"
          />
        </div>
        <div>
          <Label htmlFor="field-label">Field Label</Label>
          <Input
            id="field-label"
            value={fieldData.label || ""}
            onChange={(e) => setFieldData({ ...fieldData, label: e.target.value })}
            placeholder="e.g., Full Name"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="field-type">Field Type</Label>
        <Select
          value={fieldData.type}
          onValueChange={(value) => setFieldData({ ...fieldData, type: value as FormField["type"] })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {fieldTypeOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="field-placeholder">Placeholder Text</Label>
        <Input
          id="field-placeholder"
          value={fieldData.placeholder || ""}
          onChange={(e) => setFieldData({ ...fieldData, placeholder: e.target.value })}
          placeholder="Enter placeholder text"
        />
      </div>

      <div>
        <Label htmlFor="field-help">Help Text</Label>
        <Input
          id="field-help"
          value={fieldData.helpText || ""}
          onChange={(e) => setFieldData({ ...fieldData, helpText: e.target.value })}
          placeholder="Optional help text for users"
        />
      </div>

      {(fieldData.type === "select" || fieldData.type === "radio") && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label>Options</Label>
            <Button type="button" variant="outline" size="sm" onClick={addOption}>
              <Plus className="w-4 h-4 mr-2" />
              Add Option
            </Button>
          </div>
          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Input
                  value={option}
                  onChange={(e) => updateOption(index, e.target.value)}
                  placeholder={`Option ${index + 1}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeOption(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="field-required"
          checked={fieldData.required || false}
          onChange={(e) => setFieldData({ ...fieldData, required: e.target.checked })}
        />
        <Label htmlFor="field-required">Required field</Label>
      </div>

      <div className="flex justify-end space-x-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" onClick={handleSave}>
          Save Field
        </Button>
      </div>
    </div>
  );
}
