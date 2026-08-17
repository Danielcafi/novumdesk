import { useState, useRef } from "react";
import React from "react";
import { useAuth } from "@/hooks/useAuth";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { 
  User, 
  Mail, 
  Calendar, 
  Shield, 
  Building, 
  Settings,
  Camera,
  Save,
  LogOut,
  Bell,
  Check
} from "lucide-react";

export default function Profile() {
  const ENABLE_2FA = false;
  const { user, logout } = useAuth();
  const { organization, userRole } = useOrganization();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [notificationPrefs, setNotificationPrefs] = useState({
    emailNotifications: true,
    ticketCreated: true,
    ticketUpdated: true,
    ticketUpdates: true,
    ticketAssignments: true,
    ticketResolutions: true,
    chatMessages: true,
    systemAnnouncements: true,
    weeklyDigest: false,
    marketingEmails: false
  });
  const [formData, setFormData] = useState({
    firstName: (user as any)?.firstName || "",
    lastName: (user as any)?.lastName || "",
    email: (user as any)?.email || "",
  });

  // Update form data when user data changes
  React.useEffect(() => {
    if (user) {
      setFormData({
        firstName: (user as any)?.firstName || "",
        lastName: (user as any)?.lastName || "",
        email: (user as any)?.email || "",
      });
      
      // Load notification preferences
      const prefs = (user as any)?.notificationPreferences || {
        emailNotifications: true,
        ticketCreated: true,
        ticketUpdated: true,
        ticketUpdates: true,
        ticketAssignments: true,
        ticketResolutions: true,
        chatMessages: true,
        systemAnnouncements: true,
        weeklyDigest: false,
        marketingEmails: false
      };
      setNotificationPrefs(prefs);
    }
  }, [user]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      console.log('Saving profile with data:', formData);
      console.log('Current user data:', user);
      
      const response = await apiRequest("PATCH", "/api/profile", formData);
      console.log('Profile update response:', response);
      
      // Update the user data in the query cache
      queryClient.setQueryData(['/api/auth/user'], (oldData: any) => ({
        ...oldData,
        ...formData
      }));
      
      // Also invalidate the user query to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully.",
      });
      setIsEditing(false);
    } catch (error) {
      console.error('Profile update error:', error);
      console.error('Error details:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File Type",
        description: "Please select an image file (JPG, PNG, GIF, etc.)",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('profileImage', file);

      console.log('Uploading file:', file.name, 'Size:', file.size, 'Type:', file.type);

      // Get auth token for the request
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/profile/upload-photo', {
        method: 'POST',
        headers,
        body: formData,
        credentials: 'include',
      });

      console.log('Upload response status:', response.status);
      console.log('Upload response headers:', response.headers);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Upload failed with status:', response.status);
        console.error('Upload error response:', errorText);
        throw new Error(`Upload failed: ${response.status} ${errorText}`);
      }

      const result = await response.json();
      console.log('Upload result:', result);
      console.log('Profile image URL:', result.profileImageUrl);
      
      // Update the user data in the query cache
      queryClient.setQueryData(['/api/auth/user'], (oldData: any) => ({
        ...oldData,
        profileImageUrl: result.profileImageUrl
      }));

      toast({
        title: "Photo Updated",
        description: "Your profile photo has been updated successfully.",
      });
    } catch (error) {
      console.error('Photo upload error:', error);
      toast({
        title: "Upload Failed",
        description: "Failed to upload profile photo. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      // Reset the file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCameraClick = () => {
    fileInputRef.current?.click();
  };

  const handleLogout = async () => {
    try {
      console.log('Profile logout button clicked');
      await logout();
      console.log('Profile logout completed');
    } catch (error) {
      console.error('Profile logout error:', error);
      toast({
        title: "Logout Failed",
        description: "Failed to logout. Please try again.",
        variant: "destructive",
      });
    }
  };

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (!passwordForm.currentPassword || !passwordForm.newPassword) {
        throw new Error('Please fill all password fields');
      }
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        throw new Error('New passwords do not match');
      }
      return apiRequest('PATCH', '/api/profile/password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
    },
    onSuccess: () => {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowChangePassword(false);
      toast({ title: 'Password Changed', description: 'Your password was updated successfully.' });
    },
    onError: (err: any) => {
      toast({ title: 'Change Failed', description: err?.message || 'Failed to change password', variant: 'destructive' });
    }
  });

  const handleEnable2FA = () => {
    toast({ title: 'Security', description: 'Manage 2FA in Settings > Security.' });
    window.location.href = '/settings';
  };

  const handleManageEmail = () => {
    setShowNotifications(true);
  };

  const updateNotificationMutation = useMutation({
    mutationFn: async (prefs: typeof notificationPrefs) => {
      return apiRequest('PATCH', '/api/profile/notifications', { notificationPreferences: prefs });
    },
    onSuccess: () => {
      // Update the user data in the query cache
      queryClient.setQueryData(['/api/auth/user'], (oldData: any) => ({
        ...oldData,
        notificationPreferences: notificationPrefs
      }));
      toast({ title: 'Preferences Updated', description: 'Your notification preferences have been saved.' });
      setShowNotifications(false);
    },
    onError: (err: any) => {
      toast({ title: 'Update Failed', description: err?.message || 'Failed to update preferences', variant: 'destructive' });
    }
  });

  const handleNotificationChange = (key: keyof typeof notificationPrefs, value: boolean) => {
    setNotificationPrefs(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveNotifications = () => {
    updateNotificationMutation.mutate(notificationPrefs);
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to permanently delete your account? This cannot be undone.')) {
      toast({ title: 'Request Received', description: 'Please contact your administrator to complete account deletion.' });
    }
  };

  const getUserInitials = () => {
    if (!user) return "U";
    const userData = user as any;
    if (userData.firstName && userData.lastName) {
      return `${userData.firstName.charAt(0)}${userData.lastName.charAt(0)}`;
    }
    return userData.email?.charAt(0).toUpperCase() || "U";
  };

  const getUserDisplayName = () => {
    if (!user) return "User";
    const userData = user as any;
    return userData.firstName && userData.lastName 
      ? `${userData.firstName} ${userData.lastName}` 
      : userData.email || "User";
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'agent':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'customer':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <MainLayout>
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Profile</h1>
            <p className="text-muted-foreground">
              Manage your account settings and preferences
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleLogout}
            className="text-destructive hover:text-destructive"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Overview */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader className="text-center">
                <div className="flex flex-col items-center space-y-4">
                  <div className="relative">
                    <Avatar className="w-24 h-24">
                      <AvatarImage src={(user as any)?.profileImageUrl} />
                      <AvatarFallback className="text-2xl">
                        {getUserInitials()}
                      </AvatarFallback>
                    </Avatar>
                    <Button
                      size="sm"
                      className="absolute -bottom-2 -right-2 rounded-full w-8 h-8 p-0"
                      variant="outline"
                      onClick={handleCameraClick}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Camera className="w-3 h-3" />
                      )}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold">{getUserDisplayName()}</h3>
                    <p className="text-muted-foreground">{(user as any)?.email}</p>
                    <Badge 
                      variant="outline" 
                      className={`mt-2 ${getRoleBadgeColor(userRole || 'customer')}`}
                    >
                      <Shield className="w-3 h-3 mr-1" />
                      {userRole === 'admin' ? 'Administrator' : 
                       userRole === 'agent' ? 'Agent' : 'Customer'}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Building className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">Organization</p>
                      <p className="text-sm text-muted-foreground">
                        {organization?.name || 'No organization'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">Member since</p>
                      <p className="text-sm text-muted-foreground">
                        {(user as any)?.createdAt ? new Date((user as any).createdAt).toLocaleDateString() : 'Unknown'}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Profile Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Personal Information */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    <User className="w-5 h-5" />
                    <span>Personal Information</span>
                  </CardTitle>
                  <Button
                    variant={isEditing ? "default" : "outline"}
                    size="sm"
                    onClick={() => isEditing ? handleSave() : setIsEditing(true)}
                  >
                    {isEditing ? (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Changes
                      </>
                    ) : (
                      <>
                        <Settings className="w-4 h-4 mr-2" />
                        Edit Profile
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) => handleInputChange('firstName', e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={formData.lastName}
                      onChange={(e) => handleInputChange('lastName', e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      disabled
                      className="pl-10 bg-muted"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    To change your email address, please contact support.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Account Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Settings className="w-5 h-5" />
                  <span>Account Settings</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Change Password</h4>
                    <p className="text-sm text-muted-foreground">
                      Update your password to keep your account secure
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowChangePassword(true)}>
                    Change Password
                  </Button>
                </div>
                
                {ENABLE_2FA && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">Two-Factor Authentication</h4>
                        <p className="text-sm text-muted-foreground">
                          Add an extra layer of security to your account
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={handleEnable2FA}>
                        Enable 2FA
                      </Button>
                    </div>
                    <Separator />
                  </>
                )}
                
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Email Notifications</h4>
                    <p className="text-sm text-muted-foreground">
                      Manage your email notification preferences
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleManageEmail}>
                    Manage
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive">Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between p-4 border border-destructive rounded-lg">
                  <div>
                    <h4 className="font-medium text-destructive">Delete Account</h4>
                    <p className="text-sm text-muted-foreground">
                      Permanently delete your account and all associated data
                    </p>
                  </div>
                  <Button variant="destructive" size="sm" onClick={handleDeleteAccount}>
                    Delete Account
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        </div>
      </div>
      {/* Change Password Modal (lightweight inline) */}
      {showChangePassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-4">Change Password</h3>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input id="currentPassword" type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm(p => ({ ...p, currentPassword: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <Input id="newPassword" type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm(p => ({ ...p, newPassword: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input id="confirmPassword" type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }))} />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowChangePassword(false)}>Cancel</Button>
              <Button onClick={() => changePasswordMutation.mutate()} disabled={changePasswordMutation.isLoading}>
                {changePasswordMutation.isLoading ? 'Saving...' : 'Update Password'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Preferences Modal */}
      {showNotifications && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-lg p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center">
                <Bell className="w-5 h-5 mr-2" />
                Email Notification Preferences
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowNotifications(false)}>×</Button>
            </div>
            
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground mb-4">
                Choose which email notifications you'd like to receive.
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <div className="font-medium">All Email Notifications</div>
                    <div className="text-sm text-muted-foreground">Master switch for all email notifications</div>
                  </div>
                  <Button
                    variant={notificationPrefs.emailNotifications ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleNotificationChange('emailNotifications', !notificationPrefs.emailNotifications)}
                  >
                    {notificationPrefs.emailNotifications ? <Check className="w-4 h-4" /> : 'Off'}
                  </Button>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">Ticket Notifications</div>
                  
                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Ticket Created</div>
                      <div className="text-xs text-muted-foreground">When a new ticket is created for you</div>
                    </div>
                    <Button
                      variant={notificationPrefs.ticketCreated ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('ticketCreated', !notificationPrefs.ticketCreated)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.ticketCreated ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Ticket Updated</div>
                      <div className="text-xs text-muted-foreground">When there are updates or replies</div>
                    </div>
                    <Button
                      variant={notificationPrefs.ticketUpdated ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('ticketUpdated', !notificationPrefs.ticketUpdated)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.ticketUpdated ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Ticket Updates</div>
                      <div className="text-xs text-muted-foreground">When tickets are updated or commented on</div>
                    </div>
                    <Button
                      variant={notificationPrefs.ticketUpdates ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('ticketUpdates', !notificationPrefs.ticketUpdates)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.ticketUpdates ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Ticket Assignments</div>
                      <div className="text-xs text-muted-foreground">When tickets are assigned to you</div>
                    </div>
                    <Button
                      variant={notificationPrefs.ticketAssignments ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('ticketAssignments', !notificationPrefs.ticketAssignments)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.ticketAssignments ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Ticket Resolutions</div>
                      <div className="text-xs text-muted-foreground">When tickets are resolved or closed</div>
                    </div>
                    <Button
                      variant={notificationPrefs.ticketResolutions ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('ticketResolutions', !notificationPrefs.ticketResolutions)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.ticketResolutions ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">Communication</div>
                  
                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Chat Messages</div>
                      <div className="text-xs text-muted-foreground">When you receive new chat messages</div>
                    </div>
                    <Button
                      variant={notificationPrefs.chatMessages ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('chatMessages', !notificationPrefs.chatMessages)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.chatMessages ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">System Announcements</div>
                      <div className="text-xs text-muted-foreground">Important system updates and announcements</div>
                    </div>
                    <Button
                      variant={notificationPrefs.systemAnnouncements ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('systemAnnouncements', !notificationPrefs.systemAnnouncements)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.systemAnnouncements ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">Digest & Marketing</div>
                  
                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Weekly Digest</div>
                      <div className="text-xs text-muted-foreground">Weekly summary of your activity</div>
                    </div>
                    <Button
                      variant={notificationPrefs.weeklyDigest ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('weeklyDigest', !notificationPrefs.weeklyDigest)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.weeklyDigest ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-medium text-sm">Marketing Emails</div>
                      <div className="text-xs text-muted-foreground">Product updates and promotional content</div>
                    </div>
                    <Button
                      variant={notificationPrefs.marketingEmails ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleNotificationChange('marketingEmails', !notificationPrefs.marketingEmails)}
                      disabled={!notificationPrefs.emailNotifications}
                    >
                      {notificationPrefs.marketingEmails ? <Check className="w-4 h-4" /> : 'Off'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNotifications(false)}>Cancel</Button>
              <Button onClick={handleSaveNotifications} disabled={updateNotificationMutation.isLoading}>
                {updateNotificationMutation.isLoading ? 'Saving...' : 'Save Preferences'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
