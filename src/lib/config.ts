export interface SaasMetaConfig {
  title: string
  description: string
  url: string
  ogImage: string
}

export interface SaasHeroConfig {
  headline: string
  subheadline: string
  cta: string
  image: string
}

export interface SaasFeatureConfig {
  title: string
  description: string
  icon: string
}

export interface SaasPricingTier {
  name: string
  price: number
  features: string[]
  cta: string
  highlighted?: boolean
}

export interface SaasPricingConfig {
  headline: string
  tiers: SaasPricingTier[]
}

export interface SaasThemeConfig {
  primary: string
  background: string
  font: string
  mode: "light" | "dark"
}

export interface SaasIntegrationsConfig {
  resendAudienceId: string
  resendApiKey: string
}

export interface SaasFrameworkConfig {
  buyerPersona: string
  corePain: string
  channel: string
  phase: number
}

export interface SaasConfig {
  meta: SaasMetaConfig
  hero: SaasHeroConfig
  features: SaasFeatureConfig[]
  pricing: SaasPricingConfig
  theme: SaasThemeConfig
  integrations: SaasIntegrationsConfig
  framework: SaasFrameworkConfig
}
