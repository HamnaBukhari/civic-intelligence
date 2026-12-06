export default function Privacy() {
  return (
    <div className="overflow-y-auto">
      <div className="max-w-3xl mx-auto px-4 py-12 md:py-16 space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-privacy-title">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: July 2026</p>
        </div>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">1. Introduction</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              OVAI Consulting operates GadsdenOne AI
              platform. This Privacy Policy explains how we collect, use, disclose, and safeguard your information
              when you use our platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">2. Information We Collect</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We collect information you provide directly when creating an account, including your name, email address,
              and usage data. We also collect information about how you interact with our platform, including pages visited,
              features used, and search queries submitted to our AI research tools.
            </p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc ml-5">
              <li>Account information (name, email, password hash)</li>
              <li>Usage data and interaction logs</li>
              <li>AI query history, used solely to provide the research features you request</li>
              <li>Device and browser information</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">3. How We Use Your Information</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use the information we collect solely to provide, maintain, and improve the features of this
              platform; personalize your experience; communicate with you about updates and changes;
              and ensure the security of our platform. We do not use your information for advertising, and we do
              not sell it to third parties.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">4. Google User Data</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              GadsdenOne AI offers "Sign in with Google" and an administrator-only Google Calendar connection.
              When you sign in with Google, we access only your basic profile information (name, email address)
              to create and secure your account. When a county administrator connects a Google Calendar, we access
              that calendar on a read-only basis solely to display upcoming events in the private admin portal so
              the administrator can choose which public meetings to publish to the Civic Calendar. We do not access
              calendar data for any other user or any other purpose.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Google user data is used exclusively to provide and improve the user-facing features described above.
              We do not use Google user data for advertising; we do not sell or transfer it to third parties; and we
              do not allow humans to read it except with your explicit permission, where required for security
              purposes, or to comply with applicable law. Google user data — whether raw, aggregated, or derived —
              is never used to create, train, or improve any machine learning or artificial intelligence models,
              including foundational or generalized AI/ML models, and is never shared with first- or third-party
              AI tools for those purposes.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              GadsdenOne AI's use and transfer of information received from Google APIs adheres to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements. The use of raw or derived user data received from Workspace
              APIs will adhere to the Google User Data Policy, including the Limited Use requirements. You can revoke
              our access to your Google data at any time via your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Google Account permissions page
              </a>
              , and connected calendars can be disconnected from the admin portal, which deletes the stored access
              credentials.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">5. Data Security</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We implement military-grade security measures to protect your personal information. This includes
              encryption of data in transit and at rest, secure authentication mechanisms, and regular security audits.
              We follow industry best practices including zero-trust access principles.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">6. Third-Party Services</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use trusted third-party services for AI capabilities (OpenAI) to power features such as civic
              research queries. Only the question you submit and public civic information are sent to these
              services — never your Google user data. These services have their own privacy policies and data
              handling practices. We do not sell your personal information to third parties.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">7. Data Retention</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We retain your personal information for as long as your account is active or as needed to provide
              you services. You may request deletion of your account and associated data by contacting us at
              info@ovaiconsulting.com.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">8. Your Rights</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You have the right to access, correct, or delete your personal information. You may also opt out of
              certain data collection practices. To exercise these rights, please contact us at the email address below.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">9. Changes to This Policy</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. We will notify you of any changes by posting the
              new Privacy Policy on this page and updating the "Last updated" date.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">10. Contact Us</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you have questions about this Privacy Policy, please contact us at:{" "}
              <a href="mailto:info@ovaiconsulting.com" className="text-primary hover:underline">
                info@ovaiconsulting.com
              </a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
