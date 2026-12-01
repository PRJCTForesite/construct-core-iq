import { createFileRoute } from "@tanstack/react-router";
import { LegalDocument, LegalSection } from "@/components/site/LegalDocument";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_LINK } from "@/content/beta-registration";
import { LEGAL_OPERATOR, LEGAL_OPERATOR_DESCRIPTION } from "@/content/legal";

const title = "Privacy Policy — Foresite";
const description = "How Foresite collects, uses, stores and discloses personal information across its website, beta program, construction software and portals.";

export const Route = createFileRoute("/privacy")({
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
    links: [{ rel: "canonical", href: "/privacy" }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalDocument
      eyebrow="Privacy and cookies"
      title="Privacy Policy"
      summary={`${LEGAL_OPERATOR_DESCRIPTION} respects your privacy. This policy explains what we collect through the Foresite website, beta program, software and portals, why we use it and the choices you have.`}
    >
      <LegalSection id="scope" title="1. Who we are and what this policy covers">
        <p>{LEGAL_OPERATOR} operates Foresite and is responsible for the personal information described in this policy. In this policy, “Foresite”, “we”, “us” and “our” refer to that operation.</p>
        <p>This policy covers visitors to our public website, people who apply for beta access or contact us, account holders, invited users and people whose information is entered into the service by an organisation. It does not replace a separate privacy agreement where one expressly applies.</p>
      </LegalSection>

      <LegalSection id="information" title="2. Information we collect">
        <p>The information we collect depends on how you interact with Foresite:</p>
        <ul>
          <li><strong>Contact and application details:</strong> your name, company, email address, phone number, state or territory, role, team size, project volume, current tools, business challenges and any comments you submit.</li>
          <li><strong>Account details:</strong> your name, email address, organisation, role, sign-in credentials and authentication session information.</li>
          <li><strong>Customer content:</strong> projects, tasks, documents, communications and other operational information that you or your organisation enter into Foresite.</li>
          <li><strong>Support and correspondence:</strong> information you provide by email, phone, onboarding or support requests.</li>
          <li><strong>Technical and usage information:</strong> pages visited, referring source, country, browser, operating system, device type, visit duration, page speed, errors and interactions, as described below.</li>
        </ul>
        <p>Please do not submit sensitive information, payment-card details or other people’s personal information unless it is necessary and you are authorised to provide it.</p>
      </LegalSection>

      <LegalSection id="collection" title="3. How we collect information">
        <p>We collect information directly from you when you complete a form, create or use an account, contact us or participate in onboarding. We also receive information from your organisation and from your use of the website and service.</p>
        <p>If you enable a third-party integration, we may receive information from that provider in accordance with your authorisation and the provider’s settings. A provider appearing in our app catalogue does not mean a connection is active or that we currently receive its data.</p>
      </LegalSection>

      <LegalSection id="analytics" title="4. Lovable visitor analytics">
        <p>Our website uses Lovable’s visitor analytics. It uses no cookies, stores nothing on the visitor’s device, does not keep IP addresses and does not identify visitors. Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">Lovable’s privacy policy</a> explains how it handles it.</p>
        <p>On this site, Lovable records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links they click. Detailed data is kept for 90 days and daily summaries are kept for a year.</p>
        <p>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and does not identify you.</p>
      </LegalSection>

      <LegalSection id="cookies" title="5. Cookies and browser storage">
        <p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
        <p>Foresite also uses browser local or session storage for sign-in sessions and security tokens, appearance and dashboard preferences, walkthrough progress and live-data settings. These are stored in your browser rather than as analytics cookies. Their lifetime depends on the feature, your sign-in choice, sign-out and your browser settings.</p>
        <p>We do not currently use advertising pixels or advertising cookies. You can clear browser storage and non-essential cookies through your browser settings, although doing so may sign you out or reset preferences.</p>
      </LegalSection>

      <LegalSection id="use" title="6. Why we use information">
        <p>We use information to:</p>
        <ul>
          <li>provide, operate, authenticate, maintain and secure Foresite;</li>
          <li>review beta applications, respond to enquiries and arrange demonstrations or onboarding;</li>
          <li>administer organisations, users, roles, projects and customer support;</li>
          <li>understand usage, diagnose errors and improve performance, accessibility and features;</li>
          <li>send service, administrative and requested communications;</li>
          <li>protect our users, systems and legal rights and comply with legal obligations; and</li>
          <li>send marketing where permitted, with an option to unsubscribe from marketing messages.</li>
        </ul>
      </LegalSection>

      <LegalSection id="disclosure" title="7. Who receives information">
        <p>We may disclose information to service providers that help us operate Foresite, but only for the relevant service or another lawful purpose. Current providers and tools include:</p>
        <ul>
          <li><strong>FormSubmit:</strong> receives the details submitted through our website form and forwards the enquiry to us.</li>
          <li><strong>Microsoft 365:</strong> receives and stores our business email correspondence, including enquiries forwarded by FormSubmit and replies you send us.</li>
          <li><strong>Lovable:</strong> provides website hosting, visitor analytics and error reporting as described in this policy.</li>
          <li><strong>Google Fonts:</strong> when a page loads, your browser requests font styles and files from Google. Google receives technical request information, which may include your IP address and browser details. <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google’s privacy policy</a> explains how it handles information.</li>
          <li><strong>Application and database hosting providers:</strong> process account, authentication, project and task information needed to operate the live service.</li>
        </ul>
        <p>We may also disclose information to professional advisers, regulators, courts or law enforcement where required or permitted by law, and to another party in connection with a business restructure or transfer, subject to appropriate confidentiality protections.</p>
      </LegalSection>

      <LegalSection id="overseas" title="8. Overseas processing">
        <p>Some service providers may store or process information outside Australia. Their locations and subprocessors can change. By using Foresite, you understand that overseas processing may occur. We take reasonable steps to work with providers that offer appropriate privacy and security commitments, while remaining responsible for our obligations under applicable law.</p>
      </LegalSection>

      <LegalSection id="retention" title="9. How long we keep information">
        <p>We keep personal information only for as long as reasonably needed for the purpose for which it was collected, including providing the service, managing enquiries, maintaining business records, resolving disputes, ensuring security and meeting legal obligations. Retention periods vary by record type and any agreement with your organisation.</p>
        <p>Lovable’s detailed analytics data is kept for 90 days and its daily summaries for a year. Other records are deleted, de-identified or securely archived when no longer required, unless law or a legitimate business need requires otherwise.</p>
      </LegalSection>

      <LegalSection id="security" title="10. Security">
        <p>We use reasonable technical and organisational measures designed to protect personal information against misuse, interference, loss and unauthorised access, modification or disclosure. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.</p>
        <p>You should use a strong, unique password, protect your devices and sign-in sessions, and tell us promptly about any suspected unauthorised access.</p>
      </LegalSection>

      <LegalSection id="rights" title="11. Access, correction and deletion">
        <p>You may ask to access or correct personal information we hold about you, or ask us to delete it. You may also ask questions about how we handle information or withdraw consent where our processing relies on consent.</p>
        <p>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with enough detail for us to identify the relevant records. We may need to verify your identity and authority. We will respond within a reasonable time and explain if a legal exception prevents us from fulfilling all or part of a request. If your information belongs to an organisation’s workspace, we may direct your request to that organisation.</p>
      </LegalSection>

      <LegalSection id="complaints" title="12. Privacy complaints">
        <p>Contact us first at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> so we can investigate and respond to your concern. If you are not satisfied, you may be able to complain to the Office of the Australian Information Commissioner. See the <a href="https://www.oaic.gov.au/privacy/privacy-complaints" target="_blank" rel="noreferrer">OAIC’s privacy complaint guidance</a>.</p>
      </LegalSection>

      <LegalSection id="children" title="13. Children">
        <p>Foresite is a business service and is not directed to children. We do not knowingly collect personal information from children through the service. Contact us if you believe a child has provided personal information without appropriate authority.</p>
      </LegalSection>

      <LegalSection id="updates" title="14. Changes and contact">
        <p>We may update this policy as our service, providers or legal obligations change. The current version and update date will always appear on this page. Material changes will be communicated where required by law.</p>
        <p>For privacy questions or requests, contact {LEGAL_OPERATOR}, operator of Foresite:</p>
        <ul>
          <li>Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
          <li>Phone: <a href={CONTACT_PHONE_LINK}>{CONTACT_PHONE}</a></li>
        </ul>
      </LegalSection>
    </LegalDocument>
  );
}
