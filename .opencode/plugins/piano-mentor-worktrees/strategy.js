import { execFile } from "node:child_process"
import fs from "node:fs"
import net from "node:net"
import path from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

const MAIN_FRONTEND_PORT = 3000
const MAIN_BACKEND_PORT = 8000
const FRONTEND_PORT_BASE = 3000
const BACKEND_PORT_BASE = 8100
const MAX_PORT_INDEX = 99

async function git(args, { cwd, signal } = {}) {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    signal,
    encoding: "utf8",
    windowsHide: true,
  })
  return stdout
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function localPorts(text) {
  const ports = new Set()
  for (const match of text.matchAll(/localhost:(\d{4,5})\b/g)) ports.add(Number(match[1]))
  for (const match of text.matchAll(/127\.0\.0\.1:(\d{4,5})\b/g)) ports.add(Number(match[1]))
  return ports
}

function readAgentsPorts(sourceDirectory) {
  const file = path.join(sourceDirectory, "AGENTS.md")
  const frontend = new Set()
  const backend = new Set()
  if (!fs.existsSync(file)) return { frontend, backend }
  const text = fs.readFileSync(file, "utf8")
  const row = /^\|\s*([^|]+?)\s*\|\s*(\d{4,5})\s*\|\s*(\d{4,5})\s*\|/gm
  for (const match of text.matchAll(row)) {
    frontend.add(Number(match[2]))
    backend.add(Number(match[3]))
  }
  return { frontend, backend }
}

async function readWorktreePorts(sourceDirectory, signal) {
  const frontend = new Set()
  const backend = new Set()
  let output = ""
  try {
    output = await git(["worktree", "list", "--porcelain"], { cwd: sourceDirectory, signal })
  } catch {
    return { frontend, backend }
  }
  for (const line of output.split(/\r?\n/)) {
    if (!line.startsWith("worktree ")) continue
    const directory = line.slice("worktree ".length).trim()
    const envFile = path.join(directory, ".env")
    if (fs.existsSync(envFile)) {
      const text = fs.readFileSync(envFile, "utf8")
      const app = text.match(/^\s*APP_PUBLIC_URL\s*=.*?:(\d{4,5})\b/m)
      if (app) frontend.add(Number(app[1]))
      for (const port of localPorts(text)) {
        if (port >= FRONTEND_PORT_BASE + 1 && port < BACKEND_PORT_BASE) frontend.add(port)
      }
    }
    const localFile = path.join(directory, "frontend", ".env.local")
    if (fs.existsSync(localFile)) {
      const text = fs.readFileSync(localFile, "utf8")
      const api = text.match(/^\s*NEXT_PUBLIC_API_URL\s*=.*?:(\d{4,5})\b/m)
      if (api) backend.add(Number(api[1]))
      const ws = text.match(/^\s*NEXT_PUBLIC_WS_URL\s*=.*?:(\d{4,5})\b/m)
      if (ws) backend.add(Number(ws[1]))
    }
  }
  return { frontend, backend }
}

function portAnswers(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host })
    const finish = (busy) => {
      socket.destroy()
      resolve(busy)
    }
    socket.setTimeout(350, () => finish(false))
    socket.once("connect", () => finish(true))
    socket.once("error", () => finish(false))
  })
}

async function isPortFree(port) {
  if (await portAnswers(port, "127.0.0.1")) return false
  if (await portAnswers(port, "::1")) return false
  return true
}

export async function choosePortPair(sourceDirectory, signal) {
  const agents = readAgentsPorts(sourceDirectory)
  const trees = await readWorktreePorts(sourceDirectory, signal)
  const usedFrontend = new Set([...agents.frontend, ...trees.frontend, MAIN_FRONTEND_PORT])
  const usedBackend = new Set([...agents.backend, ...trees.backend, MAIN_BACKEND_PORT])

  for (let index = 1; index <= MAX_PORT_INDEX; index += 1) {
    const frontendPort = FRONTEND_PORT_BASE + index
    const backendPort = BACKEND_PORT_BASE + index
    if (usedFrontend.has(frontendPort) || usedBackend.has(backendPort)) continue
    if (!(await isPortFree(frontendPort))) continue
    if (!(await isPortFree(backendPort))) continue
    return { frontendPort, backendPort }
  }
  throw new Error("No hay ningún par de puertos libre para una vertical nueva (3001/8101…3099/8199)")
}

function replaceLocalPorts(text, frontendPort, backendPort) {
  return text
    .replace(/localhost:3000\b/g, `localhost:${frontendPort}`)
    .replace(/localhost:8000\b/g, `localhost:${backendPort}`)
    .replace(/127\.0\.0\.1:3000\b/g, `127.0.0.1:${frontendPort}`)
    .replace(/127\.0\.0\.1:8000\b/g, `127.0.0.1:${backendPort}`)
}

function setEnvValue(text, key, value) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  const lines = text.split(/\r?\n/)
  let found = false
  const next = lines.map((line) => {
    if (new RegExp(`^\\s*${escapeRegExp(key)}\\s*=`).test(line)) {
      found = true
      return `${key}=${value}`
    }
    return line
  })
  if (!found) {
    if (next.length && next[next.length - 1] === "") next.splice(next.length - 1, 0, `${key}=${value}`)
    else next.push(`${key}=${value}`)
  }
  return next.join(eol)
}

export function adaptRootEnv(text, frontendPort, backendPort) {
  let next = replaceLocalPorts(text, frontendPort, backendPort)
  next = setEnvValue(next, "APP_PUBLIC_URL", `http://localhost:${frontendPort}`)
  next = setEnvValue(next, "CORS_ORIGINS", `http://localhost:${frontendPort}`)
  return next
}

export function adaptFrontendEnv(text, frontendPort, backendPort) {
  let next = replaceLocalPorts(text, frontendPort, backendPort)
  next = setEnvValue(next, "NEXT_PUBLIC_API_URL", `http://localhost:${backendPort}`)
  next = setEnvValue(next, "NEXT_PUBLIC_WS_URL", `ws://localhost:${backendPort}`)
  return next
}

export function adaptLaunchJson(text, frontendPort, backendPort) {
  let next = replaceLocalPorts(text, frontendPort, backendPort)
  next = next.replace(/(["']--port["']\s*,\s*["'])(\d+)(["'])/g, (_, before, _port, after) => `${before}${backendPort}${after}`)
  next = next.replace(
    /(\["run"\s*,\s*"dev")(?:\s*,\s*"--"\s*,\s*"-p"\s*,\s*"\d+")?(\s*\])/g,
    (_, before, after) => `${before}, "--", "-p", "${frontendPort}"${after}`,
  )
  next = next.replace(/(["']url["']\s*:\s*["']http:\/\/localhost:)\d+(["'])/g, (_, before, after) => `${before}${frontendPort}${after}`)
  return next
}

function requireSetupSource(sourceDirectory) {
  const rootEnv = path.join(sourceDirectory, ".env")
  const frontendEnv = path.join(sourceDirectory, "frontend", ".env.local")
  const missing = []
  if (!fs.existsSync(rootEnv)) missing.push(".env")
  if (!fs.existsSync(frontendEnv)) missing.push("frontend/.env.local")
  if (missing.length) {
    throw new Error(`No se puede preparar la vertical: faltan ficheros de entorno en el árbol principal (${missing.join(", ")})`)
  }
}

export function setupWorkspace(sourceDirectory, targetDirectory, ports) {
  const rootEnvSource = fs.readFileSync(path.join(sourceDirectory, ".env"), "utf8")
  const rootEnvTarget = adaptRootEnv(rootEnvSource, ports.frontendPort, ports.backendPort)
  fs.writeFileSync(path.join(targetDirectory, ".env"), rootEnvTarget, "utf8")

  const frontendEnvSource = fs.readFileSync(path.join(sourceDirectory, "frontend", ".env.local"), "utf8")
  const frontendEnvTarget = adaptFrontendEnv(frontendEnvSource, ports.frontendPort, ports.backendPort)
  fs.mkdirSync(path.join(targetDirectory, "frontend"), { recursive: true })
  fs.writeFileSync(path.join(targetDirectory, "frontend", ".env.local"), frontendEnvTarget, "utf8")

  const sourceVscode = path.join(sourceDirectory, ".vscode")
  if (fs.existsSync(sourceVscode)) {
    const targetVscode = path.join(targetDirectory, ".vscode")
    fs.cpSync(sourceVscode, targetVscode, { recursive: true })
    const launchFile = path.join(targetVscode, "launch.json")
    if (fs.existsSync(launchFile)) {
      const launch = fs.readFileSync(launchFile, "utf8")
      fs.writeFileSync(launchFile, adaptLaunchJson(launch, ports.frontendPort, ports.backendPort), "utf8")
    }
  }
}

async function branchExists(sourceDirectory, branch, signal) {
  try {
    await git(["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], { cwd: sourceDirectory, signal })
    return true
  } catch {
    return false
  }
}

async function branchCheckedOut(sourceDirectory, branch, signal) {
  const output = await git(["worktree", "list", "--porcelain"], { cwd: sourceDirectory, signal })
  return output.split(/\r?\n/).some((line) => line.trim() === `branch refs/heads/${branch}`)
}

export function createPianoWorktreeStrategy() {
  return {
    id: "piano-mentor.verticals",
    async create(input, context) {
      const signal = context?.signal
      const source = path.resolve(input.sourceDirectory)
      const target = path.resolve(input.directory)
      requireSetupSource(source)

      const ports = await choosePortPair(source, signal)
      const requestedBranch = input.branch && input.branch.trim() ? input.branch.trim() : ""
      let branch = requestedBranch || `work/${path.basename(target)}`
      let exists = await branchExists(source, branch, signal)
      let startPoint = exists ? branch : "HEAD"
      // Si el ref pedido ya está ocupado por otro worktree, se usa como base
      // y se crea la rama de la vertical en vez de intentar adjuntarlo.
      if (requestedBranch && exists && (await branchCheckedOut(source, requestedBranch, signal))) {
        branch = `work/${path.basename(target)}`
        exists = await branchExists(source, branch, signal)
        startPoint = exists ? branch : requestedBranch
      }

      fs.mkdirSync(path.dirname(target), { recursive: true })
      const args = ["worktree", "add"]
      if (!exists) args.push("-b", branch)
      args.push(target, exists ? branch : startPoint)

      try {
        await git(args, { cwd: source, signal })
        setupWorkspace(source, target, ports)
      } catch (error) {
        try {
          await git(["worktree", "remove", "--force", target], { cwd: source })
        } catch {}
        if (!exists) {
          try {
            await git(["branch", "-D", branch], { cwd: source })
          } catch {}
        }
        throw error
      }

      return { directory: target }
    },
    async remove(input, context) {
      const directory = path.resolve(input.directory)
      if (!fs.existsSync(directory)) return
      let common = ""
      try {
        common = (await git(["rev-parse", "--git-common-dir"], { cwd: directory, signal: context?.signal })).trim()
      } catch {}
      const args = []
      if (common) args.push("--git-dir", path.resolve(directory, common))
      args.push("worktree", "remove")
      if (input.force) args.push("--force")
      args.push(directory)
      // cwd fuera del worktree: en Windows el cwd bloquea el directorio a borrar.
      await git(args, { cwd: path.dirname(directory), signal: context?.signal })
    },
    async list(sourceDirectory, context) {
      const root = path.resolve(sourceDirectory)
      const output = await git(["worktree", "list", "--porcelain"], { cwd: root, signal: context?.signal })
      const directories = []
      for (const line of output.split(/\r?\n/)) {
        if (line.startsWith("worktree ")) directories.push(path.resolve(line.slice("worktree ".length).trim()))
      }
      return directories.map((directory, index) => ({
        directory,
        type: index === 0 || directory.toLowerCase() === root.toLowerCase() ? "root" : "worktree",
      }))
    },
  }
}
