/*
PROOF: notify skips Linux X display probing on Windows and keeps the PowerShell toast path
Behavior: detectDisplay returns null on win32 without reading /proc or /tmp/.X11-unix unless
  a display is configured explicitly; notify keeps powershell.exe for win32 daemon toasts.
Fails when: win32 scans Linux sockets or loses the PowerShell notification command.
Production path: plugins/notify/plugin-notify.mjs (detectDisplay), lib/notify-command.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectDisplay } from '../plugin-notify.mjs'
import { notificationCommand, platformFamily } from '../lib/notify-command.mjs'

test('win32 display detection does not probe X sockets and still accepts an explicit display', () => {
  const old = process.env.DISPLAY
  process.env.DISPLAY = ':99'
  try {
    assert.equal(detectDisplay({}, 'win32'), null)
    assert.equal(detectDisplay({ display: ':7' }, 'win32'), ':7')
  } finally {
    if (old === undefined) delete process.env.DISPLAY
    else process.env.DISPLAY = old
  }
})

test('win32 keeps the PowerShell toast command', () => {
  assert.equal(platformFamily('win32'), 'windows')
  const command = notificationCommand({ platform: 'win32', style: 'daemon', title: 'T', body: 'B' })
  assert.equal(command.command, 'powershell.exe')
  assert.deepEqual(command.args.slice(0, 2), ['-NoProfile', '-NonInteractive'])
})
