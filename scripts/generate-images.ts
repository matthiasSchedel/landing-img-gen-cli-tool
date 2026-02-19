import * as fal from "@fal-ai/serverless-client"
import { createWriteStream, existsSync, mkdirSync, unlinkSync } from "node:fs"
import http from "node:http"
import https from "node:https"
import path from "node:path"
import process from "node:process"

import { config } from "../saas.config"
import type { SaasFeatureConfig } from "../src/lib/config"

const STYLE_SUFFIX =
  "4K, professional, high contrast, sharp edges, no gradients on UI elements, no people, no faces"

type ImageSize = "landscape_4_3" | "landscape_16_9"

interface CliOptions {
  force: boolean
  only: string | null
  dryRun: boolean
}

interface ImageTask {
  key: string
  filename: string
  imageSize: ImageSize
  prompt: string
}

function printUsage(): void {
  console.log("Usage: tsx scripts/generate-images.ts [--force] [--only <hero|og|feature-N>] [--dry-run]")
}

function parseArgs(argv: string[]): { options: CliOptions; error: string | null } {
  const options: CliOptions = {
    force: false,
    only: null,
    dryRun: false,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]

    if (arg === "--force") {
      options.force = true
      continue
    }

    if (arg === "--dry-run") {
      options.dryRun = true
      continue
    }

    if (arg === "--only") {
      const value = argv[index + 1]
      if (!value || value.startsWith("--")) {
        return { options, error: "Missing value for --only" }
      }
      options.only = value
      index += 1
      continue
    }

    return { options, error: `Unknown flag: ${arg}` }
  }

  return { options, error: null }
}

function buildHeroPrompt(): string {
  return [
    `Clean SaaS product dashboard screenshot, ${config.theme.mode} theme, minimal UI,`,
    `no text visible, professional mockup, primary accent color ${config.theme.primary}.`,
    `Context: ${config.meta.description}`,
  ].join(" ")
}

function buildOgPrompt(): string {
  return [
    `Abstract tech background, ${config.theme.mode} theme, gradient,`,
    `accent color ${config.theme.primary}, no text, suitable for social media banner`,
  ].join(" ")
}

function buildFeaturePrompt(feature: SaasFeatureConfig): string {
  return [
    `Clean SaaS UI screenshot, ${config.theme.mode} theme, minimal interface showing: ${feature.title}.`,
    `${feature.description}. Primary color ${config.theme.primary}. No text visible.`,
  ].join(" ")
}

function buildTasks(): ImageTask[] {
  const tasks: ImageTask[] = [
    {
      key: "hero",
      filename: "hero.png",
      imageSize: "landscape_4_3",
      prompt: buildHeroPrompt(),
    },
    {
      key: "og",
      filename: "og.png",
      imageSize: "landscape_16_9",
      prompt: buildOgPrompt(),
    },
  ]

  config.features.forEach((feature, featureIndex) => {
    const taskNumber = featureIndex + 1
    tasks.push({
      key: `feature-${taskNumber}`,
      filename: `feature-${taskNumber}.png`,
      imageSize: "landscape_4_3",
      prompt: buildFeaturePrompt(feature),
    })
  })

  return tasks
}

function matchesOnlyFilter(task: ImageTask, only: string | null): boolean {
  if (!only) {
    return true
  }

  if (only === task.key || only === task.filename) {
    return true
  }

  if (only === "feature" && task.key.startsWith("feature-")) {
    return true
  }

  return false
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return String(error)
}

function extractFirstImageUrl(result: unknown): string {
  if (typeof result !== "object" || result === null) {
    throw new Error("fal.ai returned an unexpected response shape")
  }

  const imagesValue = Reflect.get(result, "images")
  if (!Array.isArray(imagesValue) || imagesValue.length === 0) {
    throw new Error("fal.ai returned no images")
  }

  const firstImage = imagesValue[0]
  if (typeof firstImage !== "object" || firstImage === null) {
    throw new Error("fal.ai returned an invalid image response")
  }

  const urlValue = Reflect.get(firstImage, "url")
  if (typeof urlValue !== "string" || urlValue.length === 0) {
    throw new Error("fal.ai image URL is missing")
  }

  return urlValue
}

function downloadImage(url: string, destinationPath: string): Promise<void> {
  return downloadImageWithRedirects(url, destinationPath, 0)
}

function downloadImageWithRedirects(url: string, destinationPath: string, redirectCount: number): Promise<void> {
  if (redirectCount > 5) {
    return Promise.reject(new Error("Too many redirects while downloading image"))
  }

  return new Promise((resolve, reject) => {
    const requestHandler = url.startsWith("https:") ? https : http

    const request = requestHandler.get(url, (response) => {
      const statusCode = response.statusCode
      const locationHeader = response.headers.location

      const isRedirect =
        statusCode !== undefined &&
        [301, 302, 303, 307, 308].includes(statusCode) &&
        typeof locationHeader === "string"

      if (isRedirect) {
        response.resume()
        const redirectedUrl = new URL(locationHeader, url).toString()
        void (async () => {
          try {
            await downloadImageWithRedirects(redirectedUrl, destinationPath, redirectCount + 1)
            resolve()
          } catch (redirectError) {
            reject(redirectError)
          }
        })()
        return
      }

      if (statusCode !== 200) {
        response.resume()
        reject(new Error(`Failed to download image (HTTP ${String(statusCode)})`))
        return
      }

      const outputStream = createWriteStream(destinationPath)

      outputStream.on("error", (error) => {
        response.resume()
        if (existsSync(destinationPath)) {
          unlinkSync(destinationPath)
        }
        reject(error)
      })

      outputStream.on("finish", () => {
        outputStream.close()
        resolve()
      })

      response.on("error", (error) => {
        outputStream.destroy(error)
      })

      response.pipe(outputStream)
    })

    request.on("error", (error) => {
      reject(error)
    })
  })
}

async function runImageTask(task: ImageTask, outputPath: string): Promise<number> {
  const startedAt = Date.now()
  const prompt = `${task.prompt} ${STYLE_SUFFIX}`

  const result = await fal.run("fal-ai/flux/dev", {
    input: {
      prompt,
      image_size: task.imageSize,
      num_inference_steps: 28,
      num_images: 1,
    },
  })

  const imageUrl = extractFirstImageUrl(result)
  await downloadImage(imageUrl, outputPath)

  const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`  ✓ ${task.filename} saved (${elapsedSeconds}s)`)

  return 1
}

async function main(): Promise<number> {
  const { options, error } = parseArgs(process.argv.slice(2))
  if (error) {
    console.error(`Error: ${error}`)
    printUsage()
    return 1
  }

  const outputDir = path.resolve(process.cwd(), "public/images")
  mkdirSync(outputDir, { recursive: true })

  const tasks = buildTasks().filter((task) => matchesOnlyFilter(task, options.only))

  if (tasks.length === 0) {
    console.error("Error: --only filter did not match any image target")
    printUsage()
    return 1
  }

  const requiresApi = !options.dryRun
  if (requiresApi && !process.env.FAL_KEY) {
    console.error("Error: FAL_KEY env var is not set. Get yours at fal.ai")
    return 1
  }

  if (requiresApi) {
    fal.config({ credentials: process.env.FAL_KEY })
  }

  let generatedCount = 0
  let skippedCount = 0
  let failedCount = 0

  for (let index = 0; index < tasks.length; index += 1) {
    const task = tasks[index]
    const outputPath = path.join(outputDir, task.filename)

    if (!options.force && existsSync(outputPath)) {
      skippedCount += 1
      console.log(`[skip] ${task.filename} (already exists, use --force to regenerate)`)
      continue
    }

    if (options.dryRun) {
      console.log(`[${index + 1}/${tasks.length}] ${task.filename}`)
      console.log(task.prompt)
      console.log(`Style suffix: ${STYLE_SUFFIX}`)
      continue
    }

    console.log(`[${index + 1}/${tasks.length}] Generating ${task.filename}...`)

    try {
      generatedCount += await runImageTask(task, outputPath)
    } catch (taskError) {
      failedCount += 1
      console.error(`  x ${task.filename} failed: ${formatError(taskError)}`)
    }
  }

  console.log("─────────────────────────────────")
  console.log(`Generated: ${generatedCount}  Skipped: ${skippedCount}  Failed: ${failedCount}`)
  console.log(`Output: ${outputDir}/`)
  console.log("─────────────────────────────────")

  return failedCount > 0 ? 1 : 0
}

const exitCode = await main()
process.exit(exitCode)
