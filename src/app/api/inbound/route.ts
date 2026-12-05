import { Resend } from "resend";
import { inboundConfigured, receiveEmail, type InboundEvent } from "@/lib/inbound-receive";

// Resend's webhook for received email (event "email.received"). Signed: anything that doesn't
// verify against RESEND_WEBHOOK_SECRET is refused. A thrown error answers 500 so Resend retries.
export async function POST(request: Request) {
  if (!inboundConfigured()) return new Response("Not configured", { status: 404 });
  const payload = await request.text();
  let event: { type: string; data: unknown };
  try {
    event = new Resend(process.env.RESEND_API_KEY).webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: process.env.RESEND_WEBHOOK_SECRET!,
    }) as { type: string; data: unknown };
  } catch {
    return new Response("Invalid signature", { status: 401 });
  }
  if (event.type !== "email.received") return Response.json({ ignored: event.type });
  const result = await receiveEmail(event.data as InboundEvent);
  console.log(`[inbound] ${result}`);
  return Response.json({ result });
}
