import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Check } from "@/components/icons/ds";

interface ShareLinkDialogProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  roomName: string;
  accessToken?: string;
}

export function ShareLinkDialog({ isOpen, onClose, roomId, roomName, accessToken }: ShareLinkDialogProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  // Generate the buyer portal URL
  const buyerPortalUrl = accessToken 
    ? `${window.location.origin}/buyer-portal/${roomId}?token=${accessToken}`
    : `${window.location.origin}/buyer-portal/${roomId}`;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(buyerPortalUrl);
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "The buyer room link has been copied to your clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Please copy the link manually.",
        variant: "destructive",
      });
    }
  };

  const openInNewTab = () => {
    window.open(buyerPortalUrl, '_blank');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Buyer Room</DialogTitle>
          <DialogDescription>
            Share this secure link with your buyer to give them access to "{roomName}".
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <Input
              value={buyerPortalUrl}
              readOnly
              className="flex-1"
            />
            <Button onClick={copyToClipboard} size="sm" variant="outline">
              {copied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button onClick={copyToClipboard} className="flex-1">
              {copied ? "Copied!" : "Copy Link"}
            </Button>
            <Button onClick={openInNewTab} variant="outline" className="flex-1">
              <ExternalLink className="h-4 w-4 mr-2" />
              Preview
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}