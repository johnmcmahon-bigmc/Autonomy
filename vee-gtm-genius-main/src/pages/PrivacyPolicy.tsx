import { ArrowLeft } from "@/components/icons/ds";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import SEO from "@/components/SEO";

export default function PrivacyPolicy() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Privacy Policy" description="Privacy Policy for using Vee GTM platform." canonicalPath="/privacy-policy" />
      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Button variant="ghost" onClick={() => navigate("/")} className="mb-8 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
        </Button>

        <article className="prose prose-sm sm:prose max-w-none text-foreground prose-headings:text-foreground prose-p:text-muted-foreground prose-li:text-muted-foreground prose-strong:text-foreground">
          <h1>Privacy Policy</h1>

          <p>This Privacy Policy sets out our commitment to protecting the privacy of your personal information that we collect through our website www.vee.app and application Vee app.</p>
          <p>Please read this Privacy Policy carefully. Please contact us if you have any questions.</p>
          <p>In providing us with personal information, you indicate that you have had sufficient opportunity to access this Privacy Policy and that you have read and accepted it.</p>
          <p>This Privacy Policy may be amended, including with changes, additions and deletions, from time to time, in our sole discretion. Your continued use of our Website and App following any amendments indicates that you accept the amendments. You should check this Privacy Policy regularly.</p>

          <h3>1. Collection of personal information</h3>
          <p>1.1 Personal information which we may collect from you includes the following:</p>
          <p>(a) name;</p>
          <p>(b) contact details;</p>
          <p>1.2 If we receive your personal information from third parties, we will protect it as set out in this Privacy Policy.</p>
          <p>1.3 If you provide us with third party personal information then you warrant to us that you have the third party's consent to provide this.</p>

          <h3>2. Use and disclosure of personal information</h3>
          <p>2.1 Your personal information will be used for the following purposes:</p>
          <p>(a) to contact and communicate with you;</p>
          <p>(b) internal record keeping;</p>
          <p>(c) direct and indirect marketing;</p>
          <p>(d) data analytics;</p>
          <p>2.2 We may disclose personal information to:</p>
          <p>(a) courts, tribunals, regulatory authorities and law enforcement officers as required by law;</p>
          <p>(b) third parties, including agents or contractors, who assist us in providing information, products, services or direct marketing to you; and</p>
          <p>(c) third parties to collect and process data.</p>
          <p>2.3 Where we disclose your personal information to third parties for these purposes, we will request that the third party follow this Privacy Policy regarding handling of your personal information.</p>

          <h3>3. Change of control</h3>
          <p>3.1 If there is a change of control of our business, we reserve the right to transfer, to the extent permissible by law, our user databases, together with any personal information and non-personal information contained in those databases.</p>

          <h3>4. Storage and security</h3>
          <p>4.1 Your personal information is hosted on servers located in the UK.</p>
          <p>4.2 Whilst reasonable measures are taken to safeguard against unauthorised disclosures of information, we cannot assure you that personal information that we collect will not be disclosed in a manner that is inconsistent with this Privacy Policy.</p>
          <p>4.3 No information transmitted over the Internet can be guaranteed to be secure. We cannot guarantee the security of any information that you transmit to or receive from us.</p>

          <h3>5. Your rights to correct and access</h3>
          <p>5.1 Providing us with your personal information is optional. You are not required to provide us with any personal information, however, incomplete or inaccurate information may affect your use of our Website and App.</p>
          <p>5.2 You may request details of personal information that we hold about you in certain circumstances. We may charge an administrative fee and have rights in certain circumstances to refuse to provide access.</p>
          <p>5.3 If you believe that any information we hold about you is inaccurate, out of date, incomplete, irrelevant or misleading, please send an email to our Privacy Contact requesting a change.</p>

          <h3>6. Links to third party websites</h3>
          <p>6.1 Our Website and App may contain links to third party websites.</p>
          <p>6.2 Third party websites are not governed by our Privacy Policy and we do not have any control over third party websites.</p>

          <h3>7. Cookies, web beacons and data analytics</h3>
          <p>7.1 We may:</p>
          <p>(a) log information in relation to your access and use of our Website and App;</p>
          <p>(b) use cookies and web beacons from time to time; and</p>
          <p>(c) use Google Analytics and similar software and services to collect and process your data.</p>

          <h3>8. Unsubscribe</h3>
          <p>8.1 To unsubscribe from our e-mail database, or opt out of communications, please send us an email.</p>

          <h3>9. Complaints</h3>
          <p>9.1 If you have any complaints in relation to the collection, use or disclosure of your personal information, please send an email to our Privacy Contact with details of the breach.</p>
          <p>9.2 We aim to investigate and respond to your complaint within 10 business days.</p>
        </article>
      </div>
    </div>
  );
}
