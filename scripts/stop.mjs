#!/usr/bin/env node
/** Encerra o servidor em background iniciado pelo launcher. */
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PID_FILE = join(ROOT, '.gestao-integrada.pid')

if (!existsSync(PID_FILE)) {
  console.log('Nenhum servidor em execução (arquivo PID não encontrado).')
  process.exit(0)
}

const pid = parseInt(readFileSync(PID_FILE, 'utf8'), 10)

try {
  process.kill(pid, 'SIGTERM')
  console.log(`Servidor encerrado (PID ${pid}).`)
} catch {
  console.log('Processo já não estava em execução.')
}

try {
  unlinkSync(PID_FILE)
} catch {
  /* ignore */
}
