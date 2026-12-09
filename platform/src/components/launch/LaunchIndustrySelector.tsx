import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, ArrowLeft, Plus, X, Building, Target } from "@/components/icons/ds";

interface LaunchTemplate {
  id: string;
  name: string;
  description?: string;
  industry_tags: string[];
  market_tags: string[];
}

interface LaunchIndustrySelectorProps {
  template: LaunchTemplate;
  onComplete: (industryTags: string[], marketTags: string[]) => void;
  onBack: () => void;
}

const SUGGESTED_INDUSTRIES = [
  'SaaS', 'E-commerce', 'FinTech', 'HealthTech', 'EdTech', 'MarTech',
  'Enterprise Software', 'Consumer Apps', 'B2B Services', 'Healthcare',
  'Financial Services', 'Manufacturing', 'Retail', 'Media & Entertainment'
];

const SUGGESTED_MARKETS = [
  'SMB', 'Enterprise', 'Mid-Market', 'Startup', 'Global', 'North America',
  'Europe', 'APAC', 'EMEA', 'Developer Tools', 'Sales Tools', 'HR Tech',
  'Customer Success', 'Marketing Automation', 'Analytics'
];

export default function LaunchIndustrySelector({ 
  template, 
  onComplete, 
  onBack 
}: LaunchIndustrySelectorProps) {
  const [industryTags, setIndustryTags] = useState<string[]>(template.industry_tags || []);
  const [marketTags, setMarketTags] = useState<string[]>(template.market_tags || []);
  const [customIndustry, setCustomIndustry] = useState('');
  const [customMarket, setCustomMarket] = useState('');

  const addIndustryTag = (tag: string) => {
    if (tag.trim() && !industryTags.includes(tag.trim())) {
      setIndustryTags([...industryTags, tag.trim()]);
    }
  };

  const addMarketTag = (tag: string) => {
    if (tag.trim() && !marketTags.includes(tag.trim())) {
      setMarketTags([...marketTags, tag.trim()]);
    }
  };

  const removeIndustryTag = (tag: string) => {
    setIndustryTags(industryTags.filter(t => t !== tag));
  };

  const removeMarketTag = (tag: string) => {
    setMarketTags(marketTags.filter(t => t !== tag));
  };

  const handleAddCustomIndustry = () => {
    if (customIndustry.trim()) {
      addIndustryTag(customIndustry.trim());
      setCustomIndustry('');
    }
  };

  const handleAddCustomMarket = () => {
    if (customMarket.trim()) {
      addMarketTag(customMarket.trim());
      setCustomMarket('');
    }
  };

  const handleComplete = () => {
    onComplete(industryTags, marketTags);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2">Customize Your Launch Context</h2>
        <p className="text-muted-foreground">
          Add industry and market context to tailor your launch template for better results.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            Selected Template
          </CardTitle>
          <CardDescription>
            {template.name} - {template.description}
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Industry Tags */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="w-5 h-5" />
              Industry Context
            </CardTitle>
            <CardDescription>
              Select or add industries that match your product and target market.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Selected Industry Tags */}
            {industryTags.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Selected Industries</Label>
                <div className="flex gap-1 flex-wrap">
                  {industryTags.map((tag) => (
                    <Badge 
                      key={tag} 
                      variant="default"
                      className="gap-1 pr-1"
                    >
                      {tag}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-4 w-4 p-0 hover:bg-transparent"
                        onClick={() => removeIndustryTag(tag)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Suggested Industries */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Suggested Industries</Label>
              <div className="flex gap-1 flex-wrap">
                {SUGGESTED_INDUSTRIES
                  .filter(industry => !industryTags.includes(industry))
                  .slice(0, 8)
                  .map((industry) => (
                    <Button
                      key={industry}
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => addIndustryTag(industry)}
                    >
                      <Plus className="w-3 h-3" />
                      {industry}
                    </Button>
                  ))}
              </div>
            </div>

            {/* Custom Industry Input */}
            <div className="space-y-2">
              <Label htmlFor="custom-industry" className="text-sm font-medium">
                Add Custom Industry
              </Label>
              <div className="flex gap-2">
                <Input
                  id="custom-industry"
                  value={customIndustry}
                  onChange={(e) => setCustomIndustry(e.target.value)}
                  placeholder="Enter industry name"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomIndustry();
                    }
                  }}
                />
                <Button 
                  onClick={handleAddCustomIndustry}
                  size="sm"
                  disabled={!customIndustry.trim()}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Market Tags */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5" />
              Market Context
            </CardTitle>
            <CardDescription>
              Define your target market segments and regions for this launch.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Selected Market Tags */}
            {marketTags.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Selected Markets</Label>
                <div className="flex gap-1 flex-wrap">
                  {marketTags.map((tag) => (
                    <Badge 
                      key={tag} 
                      variant="secondary"
                      className="gap-1 pr-1"
                    >
                      {tag}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-4 w-4 p-0 hover:bg-transparent"
                        onClick={() => removeMarketTag(tag)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Suggested Markets */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Suggested Markets</Label>
              <div className="flex gap-1 flex-wrap">
                {SUGGESTED_MARKETS
                  .filter(market => !marketTags.includes(market))
                  .slice(0, 8)
                  .map((market) => (
                    <Button
                      key={market}
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => addMarketTag(market)}
                    >
                      <Plus className="w-3 h-3" />
                      {market}
                    </Button>
                  ))}
              </div>
            </div>

            {/* Custom Market Input */}
            <div className="space-y-2">
              <Label htmlFor="custom-market" className="text-sm font-medium">
                Add Custom Market
              </Label>
              <div className="flex gap-2">
                <Input
                  id="custom-market"
                  value={customMarket}
                  onChange={(e) => setCustomMarket(e.target.value)}
                  placeholder="Enter market name"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomMarket();
                    }
                  }}
                />
                <Button 
                  onClick={handleAddCustomMarket}
                  size="sm"
                  disabled={!customMarket.trim()}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-center gap-4">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Templates
        </Button>
        <Button 
          onClick={handleComplete}
          className="gap-2"
        >
          Create Launch Plan
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}