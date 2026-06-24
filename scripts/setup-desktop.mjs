#!/usr/bin/env node
/**
 * Cria atalho na área de trabalho (macOS, Windows, Linux).
 * Execução: npm run setup:desktop
 */
import { execSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const LAUNCH = join(ROOT, 'scripts', 'launch.mjs')
const NODE = process.execPath
const APP_NAME = 'Gestão Integrada'
const QUIET = process.argv.includes('--quiet')

function log(...args) {
  if (!QUIET) console.log(...args)
}

function getDesktopPath() {
  const home = homedir()
  if (process.platform === 'win32') {
    return join(process.env.USERPROFILE || home, 'Desktop')
  }
  if (process.platform === 'linux') {
    const xdg = process.env.XDG_DESKTOP_DIR
    if (xdg) return xdg
    return join(home, 'Desktop')
  }
  return join(home, 'Desktop')
}

function setupMac(desktop) {
  const wrapperSh = join(ROOT, 'scripts', 'desktop-launcher.sh')
  const pathExport = 'export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:$PATH"'

  writeFileSync(
    wrapperSh,
    `#!/bin/bash
${pathExport}
cd "${ROOT}"
exec "${NODE}" "${LAUNCH}"
`,
    { mode: 0o755 },
  )
  chmodSync(wrapperSh, 0o755)

  const appPath = join(desktop, `${APP_NAME}.app`)

  if (existsSync(appPath)) {
    execSync(`rm -rf "${appPath}"`)
  }

  const appleScript = `do shell script "\\"${wrapperSh}\\""`
  execSync(`osacompile -o "${appPath}" -e '${appleScript.replace(/'/g, "'\"'\"'")}'`)

  log(`✓ Atalho criado: ${appPath}`)
  log('  Clique no ícone para abrir o sistema (sem terminal visível).')
}

function setupWindows(desktop) {
  const vbsPath = join(desktop, `${APP_NAME}.vbs`)
  const vbs = `Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "${ROOT.replace(/\\/g, '\\\\')}"
WshShell.Run """${NODE.replace(/\\/g, '\\\\')}""" """${LAUNCH.replace(/\\/g, '\\\\')}""", 0, False
`
  writeFileSync(vbsPath, vbs, 'utf8')
  log(`✓ Atalho criado: ${vbsPath}`)
  log('  Clique duas vezes para abrir (janela oculta em background).')
}

function setupLinux(desktop) {
  const desktopFile = join(desktop, 'gestao-integrada.desktop')
  const icon = join(ROOT, 'public', 'favicon.svg')

  const content = `[Desktop Entry]
Version=1.0
Type=Application
Name=${APP_NAME}
Comment=Sistema integrado de gestão
Exec=${NODE} ${LAUNCH}
Path=${ROOT}
Icon=${icon}
Terminal=false
Categories=Office;
StartupNotify=true
`
  writeFileSync(desktopFile, content, { mode: 0o755 })
  chmodSync(desktopFile, 0o755)

  try {
    execSync(`chmod +x "${desktopFile}"`)
    execSync(`gio set "${desktopFile}" metadata::trusted true 2>/dev/null || true`, { stdio: 'ignore' })
  } catch {
    /* optional */
  }

  log(`✓ Atalho criado: ${desktopFile}`)
  log('  Se não abrir, clique direito → Permitir lançamento / Allow Launching.')
}

function main() {
  if (process.env.CI === 'true' || process.env.CI === '1') {
    return
  }

  const desktop = getDesktopPath()
  if (!existsSync(desktop)) {
    mkdirSync(desktop, { recursive: true })
  }

  log(`Projeto: ${ROOT}`)
  log(`Área de trabalho: ${desktop}`)
  log('')

  if (process.platform === 'darwin') {
    setupMac(desktop)
  } else if (process.platform === 'win32') {
    setupWindows(desktop)
  } else {
    setupLinux(desktop)
  }

  log('')
  log('Comandos úteis:')
  log('  npm run launch  — iniciar manualmente')
  log('  npm run stop    — encerrar servidor em background')
  log(`  Log: ${join(ROOT, '.gestao-integrada.log')}`)
}

main()
