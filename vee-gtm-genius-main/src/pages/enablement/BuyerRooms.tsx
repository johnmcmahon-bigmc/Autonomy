import { useState } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import EmptyState from "@/components/ui/empty-state";
import { Users, Plus, ExternalLink, Calendar, Building2, Mail, Clock, Eye, Download, AlertCircle } from "@/components/icons/ds";
import { VeeActivity, VeeCircleCheck } from '@/components/icons/VeeIcons';
import { useBuyerRooms } from "@/hooks/useBuyerRooms";
import { CreateBuyerRoomDialog } from "@/components/buyer-rooms/CreateBuyerRoomDialog";
import { ShareLinkDialog } from "@/components/dialogs/ShareLinkDialog";

export default function BuyerRooms() {
  const navigate = useNavigate();
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<{id: string, name: string, token?: string} | null>(null);
  
  usePageHeader("Buyer Rooms", "Deal microsites that engage prospects with personalized content and mutual action plans.");

  const { data: buyerRooms = [], isLoading } = useBuyerRooms();

  const handleViewRoom = (roomId: string) => {
    navigate(`/enablement/buyer-rooms/${roomId}`);
  };

  const handleShareRoom = (room: any) => {
    setSelectedRoom({
      id: room.id,
      name: room.roomName,
      token: room.access_token
    });
    setShareDialogOpen(true);
  };

  // Mock data for display until we have engagement tracking
  const mockBuyerRooms = [
    {
      id: "1",
      roomName: "Acme Corp Enterprise Deal",
      buyerCompany: "Acme Corporation",
      buyerContacts: [
        { name: "John Smith", email: "john.smith@acme.com", role: "CTO" },
        { name: "Sarah Johnson", email: "sarah.j@acme.com", role: "VP Engineering" }
      ],
      status: "active",
      dealId: "DEAL-2024-001",
      createdAt: "2024-01-15",
      lastEngagement: "2024-01-18",
      engagementScore: 87,
      viewCount: 24,
      downloadCount: 8,
      tasksCompleted: 3,
      totalTasks: 5
    },
    {
      id: "2", 
      roomName: "TechStart Security Review",
      buyerCompany: "TechStart Inc",
      buyerContacts: [
        { name: "Mike Chen", email: "mike@techstart.io", role: "CISO" }
      ],
      status: "active",
      dealId: "DEAL-2024-002", 
      createdAt: "2024-01-12",
      lastEngagement: "2024-01-17",
      engagementScore: 92,
      viewCount: 18,
      downloadCount: 5,
      tasksCompleted: 4,
      totalTasks: 4
    },
    {
      id: "3",
      roomName: "GlobalTech Evaluation", 
      buyerCompany: "GlobalTech Solutions",
      buyerContacts: [
        { name: "Lisa Wang", email: "lisa.wang@globaltech.com", role: "Product Manager" },
        { name: "David Brown", email: "d.brown@globaltech.com", role: "Developer" }
      ],
      status: "closed",
      dealId: "DEAL-2024-003",
      createdAt: "2024-01-08", 
      lastEngagement: "2024-01-14",
      engagementScore: 74,
      viewCount: 31,
      downloadCount: 12,
      tasksCompleted: 2,
      totalTasks: 6
    }
  ];

  // Use real data if available, otherwise fall back to mock data
  const displayRooms = buyerRooms.length > 0 ? buyerRooms.map(room => ({
    id: room.id,
    roomName: room.room_name,
    buyerCompany: room.buyer_company || "Unknown Company",
    buyerContacts: room.buyer_contacts || [],
    status: room.status,
    dealId: room.deal_id,
    createdAt: new Date(room.created_at).toLocaleDateString(),
    lastEngagement: new Date(room.updated_at).toLocaleDateString(),
    engagementScore: 85, // Mock for now
    viewCount: 12, // Mock for now
    downloadCount: 3, // Mock for now
    tasksCompleted: room.mutual_action_plan?.progress || 0,
    totalTasks: 5, // Will be calculated from MAP items
  })) : mockBuyerRooms;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />;
      case 'closed':
        return <AlertCircle className="h-4 w-4 text-[#676597]" />;
      default:
        return <Clock className="h-4 w-4 text-[#594CE8]" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      active: "bg-[#52c49d] text-[#F8F8FF]",
      closed: "bg-[#676597]/10 text-[#46446C] border-[#E1DBFF]",
      pending: "bg-[#594CE8]/10 text-[#594CE8] border-[#E1DBFF]"
    };
    
    return (
      <Badge variant="outline" className={variants[status] || variants.pending}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const activeRooms = displayRooms.filter(room => room.status === 'active');
  const totalEngagement = displayRooms.reduce((sum, room) => sum + room.viewCount, 0);
  const avgEngagementScore = displayRooms.length > 0 ? Math.round(
    displayRooms.reduce((sum, room) => sum + room.engagementScore, 0) / displayRooms.length
  ) : 0;

  return (
    <div className="space-y-6">
      <SEO 
        title="Buyer Rooms" 
        description="Deal microsites that engage prospects with personalized content and mutual action plans." 
      />

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <VeeActivity className="h-4 w-4 text-primary" />
            <span className="text-sm text-muted-foreground">
              {activeRooms.length} active room{activeRooms.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <CreateBuyerRoomDialog>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Buyer Room
          </Button>
        </CreateBuyerRoomDialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Rooms
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{displayRooms.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Views
            </CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEngagement}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Engagement
            </CardTitle>
            <VeeActivity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgEngagementScore}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Deals
            </CardTitle>
            <VeeCircleCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeRooms.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Buyer Rooms Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-muted-foreground">Loading buyer rooms...</div>
        </div>
      ) : displayRooms.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {displayRooms.map((room) => (
            <Card key={room.id} className="group hover:shadow-card transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <CardTitle className="text-lg">{room.roomName}</CardTitle>
                      {getStatusIcon(room.status)}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Building2 className="h-3 w-3" />
                      {room.buyerCompany}
                    </div>
                  </div>
                  {getStatusBadge(room.status)}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Buyer Contacts */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground font-medium">
                      <Mail className="h-3 w-3" />
                      Buyer Contacts
                    </div>
                    <div className="space-y-1">
                      {room.buyerContacts.map((contact, index) => (
                        <div key={index} className="flex items-center justify-between text-sm">
                          <span>{contact.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {contact.role}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Task Progress */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Mutual Action Plan</span>
                      <span className="font-medium">
                        {room.tasksCompleted}/{room.totalTasks} completed
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div 
                        className="bg-primary h-2 rounded-full transition-all"
                        style={{ width: `${(room.tasksCompleted / room.totalTasks) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Engagement Metrics */}
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-lg font-semibold">{room.engagementScore}%</div>
                      <div className="text-xs text-muted-foreground">Engagement</div>
                    </div>
                    <div>
                      <div className="text-lg font-semibold">{room.viewCount}</div>
                      <div className="text-xs text-muted-foreground">Views</div>
                    </div>
                    <div>
                      <div className="text-lg font-semibold">{room.downloadCount}</div>
                      <div className="text-xs text-muted-foreground">Downloads</div>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex justify-between items-center text-xs text-muted-foreground border-t pt-3">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      Created {room.createdAt}
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Last activity {room.lastEngagement}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleViewRoom(room.id)}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      View Room
                    </Button>
                    <Button 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleShareRoom(room)}
                    >
                      <ExternalLink className="h-3 w-3 mr-1" />
                      Share Link
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="No Buyer Rooms Created"
          description="Create personalized deal microsites to engage prospects and accelerate your sales cycle."
        >
          <CreateBuyerRoomDialog>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create First Room
            </Button>
          </CreateBuyerRoomDialog>
        </EmptyState>
      )}

      {/* Share Link Dialog */}
      {selectedRoom && (
        <ShareLinkDialog
          isOpen={shareDialogOpen}
          onClose={() => setShareDialogOpen(false)}
          roomId={selectedRoom.id}
          roomName={selectedRoom.name}
          accessToken={selectedRoom.token}
        />
      )}
    </div>
  );
}