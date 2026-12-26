/*
PROOF: designmap finds Chromium in the Playwright cache of each supported platform
Behavior: chromiumBinary chooses the newest chromium-* entry and resolves chrome-linux64/chrome
  on Linux, chrome-win64/chrome.exe with chrome-win/chrome.exe fallback on Windows, and
  Chromium.app/Contents/MacOS/Chromium under chrome-mac* on macOS; DESIGNMAP_CHROMIUM wins.
Fails when: Windows looks for the Linux binary, the chrome-win fallback is missed, or macOS
  uses the Linux layout.
Production path: plugins/designmap/src/excalidraw-render.mjs (chromiumBinary).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, win32 } from 'node:path'
import { chromiumBinary } from '../src/excalidraw-render.mjs'

test('Windows resolves chrome-win64/chrome.exe and falls back to chrome-win/chrome.exe', () => {
  const local = 'C:\\Users\\me\\AppData\\Local'
  const root = win32.join(local, 'ms-playwright')
  const newest = win32.join(root, 'chromium-1200', 'chrome-win64', 'chrome.exe')
  const older = win32.join(root, 'chromium-1190', 'chrome-win', 'chrome.exe')
  const entries = new Map([[root, ['chromium-1200', 'chromium-1190']]])
  const present = new Set([newest, older])
  const found = chromiumBinary({
    platform: 'win32',
    env: { LOCALAPPDATA: local },
    exists: (path) => path === root || present.has(path),
    readdir: (path) => entries.get(path) ?? [],
  })
  assert.equal(found, newest)
  const fallback = chromiumBinary({
    platform: 'win32',
    env: { LOCALAPPDATA: local },
    exists: (path) => path === root || path === older,
    readdir: (path) => entries.get(path) ?? [],
  })
  assert.equal(fallback, older)
})

test('macOS resolves Chromium.app under chrome-mac* and Linux keeps chrome-linux64/chrome', () => {
  const home = '/Users/me'
  const root = join(home, 'Library', 'Caches', 'ms-playwright')
  const mac = join(root, 'chromium-1200', 'chrome-mac-arm64', 'Chromium.app', 'Contents', 'MacOS', 'Chromium')
  const entries = new Map([[root, ['chromium-1200']], [join(root, 'chromium-1200'), ['chrome-mac-arm64']]])
  assert.equal(chromiumBinary({ platform: 'darwin', home, exists: (path) => path === root || path === mac, readdir: (path) => entries.get(path) ?? [] }), mac)
  const linuxRoot = join('/home/me', '.cache', 'ms-playwright')
  const linux = join(linuxRoot, 'chromium-1200', 'chrome-linux64', 'chrome')
  assert.equal(chromiumBinary({ platform: 'linux', home: '/home/me', exists: (path) => path === linuxRoot || path === linux, readdir: (path) => path.endsWith('chromium-1200') ? [] : ['chromium-1200'] }), linux)
})
