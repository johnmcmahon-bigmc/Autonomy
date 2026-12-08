import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Database } from "@/components/icons/ds";
import { Key } from "lucide-react";
import { VeeShield } from '@/components/icons/VeeIcons';

const securityFeatures = [
  {
    icon: VeeShield,
    title: 'SOC 2 Ready',
    description: 'Enterprise-grade security standards and compliance protocols'
  },
  {
    icon: Key,
    title: 'SAML SSO',
    description: 'Single sign-on integration for enterprise authentication'
  },
  {
    icon: Database,
    title: 'Isolated Workspaces',
    description: 'Complete data segregation between organizations'
  },
  {
    icon: Lock,
    title: 'Encrypted Data',
    description: 'End-to-end encryption for all data in transit and at rest'
  }
];

export function SecuritySection() {
  return (
    <section id="security" className="py-20 px-4">
      <div className="container mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            Secure by Design
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Enterprise-grade security that scales with your business, built on proven infrastructure.
          </p>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {securityFeatures.map((feature, index) => (
            <Card 
              key={index}
              className="glassmorphic-panel hover-scale"
            >
              <CardContent className="p-6 text-center">
                <div className="p-4 rounded-full bg-primary/20 mx-auto mb-4 w-fit">
                  <feature.icon className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-3">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground text-sm">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center">
          <Button variant="outline" className="glassmorphic-panel hover:bg-primary/20">
            View Trust Documentation
          </Button>
        </div>
      </div>
    </section>
  );
}