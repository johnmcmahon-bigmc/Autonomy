import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import SEO from "@/components/SEO";
import { usePageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Users, Building2, Calendar, ExternalLink, Clock, Mail, Download, Eye } from "@/components/icons/ds";
import { VeeActivity, VeeCircleCheck } from '@/components/icons/VeeIcons';
import { BuyerRoom } from "@/hooks/useBuyerRooms";

export default function BuyerRoomDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userId } = useAuth();

  usePageHeader("Buyer Room Details", "Manage your deal microsite and track buyer engagement.");

  const { data: buyerRoom, isLoading, error } = useQuery({
    queryKey: ["buyer-room", id],
    queryFn: async (): Promise<BuyerRoom | null> => {
      if (!userId || !id) return null;
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_rooms")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as BuyerRoom;
    },
    enabled: !!userId && !!id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-muted-foreground">Loading buyer room...</div>
      </div>
    );
  }

  if (error || !buyerRoom) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="text-destructive mb-4">Buyer room not found</div>
        <Button onClick={() => navigate("/enablement/buyer-rooms")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Buyer Rooms
        </Button>
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />;
      case 'closed':
        return <Clock className="h-4 w-4 text-muted-foreground" />;
      default:
        return <Clock className="h-4 w-4 text-[#594CE8]" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      active: "bg-[#52c49d] text-[#F8F8FF]",
      closed: "bg-muted text-muted-foreground border-border",
      pending: "bg-[#594CE8]/10 text-[#594CE8] border-[#E1DBFF]"
    };
    
    return (
      <Badge variant="outline" className={variants[status] || variants.pending}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <SEO 
        title={`${buyerRoom.room_name} - Buyer Room`}
        description="Manage your deal microsite and track buyer engagement." 
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => navigate("/enablement/buyer-rooms")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{buyerRoom.room_name}</h1>
              {getStatusIcon(buyerRoom.status)}
              {getStatusBadge(buyerRoom.status)}
            </div>
            {buyerRoom.buyer_company && (
              <div className="flex items-center gap-2 text-muted-foreground mt-1">
                <Building2 className="h-4 w-4" />
                {buyerRoom.buyer_company}
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Eye className="h-4 w-4 mr-2" />
            View Portal
          </Button>
          <Button>
            <ExternalLink className="h-4 w-4 mr-2" />
            Share Link
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Views
            </CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">24</div>
            <p className="text-xs text-muted-foreground">+12 this week</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Downloads
            </CardTitle>
            <Download className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">8</div>
            <p className="text-xs text-muted-foreground">+3 this week</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Engagement
            </CardTitle>
            <VeeActivity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">87%</div>
            <p className="text-xs text-muted-foreground">Above average</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              MAP Progress
            </CardTitle>
            <VeeCircleCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">60%</div>
            <p className="text-xs text-muted-foreground">3 of 5 completed</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Room Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Buyer Contacts */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Buyer Contacts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {buyerRoom.buyer_contacts.length > 0 ? (
                  buyerRoom.buyer_contacts.map((contact, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-ds-8">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <div className="font-medium">{contact.name}</div>
                          {contact.email && (
                            <div className="text-sm text-muted-foreground flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {contact.email}
                            </div>
                          )}
                        </div>
                      </div>
                      <Badge variant="outline">{contact.role}</Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No buyer contacts added yet
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Mutual Action Plan */}
          <Card>
            <CardHeader>
              <CardTitle>Mutual Action Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {buyerRoom.mutual_action_plan?.items?.length > 0 ? (
                  buyerRoom.mutual_action_plan.items.map((item, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 border rounded-ds-8">
                      <VeeCircleCheck className={`h-5 w-5 ${item.completed ? 'text-[#52c49d]' : 'text-muted-foreground'}`} />
                      <div className="flex-1">
                        <div className={`font-medium ${item.completed ? 'line-through text-muted-foreground' : ''}`}>
                          {item.task}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Owner: {item.owner} • Due: {new Date(item.dueDate).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No action plan items yet
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Metadata & Actions */}
        <div className="space-y-6">
          {/* Room Details */}
          <Card>
            <CardHeader>
              <CardTitle>Room Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  {getStatusBadge(buyerRoom.status)}
                </div>
                {buyerRoom.deal_id && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Deal ID</span>
                    <span className="font-mono text-sm">{buyerRoom.deal_id}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="text-sm">{new Date(buyerRoom.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last Updated</span>
                  <span className="text-sm">{new Date(buyerRoom.updated_at).toLocaleDateString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button className="w-full" variant="outline">
                <ExternalLink className="h-4 w-4 mr-2" />
                View Buyer Portal
              </Button>
              <Button className="w-full" variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Download Analytics
              </Button>
              <Button className="w-full" variant="outline">
                <Mail className="h-4 w-4 mr-2" />
                Send Update
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}