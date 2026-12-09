import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "What's the onboarding time?",
    answer: "Most teams are up and running within 24 hours. Our AI agents learn from your existing documents and data, so you can start seeing value immediately. We provide dedicated onboarding support to ensure a smooth transition."
  },
  {
    question: "How many credits do I need?",
    answer: "Credit usage depends on your team size and activity level. Most small teams (5-10 people) use 300-500 credits monthly. Growing teams (10-25 people) typically need 1,500-2,000 credits. Enterprise teams often require custom credit packages based on their scale."
  },
  {
    question: "Can I bring my own LLM?",
    answer: "Yes! Vee supports custom LLM integrations for enterprise customers. You can connect your own OpenAI, Anthropic, or other LLM endpoints while maintaining full control over your data and model preferences."
  },
  {
    question: "What's included in each plan?",
    answer: "All plans include unlimited users, core AI agents (Isabella, Max, Will), basic integrations, and standard support. Higher tiers add more agent credits, advanced integrations, priority support, custom AI training, and enterprise security features like SAML SSO."
  },
  {
    question: "How does Vee handle data privacy?",
    answer: "Your data is completely isolated and encrypted. We never train our models on your proprietary information. All processing happens in secure, isolated workspaces with enterprise-grade encryption. You maintain full ownership and control of your data."
  },
  {
    question: "Can I integrate with existing tools?",
    answer: "Absolutely! Vee connects with 13+ popular tools including HubSpot, Linear, Notion, Slack, and more. Our API also supports custom integrations, so you can connect any tool your team relies on."
  }
];

export function FAQSection() {
  return (
    <section id="faqs" className="py-20 px-4">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold mb-6 text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-xl text-muted-foreground">
            Everything you need to know about getting started with Vee.
          </p>
        </div>
        
        <div className="glassmorphic-panel p-8">
          <Accordion type="single" collapsible className="space-y-4">
            {faqs.map((faq, index) => (
              <AccordionItem 
                key={index} 
                value={`item-${index}`}
                className="border-b border-white/10"
              >
                <AccordionTrigger className="text-left text-lg font-medium text-foreground hover:text-primary">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-base leading-relaxed pt-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}