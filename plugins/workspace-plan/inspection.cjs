'use strict'

// Read-only local inspection. This recognizes exact safe command shapes for the
// workflow check; it is not a shell parser, a sandbox or an authorization grant.
const path = /^(?!-)[A-Za-z0-9._+@-]+(?:\/[A-Za-z0-9._+@-]+)*$/

function local(value) {
  return path.test(value) && !value.split('/').includes('..')
}

const exact = [
  /^pwd$/,
  /^(?:node|git|python3|npm|pnpm) (?:-v|--version)$/,
  /^git status(?: --(?:short|branch))*$/,
  /^git rev-parse(?: --short)? HEAD$/,
  /^git diff --(?:check|name-only)$/,
  /^git diff --stat$/,
  /^df -h$/,
]

const single = [
  [/^git diff --stat -- (.+)$/, local],
  [/^node --check (.+)$/, local],
  [/^sha256sum (.+)$/, local],
  [/^stat (.+)$/, local],
]

function inspection(command) {
  if (typeof command !== 'string') return false
  const text = command.trim()
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return false
  return text.split('&&').every(part => {
    const piece = part.trim()
    if (!piece) return false
    if (exact.some(r => r.test(piece))) return true
    return single.some(([r, ok]) => {
      const match = r.exec(piece)
      return !!match && ok(match[1])
    })
  })
}

module.exports = { inspection }
