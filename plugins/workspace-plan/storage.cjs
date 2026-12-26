'use strict'

// A reader sees either the previous complete snapshot or the next one. Only the
// small project journal is replaced; the owner's requirements are never rewritten.
const fs = require('node:fs/promises')
const { constants, lstatSync } = require('node:fs')
const { isAbsolute, join } = require('node:path')
const { randomUUID } = require('node:crypto')
const { setTimeout: delay } = require('node:timers/promises')
const LIMIT = 512 * 1024

function fail(code, message) {
  const e = new Error(message)
  e.code = code
  throw e
}

async function folder(cwd) {
  if (!isAbsolute(cwd)) fail('invalid_root', 'Не задана рабочая область сессии.')
  let dir = await fs.realpath(cwd)
  for (const component of ['state', 'workspace']) {
    dir = join(dir, component)
    const info = await fs.lstat(dir)
    if (!info.isDirectory() || info.isSymbolicLink() || await fs.realpath(dir) !== dir) {
      fail('invalid_path', 'Каталог плана должен находиться в рабочей области без перенаправлений.')
    }
  }
  return dir
}

async function load(path, optional = false) {
  let entry
  try { entry = await fs.lstat(path) }
  catch (e) { if (optional && e.code === 'ENOENT') return null; throw e }
  if (!entry.isFile() || entry.isSymbolicLink() || entry.nlink !== 1) fail('invalid_path', 'Ожидался обычный файл проекта без ссылок.')
  const h = await fs.open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0))
  try {
    const st = await h.stat()
    if (!st.isFile() || st.ino !== entry.ino || st.dev !== entry.dev) fail('storage_conflict', 'Файл заменён во время чтения.')
    if (st.size > LIMIT) fail('too_large', 'Файл проекта превышает 512 КиБ.')
    const bytes = Buffer.alloc(st.size + 1)
    let used = 0
    while (used < bytes.length) {
      const { bytesRead } = await h.read(bytes, used, bytes.length - used, used)
      if (!bytesRead) break
      used += bytesRead
    }
    if (used !== st.size) fail('storage_conflict', 'Размер файла изменился во время чтения.')
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)) }
    catch { fail('invalid_encoding', 'Файлы проекта должны быть в UTF-8.') }
  } finally { await h.close() }
}

async function entry(path) {
  try { return await fs.lstat(path) }
  catch (e) { if (e.code === 'ENOENT') return null; throw e }
}

// A zero-byte local guard, not a second store. SQLite holds an OS file lock
// while we replace the JSON. No heartbeat, stale timeout or PID guessing.
async function lock(dir, signal) {
  const path = join(dir, '.events.guard')
  const st = await entry(path)
  if ((st && (!st.isFile() || st.isSymbolicLink() || st.nlink !== 1 || st.size)) ||
      await entry(path + '-journal') || await entry(path + '-wal') || await entry(path + '-shm')) {
    fail('invalid_path', 'Небезопасный файл блокировки журнала.')
  }
  if (await entry(join(dir, '.events.lock'))) fail('busy', 'Есть блокировка прежней версии. Проверьте прежний процесс записи.')
  const { DatabaseSync } = require('node:sqlite')
  const guard = new DatabaseSync(path, { timeout: 0 })
  const until = performance.now() + 1800
  try {
    for (;;) {
      signal?.throwIfAborted()
      // Without MEMORY even an empty transaction can leave a -journal after SIGKILL.
      try { guard.exec('PRAGMA journal_mode=MEMORY; BEGIN EXCLUSIVE'); return guard }
      catch (e) {
        if (e.errcode !== 5) throw e // SQLITE_BUSY
        if (performance.now() >= until) fail('busy', 'Журнал занят. Повторите запись с тем же id.')
        await delay(15, undefined, { signal })
      }
    }
  } catch (e) { guard.close(); throw e }
}

async function save(dir, path, text, verify) {
  if (Buffer.byteLength(text) > LIMIT) fail('too_large', 'Журнал превысит 512 КиБ. Запись не добавлена.')
  const tmp = join(dir, '.events-' + randomUUID() + '.tmp')
  const h = await fs.open(tmp, 'wx', 0o600)
  let committed = false
  try {
    try { await h.writeFile(text); await h.sync() } finally { await h.close() }
    await verify()
    await fs.rename(tmp, path)
    committed = true
    if (process.platform !== 'win32') {
      const parent = await fs.open(dir, 'r')
      try { await parent.sync() } finally { await parent.close() }
    }
  } finally { if (!committed) await fs.unlink(tmp) }
}

async function transact(cwd, decide, { write = false, signal } = {}, merging = false) {
  signal?.throwIfAborted()
  const dir = await folder(cwd)
  const source = join(dir, 'plan.json'), journal = join(dir, 'events.json')
  const handle = write ? await lock(dir, signal) : null
  try {
    const raw = await load(source), prior = await load(journal, true)
    let plan, history
    try {
      plan = JSON.parse(raw)
      if (!merging) history = prior === null ? { version: 1, events: [] } : JSON.parse(prior)
    } catch { fail('invalid_json', 'Проверьте синтаксис плана и журнала. Запись не выполнялась.') }
    if (!Array.isArray(plan?.requirements) || (!merging && (history?.version !== 1 || !Array.isArray(history.events)))) {
      fail('invalid_history', 'Нет требований или неверный формат журнала проекта.')
    }
    signal?.throwIfAborted()
    const { result, append, replacement } = decide(merging ? { plan, prior } : { plan, events: history.events })
    if (append || (merging && replacement)) {
      if (!write) fail('read_only', 'Операция только для чтения.')
      if (merging) history = replacement
      else history.events.push(append)
      await save(dir, journal, JSON.stringify(history, null, 2) + '\n', async () => {
        if (await folder(cwd) !== dir || await load(source) !== raw || await load(journal, true) !== prior) {
          fail('storage_conflict', 'План или журнал изменился. Перечитайте состояние перед записью.')
        }
        signal?.throwIfAborted()
      })
    }
    return result
  } finally {
    handle?.close()
  }
}

async function checked(...args) {
  try { return await transact(...args) }
  catch (e) {
    if (e.code === 'ENOENT') fail('missing_plan', 'В проекте нет доступного state/workspace/plan.json.')
    if (e.name === 'AbortError' || args[2]?.signal?.aborted) fail('aborted', 'Запись прервана. Сверьте результат по id.')
    if (typeof e.code === 'string' && /^[a-z_]+$/.test(e.code)) throw e
    fail('storage_error', 'Журнал недоступен. Проверьте права и повторите запрос с тем же id.')
  }
}

// Cheap change detector for the final synchronous DSH guard. Never follow a
// redirected project directory. Actual reads still go through folder/load.
exports.stamp = function stamp(cwd) {
  const dir = join(cwd, 'state', 'workspace')
  const marks = []
  for (const path of [join(cwd, 'state'), dir, join(dir, 'plan.json'), join(dir, 'events.json')]) {
    const st = lstatSync(path, { bigint: true, throwIfNoEntry: false })
    const directory = marks.length < 2
    if (!st) return marks.length < 3 ? null : marks.join('/')
    // A project may use a file or symlink named state for its own purposes.
    // Do not follow it or claim that project; a lost active plan still fails closed.
    if (directory && !st.isDirectory()) return null
    if (!directory && (!st.isFile() || st.nlink !== 1n || st.size > BigInt(LIMIT))) {
      fail('invalid_path', 'Небезопасный путь к данным проекта.')
    }
    marks.push(directory ? [st.dev, st.ino] : [st.dev, st.ino, st.size, st.ctimeNs, st.mtimeNs])
  }
  return marks.join('/')
}

exports.transact = (cwd, decide, options) => checked(cwd, decide, options)
// Only the Git resolver may replace a conflicted file. It must compare the
// exact untouched conflict and validate both histories inside this transaction.
exports.reconcile = (cwd, decide, write) => checked(cwd, decide, { write }, true)
