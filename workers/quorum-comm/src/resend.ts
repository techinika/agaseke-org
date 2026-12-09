interface ResendEmailParams {
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendViaResend(apiKey: string, params: ResendEmailParams): Promise<{ id: string }> {
  const payload: Record<string, unknown> = {
    from: params.from,
    to: [params.to],
    subject: params.subject,
    html: params.html,
    text: params.text || params.html.replace(/<[^>]*>/g, ''),
  };
  if (params.replyTo) {
    payload.reply_to = params.replyTo;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Resend API error: ${res.status} ${errBody.slice(0, 300)}`);
  }

  const data = (await res.json()) as { id: string };
  return { id: data.id };
}
