import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

interface CliArgs {
  name: string
  dir: string
}

interface FrameworkDefaults {
  buyerPersona: string
  corePain: string
  channel: string
  phase: number
}

const frameworkDefaults: FrameworkDefaults = {
  buyerPersona: "TODO: describe your buyer",
  corePain: "TODO: describe the pain",
  channel: "TODO: where do they hang out",
  phase: 0,
}

function printUsage(): void {
  console.log('Usage: tsx scripts/new-project.ts --name "TagPilot" --dir "../ideas/tagpilot"')
}

function parseArgs(argv: string[]): { args: CliArgs | null; error: string | null } {
  let nameValue: string | null = null
  let dirValue: string | null = null

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]

    if (arg === "--name") {
      const value = argv[index + 1]
      if (!value || value.startsWith("--")) {
        return { args: null, error: "Missing value for --name" }
      }
      nameValue = value
      index += 1
      continue
    }

    if (arg === "--dir") {
      const value = argv[index + 1]
      if (!value || value.startsWith("--")) {
        return { args: null, error: "Missing value for --dir" }
      }
      dirValue = value
      index += 1
      continue
    }

    return { args: null, error: `Unknown flag: ${arg}` }
  }

  if (!nameValue || !dirValue) {
    return { args: null, error: "Both --name and --dir are required" }
  }

  return {
    args: {
      name: nameValue,
      dir: dirValue,
    },
    error: null,
  }
}

function isPathInside(parentPath: string, candidatePath: string): boolean {
  const relativePath = path.relative(parentPath, candidatePath)
  return relativePath !== "" && !relativePath.startsWith("..") && !path.isAbsolute(relativePath)
}

function buildSaasConfig(name: string): string {
  const escapedName = name.replaceAll("\\", "\\\\").replaceAll('"', '\\"')

  return `import { SaasConfig } from "./src/lib/config"

export const config: SaasConfig = {
  meta: {
    title: "${escapedName}",
    description: "Describe your product in one sentence.",
    url: "https://yourdomain.com",
    ogImage: "/images/og.png",
  },
  hero: {
    headline: "Your headline here",
    subheadline: "Your subheadline here",
    cta: "Join the waitlist",
    image: "/images/hero.png",
  },
  features: [
    {
      title: "Feature One",
      description: "What it does.",
      icon: "⚡",
    },
    {
      title: "Feature Two",
      description: "What it does.",
      icon: "🔒",
    },
    {
      title: "Feature Three",
      description: "What it does.",
      icon: "📊",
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
    resendAudienceId: process.env.RESEND_AUDIENCE_ID!,
    resendApiKey: process.env.RESEND_API_KEY!,
  },
  framework: {
    buyerPersona: "${frameworkDefaults.buyerPersona}",
    corePain: "${frameworkDefaults.corePain}",
    channel: "${frameworkDefaults.channel}",
    phase: ${frameworkDefaults.phase},
  },
}
`
}

function buildFrameworkFileContent(title: string, value: string): string {
  return `# ${title}

${value}
`
}

function writeFrameworkStubs(destinationFrameworkDir: string): void {
  mkdirSync(destinationFrameworkDir, { recursive: true })

  const files: Array<{ filename: string; title: string; value: string }> = [
    {
      filename: "01-buyer-persona.md",
      title: "Buyer Persona",
      value: frameworkDefaults.buyerPersona,
    },
    {
      filename: "02-core-pain.md",
      title: "Core Pain",
      value: frameworkDefaults.corePain,
    },
    {
      filename: "03-channel.md",
      title: "Primary Channel",
      value: frameworkDefaults.channel,
    },
    {
      filename: "04-phase.md",
      title: "Current Phase",
      value: String(frameworkDefaults.phase),
    },
  ]

  files.forEach((file) => {
    const outputPath = path.join(destinationFrameworkDir, file.filename)
    writeFileSync(outputPath, buildFrameworkFileContent(file.title, file.value), "utf8")
  })
}

function writeEnvFile(destinationDir: string): void {
  const envFilePath = path.join(destinationDir, ".env.local")
  const envFileContents = "RESEND_API_KEY=\nRESEND_AUDIENCE_ID=\nFAL_KEY=\n"
  writeFileSync(envFilePath, envFileContents, "utf8")
}

function copyTemplate(sourceDir: string, destinationDir: string): void {
  cpSync(sourceDir, destinationDir, {
    recursive: true,
    filter: (sourcePath) => {
      const relativePath = path.relative(sourceDir, sourcePath)
      if (relativePath === "") {
        return true
      }

      const normalizedPath = relativePath.split(path.sep).join("/")

      if (normalizedPath === ".git" || normalizedPath.startsWith(".git/")) {
        return false
      }

      if (normalizedPath === "node_modules" || normalizedPath.startsWith("node_modules/")) {
        return false
      }

      if (normalizedPath === ".next" || normalizedPath.startsWith(".next/")) {
        return false
      }

      if (normalizedPath === ".env.local") {
        return false
      }

      if (normalizedPath.startsWith("public/images/") && path.basename(normalizedPath) !== ".gitkeep") {
        return false
      }

      return true
    },
  })
}

function printCompletionMessage(name: string, originalDirArg: string): void {
  console.log(`✓ Scaffolded ${name} → ${originalDirArg}`)
  console.log("")
  console.log("Next steps:")
  console.log(`1. cd ${originalDirArg}`)
  console.log("2. npm install")
  console.log("3. Fill in .env.local with your API keys")
  console.log("4. Edit saas.config.ts with your product details")
  console.log("5. tsx scripts/generate-images.ts")
  console.log("6. npm run dev")
  console.log("7. npm run deploy")
}

function main(): number {
  const { args, error } = parseArgs(process.argv.slice(2))

  if (error || !args) {
    if (error) {
      console.error(`Error: ${error}`)
    }
    printUsage()
    return 1
  }

  const scriptFilePath = fileURLToPath(import.meta.url)
  const templateRootDir = path.resolve(path.dirname(scriptFilePath), "..")
  const destinationDir = path.resolve(process.cwd(), args.dir)

  if (isPathInside(templateRootDir, destinationDir)) {
    console.error("Error: --dir cannot point inside the current template directory")
    return 1
  }

  if (existsSync(destinationDir)) {
    const destinationEntries = readdirSync(destinationDir)
    if (destinationEntries.length > 0) {
      console.error(`Error: destination already exists and is not empty: ${destinationDir}`)
      return 1
    }
  }

  mkdirSync(path.dirname(destinationDir), { recursive: true })

  try {
    copyTemplate(templateRootDir, destinationDir)

    const saasConfigPath = path.join(destinationDir, "saas.config.ts")
    writeFileSync(saasConfigPath, buildSaasConfig(args.name), "utf8")

    writeFrameworkStubs(path.join(destinationDir, "framework"))
    writeEnvFile(destinationDir)

    printCompletionMessage(args.name, args.dir)
    return 0
  } catch (copyError) {
    const message = copyError instanceof Error ? copyError.message : String(copyError)
    console.error(`Error: ${message}`)
    return 1
  }
}

const exitCode = main()
process.exit(exitCode)
