'use strict'
// Create the first plan only on an explicit architect action. Nothing existing is replaced.
const fs = require('node:fs/promises')
const { constants } = require('node:fs')
const { isAbsolute, join } = require('node:path')

const { PLAN_LIMIT } = require('./storage.cjs')
const TITLE = 'План проекта'
const PLAN = JSON.stringify({ title: TITLE, requirements: [], scopes: [], context: [] }, null, 2) + '\n'

function fail(code, message) {
  throw Object.assign(new Error(message), { code })
}

async function entry(path) {
  try { return await fs.lstat(path) }
  catch (e) { if (e.code === 'ENOENT') return null; throw e }
}

function safeDirectory(info) {
  return info?.isDirectory() && !info.isSymbolicLink()
}

async function verifyDirectory(path, info) {
  if (!safeDirectory(info) || await fs.realpath(path) !== path) {
    fail('invalid_path', 'Каталог плана должен находиться в рабочей области без перенаправлений.')
  }
}

async function makeDirectory(path, info) {
  if (!info) {
    try { await fs.mkdir(path) }
    catch (e) { if (e.code !== 'EEXIST') throw e }
    info = await entry(path)
  }
  await verifyDirectory(path, info)
}

async function initialize(cwd, initial) {
  try {
    if (typeof cwd !== 'string' || !isAbsolute(cwd)) fail('invalid_root', 'Не задана рабочая область сессии.')
    const payload = initial ? JSON.stringify(initial, null, 2) + '\n' : PLAN
    if (Buffer.byteLength(payload) > PLAN_LIMIT) fail('too_large', 'План превысит 128 МиБ.')
    let root
    try { root = await fs.realpath(cwd) }
    catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') fail('invalid_root', 'Рабочая область сессии не найдена.'); throw e }

    const state = join(root, 'state')
    const workspace = join(state, 'workspace')
    const planPath = join(workspace, 'plan.json')
    const stateInfo = await entry(state)
    if (stateInfo) await verifyDirectory(state, stateInfo)
    const workspaceInfo = stateInfo ? await entry(workspace) : null
    if (workspaceInfo) await verifyDirectory(workspace, workspaceInfo)

    if (workspaceInfo) {
      const planInfo = await entry(planPath)
      if (planInfo) {
        if (!planInfo.isFile() || planInfo.isSymbolicLink() || planInfo.nlink !== 1) {
          fail('invalid_path', 'Файл плана должен быть обычным файлом проекта без ссылок.')
        }
        fail('plan_exists', 'План проекта уже есть. Он не изменён.')
      }
      if (await entry(join(workspace, 'events.json'))) {
        fail('journal_without_plan', 'В проекте есть журнал без плана. Новый план не создан.')
      }
    }

    await makeDirectory(state, stateInfo)
    await makeDirectory(workspace, workspaceInfo)

    let handle
    try {
      handle = await fs.open(planPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL |
        (constants.O_NOFOLLOW || 0), 0o600)
    } catch (e) {
      if (e.code === 'EEXIST') fail('plan_exists', 'План проекта уже есть. Он не изменён.')
      throw e
    }

    const bytes = Buffer.from(payload)
    let created
    try {
      created = await handle.stat()
      let offset = 0
      while (offset < bytes.length) {
        const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset, offset)
        if (!bytesWritten) fail('storage_error', 'Не удалось создать план. Проверьте права и повторите действие.')
        offset += bytesWritten
      }
      await handle.sync()
      await handle.close()
      handle = null
      if (process.platform !== 'win32') {
        const parent = await fs.open(workspace, 'r')
        try { await parent.sync() } finally { await parent.close() }
      }
      return { ok: true, title: TITLE }
    } catch (e) {
      if (handle) await handle.close().catch(() => {})
      try {
        const current = await entry(planPath)
        if (created && current?.isFile() && !current.isSymbolicLink() &&
            current.ino === created.ino && current.dev === created.dev) await fs.unlink(planPath)
      } catch {}
      throw e
    }
  } catch (e) {
    if (typeof e.code === 'string' && /^[a-z_]+$/.test(e.code)) return { ok: false, code: e.code, message: e.message }
    return { ok: false, code: 'storage_error', message: 'Не удалось создать план. Проверьте права и повторите действие.' }
  }
}

exports.initialize = initialize
