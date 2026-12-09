import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RichTextArea } from "@/components/ui/rich-text-area";
import { Badge } from "@/components/ui/badge";
import { Mail, MapPin, Phone, Clock } from "@/components/icons/ds";
import { Link } from "react-router-dom";
import SEO from "@/components/SEO";

export function Contact() {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Contact"
        description="Get in touch with the Vee team. We help SaaS companies align product, marketing, and sales to accelerate go-to-market execution."
        canonicalPath="/contact"
      />
      {/* Header */}
      <header className="border-b border-border/20 bg-black/95 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 h-[90px] flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <img src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" alt="Vee Logo" className="h-8" />
          </Link>
          <Link to="/">
            <Button variant="ghost" className="text-corp-violet-white/70 hover:text-corp-violet-white">
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4 bg-gradient-to-br from-primary/10 to-secondary/10">
        <div className="container mx-auto text-center">
          <Badge variant="secondary" className="mb-6">GET IN TOUCH</Badge>
          <h1 className="text-5xl md:text-6xl font-bold mb-6 text-foreground">
            Let's Talk GTM Strategy
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Ready to transform your go-to-market approach? We'd love to hear about your challenges 
            and explore how Vee can help accelerate your growth.
          </p>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Contact Form */}
            <div>
              <h2 className="text-3xl font-bold mb-8 text-foreground">Send us a Message</h2>
              <Card className="border border-border bg-card">
                <CardContent className="p-8">
                  <form className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="firstName" className="block text-sm font-medium text-foreground mb-2">
                          First Name
                        </label>
                        <Input id="firstName" placeholder="John" />
                      </div>
                      <div>
                        <label htmlFor="lastName" className="block text-sm font-medium text-foreground mb-2">
                          Last Name
                        </label>
                        <Input id="lastName" placeholder="Doe" />
                      </div>
                    </div>
                    
                    <div>
                      <label htmlFor="email" className="block text-sm font-medium text-foreground mb-2">
                        Email Address
                      </label>
                      <Input id="email" type="email" placeholder="john@company.com" />
                    </div>
                    
                    <div>
                      <label htmlFor="company" className="block text-sm font-medium text-foreground mb-2">
                        Company
                      </label>
                      <Input id="company" placeholder="Your Company" />
                    </div>
                    
                    <div>
                      <label htmlFor="subject" className="block text-sm font-medium text-foreground mb-2">
                        Subject
                      </label>
                      <Input id="subject" placeholder="How can we help?" />
                    </div>
                    
                    <div>
                      <label htmlFor="message" className="block text-sm font-medium text-foreground mb-2">
                        Message
                      </label>
                      <RichTextArea 
                        placeholder="Tell us about your GTM challenges and goals..."
                        minHeight="150px"
                        value=""
                        onChange={() => {}}
                      />
                    </div>
                    
                    <Button type="submit" className="w-full">
                      Send Message
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Contact Information */}
            <div>
              <h2 className="text-3xl font-bold mb-8 text-foreground">Get in Touch</h2>
              
              <div className="space-y-6 mb-8">
                <Card className="border border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className="w-12 h-12 bg-primary rounded-ds-8 flex items-center justify-center">
                        <Mail className="h-6 w-6 text-primary-foreground" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-card-foreground mb-2">Email Us</h3>
                        <p className="text-muted-foreground">hello@vee-gtm.com</p>
                        <p className="text-sm text-muted-foreground">We'll get back to you within 24 hours</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className="w-12 h-12 bg-secondary rounded-ds-8 flex items-center justify-center">
                        <Phone className="h-6 w-6 text-secondary-foreground" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-card-foreground mb-2">Schedule a Call</h3>
                        <p className="text-muted-foreground">Book a demo or consultation</p>
                        <p className="text-sm text-muted-foreground">30-minute strategy sessions available</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className="w-12 h-12 bg-accent rounded-ds-8 flex items-center justify-center">
                        <Clock className="h-6 w-6 text-accent-foreground" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-card-foreground mb-2">Office Hours</h3>
                        <p className="text-muted-foreground">Monday - Friday</p>
                        <p className="text-sm text-muted-foreground">9:00 AM - 6:00 PM PST</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className="w-12 h-12 bg-primary rounded-ds-8 flex items-center justify-center">
                        <MapPin className="h-6 w-6 text-primary-foreground" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-card-foreground mb-2">Location</h3>
                        <p className="text-muted-foreground">San Francisco, CA</p>
                        <p className="text-sm text-muted-foreground">Remote-first company</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* FAQ Section */}
              <div>
                <h3 className="text-xl font-semibold mb-4 text-foreground">Quick Questions?</h3>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-foreground mb-1">How quickly can I get started?</h4>
                    <p className="text-sm text-muted-foreground">Most teams are up and running within 24 hours of signing up.</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-foreground mb-1">Do you offer custom integrations?</h4>
                    <p className="text-sm text-muted-foreground">Yes, we can build custom integrations for enterprise customers.</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-foreground mb-1">Is there a free trial?</h4>
                    <p className="text-sm text-muted-foreground">We offer a 14-day free trial with full access to all features.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-muted/50">
        <div className="container mx-auto text-center">
          <h2 className="text-4xl font-bold text-foreground mb-6">
            Ready to Get Started?
          </h2>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Don't wait to transform your GTM strategy. Start your free trial today.
          </p>
          <Link to="/">
            <Button size="lg" className="text-lg px-8">
              Start Free Trial
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border bg-card">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <img src="/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png" alt="Vee Logo" className="h-6" />
          </div>
          <p className="text-sm text-muted-foreground">© 2025 Vee. GTM. On Autopilot.</p>
        </div>
      </footer>
    </div>
  );
}