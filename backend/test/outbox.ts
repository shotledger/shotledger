// A stand-in for the `send_email` binding (Cloudflare Email Sending) that
// keeps what the Worker sends, so a test can open the verification link the
// way the account's owner would.
export interface SentEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Outbox {
  binding: SendEmail;
  sent: SentEmail[];
  /** The newest verification link sent to `email`, as a path below the origin. */
  linkFor(email: string): string | null;
}

function addressOf(value: string | EmailAddress | (string | EmailAddress)[] | undefined): string {
  if (value === undefined) return '';
  if (Array.isArray(value)) return value.map(addressOf).join(', ');
  return typeof value === 'string' ? value : value.email;
}

export function createOutbox(): Outbox {
  const sent: SentEmail[] = [];
  const binding = {
    send(message: EmailMessageBuilder) {
      sent.push({
        from: addressOf(message.from),
        to: addressOf(message.to),
        subject: message.subject,
        text: message.text ?? '',
        html: message.html ?? '',
      });
      return Promise.resolve({ messageId: `test-${sent.length}` });
    },
  } as unknown as SendEmail;
  return {
    binding,
    sent,
    linkFor(email) {
      const mail = [...sent].reverse().find((entry) => entry.to === email);
      const url = mail?.text.match(/https?:\/\/\S+/)?.[0];
      if (!url) return null;
      const parsed = new URL(url);
      return `${parsed.pathname}${parsed.search}`;
    },
  };
}
