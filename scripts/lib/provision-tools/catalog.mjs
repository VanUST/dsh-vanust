/**
 * PURPOSE
 *   The tool catalog: ids, labels, detect probes, installers and manual commands.
 * INPUTS
 *   Provider functions and constants from the provisioning modules.
 * OUTPUTS
 *   TOOLS, the list main() filters and runs.
 * KEYWORDS
 *   provisioning, tool catalog, rtk, mermaid, d2, depcruise, semgrep, oasdiff
 */
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DSH_HOME, IMPECCABLE_ENGINE_BIN, IMPECCABLE_ENGINE_SHA, LOCAL_BIN, PINS, download, fetchJson, npmPackageVersion, packageVersion, releaseOS, resolveToolBin, run, sha256, which } from './core.mjs'
import { installArchiveBinary, installRawBinary } from './archive.mjs'
import { d2AssetName, d2PlatformTokens, installHooksBridge, installNpmPrefix, installWithNpm, npmManifestDrift, probeHooksBridge } from './npm-kit.mjs'
import { CHROME_KNOWN, ensureImpeccableEngine, ensureImpeccableSkill, ensurePuppeteerShell, installUvTool, writePuppeteerConfig } from './ensure.mjs'

export const TOOLS = [
  {
    id: 'rtk',
    label: 'RTK — command-aware output compression',
    required: false,
    names: ['rtk'],
    install: async () => {
      const edition = process.env.RTK_EDITION === '' ? 'oss' : (process.env.RTK_EDITION ?? 'oss')
      if (process.platform === 'win32') {
        // The release publishes a Windows zip per edition (rtk-oss-x86_64-pc-windows-msvc.zip
        // for v1.1.0), so Windows installs the same Apache-2.0 edition the POSIX
        // installer would, without a shell.
        const meta = await fetchJson('https://api.github.com/repos/rtk-ai/rtk/releases/latest')
        const tag = typeof meta?.tag_name === 'string' ? meta.tag_name : ''
        if (tag === '') return false
        const prefix = edition === 'oss' ? 'rtk-oss' : 'rtk'
        const url = `https://github.com/rtk-ai/rtk/releases/download/${tag}/${prefix}-x86_64-pc-windows-msvc.zip`
        return (await installArchiveBinary({ url, binary: 'rtk.exe', target: 'rtk.exe', kind: 'zip' })) !== null
      }
      const script = join(tmpdir(), `rtk-install-${process.pid}.sh`)
      await download('https://raw.githubusercontent.com/rtk-ai/rtk/master/install.sh', script)
      return run(['sh', script], { RTK_EDITION: edition, RTK_INSTALL_DIR: LOCAL_BIN })
    },
    manual: 'RTK_EDITION=oss sh <(curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/master/install.sh)',
    manualWindows: 'download rtk-oss-x86_64-pc-windows-msvc.zip from https://github.com/rtk-ai/rtk/releases and put rtk.exe on PATH',
  },
  {
    id: 'code-skeleton-mcp',
    label: 'code-skeleton-mcp — code outline behind the `outline` tool',
    required: false,
    pin: PINS.codeSkeleton,
    versionPin: PINS.codeSkeleton,
    names: ['code-skeleton-mcp'],
    // The CLI has no `--version`: its dispatcher routes only the documented subcommands and
    // starts the stdio MCP server for anything else, so a version probe would either hang or
    // report nothing. The package the shim resolves to is the truthful version.
    detect: () => {
      const bin = resolveToolBin({ names: ['code-skeleton-mcp'] })
      return { bin, version: bin === null ? null : npmPackageVersion(bin, 'code-skeleton-mcp') }
    },
    install: async () => installWithNpm(`code-skeleton-mcp@${PINS.codeSkeleton}`) && which('code-skeleton-mcp') !== null,
    manual: `npm install -g code-skeleton-mcp@${PINS.codeSkeleton}`,
    manualWindows: `npm install -g code-skeleton-mcp@${PINS.codeSkeleton}`,
  },
  {
    id: 'impeccable',
    label: 'impeccable — UI design checker (launcher + engine + DSH skill)',
    required: false,
    pin: PINS.impeccable,
    versionPin: PINS.impeccable,
    names: ['impeccable'],
    // The launcher's own `--version` prints the ENGINE version (`0.1.25+engine`), not the npm
    // package the kit pins, so the truthful launcher version comes from its manifest and the
    // engine is reported separately by the digest check.
    detect: () => {
      const bin = resolveToolBin({ names: ['impeccable'] })
      const engine = existsSync(IMPECCABLE_ENGINE_BIN) && sha256(IMPECCABLE_ENGINE_BIN) === IMPECCABLE_ENGINE_SHA
      const skill = existsSync(join(DSH_HOME, 'skills', 'impeccable', 'SKILL.md'))
      // PRESENT means all three parts: launcher, digest-checked engine, DSH skill. A launcher
      // alone would run `impeccable install` and hit the blocked bundle domain; a skill without
      // an engine answers "engine missing" on every call.
      const complete = engine && skill
      return { bin, version: bin === null || !complete ? null : npmPackageVersion(bin, 'impeccable'), drifted: !complete, note: `${engine ? 'engine ok' : 'engine missing'}, ${skill ? 'skill ok' : 'skill missing'}` }
    },
    install: async () => {
      const launcher = installWithNpm(`impeccable@${PINS.impeccable}`)
      const engine = ensureImpeccableEngine()
      const skill = await ensureImpeccableSkill()
      return launcher && engine && skill
    },
    manual: `npm install -g impeccable@${PINS.impeccable} && npm i --prefix /tmp/imp @impeccable/cli-linux-x64@${PINS.impeccableEngine} && mkdir -p ~/.impeccable/bin && cp /tmp/imp/node_modules/@impeccable/cli-linux-x64/bin/impeccable ~/.impeccable/bin/ && chmod +x ~/.impeccable/bin/impeccable`,
    manualWindows: 'impeccable install --providers=dsh (needs https://impeccable.style) then place the skill in %USERPROFILE%/.npm/dsh/skills/impeccable',
  },
  {
    id: 'marp',
    label: 'Marp CLI — deck export to PDF/PPTX',
    required: false,
    names: ['marp'],
    install: async () => installWithNpm('@marp-team/marp-cli'),
    manual: 'npm install -g @marp-team/marp-cli',
  },
  {
    id: 'mermaid',
    label: 'Mermaid CLI — render .mmd source',
    required: false,
    names: ['mmdc'],
    install: async () => {
      // The package installs without its bundled browser; the pinned chrome-headless-shell
      // is then installed deliberately, so a render never touches the user's desktop browser.
      const ok = installWithNpm('@mermaid-js/mermaid-cli', { PUPPETEER_SKIP_DOWNLOAD: '1' })
      if (!ok) return false
      const shell = ensurePuppeteerShell()
      writePuppeteerConfig()
      return shell
    },
    manual: 'PUPPETEER_SKIP_DOWNLOAD=1 npm install -g @mermaid-js/mermaid-cli',
    manualWindows: '$env:PUPPETEER_SKIP_DOWNLOAD="1"; npm install -g @mermaid-js/mermaid-cli',
  },
  {
    id: 'd2',
    label: 'D2 — text-to-diagram renderer',
    required: false,
    names: ['d2'],
    install: async () => {
      const meta = await fetchJson('https://api.github.com/repos/d2lang/d2/releases/latest')
      const tag = typeof meta?.tag_name === 'string' ? meta.tag_name : ''
      if (tag === '') return false
      // The release asset is platform- AND architecture-specific, and the tokens are
      // the project's own: `macos` (not `darwin`), `windows`, `amd64`/`arm64`, all
      // shipped as .tar.gz. Measured against v0.9.0 before this line was written.
      const { os, arch } = d2PlatformTokens()
      const url = `https://github.com/d2lang/d2/releases/download/${tag}/${d2AssetName(tag, os, arch)}`
      const binary = process.platform === 'win32' ? 'd2.exe' : 'd2'
      return (await installArchiveBinary({ url, binary, target: binary })) !== null
    },
    manual: 'download d2-linux-amd64.tar.gz from https://github.com/d2lang/d2/releases and put `d2` on PATH',
    manualWindows: 'download d2-windows-amd64.tar.gz from https://github.com/d2lang/d2/releases and put d2.exe on PATH',
  },
  // ── the role toolchain (pinned 2026-11-10) ─────────────────────────────────
  // These are the CLIs the six agent presets may run. Each entry carries the exact
  // release it installs: an available-but-newer binary is reported, never swapped
  // in, because a role's documented command has to behave the same on every
  // machine. The maintenance evidence (release date, licence, last commit) lives
  // in .dsh/research/role-toolchain-install.md; the digest pins live here.
  {
    id: 'depcruise',
    label: 'dependency-cruiser — architecture rules and dependency graph',
    required: false,
    pin: PINS.depcruise,
    versionPin: PINS.depcruise,
    names: ['depcruise', 'dependency-cruiser'],
    install: async () => installWithNpm(`dependency-cruiser@${PINS.depcruise}`),
    manual: `npm install -g dependency-cruiser@${PINS.depcruise}`,
  },
  {
    id: 'semgrep',
    preferLocal: true,
    label: 'semgrep — pattern-based static analysis',
    required: false,
    pin: PINS.semgrep,
    versionPin: PINS.semgrep,
    names: ['semgrep'],
    install: async () => installUvTool(`semgrep==${PINS.semgrep}`) && which('semgrep') !== null,
    manual: `uv tool install --python 3.13 semgrep==${PINS.semgrep}`,
  },
  {
    id: 'oasdiff',
    preferLocal: true,
    label: 'oasdiff — OpenAPI breaking-change gate',
    required: false,
    pin: PINS.oasdiff,
    versionPin: PINS.oasdiff,
    names: ['oasdiff'],
    install: async () => {
      const { os } = releaseOS()
      const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
      const tag = `v${PINS.oasdiff}`
      const asset = os === 'darwin'
        ? `oasdiff_${PINS.oasdiff}_darwin_all.tar.gz`
        : `oasdiff_${PINS.oasdiff}_${os}_${arch}.tar.gz`
      const base = `https://github.com/oasdiff/oasdiff/releases/download/${tag}`
      const binary = os === 'windows' ? 'oasdiff.exe' : 'oasdiff'
      return (await installArchiveBinary({ url: `${base}/${asset}`, binary, target: binary, checksumUrl: `${base}/checksums.txt` })) !== null
    },
    manual: 'download the oasdiff release archive for this platform from https://github.com/oasdiff/oasdiff/releases and put it on PATH',
  },
  {
    id: 'difft',
    preferLocal: true,
    label: 'difftastic — syntax-aware structural diff',
    required: false,
    pin: PINS.difft,
    versionPin: PINS.difft,
    names: ['difft'],
    install: async () => {
      const { os } = releaseOS()
      const triple = {
        linux: process.arch === 'arm64' ? 'aarch64-unknown-linux-gnu' : 'x86_64-unknown-linux-gnu',
        darwin: process.arch === 'arm64' ? 'aarch64-apple-darwin' : 'x86_64-apple-darwin',
      }[os]
      // The project publishes no checksum file, so this kit pins the digest it measured
      // for the one asset it can verify (Linux x64). Other platforms stay a manual row
      // rather than being fetched unverified.
      const pinned = os === 'linux' && process.arch === 'x64' ? '33ea1f003081e9f2422299a434e6040c89085bd9f102b08f3fe30393720d5d4a' : null
      if (triple === undefined || pinned === null) return false
      const url = `https://github.com/Wilfred/difftastic/releases/download/${PINS.difft}/difft-${PINS.difft}-${triple}.tar.gz`
      return (await installArchiveBinary({ url, binary: 'difft', target: 'difft', sha256: pinned })) !== null
    },
    manual: 'download difft from https://github.com/Wilfred/difftastic/releases and put it on PATH (or cargo install difftastic)',
  },
  {
    id: 'betterleaks',
    preferLocal: true,
    label: 'betterleaks — secrets scan (maintained gitleaks successor)',
    required: false,
    pin: PINS.betterleaks,
    versionPin: PINS.betterleaks,
    names: ['betterleaks'],
    install: async () => {
      const { os } = releaseOS()
      const arch = process.arch === 'arm64' ? 'arm64' : 'x64'
      const tag = `v${PINS.betterleaks}`
      const suffix = os === 'windows' ? 'zip' : 'tar.gz'
      const asset = `betterleaks_${PINS.betterleaks}_${os}_${arch}.${suffix}`
      const base = `https://github.com/betterleaks/betterleaks/releases/download/${tag}`
      const binary = os === 'windows' ? 'betterleaks.exe' : 'betterleaks'
      const pinned = os === 'linux' && process.arch === 'x64' ? '9d9ad503cd5d80d18a939352266c3fcca52f10da9b83cd5cfe646989b13940fe' : null
      return (await installArchiveBinary({
        url: `${base}/${asset}`,
        binary,
        target: binary,
        kind: suffix === 'zip' ? 'zip' : 'tar.gz',
        sha256: pinned,
        checksumUrl: `${base}/checksums.txt`,
      })) !== null
    },
    manual: 'download betterleaks from https://github.com/betterleaks/betterleaks/releases and put it on PATH',
  },
  {
    id: 'osv-scanner',
    preferLocal: true,
    label: 'osv-scanner — dependency vulnerability scan',
    required: false,
    pin: PINS.osvScanner,
    versionPin: PINS.osvScanner,
    names: ['osv-scanner'],
    install: async () => {
      const { os } = releaseOS()
      const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
      const asset = `osv-scanner_${os}_${arch}${os === 'windows' ? '.exe' : ''}`
      const base = `https://github.com/google/osv-scanner/releases/download/v${PINS.osvScanner}`
      const pinned = os === 'linux' && process.arch === 'x64' ? 'fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8' : null
      return (await installRawBinary({
        url: `${base}/${asset}`,
        target: process.platform === 'win32' ? 'osv-scanner.exe' : 'osv-scanner',
        sha256: pinned,
        checksumUrl: `${base}/osv-scanner_SHA256SUMS`,
      })) !== null
    },
    manual: 'download osv-scanner from https://github.com/google/osv-scanner/releases and put it on PATH',
  },
  {
    id: 'lychee',
    preferLocal: true,
    label: 'lychee — link and anchor checker',
    required: false,
    pin: PINS.lychee,
    versionPin: PINS.lychee,
    names: ['lychee'],
    install: async () => {
      const { os } = releaseOS()
      const triple = os === 'darwin'
        ? `${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-apple-darwin`
        : os === 'windows'
          ? 'x86_64-pc-windows-msvc'
          // The GNU build needs GLIBC 2.39 and this kit runs on Ubuntu 22.04 (2.35);
          // the musl build is static and starts there. Measured 2026-11-10.
          : `${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-unknown-linux-musl`
      const suffix = os === 'windows' ? 'zip' : 'tar.gz'
      const url = `https://github.com/lycheeverse/lychee/releases/download/lychee-v${PINS.lychee}/lychee-${triple}.${suffix}`
      const binary = os === 'windows' ? 'lychee.exe' : 'lychee'
      const pinned = os === 'linux' && process.arch === 'x64' ? '73657a111819a30c47c08352896796f23d64e4eb2b3ed39b6d32149241566fc5' : null
      return (await installArchiveBinary({
        url,
        binary,
        target: binary,
        kind: suffix === 'zip' ? 'zip' : 'tar.gz',
        sha256: pinned,
        checksumUrl: `${url}.sha256`,
      })) !== null
    },
    manual: 'download the lychee release archive for this platform from https://github.com/lycheeverse/lychee/releases and put it on PATH',
  },
  {
    id: 'serena',
    preferLocal: true,
    label: 'Serena — symbolic code navigation MCP server (code-search pack)',
    required: false,
    pin: PINS.serena,
    versionPin: PINS.serena,
    names: ['serena'],
    // A `uv tool install` puts the console script in ~/.local/bin, which is what the pack's
    // `binary: serena` row resolves. The alternative - `uvx --from …` on every launch - would
    // re-resolve the pin on every bridge restart and add seconds to each session.
    install: async () => installUvTool(`serena-agent==${PINS.serena}`) && which('serena') !== null,
    manual: `uv tool install --python 3.13 serena-agent==${PINS.serena}`,
  },
  {
    id: 'octocode',
    preferLocal: true,
    label: 'Octocode — semantic/AST/graph code retrieval MCP server (code-search pack)',
    required: false,
    pin: PINS.octocode,
    versionPin: PINS.octocode,
    names: ['octocode'],
    // WHICH DIGEST IS VERIFIED. Octocode 0.29.2 publishes `<triple>.sha256` release assets,
    // but they hold the digest of the `.mcpb` bundle for that triple, not of the `.tar.gz`
    // this installer downloads (checked against the release's server.json, which publishes
    // the same value as `fileSha256` for the .mcpb). The digest below is the measured sha256
    // of `octocode-0.29.2-x86_64-unknown-linux-musl.tar.gz` on 2026-11-11; for other targets
    // no digest is pinned, so the install refuses rather than running unverified bytes and
    // prints the manual command.
    install: async () => {
      const { os } = releaseOS()
      const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64'
      const triple = os === 'darwin'
        ? `${arch}-apple-darwin`
        : os === 'windows'
          ? `${arch}-pc-windows-msvc`
          : `${arch}-unknown-linux-musl`
      const suffix = os === 'windows' ? 'zip' : 'tar.gz'
      const base = `https://github.com/Muvon/octocode/releases/download/${PINS.octocode}`
      const url = `${base}/octocode-${PINS.octocode}-${triple}.${suffix}`
      const binary = os === 'windows' ? 'octocode.exe' : 'octocode'
      const pinned = os === 'linux' && process.arch === 'x64'
        ? '7b4e7908b0e29544a6a5003f3e50803d540e9dc15c8223de3f19f5a626029af8'
        : null
      return (await installArchiveBinary({
        url,
        binary,
        target: binary,
        kind: suffix === 'zip' ? 'zip' : 'tar.gz',
        sha256: pinned,
      })) !== null
    },
    manual: `download octocode-${PINS.octocode}-<triple>.tar.gz from https://github.com/Muvon/octocode/releases/tag/${PINS.octocode}, check its sha256, and put octocode on PATH`,
  },
  {
    id: 'trafilatura',
    preferLocal: true,
    label: 'trafilatura — boilerplate-free web text extraction',
    required: false,
    pin: PINS.trafilatura,
    versionPin: PINS.trafilatura,
    names: ['trafilatura'],
    install: async () => installUvTool(`trafilatura==${PINS.trafilatura}`) && which('trafilatura') !== null,
    manual: `uv tool install --python 3.13 trafilatura==${PINS.trafilatura}`,
  },
  {
    id: 'browser-audit',
    label: 'axe-core + pixelmatch — browser accessibility audit and screenshot diff (kit .tools)',
    required: false,
    pin: `@axe-core/playwright ${PINS.axePlaywright}; pixelmatch ${PINS.pixelmatch}; playwright-core ${PINS.playwrightCore}`,
    // The composite string detect() builds, so `--check` reports a drifted package instead of
    // passing a set that only LOOKS installed (it had no versionPin at all before: the drift
    // note below never fired for the one entry that is not a PATH binary).
    versionPin: `axe ${PINS.axePlaywright}, pixelmatch ${PINS.pixelmatch}, playwright ${PINS.playwrightCore}`,
    names: [],
    // A Node library has no PATH binary; the probe is its package metadata, and the
    // install target is the kit's own .tools directory rather than a global npm prefix.
    detect: (options) => {
      const directory = join(options.kit, '.tools')
      const axe = packageVersion(join(directory, 'node_modules', '@axe-core', 'playwright', 'package.json'))
      const pixelmatch = packageVersion(join(directory, 'node_modules', 'pixelmatch', 'package.json'))
      const playwright = packageVersion(join(directory, 'node_modules', 'playwright-core', 'package.json'))
      // The manifest is the second half of the pin: a bumped PINS with an old manifest installs
      // the old set. installNpmPrefix rewrites it now, and --check says so when they disagree.
      const drift = npmManifestDrift(directory)
      // `drifted` is what makes --apply rewrite the manifest from PINS even though the packages
      // are present: the manifest is kit state, and a stale one keeps the old versions forever.
      const extra = drift === null ? {} : { note: drift, drifted: true }
      if (axe === null || pixelmatch === null || playwright === null) return { bin: null, version: null, ...extra }
      return {
        bin: directory,
        version: `axe ${axe}, pixelmatch ${pixelmatch}, playwright ${playwright}`,
        ...extra,
      }
    },
    install: async ({ options }) => installNpmPrefix(join(options.kit, '.tools')),
    manual: 'npm install --prefix <kit>/.tools (installs @axe-core/playwright, pixelmatch and playwright-core at the pinned versions)',
  },

  {
    id: 'hooks-bridge',
    label: '@deepseek-ai/dsh-hooks-claude-code — Claude Code hooks bridge (Serena activate/remind/cleanup)',
    required: false,
    pin: `@deepseek-ai/dsh-hooks-claude-code ${PINS.hooksClaudeCode}; @deepseek-ai/dsh-hook-protocol ${PINS.hookProtocol}`,
    versionPin: `hooks-claude-code ${PINS.hooksClaudeCode}, hook-protocol ${PINS.hookProtocol}`,
    names: [],
    // Like browser-audit, this is a Node package rather than a PATH binary: the probe is the
    // package metadata plus an out-of-process IMPORT, because a bridge whose peer links are
    // missing exists on disk and cannot load. That exact state was measured on this machine:
    // npm installed the bridge, `import` failed on @deepseek-ai/dsh-hook-protocol, and the
    // loader then reported "did not activate" while the boot continued.
    detect: (options) => {
      const directory = join(options.kit, '.tools')
      const bridge = packageVersion(join(directory, 'node_modules', '@deepseek-ai', 'dsh-hooks-claude-code', 'package.json'))
      const protocol = packageVersion(join(directory, 'node_modules', '@deepseek-ai', 'dsh-hook-protocol', 'package.json'))
      const probe = probeHooksBridge(directory)
      if (bridge === null || protocol === null || !probe.ok) {
        return { bin: null, version: bridge === null ? null : `hooks-claude-code ${bridge}, hook-protocol ${protocol ?? '(absent)'}`, note: probe.ok ? undefined : probe.detail }
      }
      return { bin: join(directory, 'node_modules', '@deepseek-ai', 'dsh-hooks-claude-code', 'lib', 'index.js'), version: `hooks-claude-code ${bridge}, hook-protocol ${protocol}` }
    },
    install: async ({ options }) => installHooksBridge(join(options.kit, '.tools')),
    manual: `npm install --prefix <kit>/.tools @deepseek-ai/dsh-hooks-claude-code@${PINS.hooksClaudeCode} @deepseek-ai/dsh-hook-protocol@${PINS.hookProtocol}, then link the harness peers (node scripts/provision-tools.mjs --apply --only hooks-bridge)`,
  },

  {
    id: 'chrome',
    label: 'Chrome/Chromium — PDF rendering (decks)',
    required: false,
    detectOnly: true,
    names: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'chrome.exe', 'msedge.exe'],
    // Per-platform install locations. A browser is installed OUTSIDE PATH on the
    // two desktop platforms - Windows puts chrome.exe under Program Files and
    // macOS under /Applications - so a name-only probe reports "missing" on a
    // machine whose Chrome is right there. Measured before this change: Chrome
    // present at C:\Program Files\Google\Chrome\Application\chrome.exe, probe
    // answering MISSING.
    known: CHROME_KNOWN,
    manual: 'install Chrome or Chromium with your OS package manager, or set CHROME_PATH',
    manualWindows: 'install Chrome or Edge (winget install Google.Chrome, or winget install Microsoft.Edge), or set CHROME_PATH',
  },
  {
    id: 'ffmpeg',
    label: 'ffmpeg — video output (Manim animations)',
    required: false,
    detectOnly: true,
    names: ['ffmpeg'],
    manual: 'install ffmpeg with your OS package manager',
    manualWindows: 'install ffmpeg with winget (Gyan.FFmpeg) or choco, then put ffmpeg.exe on PATH',
  },
]

