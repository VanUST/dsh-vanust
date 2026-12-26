import { cpSync, mkdtempSync, symlinkSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

/**
 * MEASURE A CASE AGAINST A BREAK (EX-4 / REQ-014). The product tree is copied to a disposable
 * directory, the mutation command is applied there, and the case's stored command is run in that
 * copy. The case CAUGHT the break when its command fails; a green run means it did not catch it.
 * The working tree is never touched.
 */
export function runMutation({ workspace, runCommand, mutation, timeoutMs = 120000 }) {
  const copy = mkdtempSync(join(tmpdir(), 'dsh-mutation-'))
  try {
    cpSync(workspace, copy, {
      recursive: true,
      filter: (source) => !/[\\/](node_modules|\.git|state)([\\/]|$)/.test(source),
    })
    const modules = join(workspace, 'node_modules')
    if (existsSync(modules) && !existsSync(join(copy, 'node_modules'))) symlinkSync(modules, join(copy, 'node_modules'), 'dir')
    const applied = spawnSync('sh', ['-c', mutation], { cwd: copy, encoding: 'utf8', timeout: timeoutMs })
    if (applied.status !== 0) {
      return { applied: false, mutationExit: applied.status, caught: null, exitCode: null, copy, output: String(applied.stderr ?? '') }
    }
    const run = spawnSync('sh', ['-c', runCommand], { cwd: copy, encoding: 'utf8', timeout: timeoutMs })
    return {
      applied: true,
      mutationExit: applied.status,
      exitCode: run.status === null ? 124 : run.status,
      caught: run.status !== 0,
      copy,
      output: String(run.stdout ?? '') + String(run.stderr ?? ''),
    }
  } finally {
    rmSync(copy, { recursive: true, force: true })
  }
}
