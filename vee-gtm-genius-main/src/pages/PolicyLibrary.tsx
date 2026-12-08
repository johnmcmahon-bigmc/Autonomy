import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

/**
 * Compatibility route retained for bookmarks during the migration away from
 * the separate policy_rules authoring surface. Policy is now authored once in
 * Train, inside a versioned policy pack, then compiled for Policy Gate nodes.
 */
export default function PolicyLibrary() {
  return (
    <div className="mx-auto max-w-3xl py-12 px-6">
      <Card className="p-8 border-[#065F46]/25 bg-[#065F46]/5">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-[#065F46]/10 p-3">
            <ShieldCheck className="h-6 w-6 text-[#065F46]" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold text-foreground">Policy authoring has moved to Train</h1>
            <p className="text-sm text-muted-foreground mt-3 leading-6">
              The former Policy Library duplicated rules separately from their governing documents. Policies, local interpretations and Must / Must not controls now live together inside each service area's versioned policy pack.
            </p>
            <p className="text-sm text-muted-foreground mt-2 leading-6">
              Open a public service, choose Train, then Policies to add governed sources, create accountable controls and publish the executable model used by Policy Gate nodes.
            </p>
            <Button asChild className="mt-6 bg-[#065F46] hover:bg-[#054d38] text-white">
              <Link to="/public-services">
                Open Public Services <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
