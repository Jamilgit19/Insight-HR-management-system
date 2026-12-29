import Stripe from "stripe";
import { bill, type Workspace } from "./model";
import { check, transaction, read, save } from "./storage";
function stripe() {
  check(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET,
    "Stripe is not configured. Use the free plan or contact the site operator.",
    503,
  );
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 0,
    timeout: 7000,
  });
}
export async function portal(w: Workspace, base: string) {
  check(w.customer);
  return (
    await stripe().billingPortal.sessions.create({
      customer: w.customer,
      return_url: base + "/app/billing",
    })
  ).url;
}
export async function checkout(
  w: Workspace,
  org: string,
  plan: "Growth" | "Scale",
  annual: boolean,
  base: string,
  email: string,
) {
  const metadata = { org, plan, annual: String(annual) };
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer_email: email,
    client_reference_id: org,
    metadata,
    subscription_data: { metadata },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: bill(w, plan, annual) * 100,
          recurring: { interval: annual ? "year" : "month" },
          product_data: {
            name:
              "Insight " +
              plan +
              " · " +
              w.people.filter((p) => !p.archived && !p.contractor).length +
              " employees",
          },
        },
      },
    ],
    success_url: base + "/app/billing?checkout=success",
    cancel_url: base + "/app/billing",
  });
  check(session.url);
  return session.url;
}
export async function receiveStripe(body: string, sig: string) {
  const api = stripe(),
    event = api.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  if (
    event.type === "invoice.paid" ||
    event.type === "customer.subscription.deleted"
  ) {
    const invoice = event.type === "invoice.paid" ? event.data.object : null;
    const subRef = invoice?.parent?.subscription_details?.subscription;
    const sub =
      event.type === "customer.subscription.deleted"
        ? event.data.object
        : subRef
          ? await api.subscriptions.retrieve(
              typeof subRef === "string" ? subRef : subRef.id,
            )
          : undefined;
    if (!sub?.metadata.org) return;
    const { org, plan, annual } = sub.metadata;
    if (plan !== "Growth" && plan !== "Scale") return;
    await transaction(async (q) => {
      const w = await read(q, org);
      if (w.demo) return;
      if (invoice && sub.status === "active") {
        if (w.invoices.some((i) => i.id === invoice.id)) return;
        w.customer =
          typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        w.subscription = sub.id;
        w.plan = plan;
        w.annual = annual === "true";
        w.trial = "";
        w.invoices.unshift({
          at: new Date(invoice.created * 1000).toISOString(),
          amount: invoice.amount_paid / 100,
          plan,
          id: invoice.id,
          url: invoice.hosted_invoice_url || undefined,
        });
      } else if (
        event.type === "customer.subscription.deleted" &&
        w.subscription === sub.id
      ) {
        w.plan = "Start";
        w.subscription = undefined;
        w.annual = false;
      }
      await save(q, org, w);
    });
  }
}
