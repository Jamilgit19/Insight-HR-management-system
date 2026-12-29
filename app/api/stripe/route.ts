import { receiveStripe } from "@/lib/billing";
export async function POST(req: Request) {
  try {
    await receiveStripe(
      await req.text(),
      req.headers.get("stripe-signature") || "",
    );
    return new Response("ok");
  } catch {
    return new Response("Webhook unavailable or invalid", { status: 400 });
  }
}
