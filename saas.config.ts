import { SaasConfig } from "./src/lib/config"

export const config: SaasConfig = {
  meta: {
    title: "Demo SaaS",
    description: "A short product positioning sentence.",
    url: "https://example.com",
    ogImage: "/images/og.png",
  },
  hero: {
    headline: "Ship faster",
    subheadline: "Build and validate product ideas with less friction.",
    cta: "Join the waitlist",
    image: "/images/hero.png",
  },
  features: [
    {
      title: "Analytics Dashboard",
      description: "Understand user behavior in real time.",
      icon: "📈",
    },
    {
      title: "Automated Alerts",
      description: "Catch critical changes immediately.",
      icon: "🚨",
    },
    {
      title: "Integrations",
      description: "Connect your stack in minutes.",
      icon: "🔌",
    },
  ],
  pricing: {
    headline: "Simple pricing",
    tiers: [
      {
        name: "Free",
        price: 0,
        features: ["Feature 1", "Feature 2"],
        cta: "Join waitlist",
      },
      {
        name: "Pro",
        price: 29,
        features: ["Everything in Free", "Feature 3", "Priority support"],
        cta: "Join waitlist",
        highlighted: true,
      },
    ],
  },
  theme: {
    primary: "#6C47FF",
    background: "#0D0D0D",
    font: "Inter",
    mode: "dark",
  },
  integrations: {
    resendAudienceId: process.env.RESEND_AUDIENCE_ID ?? "",
    resendApiKey: process.env.RESEND_API_KEY ?? "",
  },
  framework: {
    buyerPersona: "TODO: describe your buyer",
    corePain: "TODO: describe the pain",
    channel: "TODO: where do they hang out",
    phase: 0,
  },
}
