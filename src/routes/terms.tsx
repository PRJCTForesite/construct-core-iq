import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalDocument, LegalSection } from "@/components/site/LegalDocument";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_LINK } from "@/content/beta-registration";
import { LEGAL_OPERATOR, LEGAL_OPERATOR_DESCRIPTION } from "@/content/legal";

const title = "Terms of Service — Foresite";
const description = "The terms for using the Foresite website, construction software, client and trade portals, beta services and connected features.";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/terms" }],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalDocument
      eyebrow="Legal"
      title="Terms of Service"
      summary={`These terms are between you and ${LEGAL_OPERATOR_DESCRIPTION}. They apply to the Foresite website, software, portals, beta program and any services that refer to them.`}
    >
      <LegalSection id="acceptance" title="1. Accepting these terms">
        <p>By accessing or using Foresite, submitting an application, creating an account or accepting an invitation, you agree to these terms and our <Link to="/privacy">Privacy Policy</Link>. If you use Foresite for a company or other organisation, you confirm that you have authority to accept these terms for that organisation.</p>
        <p>If you do not agree, do not use the service. A separately signed agreement may override parts of these terms where it expressly says so.</p>
      </LegalSection>

      <LegalSection id="service" title="2. The service and beta program">
        <p>Foresite provides construction project, task, document, communication, reporting and related workflow tools. Features may differ by plan, role, device, organisation settings and beta release.</p>
        <p>During beta, features may be added, changed, suspended or removed as we test and improve the service. Beta functionality may not be complete or continuously available. Sample records are illustrative only and are not real customer data or professional advice.</p>
        <p>We will describe any material beta limitations that apply to your onboarding. Do not rely on an unreleased or preview feature as though it were generally available.</p>
      </LegalSection>

      <LegalSection id="accounts" title="3. Accounts, roles and invitations">
        <p>You must provide accurate information, keep your sign-in credentials secure and notify us promptly if you suspect unauthorised access. You are responsible for activity under your account to the extent permitted by law.</p>
        <p>Organisation owners and administrators may manage users, roles and project access. You must only invite people with a legitimate business need and must ensure their access is appropriate. Do not share accounts or use another person’s credentials.</p>
        <p>Invitations and role previews are not a substitute for your organisation’s own access-control checks. You should review access when someone changes role or leaves your organisation.</p>
      </LegalSection>

      <LegalSection id="customer-data" title="4. Your data">
        <p>You and your organisation retain ownership of information and content submitted to Foresite. You grant us a non-exclusive licence to host, copy, transmit, process and display that content only as needed to provide, secure, support and improve the service, comply with law and carry out your instructions.</p>
        <p>You are responsible for the accuracy and legality of the content you upload, for having the necessary rights and permissions, and for giving any notices required for personal information about employees, clients, trades or other people.</p>
        <p>Do not upload unnecessary sensitive information, payment-card details, passwords or material that infringes another person’s rights. You remain responsible for maintaining appropriate source records and backups of important business information.</p>
      </LegalSection>

      <LegalSection id="acceptable-use" title="5. Acceptable use">
        <p>You must not:</p>
        <ul>
          <li>use Foresite unlawfully, fraudulently or to infringe privacy, confidentiality or intellectual property rights;</li>
          <li>attempt unauthorised access, bypass permissions, probe security or interfere with the service;</li>
          <li>upload malware, malicious code or content designed to disrupt another system;</li>
          <li>use automated scraping or excessive requests that place an unreasonable load on the service;</li>
          <li>resell, sublicense, copy or reverse engineer the service except where permitted by law or with our written approval; or</li>
          <li>use the service to send spam or unsolicited commercial messages.</li>
        </ul>
      </LegalSection>

      <LegalSection id="third-party" title="6. Third-party services and integrations">
        <p>Foresite may let you connect or open third-party services such as email, accounting, document storage or communication tools. A connection is active only after the required provider authorisation and technical setup are complete. A catalogue listing or preview does not mean an integration is connected.</p>
        <p>Third-party services are governed by their own terms and privacy policies. You authorise us to exchange only the information needed for a connection you enable. We are not responsible for a third party’s service, availability, acts or omissions. You can stop using an integration by disconnecting it where that function is available and revoking access with the provider.</p>
      </LegalSection>

      <LegalSection id="intelligence" title="7. AI, reports and operational information">
        <p>Any AI-assisted output, health score, report, recommendation, forecast or workflow prompt is an aid only. It may be incomplete, inaccurate or based on the information supplied to it. You must verify important outputs against source records and use suitably qualified professional judgement.</p>
        <p>Foresite does not provide legal, engineering, building-certification, workplace-safety, tax, investment or financial advice through software outputs. Nothing in the service replaces your contractual, statutory, safety or professional obligations.</p>
      </LegalSection>

      <LegalSection id="fees" title="8. Fees, cancellation and refunds">
        <p>Fees, billing intervals, included users and any onboarding or advisory charges are shown on the pricing page, at purchase or in a separate written agreement. Software subscriptions and advisory services are separate unless expressly included in writing.</p>
        <p>You may cancel a paid subscription by contacting us. Cancellation stops the next renewal, and access continues until the end of the current paid period. Except where required by law or agreed in writing, fees for unused time are not refunded for change of mind.</p>
        <p>Nothing in these terms limits any refund, remedy or other right that cannot lawfully be excluded, including rights under the Australian Consumer Law.</p>
      </LegalSection>

      <LegalSection id="intellectual-property" title="9. Intellectual property">
        <p>We own or license the Foresite software, design, branding, documentation and other materials we provide. These terms give you a limited, non-exclusive, non-transferable right to use the service for your internal business purposes while your access remains valid.</p>
        <p>If you give us feedback, you allow us to use it without restriction or payment, provided we do not identify you or disclose your confidential information without permission.</p>
      </LegalSection>

      <LegalSection id="confidentiality" title="10. Confidentiality">
        <p>Each party must protect the other party’s non-public business, technical and project information using reasonable care and use it only for the relationship covered by these terms. This does not apply to information that is public without breach, already lawfully known, independently developed or lawfully received from another source.</p>
        <p>Information may be disclosed when required by law, provided the disclosing party gives notice where lawful and practical.</p>
      </LegalSection>

      <LegalSection id="availability" title="11. Availability and security">
        <p>We aim to provide a reliable and secure service, but no online service can be guaranteed to be uninterrupted, error-free or completely secure. Maintenance, provider outages, internet connectivity and events outside our reasonable control may affect access.</p>
        <p>You are responsible for your devices, internet access, browser security and internal access practices. We may suspend access where reasonably necessary for security, maintenance, legal compliance or to address misuse.</p>
      </LegalSection>

      <LegalSection id="consumer-law" title="12. Consumer law and liability">
        <p>Nothing in these terms excludes, restricts or modifies a guarantee, right or remedy that cannot lawfully be excluded, restricted or modified, including under the Australian Consumer Law.</p>
        <p>To the extent permitted by law, our liability for a breach of a non-excludable consumer guarantee relating to services is limited to supplying the services again or paying the reasonable cost of having them supplied again.</p>
        <p>To the extent permitted by law, neither party is liable for indirect or consequential loss, or loss of profits, revenue, goodwill, data or business opportunity. This does not limit liability for fraud, wilful misconduct, a breach of confidentiality, infringement of intellectual property, or any liability that cannot lawfully be limited.</p>
      </LegalSection>

      <LegalSection id="termination" title="13. Suspension, termination and data">
        <p>You may stop using Foresite at any time. We may suspend or terminate access for material breach, unlawful use, security risk, non-payment or where required by law. Where practical, we will give notice and an opportunity to resolve a remediable breach.</p>
        <p>After access ends, your right to use the service stops. We may retain and delete information in accordance with our <Link to="/privacy">Privacy Policy</Link>, applicable law and any separate agreement. You should request any required export before closing an account.</p>
      </LegalSection>

      <LegalSection id="changes" title="14. Changes to these terms">
        <p>We may update these terms as the service or legal requirements change. The latest version will be published on this page with its update date. Where a change materially affects existing users, we will provide any notice required by law. Continued use after the effective date constitutes acceptance to the extent permitted by law.</p>
      </LegalSection>

      <LegalSection id="governing-law" title="15. Governing law">
        <p>These terms are governed by the laws in force in Victoria, Australia. Each party submits to the non-exclusive jurisdiction of the courts of Victoria and courts entitled to hear appeals from them, subject to any mandatory rights or forums that apply under law.</p>
      </LegalSection>

      <LegalSection id="contact" title="16. Contact">
        <p>Questions about these terms can be sent to {LEGAL_OPERATOR} (ABN 33 114 184 026), operator of Foresite:</p>
        <ul>
          <li>Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
          <li>Phone: <a href={CONTACT_PHONE_LINK}>{CONTACT_PHONE}</a></li>
        </ul>
      </LegalSection>
    </LegalDocument>
  );
}
