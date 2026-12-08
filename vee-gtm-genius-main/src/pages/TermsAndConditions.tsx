import { ArrowLeft } from "@/components/icons/ds";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import SEO from "@/components/SEO";

export default function TermsAndConditions() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Terms and Conditions" description="Terms and Conditions for using Vee GTM platform." canonicalPath="/terms-and-conditions" />
      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Button variant="ghost" onClick={() => navigate("/")} className="mb-8 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
        </Button>

        <article className="prose prose-sm sm:prose max-w-none text-foreground prose-headings:text-foreground prose-p:text-muted-foreground prose-li:text-muted-foreground prose-strong:text-foreground">
          <h1>Terms and Conditions</h1>

          <p>Welcome to Vee!</p>
          <p>These Terms of Use govern your access to and use of our website and application app. Please read these Terms of Use carefully, and contact us if you have any questions.</p>
          <p>Your use of our Website and App indicates that you have read and accepted these Terms of Use and you warrant that you have the legal capacity to accept these Terms of Use.</p>
          <p>We are committed to protecting your privacy. Our privacy policy is available at www.vee.app. By agreeing to these Terms of Use, you also agree to the terms in our privacy policy.</p>

          <h3>1. Licence</h3>
          <p>1.1 We grant you a non-exclusive, royalty-free, revocable, worldwide, non-transferable right and licence to use our Website and App for your personal use in accordance with these Terms of Use.</p>

          <h3>2. Our intellectual property rights</h3>
          <p>2.1 Our Website and App contain material which is owned by or licensed to us and is protected by international laws, including without limitation the trademarks, trade names, software, content, design, images, graphics, layout, appearance and look of our Website and App.</p>
          <p>2.2 We own the copyright which subsists in all creative and literary works displayed on our Website and App.</p>
          <p>2.3 As between you and us, we own all the intellectual property rights in our Website and App and nothing in these Terms of Use constitutes a transfer of the ownership of any intellectual property rights to you.</p>
          <p>2.4 Your use of our Website and App does not grant you a licence, or act as a right of use, of any of the intellectual property, whether registered or unregistered, displayed on our Website or App without the express written permission of the owner.</p>

          <h3>3. Content</h3>
          <p>3.1 We allow you to post content on our Website and App (<strong>User Content</strong>). You are solely responsible for the User Content that you post on our Website and App.</p>
          <p>3.2 When you add User Content to our Website and App, you:</p>
          <p>(a) warrant that you have all necessary rights to post the User Content;</p>
          <p>(b) grant us a perpetual, non-exclusive, royalty-free, irrevocable, worldwide and transferable right and licence to use the User Content in any way (including without limitation reproducing, changing and communicating the content to the public) and permit us to authorise any other person to do the same; and</p>
          <p>(c) consent to any act or omission by us or authorised by us which would otherwise constitute an infringement of your moral rights, and if you add any User Content in which any third party has moral rights, you must ensure that the third party consents in the same manner.</p>

          <h3>4. Prohibited conduct</h3>
          <p>4.1 You must not:</p>
          <p>(a) use our Website or App for any activities, or post or transmit any material from our Website or App:</p>
          <ul>
            <li>(i) unless you hold all necessary rights, licences and consents to do so;</li>
            <li>(ii) that infringes the intellectual property or other rights of any person;</li>
            <li>(iii) that would cause you or us to breach any law, regulation, rule, code or other legal obligation;</li>
            <li>(iv) that defames, harasses, threatens, menaces or offends any person;</li>
            <li>(v) that is or could reasonably be considered to be obscene, inappropriate, defamatory, disparaging, indecent, seditious, offensive, pornographic, threatening, abusive, liable to incite racial hatred, discriminatory, blasphemous, in breach of confidence or in breach of privacy; or</li>
            <li>(vi) that would bring us, or our Website or App, into disrepute;</li>
          </ul>
          <p>(b) use our Website or App to transmit, distribute, post or submit any information concerning any other person or entity without their permission;</p>
          <p>(c) use our Website or App to send unsolicited messages to other users;</p>
          <p>(d) perform any acts which would damage, interfere with or inhibit the use of our Website and App;</p>
          <p>(e) use or attempt to use any engines, software, tools, or other mechanisms to navigate or search our Website other than commonly recognised search engines and generally available third party web browsers;</p>
          <p>(f) attempt to decipher, decompile, disassemble or reverse engineer any of the code or software comprising our Website or App;</p>
          <p>(g) engage in any screen scraping or data acquisition and consolidation;</p>
          <p>(h) alter or modify, or attempt to alter or modify, any of the code or material on our Website or App;</p>
          <p>(i) cause any of the material on our Website or App to be framed or embedded in another website;</p>
          <p>(j) create derivative works from the contents of our Website or App; or</p>
          <p>(k) advocate, encourage or assist any third party in doing any of the foregoing.</p>
          <p>4.2 We reserve the right to amend or delete any and all User Content and to block you from our Website and App if we believe that there is a violation of these Terms of Use.</p>

          <h3>5. Information</h3>
          <p>5.1 Any information made available on our Website or App, including any recommendations, statements and opinions contained on our Website or App whether published by us or any other user (<strong>Information</strong>), is for general information purposes only.</p>
          <p>5.2 Before acting on any Information, we recommend that you:</p>
          <p>(a) consider whether it is appropriate for your personal circumstances;</p>
          <p>(b) carry out your own research; and</p>
          <p>(c) seek professional advice where necessary.</p>

          <h3>6. Third party links</h3>
          <p>6.1 Our Website and App may contain links to third-party websites, advertisers, services, special offers or other events or activities that are not owned or controlled by us.</p>
          <p>6.2 If you access any third party website, service or content via our Website or App, you do so at your own risk.</p>

          <h3>7. Accessibility</h3>
          <p>7.1 Whilst we take all reasonable steps to minimise any delays and interruptions to your use of our Website and App, we cannot warrant that our Website and App will be available at all times or at any given time.</p>
          <p>7.2 We are not responsible for any delays or interruptions which affect your ability to use our Website or App.</p>
          <p>7.3 We may, at any time and without notice, discontinue our Website or App, and we are not responsible for any loss, cost, damage or liability which may result from such discontinuance.</p>

          <h3>8. Disclaimer</h3>
          <p>8.1 To the maximum extent permitted by law, our Website and App are provided to you without warranties, express or implied, including without limitation, implied warranties of merchantability and fitness for a particular purpose.</p>
          <p>8.2 You acknowledge and agree that we are not responsible for and will not accept liability for any User Content which you or any other user or third party posts or transmits using our Website or App.</p>
          <p>8.3 To the maximum extent permitted by law, we exclude all liability for any loss, damage, costs or expense, whether direct, indirect, incidental, special and/or consequential including loss of profits.</p>

          <h3>9. Indemnity</h3>
          <p>9.1 You indemnify us for all claims, actions, suits, demands, damages, liabilities, costs or expenses incurred or suffered by us arising out of your use of our Website or App, a breach of these Terms, or any wilful, unlawful or negligent act or omission by you.</p>
          <p>9.2 The indemnity under clause 9.1 will survive the termination of these Terms of Use.</p>

          <h3>10. Breach</h3>
          <p>10.1 If you breach these Terms of Use, we may, without notice to you, deactivate your account and block you from our Website and App.</p>

          <h3>11. Assignment</h3>
          <p>11.1 These Terms of Use, and any rights and licences granted to you, cannot be transferred or assigned by you. However, these Terms of Use may be assigned by us at any time without notice.</p>

          <h3>12. Waiver</h3>
          <p>12.1 If we fail to exercise or delay in exercising a right, power or remedy, we do not waive that right, power or remedy.</p>
          <p>12.2 If we do not act in relation to a breach by you, this does not waive our right to act with respect to that breach or subsequent or similar breaches.</p>

          <h3>13. Enforceability</h3>
          <p>13.1 If any provision of these Terms of Use is found to be illegal, invalid or unenforceable, that provision will not apply in that jurisdiction and is deemed not to have been included. This will not affect the remainder of the remaining provisions.</p>

          <h3>14. Governing law</h3>
          <p>14.1 These Terms of Use are governed by and construed in accordance with the law for the time being in force in UK and you are deemed to have submitted to the non-exclusive jurisdiction of the courts of UK.</p>
          <p>14.2 Our Website and App may be accessible from outside of UK. We make no representation that our Website or App complies with the laws of any country outside UK. If you access our Website or App from outside UK, you do so at your own risk.</p>
        </article>
      </div>
    </div>
  );
}
