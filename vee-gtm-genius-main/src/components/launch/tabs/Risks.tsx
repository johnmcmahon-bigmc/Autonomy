import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, AlertTriangle, Clock, Wand2 } from "@/components/icons/ds";
import { VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface RisksProps {
  launchId: string;
}

interface LaunchRisk {
  id: string;
  title: string;
  description?: string;
  likelihood: number;
  impact: number;
  risk_score: number;
  mitigation_plan?: string;
  contingency_plan?: string;
  dependencies: string[];
  owner_id?: string;
  review_date?: string;
  status: string;
  created_at: string;
}

const riskStatuses = [
  { value: 'open', label: 'Open', color: 'bg-[#F5F3FF] text-[#c9201d]' },
  { value: 'monitoring', label: 'Monitoring', color: 'bg-[#F5F3FF] text-[#594CE8]' },
  { value: 'mitigated', label: 'Mitigated', color: 'bg-[#594CE8] text-[#F8F8FF]' },
  { value: 'closed', label: 'Closed', color: 'bg-[#52c49d] text-[#F8F8FF]' }
];

const getRiskLevel = (score: number) => {
  if (score >= 20) return { level: 'Critical', color: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' };
  if (score >= 15) return { level: 'High', color: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' };
  if (score >= 10) return { level: 'Medium', color: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' };
  return { level: 'Low', color: 'bg-[#52c49d] text-[#F8F8FF] border-[#E1DBFF]' };
};

export function Risks({ launchId }: RisksProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [risks, setRisks] = useState<LaunchRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    likelihood: 3,
    impact: 3,
    mitigation_plan: '',
    contingency_plan: '',
    status: 'open',
    review_date: ''
  });

  useEffect(() => {
    fetchRisks();
  }, [launchId, user]);

  const fetchRisks = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_risks')
        .select('*')
        .eq('launch_id', launchId)
        .order('risk_score', { ascending: false });

      if (error) throw error;
      setRisks(data || []);
    } catch (error) {
      console.error('Error fetching risks:', error);
      toast({
        title: "Error",
        description: "Failed to load risks",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user || !formData.title) return;

    try {
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_risks')
        .insert({
          launch_id: launchId,
          ...formData,
          dependencies: [],
          owner_id: user.id
        });

      if (error) throw error;

      toast({
        title: "Risk Created",
        description: "Successfully added risk to register",
      });

      setShowCreateForm(false);
      resetForm();
      fetchRisks();
    } catch (error) {
      console.error('Error creating risk:', error);
      toast({
        title: "Error",
        description: "Failed to create risk",
        variant: "destructive",
      });
    }
  };

  const updateRiskStatus = async (riskId: string, newStatus: string) => {
    if (!user) return;

    try {
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_risks')
        .update({ status: newStatus })
        .eq('id', riskId);

      if (error) throw error;

      toast({
        title: "Risk Updated",
        description: `Risk status changed to ${newStatus}`,
      });

      fetchRisks();
    } catch (error) {
      console.error('Error updating risk:', error);
      toast({
        title: "Error",
        description: "Failed to update risk",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      likelihood: 3,
      impact: 3,
      mitigation_plan: '',
      contingency_plan: '',
      status: 'open',
      review_date: ''
    });
  };

  const generateRisks = async () => {
    toast({
      title: "AI Generation",
      description: "AI-powered risk identification coming soon!",
    });
  };

  const filteredRisks = risks.filter(risk => 
    filterStatus === 'all' || risk.status === filterStatus
  );

  const riskStats = {
    total: risks.length,
    critical: risks.filter(r => r.risk_score >= 20).length,
    open: risks.filter(r => r.status === 'open').length,
    mitigated: risks.filter(r => r.status === 'mitigated').length
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2].map(i => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-20 bg-muted rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Launch Risks</h2>
          <p className="text-muted-foreground">Identify and manage potential launch blockers</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generateRisks} variant="outline" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            Suggest Risks
          </Button>
          <Button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Risk
          </Button>
        </div>
      </div>

      {/* Risk Overview */}
      {risks.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{riskStats.total}</div>
              <div className="text-sm text-muted-foreground">Total Risks</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-[#c9201d]">{riskStats.critical}</div>
              <div className="text-sm text-muted-foreground">Critical</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-[#594CE8]">{riskStats.open}</div>
              <div className="text-sm text-muted-foreground">Open</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-[#52c49d]">{riskStats.mitigated}</div>
              <div className="text-sm text-muted-foreground">Mitigated</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter */}
      <div className="flex justify-between items-center">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Risks</SelectItem>
            {riskStatuses.map((status) => (
              <SelectItem key={status.value} value={status.value}>
                {status.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Risk</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Risk Title</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Competitor launch during our launch week"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the risk in detail..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Likelihood (1-5)</label>
                <Select value={formData.likelihood.toString()} onValueChange={(value) => setFormData(prev => ({ ...prev, likelihood: parseInt(value) }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 - Very Low</SelectItem>
                    <SelectItem value="2">2 - Low</SelectItem>
                    <SelectItem value="3">3 - Medium</SelectItem>
                    <SelectItem value="4">4 - High</SelectItem>
                    <SelectItem value="5">5 - Very High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Impact (1-5)</label>
                <Select value={formData.impact.toString()} onValueChange={(value) => setFormData(prev => ({ ...prev, impact: parseInt(value) }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 - Very Low</SelectItem>
                    <SelectItem value="2">2 - Low</SelectItem>
                    <SelectItem value="3">3 - Medium</SelectItem>
                    <SelectItem value="4">4 - High</SelectItem>
                    <SelectItem value="5">5 - Very High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Mitigation Plan</label>
              <Textarea
                value={formData.mitigation_plan}
                onChange={(e) => setFormData(prev => ({ ...prev, mitigation_plan: e.target.value }))}
                placeholder="How will you reduce the likelihood or impact?"
                rows={3}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Contingency Plan</label>
              <Textarea
                value={formData.contingency_plan}
                onChange={(e) => setFormData(prev => ({ ...prev, contingency_plan: e.target.value }))}
                placeholder="What will you do if this risk occurs?"
                rows={3}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Review Date</label>
              <Input
                type="date"
                value={formData.review_date}
                onChange={(e) => setFormData(prev => ({ ...prev, review_date: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => {
                setShowCreateForm(false);
                resetForm();
              }}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.title}>
                Add Risk
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Risks List */}
      <div className="space-y-4">
        {filteredRisks.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="space-y-4">
                <AlertTriangle className="h-12 w-12 mx-auto text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-medium">
                    {risks.length === 0 ? 'No risks identified' : 'No risks match your filter'}
                  </h3>
                  <p className="text-muted-foreground">
                    {risks.length === 0 
                      ? 'Identify potential risks to ensure launch success'
                      : 'Try adjusting your status filter'
                    }
                  </p>
                </div>
                {risks.length === 0 && (
                  <Button onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Risk
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredRisks.map((risk) => {
            const riskLevel = getRiskLevel(risk.risk_score);
            const statusInfo = riskStatuses.find(s => s.value === risk.status);
            
            return (
              <Card key={risk.id} className={`border-l-4 ${riskLevel.color.includes('red') ? 'border-l-[#c9201d]' : 
                                                                riskLevel.color.includes('orange') ? 'border-l-[#594CE8]' :
                                                                riskLevel.color.includes('yellow') ? 'border-l-[#594CE8]' : 'border-l-[#52c49d]'}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CardTitle className="text-lg">{risk.title}</CardTitle>
                        <Badge className={riskLevel.color}>
                          {riskLevel.level}
                        </Badge>
                        <Badge className={statusInfo?.color}>
                          {statusInfo?.label}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground mb-2">
                        Risk Score: {risk.risk_score} (Likelihood: {risk.likelihood}, Impact: {risk.impact})
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Select value={risk.status} onValueChange={(value) => updateRiskStatus(risk.id, value)}>
                        <SelectTrigger className="w-[120px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {riskStatuses.map((status) => (
                            <SelectItem key={status.value} value={status.value}>
                              {status.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {risk.description && (
                      <div>
                        <h4 className="font-medium text-sm mb-1">Description</h4>
                        <p className="text-sm text-muted-foreground">{risk.description}</p>
                      </div>
                    )}
                    
                    {risk.mitigation_plan && (
                      <div>
                        <h4 className="font-medium text-sm mb-1">Mitigation Plan</h4>
                        <p className="text-sm text-muted-foreground">{risk.mitigation_plan}</p>
                      </div>
                    )}
                    
                    {risk.contingency_plan && (
                      <div>
                        <h4 className="font-medium text-sm mb-1">Contingency Plan</h4>
                        <p className="text-sm text-muted-foreground">{risk.contingency_plan}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                      <span>Created {new Date(risk.created_at).toLocaleDateString()}</span>
                      {risk.review_date && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Review: {new Date(risk.review_date).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}