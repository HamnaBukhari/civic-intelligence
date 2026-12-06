interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendMail(options: MailOptions): Promise<void> {
  // TODO: Replace with real email transport once sender domain is approved.
  // To enable real email, configure an SMTP transport or API-based provider
  // (e.g., SendGrid, Mailgun, AWS SES) and update this function.
  if (process.env.NODE_ENV === "production") {
    console.log(`[MAILER] Email queued for ${options.to} (subject: ${options.subject}) — sending disabled until sender domain is approved`);
  } else {
    console.log(`[MAILER] Dev mode — email to ${options.to}:`);
    console.log(`  Subject: ${options.subject}`);
    console.log(`  Body: ${options.text}`);
  }
}
