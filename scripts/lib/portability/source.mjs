// Part 1: source scans and platform checks.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { inspectInstallerSteps } from '../installer-steps.mjs'
import { CHECKS, KIT, SHELL_SCRIPTS, filesUnder, shippedPluginSourceFiles } from './common.mjs'

export function runSourceChecks(check) {
// ── source scans ───────────────────────────────────────────────────────────
for (const spec of CHECKS) {
  const offenders = []
  let examined = 0
  for (const target of spec.paths) {
    const files = filesUnder(target)
    if (files === null) {
      offenders.push(`${target}: does not exist`)
      continue
    }
    for (const file of files) {
      if (!/\.(mjs|js|sh)$/.test(file)) continue
      if (spec.allow.includes(file)) continue
      examined += 1
      let text
      try {
        text = readFileSync(join(KIT, file), 'utf8')
      } catch (error) {
        offenders.push(`${file}: unreadable (${String(error)})`)
        continue
      }
      if (spec.raw === true) {
        if (text.includes('\r')) offenders.push(`${file}: contains CR`)
        continue
      }
      const lines = text.split('\n')
      const seen = new Set()
      for (const [index, line] of lines.entries()) {
        if (!spec.pattern.test(line)) continue
        if (seen.has(index)) continue
        seen.add(index)
        offenders.push(`${file}:${index + 1}: ${line.trim().slice(0, 100)}`)
      }
    }
  }
  check(
    spec.id,
    offenders.length === 0,
    offenders.length === 0 ? `${examined} file(s) examined — ${spec.why}` : offenders.slice(0, 6).join(' | '),
  )
}

// ── line endings: ask git, do not guess from the working tree ─────────────
{
  const offenders = []
  for (const script of SHELL_SCRIPTS) {
    if (!existsSync(join(KIT, script))) {
      offenders.push(`${script}: does not exist`)
      continue
    }
    let attributes = ''
    try {
      attributes = execFileSync('git', ['check-attr', 'eol', '--', script], {
        cwd: KIT,
        encoding: 'utf8',
      })
    } catch (error) {
      offenders.push(`${script}: git check-attr failed (${String(error).slice(0, 80)})`)
      continue
    }
    // `git check-attr` prints `<path>: eol: <value>`, where `unspecified` means the
    // repository stores whatever the working tree had — the state that lets a
    // Windows checkout hand a CRLF shebang to a Linux machine.
    if (!attributes.includes(': eol: lf')) {
      offenders.push(`${script}: eol is not pinned to lf (${attributes.trim()})`)
    }
  }
  check(
    'shell-scripts-pinned-to-lf',
    offenders.length === 0,
    offenders.length === 0
      ? `${SHELL_SCRIPTS.length} script(s) pinned to LF in the repository`
      : offenders.join(' | '),
  )
}

// ── every shipped tool must be built with defineTool, across ALL plugins ───
// The rule is a property of the shipped SUITE, not of one file. The earlier form read
// a single plugin file alone, so a raw registration added to any OTHER shipped plugin
// still printed `[PASS] tools:use-defineTool`. The check now discovers
// every plugin source under `plugins/*/` (excluding `node_modules` and build/packed
// output) and reports the offending file and line.
{
  const files = shippedPluginSourceFiles()
  if (files === null) {
    check('tools:use-defineTool', false, 'plugins/ could not be listed, so no plugin source was examined')
  } else {
    const offenders = []
    let defineToolUses = 0
    for (const file of files) {
      let text
      try {
        text = readFileSync(join(KIT, file), 'utf8')
      } catch (error) {
        offenders.push(`${file}: unreadable (${String(error)})`)
        continue
      }
      defineToolUses += (text.match(/defineTool\(/g) ?? []).length
      // A raw schema is a `parameters:` whose value is a JSON-Schema root, i.e. a `{`
      // immediately followed by `type:`. `defineTool`'s parameters is an author DSL map
      // whose first key is a parameter name, so its declarations never match.
      const bareParameters = /parameters:\s*\{\s*type:/g
      let match
      while ((match = bareParameters.exec(text)) !== null) {
        const line = text.slice(0, match.index).split('\n').length
        offenders.push(`${file}:${line}: ${match[0].replace(/\s+/g, ' ').slice(0, 80)}`)
      }
    }
    check(
      'tools:use-defineTool',
      offenders.length === 0 && defineToolUses > 0,
      offenders.length > 0
        ? `a raw (hand-written) tool parameters schema was registered in: ${offenders.slice(0, 6).join(' | ')}`
        : defineToolUses === 0
          ? `no defineTool declaration exists among the ${files.length} shipped plugin source(s), so this check proves nothing`
          : `${files.length} shipped plugin source(s) examined — ${defineToolUses} defineTool declaration(s), no raw parameters schema`,
    )
  }
}

// ── shipped plugins must declare their entry the same way on both platforms ─

// ── the Windows installer's prefix decision must be case- and boundary-aware ──
{
  // The pattern scan above skips `.ps1` (its extension filter is `.mjs|.js|.sh`), so the
  // installer needs its own block. What it pins, measured under Windows PowerShell 5.1:
  // `'C:\…\npm'.StartsWith('c:\…')` is FALSE (the single-argument overload is a
  // culture-sensitive, case-SENSITIVE compare) and `'C:\Users\1by\.npm'.StartsWith('C:\Users\1')`
  // is TRUE (no directory boundary). Either one alone silently changes which npm prefix the
  // installer keeps, so the check requires an explicit comparison mode and an explicit
  // separator rather than trusting a future edit to remember why.
  let installer = null
  let installerError = null
  try {
    installer = readFileSync(join(KIT, 'install.ps1'), 'utf8')
  } catch (error) {
    installerError = String(error)
  }
  if (installer === null) {
    check('install-ps1:prefix-compare', false, `install.ps1 must exist and be readable: ${installerError}`)
  } else {
    // Comment lines are excluded on purpose: the installer DOCUMENTS the two defective
    // forms by quoting them, and a rule that flagged the explanation would push the
    // explanation out of the file — the same trade the url-pathname rule makes.
    const codeLines = installer
      .split('\n')
      .map((line, index) => ({ line, number: index + 1 }))
      .filter((entry) => !/^\s*#/.test(entry.line))
    const bareStartsWith = codeLines.filter((entry) => /\.StartsWith\(\s*[^,()]+\)/.test(entry.line))
    const caseAware = installer.includes('[System.StringComparison]::OrdinalIgnoreCase')
    const boundaryAware = /\$userProfile\s*\+\s*['"]\\['"]/.test(installer)
    const pass = bareStartsWith.length === 0 && caseAware && boundaryAware
    check(
      'install-ps1:prefix-compare',
      pass,
      pass
        ? 'the npm prefix is compared with an explicit case-insensitive mode and a directory boundary'
        : `install.ps1 decides "is this prefix user-local" with a comparison that can change meaning: bareStartsWith=${bareStartsWith
            .map((entry) => `line ${entry.number}`)
            .join(',') || 'none'} (a one-argument StartsWith is case-sensitive and boundary-less) caseAware=${caseAware} boundaryAware=${boundaryAware}`,
    )
  }
}

// ── shipped PowerShell must be ASCII, because 5.1 decodes it with the ANSI codepage ──
{
  // Measured, not assumed. A `.ps1` with no byte-order mark is decoded by Windows
  // PowerShell 5.1 with the system ANSI codepage, so the UTF-8 bytes of an em dash
  // (E2 80 94) become three ANSI characters whose third byte, 0x94, is a SMART DOUBLE
  // QUOTE — which PowerShell's tokenizer accepts as a string terminator. The committed
  // install.ps1 had one inside a double-quoted Write-Error, and `powershell -File
  // install.ps1` failed with `TerminatorExpectedAtEndOfString` / `MissingEndCurlyBrace`
  // before executing a single line; the identical bytes with a UTF-8 BOM parsed with 0
  // errors. An ASCII-only file cannot have that failure mode on any codepage, so the rule
  // is "ASCII" rather than "add a BOM": a BOM changes what the repository stores and what
  // every `readFileSync(..., 'utf8')` sees at offset 0.
  const offenders = []
  let scripts = []
  try {
    scripts = readdirSync(KIT)
      .filter((name) => name.endsWith('.ps1'))
      .sort()
  } catch (error) {
    offenders.push(`the kit root could not be listed (${String(error)})`)
  }
  for (const name of scripts) {
    let text = null
    try {
      text = readFileSync(join(KIT, name), 'utf8')
    } catch (error) {
      offenders.push(`${name}: unreadable (${String(error)})`)
      continue
    }
    for (const [index, line] of text.split('\n').entries()) {
      const found = line.match(/[^\x00-\x7F]/u)
      if (found === null) continue
      offenders.push(`${name}:${index + 1}: ${JSON.stringify(found[0])} (U+${found[0].codePointAt(0).toString(16).toUpperCase()})`)
    }
  }
  check(
    'ps1:ascii-only',
    offenders.length === 0 && scripts.length > 0,
    offenders.length === 0
      ? scripts.length === 0
        ? 'no .ps1 at the kit root was examined, so this check proves nothing'
        : `${scripts.length} installer script(s) are ASCII-only, so no codepage can change what PowerShell 5.1 reads`
      : `${offenders.slice(0, 6).join(' | ')} — a non-ASCII character in a BOM-less .ps1 is decoded with the system ANSI codepage; keep the file ASCII`,
  )
}

// ── every MANDATORY step of install.ps1 is followed by an exit-code guard ──
{
  // `$ErrorActionPreference = 'Stop'` does not make a native program's non-zero exit code an
  // error (about_Preference_Variables, 5.1: the preference "determines how PowerShell responds
  // to a non-terminating error", and native commands only write to streams), so `npm install`
  // or `corepack add` could fail while the installer walked on to `== done ==` with exit 0.
  // The rule is executed by the same module the red proof uses, on the pre-fix text from git.
  let installer = null
  let installerError = null
  try {
    installer = readFileSync(join(KIT, 'install.ps1'), 'utf8')
  } catch (error) {
    installerError = String(error)
  }
  if (installer === null) {
    check('install-ps1:mandatory-step-exit', false, `install.ps1 must exist and be readable: ${installerError}`)
  } else {
    const inspected = inspectInstallerSteps(installer)
    check(
      'install-ps1:mandatory-step-exit',
      inspected.ok,
      inspected.ok
        ? `${inspected.mandatory.length} mandatory step(s) guarded: ${inspected.mandatory.map((entry) => `${entry.step} (line ${entry.line} -> ${entry.guardLine})`).join(', ')}`
        : inspected.findings.map((finding) => finding.message).join(' | '),
    )
  }
}

// ── the platform file-URL API round-trips on BOTH platforms, and that is EXECUTED ──
{
  // The POSIX half of the dynamic-import URL idiom used to be reasoned, never run: this
  // machine is Windows-only. `pathToFileURL`/`fileURLToPath` accept a `windows` option, so
  // the POSIX shape IS executed here — a POSIX path in, the same POSIX path out — which is
  // what turns "it should work on Linux" into a measurement. For contrast, the hand-built
  // form this replaced produces the pathname `//home/kit/...` (three literal slashes plus
  // the path's own leading separator), which Linux tolerates rather than intends; the check
  // fails if the API form ever stops round-tripping exactly.
  const samples = [
    { label: 'posix', path: '/home/kit/plugins/notify/x.mjs', windows: false },
    { label: 'windows', path: 'C:\\dsh-kit\\plugins\\notify\\x.mjs', windows: true },
  ]
  const offenders = []
  for (const sample of samples) {
    let url = null
    let back = null
    try {
      url = pathToFileURL(sample.path, { windows: sample.windows })
      back = fileURLToPath(url, { windows: sample.windows })
    } catch (error) {
      offenders.push(`${sample.label}: ${String(error)}`)
      continue
    }
    // The round trip alone is the strong assertion, and it is the one that falsifies the
    // form this replaced: `file:////home/kit/x.mjs` comes back as `//home/kit/x.mjs`, not
    // as the path that went in. The href assertion pins the three-slash shape directly.
    if (back !== sample.path) offenders.push(`${sample.label}: round trip gave ${JSON.stringify(back)}`)
    if (!url.href.startsWith('file:///') || url.href.startsWith('file:////')) {
      offenders.push(`${sample.label}: href ${JSON.stringify(url.href)} is not the three-slash form`)
    }
  }
  check(
    'file-url:platform-api-round-trips',
    offenders.length === 0,
    offenders.length === 0
      ? 'pathToFileURL/fileURLToPath round-trip the Windows AND POSIX shapes (the POSIX one run here through the windows:false option), so no hand-built URL is needed'
      : offenders.join(' | '),
  )
}

}
