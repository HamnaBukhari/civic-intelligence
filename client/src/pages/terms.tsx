export default function Terms() {
  return (
    <div className="overflow-y-auto">
      <div className="max-w-3xl mx-auto px-4 py-12 md:py-16 space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-terms-title">Terms of Service</h1>
          <p className="text-sm text-muted-foreground">Last updated: February 2026</p>
        </div>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">1. Acceptance of Terms</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By accessing or using the GadsdenOne AI platform ("Service"), operated by
              OVAI Consulting, you agree to be bound by these Terms of Service. If you do
              not agree to these terms, please do not use the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">2. Description of Service</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              GadsdenOne AI is a nonpartisan civic intelligence platform that provides
              AI-powered tools to help citizens understand county government operations. The platform includes
              research tools, meeting summaries, alert systems, and other civic engagement features.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">3. User Accounts</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              To access the Service, you must create an account with a valid email address and password. You are
              responsible for maintaining the confidentiality of your account credentials and for all activities
              that occur under your account. You must notify us immediately of any unauthorized use.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">4. Free Access</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              GadsdenOne AI is provided free of charge to all registered users.
              We reserve the right to introduce premium features or services in the future, but core civic
              tools will remain accessible at no cost.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">5. Acceptable Use</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You agree to use the Service only for lawful purposes and in accordance with these Terms. You shall not
              use the Service to distribute harmful content, attempt to gain unauthorized access to systems,
              or engage in any activity that could damage or impair the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">6. AI-Generated Content</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The Service uses artificial intelligence to generate research summaries, analyses, and other content.
              While we strive for accuracy, AI-generated content should not be considered legal, financial, or
              professional advice. Users should verify important information through official government sources.
              All AI content is nonpartisan and fact-based.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">7. Intellectual Property</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The Service and its original content, features, and functionality are owned by OVAI Consulting and
              are protected by copyright, trademark, and other intellectual property laws. You may use
              AI-generated outputs for your personal civic engagement purposes.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">8. Limitation of Liability</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              OVAI shall not be liable for any indirect, incidental, special, consequential, or punitive damages
              arising from your use of the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">9. Termination</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may terminate or suspend your account at any time for violation of these Terms. You may cancel
              your subscription and delete your account at any time. Upon termination, your right to use the
              Service will immediately cease.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">10. Changes to Terms</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We reserve the right to modify these Terms at any time. We will provide notice of significant changes
              through the Service or via email. Your continued use of the Service after changes constitutes
              acceptance of the modified Terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">11. Contact</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              For questions about these Terms, contact us at:{" "}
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
