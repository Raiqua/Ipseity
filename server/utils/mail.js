// Sends email through Brevo's web API (works on Render's free plan, unlike SMTP).
// Without BREVO_API_KEY (for example on your own computer) it prints the email in the terminal instead.
export async function sendMail({ to, subject, html, text }) {
  const key = process.env.BREVO_API_KEY;
  if (!key) {
    console.log(`\n[mail not configured] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Ipseity', email: process.env.MAIL_FROM },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });
  if (!res.ok) throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
}
