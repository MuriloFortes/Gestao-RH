#!/usr/bin/env node
/**
 * Inicia o servidor Vite em background e abre o navegador.
 * Sem janela de terminal visível quando chamado pelo atalho da área de trabalho.
 */
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import http from 'node:http'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const PORT = 5173
const HOST = '127.0.0.1'
const URL = `http://${HOST}:${PORT}`
const PID_FILE = join(ROOT, '.gestao-integrada.pid')
const LOG_FILE = join(ROOT, '.gestao-integrada.log')

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`
  appendFileSync(LOG_FILE, line, 'utf8')
}

function showError(message) {
  log(message)
  if (process.platform === 'darwin') {
    const safe = message.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/'/g, "'\"'\"'")
    spawnSync('osascript', ['-e', `display dialog "${safe}" with title "Gestão Integrada" buttons {"OK"} default button "OK" with icon stop`], {
      stdio: 'ignore',
    })
  } else {
    console.error(message)
  }
}

function isProcessRunning(pid) {
  if (!pid || Number.isNaN(pid)) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function openBrowser(url) {
  const platform = process.platform
  if (platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref()
  } else if (platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', shell: true }).unref()
  } else {
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref()
  }
}

function waitForServer(maxAttempts = 60) {
  return new Promise((resolve) => {
    let attempts = 0
    const check = () => {
      const req = http.get(URL, (res) => {
        res.resume()
        resolve(res.statusCode < 400)
      })
      req.on('error', () => {
        attempts += 1
        if (attempts >= maxAttempts) resolve(false)
        else setTimeout(check, 500)
      })
      req.setTimeout(2000, () => {
        req.destroy()
        attempts += 1
        if (attempts >= maxAttempts) resolve(false)
        else setTimeout(check, 500)
      })
    }
    check()
  })
}

async function isServerUp() {
  return waitForServer(3)
}

function ensureDependencies() {
  if (existsSync(join(ROOT, 'node_modules', 'vite'))) return true

  log('Instalando dependências (npm install)...')
  const result = spawnSync('npm', ['install'], {
    cwd: ROOT,
    stdio: 'ignore',
    shell: true,
  })
  return result.status === 0
}

function startServer() {
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(viteBin)) {
    showError('Vite não encontrado. Execute npm install na pasta do projeto.')
    return null
  }

  appendFileSync(LOG_FILE, `\n--- Servidor iniciado ${new Date().toISOString()} ---\n`, 'utf8')

  // Node 20+ não aceita WriteStream em stdio; usar file descriptor.
  const logFd = openSync(LOG_FILE, 'a')

  let child
  try {
    child = spawn(process.execPath, [viteBin, '--host', HOST, '--port', String(PORT)], {
      cwd: ROOT,
      detached: true,
      stdio: ['ignore', logFd, logFd],
      env: { ...process.env, FORCE_COLOR: '0' },
    })
  } catch (err) {
    showError(`Falha ao iniciar servidor: ${err.message}`)
    return null
  }

  child.unref()
  writeFileSync(PID_FILE, String(child.pid))
  log(`Servidor em background (PID ${child.pid})`)
  return child.pid
}

async function main() {
  if (existsSync(PID_FILE)) {
    const pid = parseInt(readFileSync(PID_FILE, 'utf8'), 10)
    if (isProcessRunning(pid)) {
      const up = await isServerUp()
      if (up) {
        openBrowser(URL)
        return
      }
    }
    try {
      unlinkSync(PID_FILE)
    } catch {
      /* ignore */
    }
  }

  const up = await isServerUp()
  if (up) {
    openBrowser(URL)
    return
  }

  if (!ensureDependencies()) {
    showError('Falha ao instalar dependências. Execute npm install na pasta do projeto.')
    process.exit(1)
  }

  const pid = startServer()
  if (!pid) {
    process.exit(1)
  }

  const ready = await waitForServer()

  if (ready) {
    openBrowser(URL)
    log(`Navegador aberto em ${URL}`)
  } else {
    showError('Servidor não respondeu a tempo. Veja o arquivo .gestao-integrada.log na pasta do projeto.')
    process.exit(1)
  }
}

main().catch((err) => {
  showError(`Erro inesperado: ${err.message}`)
  process.exit(1)
})
