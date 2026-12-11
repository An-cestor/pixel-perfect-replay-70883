import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Dot Connector — Telegram Internet Service" },
    { name: "description", content: "Dot Connector internet packages and voucher management are available through Telegram." },
    { property: "og:title", content: "Dot Connector — Telegram Internet Service" },
    { property: "og:description", content: "…Connecting you to more. Internet vouchers through Telegram." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Index,
});

function Index() {
  // Deliberately no website or dashboard: all interactions take place in Telegram.
  return null;
}
