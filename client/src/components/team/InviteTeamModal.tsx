import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { X, Mail, UserPlus, Copy, Check } from "lucide-react";

interface InviteTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface InviteData {
  email: string;
  role: 'admin' | 'agent';
  message?: string;
}

export default function InviteTeamModal({ isOpen, onClose }: InviteTeamModalProps) {
  const { user } = useAuth();
  const { organization } = useOrganization();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [inviteData, setInviteData] = useState<InviteData>({
    email: '',
    role: 'agent',
    message: ''
  });
  const [copied, setCopied] = useState(false);

  const inviteMutation = useMutation({
    mutationFn: async (data: InviteData) => {
      const response = await apiRequest('POST', '/api/team/invite', data);
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: "Invitation sent successfully",
        description: `Team invitation has been sent to ${inviteData.email}`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/team/members'] });
      handleClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send invitation",
        description: error.message || "An error occurred while sending the invitation",
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    setInviteData({ email: '', role: 'agent', message: '' });
    setCopied(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteData.email.trim()) {
      toast({
        title: "Email required",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    inviteMutation.mutate(inviteData);
  };

  const copyInviteLink = async () => {
    const inviteLink = `${window.location.origin}/invite/${organization?.id || 'org'}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Invite link copied",
        description: "The invite link has been copied to your clipboard",
      });
    } catch (error) {
      toast({
        title: "Failed to copy link",
        description: "Please copy the link manually",
        variant: "destructive",
      });
    }
  };

  const roleOptions = [
    { value: 'agent', label: 'Agent', description: 'Can manage tickets and respond to customers' },
    { value: 'admin', label: 'Admin', description: 'Full access to all features and settings' },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <UserPlus className="w-5 h-5" />
            <span>Invite Team Member</span>
          </DialogTitle>
          <DialogDescription>
            Send an invitation to join your team at {organization?.name || 'your organization'}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="colleague@example.com"
                value={inviteData.email}
                onChange={(e) => setInviteData(prev => ({ ...prev, email: e.target.value }))}
                className="pl-10"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select
              value={inviteData.role}
              onValueChange={(value: 'admin' | 'agent') => 
                setInviteData(prev => ({ ...prev, role: value }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{option.label}</span>
                      <span className="text-xs text-muted-foreground">{option.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Personal Message (Optional)</Label>
            <Textarea
              id="message"
              placeholder="Add a personal message to your invitation..."
              value={inviteData.message}
              onChange={(e) => setInviteData(prev => ({ ...prev, message: e.target.value }))}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Or share invite link</Label>
            <div className="flex items-center space-x-2">
              <Input
                value={`${window.location.origin}/invite/${organization?.id || 'org'}`}
                readOnly
                className="text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyInviteLink}
                className="shrink-0"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={inviteMutation.isPending}
              className="min-w-[120px]"
            >
              {inviteMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 mr-2" />
                  Send Invitation
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
