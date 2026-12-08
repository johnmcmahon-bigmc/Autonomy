import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, Users, Package } from "@/components/icons/ds";
import { Folder } from "lucide-react";

interface ProductContextProps {
  product: {
    id: string;
    name: string;
    description: string | null;
    portfolio: {
      id: string;
      name: string;
      team: {
        id: string;
        name: string;
        organization: {
          id: string;
          name: string;
        };
      };
    };
  };
}

export function ProductContext({ product }: ProductContextProps) {
  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-primary">Current Product Context</span>
          </div>
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            Active
          </Badge>
        </div>
        
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Building2 className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Organization:</span>
            <span className="font-medium">{product.portfolio.team.organization.name}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <Users className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Team:</span>
            <span className="font-medium">{product.portfolio.team.name}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <Folder className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Portfolio:</span>
            <span className="font-medium">{product.portfolio.name}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <Package className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Product:</span>
            <span className="font-medium">{product.name}</span>
          </div>
        </div>
        
        <div className="mt-3 pt-3 border-t border-primary/10">
          <p className="text-xs text-muted-foreground">
            All integrations will be connected to this product
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Product ID: {product.id}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}