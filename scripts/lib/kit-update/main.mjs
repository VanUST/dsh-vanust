/**
 * PURPOSE
 *   The kit-update command flow: flags, drift, apply, restore and the final result.
 * INPUTS
 *   CLI argv and the entry's argument parser, usage text, default kit root and harness pin reader.
 * OUTPUTS
 *   Process exit code, stdout/stderr output and the JSON result object.
 * KEYWORDS
 *   kit-update, convergence, apply, restore, command flow
 */
import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { JSON_MODE, log, profileFingerprint, run, setJsonMode, tool, warn } from './core.mjs'
import { describeRepository, installFiles, installLauncher, installedPluginVersions, inventoryKit, readJson, readModelConfigRow, readPatchRowText } from './inventory.mjs'
import { convergeTailnetRow, keepModelConfigRow } from './tailnet.mjs'
import { computeDrift, externalName, externalPluginSpecs, installPlugins, installedPluginNames, reconcileBundles } from './plugins.mjs'
import { convergeHarness, installedHarnessVersion, profileServer, serverView, verifyInstalledBytes } from './harness.mjs'
import { buildState, createBackup, inspectCompactionFlash, inspectHindsightTools, inspectIdentityGuard, inspectWebToken, restoreBackup, statePath } from './state.mjs'
import { ensureHomeAlias, homeAliasState } from '../../home-alias.mjs'

export async function main(argv, { parseArgs, USAGE, KIT_DEFAULT, pinnedHarness }) {
  const opts = parseArgs(argv)
  if (opts.help) {
    // A usage summary rather than a dump of the module header: callers read
    // this to learn the flags, and a doc-comment dump buries them.
    console.log(USAGE)
    return 0
  }
  setJsonMode(opts.json)
  const kit = resolve(opts.kit)
  const home = resolve(opts.home)
  // THE LAUNCHER'S MEASUREMENT. `dsh-wrapper.sh` asks for this immediately before exec and
  // exports the answer, so the running server records the bytes that launch is about to load,
  // not whatever an install writes later. Nothing else is read or written here; --json also
  // names the installed plugin versions, the other half of the comparison.
  if (opts.profileHash) {
    const profileHash = profileFingerprint(home, opts.profile)
    if (JSON_MODE) emit({ ok: true, home, profile: opts.profile, profileHash, pluginVersions: installedPluginVersions(home, opts.profile) })
    else process.stdout.write(`${profileHash}\n`)
    return 0
  }
  // THE LAUNCHER COPY IS A DERIVATIVE OF THE KIT. install.sh and --apply both write it
  // through installLauncher, so an apply cannot converge the profile while leaving an old
  // launcher that does not export DSH_LOADED_PLUGINS.
  if (opts.installLauncher) {
    const launcher = installLauncher(home, kit)
    if (launcher === null) {
      const message = `the kit has no launcher source at ${join(kit, 'scripts')}`
      if (JSON_MODE) emit({ ok: false, error: message })
      else process.stderr.write(`error: ${message}\n`)
      return 1
    }
    if (JSON_MODE) emit({ ok: true, home, launcher })
    else process.stdout.write(`${launcher}\n`)
    return 0
  }

  // THE MACHINE'S TAILNET NAME, WRITTEN WITHOUT CONVERGING ANYTHING ELSE (ARCH-PHONE-1).
  // install.ps1/install.sh call this after the first profile copy; --apply does the same on
  // every convergence. It never fails the caller: an absent Tailscale leaves a valid profile
  // and the reason travels back to the operator.
  if (opts.tailnetRow) {
    const tailnet = convergeTailnetRow({ home, profile: opts.profile })
    if (JSON_MODE) {
      emit({ ok: true, home, profile: opts.profile, tailnet })
    } else if (tailnet.action === 'skipped') {
      process.stderr.write(`tailnet: the connection row was left as it is - ${tailnet.reason}\n`)
    } else {
      process.stdout.write(`tailnet: ${tailnet.name} ${tailnet.action === 'written' ? 'written to' : 'already in'} ${tailnet.path}\n`)
    }
    return 0
  }

  // Node >= 24 is a hard prerequisite. Checked before anything is read or written,
  // because the failure it prevents is a silent one: pnpm 11's Corepack and the
  // pinned harness abort on an older runtime, and `start.sh` runs this script on
  // every boot with stderr swallowed, so an unguarded run left a machine that
  // looked converged while no plugin or rule had been installed.
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0], 10)
  if (!Number.isInteger(nodeMajor) || nodeMajor < 24) {
    const message = `Node >= 24 is required (found ${process.version}); pnpm 11 and the pinned harness both need it, so this convergence cannot run. Put a Node 24+ first on PATH and re-run.`
    if (JSON_MODE) emit({ ok: false, error: message })
    else process.stderr.write(`error: ${message}\n`)
    return 1
  }

  // HOME COMPATIBILITY: an old install keeps profiles/sessions/workspaces in the legacy
  // ~/.npm/dsh while the harness defaults to ~/.dsh. Link ~/.dsh when that is safe so a bare
  // `dsh web` shows the old projects; --check reports would-create, --apply creates it.
  const alias = opts.mode === 'apply' ? ensureHomeAlias() : homeAliasState()
  if (alias.state === 'created' || alias.state === 'would-create' || alias.state === 'present') {
    log('home.alias', { state: alias.state, path: alias.canonical, target: alias.legacy })
  } else if (alias.state === 'blocked' || alias.state === 'failed') {
    warn(alias.reason ?? 'home alias could not be created')
  }

  // The live-server watchdog runs on every invocation. `--check` reports it, `--apply`
  // refuses a harness replacement under it, and the Windows launcher reads it before
  // applying. The HTTP answer on the profile port is the one signal every platform has;
  // the /proc scan is an extra, Linux-only, and it yields TWO answers: `server` is this
  // port's server (the report and the launcher's decision), `machine` is every `dsh web`
  // on the machine (the harness-replacement gate).
  const probe = await profileServer(opts.port)
  const server = probe.running ? probe : null
  log('server.probe', {
    port: opts.port,
    running: server !== null,
    http: probe.http.detail,
    pids: probe.pids,
    machine: probe.machine.map((row) => (row.port === null ? String(row.pid) : `${row.pid}:${row.port}`)),
  })

  // Restore is a standalone action: put back what a previous apply kept, then stop. It
  // deliberately does not converge, because the point of a rollback is to stop where the
  // machine was, not to re-impose the kit it just left.
  if (opts.mode === 'restore') {
    const result = restoreBackup({ home, stamp: opts.restore })
    for (const file of result.restored) {
      if (!file.matchesBackup) warn(`${file.path} was restored, but its hash does not match the backup entry`)
    }
    log('backup.restored', { stamp: result.stamp, path: result.dir, files: result.restored.map((file) => file.path) })
    log('kit.restored', { restart: 'required — the profile is composed at boot' })
    emit({ ok: true, kit, home, profile: opts.profile, mode: 'restore', stamp: result.stamp, restored: result.restored, server: serverView(server, opts.port) })
    return 0
  }

  // B-3: an apply rewrites the profile files and the plugin build the machine will
  // compose, but a running `dsh web` keeps the composition it loaded at boot. Installing
  // under it leaves the process on its OLD build until a restart it never got (the
  // taskboard answers "the taskboard is reloading", subagent activation fails). Refuse
  // before the first write and name the pid and the restart step; the profile is not
  // touched and the process stays as it was.
  if (opts.mode === 'apply' && server !== null) {
    const pids = server.pids.length > 0 ? `pid ${server.pids.join(', ')}` : 'pid unknown on this platform'
    const message = `refusing --apply: a dsh web server is running on this profile (${pids} on port ${server.port}; ${server.http.detail}). It keeps the build it composed at boot, so installing now would leave it on the old build. Stop the server, run this --apply again, then start it again — the profile is composed at boot.`
    if (JSON_MODE) emit({ ok: false, error: message, server: serverView(server, opts.port) })
    else process.stderr.write(`error: ${message}\n`)
    return 1
  }

  const harnessPin = pinnedHarness(kit)

  log('kit.inventory', { kit, home, profile: opts.profile, mode: opts.mode })
  if (!existsSync(kit)) throw new Error(`kit directory not found: ${kit}`)
  if (opts.fetch) {
    // `run` returns null only on failure, so empty stdout is a SUCCESS: `git fetch
    // --quiet` prints nothing when it works. Testing the trimmed string for truth made
    // every successful fetch warn `git fetch failed`, sending a reader after a network
    // problem that was not there.
    const fetched = run('git', ['-C', kit, 'fetch', '--quiet', 'origin'])
    const fetchOk = fetched !== null
    log('kit.fetch', { ok: fetchOk })
    if (!fetchOk) warn('git fetch failed; deciding on the working tree as it is')
  }

  const state = readJson(statePath(home))
  const items = inventoryKit(kit, opts.profile)
  const repo = describeRepository(kit, state)
  const drift = computeDrift({ items, state, profile: opts.profile, home, kit })

  if (repo.git) {
    log('kit.repository', {
      head: (repo.head ?? '').slice(0, 8),
      appliedHead: repo.appliedHead ? repo.appliedHead.slice(0, 8) : 'none',
      dirty: repo.dirty,
      changedSinceApplied: repo.changedSinceApplied.length,
    })
  }
  log('kit.artifacts', {
    profileFiles: items.profile.length,
    plugins: items.plugins.map((p) => p.id),
    rules: items.rules.map((i) => `${i.id}:${i.hash ? 'present' : 'missing'}`),
  })

  const plan = []
  if (drift) {
    if (drift.profileFiles.length) plan.push({ action: 'write-profile-files', items: drift.profileFiles })
    if (drift.plugins.length) plan.push({ action: 'install-plugins', items: drift.plugins })
    if (drift.rules) plan.push({ action: 'write-rules', items: items.rules.map((i) => i.id) })
    if (drift.externalMissing?.length) plan.push({ action: 'install-external-plugins', items: drift.externalMissing })
    if (drift.bundles) plan.push({ action: 'reconcile-bundles' })
  }
  const installedHarness = installedHarnessVersion()
  if (harnessPin && installedHarness !== harnessPin) {
    plan.push({ action: 'install-harness', items: [`@deepseek-ai/dsh@${harnessPin}`], have: installedHarness })
  }
  log('harness.installed', { have: installedHarness ?? 'absent', pin: harnessPin ?? 'none' })

  // The Hindsight plugin lives OUTSIDE the profile (a file: row in the home patch layer,
  // installed by its own installer), so its state is not part of the profile hashes. It is
  // still kit state: a reinstall of the plugin reverts the patch, and a child agent silently
  // loses every hindsight_* tool until the next boot converges it. Reported on every run.
  const hindsight = inspectHindsightTools(kit)
  if (hindsight.state === 'unpatched') plan.push({ action: 'patch-hindsight-tools', items: [hindsight.path] })
  log('hindsight.tools', { state: hindsight.state ?? 'unknown', sha256: hindsight.sha256 ?? 'none' })

  // The harness identity guard is kit state too: it lives in the pinned harness, which a global
  // `npm install -g` rewrites without asking. Reported on every run; applied on every converge.
  const identityGuard = inspectIdentityGuard(kit)
  if (identityGuard.state === 'unpatched') plan.push({ action: 'patch-harness-identity', items: [identityGuard.path] })
  log('harness.identity-guard', { state: identityGuard.state ?? 'unknown', sha256: identityGuard.sha256 ?? 'none' })

  // The web token patch makes the server write its one-time URL for the phone even when it was
  // started outside the kit launcher; a harness upgrade replaces the file, so it is kit state.
  const webToken = inspectWebToken(kit)
  if (webToken.state === 'unpatched') plan.push({ action: 'patch-harness-web-token', items: [webToken.path] })
  log('harness.web-token', { state: webToken.state ?? 'unknown', sha256: webToken.sha256 ?? 'none' })

  // The four agent presets compact deepseek-flash at the plugin default (0.8) until this patch
  // writes 0.5; a harness upgrade restores the presets, so it is kit state too.
  const compactionFlash = inspectCompactionFlash(kit)
  if (compactionFlash.state === 'unpatched') plan.push({ action: 'patch-harness-compaction-flash', items: [compactionFlash.path] })
  log('harness.compaction-flash', { state: compactionFlash.state ?? 'unknown', path: compactionFlash.path ?? 'none' })
  // A patcher that cannot answer (state "error") is not a patcher with nothing to do: the four
  // harness presets keep thresholdRatio 0.8 while this says so. It stayed invisible for weeks
  // because `error` was excluded from both the plan and the warning; the reason now travels.
  if (!['patched', 'unpatched', 'absent', 'script-missing'].includes(compactionFlash.state)) {
    warn(`Deepseek-flash compaction patch could not be inspected (state: ${compactionFlash.state ?? 'unknown'}; ${compactionFlash.detail ?? 'no detail'}); the harness presets keep thresholdRatio 0.8 — run the script by hand to see why`)
  }

  if (!drift && plan.length === 0) {
    log('kit.current', { state: statePath(home) })
    // An apply that finds nothing to do still records the head it verified, or the
    // state's `appliedHead` freezes at the last run that wrote an artifact: the machine
    // is converged, but the record points at an older commit and `changedSinceApplied`
    // grows with every scripts-only or documentation commit. Only `--apply` writes —
    // `--check` promises to write nothing, and a check that mutated the state would be
    // the one thing a caller runs it to avoid.
    const keepApplied = []
    if (opts.mode === 'apply') {
      // Even an apply with no profile drift rewrites the launcher: the kit wrapper is the
      // source and the installed copy is a derivative, so they are converged together.
      installLauncher(home, kit)
      // And it keeps the machine's tailnet name in the connection row: the name belongs to
      // Tailscale, not to the kit, so an apply with nothing else to do still converges it.
      const tailnet = convergeTailnetRow({ home, profile: opts.profile })
      if (tailnet.action === 'written') { keepApplied.push('write-tailnet-row'); log('tailnet.row-written', { path: tailnet.path, name: tailnet.name }) }
      else if (tailnet.action === 'skipped') log('tailnet.skipped', { reason: tailnet.reason })
      else log('tailnet.current', { name: tailnet.name })
      const settled = buildState({ items, kit, repo, harness: harnessPin, home, profile: opts.profile })
      writeFileSync(statePath(home), `${JSON.stringify(settled, null, 2)}\n`)
      // `none`, not an empty string: a line ending in `actions=` reads as a truncated log.
      const actionList = keepApplied.length > 0 ? keepApplied : 'none'
      log('kit.state-written', { path: statePath(home), actions: actionList })
      // A converge that found nothing to do still ends with a verdict, in the same words as one
      // that applied something: ending at `actions=` left the human unable to tell "already
      // converged" from "stopped early", which is how a converged machine read as a broken one.
      log('kit.applied', { actions: actionList, restart: 'not required — nothing to apply, the machine already matches the kit' })
    }
    emit({ ok: true, kit, home, profile: opts.profile, drift: null, plan, applied: keepApplied, harness: harnessPin, repo, server: serverView(server, opts.port) })
    return 0
  }

  log('kit.drift', { reason: drift?.reason ?? 'harness-only', actions: plan.map((p) => p.action) })
  if (opts.mode !== 'apply') {
    log('kit.check-only', { hint: 're-run with --apply to converge' })
    emit({ ok: true, kit, home, profile: opts.profile, drift, plan, applied: [], harness: harnessPin, repo, server: serverView(server, opts.port) })
    return 0
  }

  // ── converge ─────────────────────────────────────────────────────────────
  // Profile files, plugin tarballs and rules are always written from the kit on
  // an apply, not only the drifted ones: an earlier run may have been
  // interrupted between the two, and a whole-file copy is cheap next to the
  // risk of a machine that believes it converged while a file is stale.
  // The backup comes FIRST: everything below overwrites files the machine was running,
  // and a backup taken after the first copy protects nothing.
  const backup = createBackup({ home, profile: opts.profile })
  if (backup) log('backup.created', { path: backup.dir, files: backup.files })
  else log('backup.empty', { reason: 'no profile patch or MCP server list on this machine yet' })
  const applied = []
  const patchPath = join(home, 'profiles', opts.profile, 'cordis.patch.yml')
  const modelRow = opts.keepModelConfig ? readModelConfigRow(patchPath) : null
  // The machine's own connection row, read before the kit copy overwrites the file: the kit
  // profile carries no tailnet name, so this row is the only record of the machine's settings.
  const machineConnectionRow = readPatchRowText(patchPath, 'connection')
  // THE INSTALLED PLUGIN SET IS READ BEFORE THE KIT COPY OVERWRITES IT. `installFiles` writes the
  // kit's profile `package.json` (which declares no dependencies) over the profile's own file, and
  // the drift decision below then compared against that empty copy: `setMismatch` was true on
  // every apply, so every apply removed and re-added all 29 plugins and dropped the lockfile.
  // Measured 2026-12-11: a two-plugin repack removed 42 files and 106 MB from the store.
  const installedBeforeKitCopy = readJson(join(home, 'profiles', opts.profile, 'package.json'))
  const writtenFiles = installFiles({ items, home, profile: opts.profile })
  const launcherCopy = installLauncher(home, kit)
  if (launcherCopy !== null) {
    applied.push('write-launcher')
    log('launcher.installed', { path: launcherCopy })
  }
  if (modelRow && keepModelConfigRow(patchPath, modelRow)) {
    applied.push('keep-model-config')
    log('files.model-config-kept', { row: 'agent-default-model' })
  }
  // ARCH-PHONE-1: the tailnet name is the machine's, so it is converged after the kit copy.
  const tailnet = convergeTailnetRow({ home, profile: opts.profile, baseRow: machineConnectionRow })
  if (tailnet.action === 'written') {
    applied.push('write-tailnet-row')
    log('tailnet.row-written', { path: tailnet.path, name: tailnet.name })
  } else if (tailnet.action === 'skipped') {
    log('tailnet.skipped', { reason: tailnet.reason })
  } else {
    log('tailnet.current', { name: tailnet.name })
  }
  if (writtenFiles.length) applied.push('write-profile-files')
  log('files.installed', { items: writtenFiles })
  if (drift?.rules || items.rules.every((i) => i.hash)) applied.push('write-rules')

  // The Hindsight patch is re-applied on every apply, not only when the pre-check said
  // 'unpatched': the two runs are milliseconds apart and a plugin reinstall in between is
  // unlikely, but "patched because we checked" is what makes the state record honest.
  if (hindsight.state !== 'absent' && hindsight.state !== 'script-missing') {
    const patched = inspectHindsightTools(kit, '--apply')
    if (patched.state === 'patched') {
      applied.push('patch-hindsight-tools')
      log('hindsight.patched', { path: patched.path, sha256: patched.sha256 })
    } else {
      warn(`Hindsight subagent-tool patch did not apply (state: ${patched.state ?? patched.error ?? 'unknown'}); hindsight_* tools stay unavailable to subagents`)
    }
  }


  const stalePkgs = new Set()
  for (const id of drift?.plugins ?? []) {
    const item = items.plugins.find((p) => p.id === id)
    if (item?.package) stalePkgs.add(item.package)
  }
  // A plugin renamed inside a tarball leaves its old package behind; install
  // every kit tarball whenever the installed set does not match the kit set.
  const externalSpecs = externalPluginSpecs(opts.kit ?? KIT_DEFAULT)
  const externalNames = new Set(externalSpecs.map(externalName).filter(Boolean))
  const installedAll = new Set(installedPluginNames(installedBeforeKitCopy))
  const installedNames = new Set([...installedAll].filter((n) => !externalNames.has(n)))
  const kitNames = new Set(items.plugins.map((p) => p.package).filter(Boolean))
  const externalMissing = externalSpecs.some((s) => !installedAll.has(externalName(s)))
  const setMismatch = externalMissing || [...kitNames].some((n) => !installedNames.has(n)) || [...installedNames].some((n) => !kitNames.has(n))
  // THE SET OF PACKAGES TO INSTALL IS THE DRIFT, NOT THE KIT. `installPlugins` already removes
  // and re-adds only what it is given, but handing it every tarball threw that away: a one-plugin
  // repack removed and re-added all 29, and the measured 12 s was the lockfile's, not the drift's.
  // A renamed or removed package still needs the whole set (the old package has to go), which is
  // what `setMismatch` covers; otherwise only the drifted tarballs are installed.
  const drifted = items.plugins.filter((p) => p.package && stalePkgs.has(p.package))
  const toInstall = setMismatch ? items.plugins : drifted

  if (toInstall.length) {
    const result = installPlugins({ items: toInstall, home, profile: opts.profile, kit: opts.kit ?? KIT_DEFAULT })
    applied.push('install-plugins')
    log('plugins.installed', { items: result.installed, ok: result.ok })
    if (!result.ok) throw new Error('plugin install failed; see pnpm output above')
    if (reconcileBundles(opts.kit ?? KIT_DEFAULT, join(home, 'profiles', opts.profile))) applied.push('reconcile-bundles')
    const findings = verifyInstalledBytes({ items: toInstall, home, profile: opts.profile })
    if (findings.length) {
      for (const finding of findings) warn(`installed bytes differ from the kit tarball — ${finding}`)
      warn('bump the plugin version in its package manifest, repack with scripts/pack-plugin.mjs --dir plugins/<name>, then re-run this update')
    } else {
      log('plugins.verified', { items: toInstall.map((p) => p.id) })
    }
  } else {
    log('plugins.current', { items: items.plugins.map((p) => p.id) })
  }

  const harnessResult = await convergeHarness({ want: harnessPin, enabled: opts.harness, server, machine: probe.machine })
  if (harnessResult.action === 'installed') applied.push('install-harness')
  log('harness.state', harnessResult)

  // THESE THREE PATCH THE INSTALLED HARNESS, so they run AFTER a pin install: applied before
  // it, an upgraded package overwrote them (measured 2026-12-07 - the web-token patch was
  // reported applied to rc.3 and the npm install then replaced the file with rc.5).
  if (identityGuard.state !== 'absent' && identityGuard.state !== 'script-missing') {
    const guarded = inspectIdentityGuard(kit, '--apply')
    if (guarded.state === 'patched') {
      applied.push('patch-harness-identity')
      log('harness.identity-guarded', { path: guarded.path, sha256: guarded.sha256 })
    } else {
      warn(`Harness identity guard did not apply (state: ${guarded.state ?? guarded.detail ?? 'unknown'}); a message without an id would block its whole session again`)
    }
  }

  if (webToken.state !== 'absent' && webToken.state !== 'script-missing' && webToken.state !== 'error') {
    const patchedToken = inspectWebToken(kit, '--apply')
    if (patchedToken.state === 'patched') {
      applied.push('patch-harness-web-token')
      log('harness.web-token-patched', { path: patchedToken.path, sha256: patchedToken.sha256 })
    } else {
      warn('Web token patch did not apply (state: ' + (patchedToken.state ?? patchedToken.detail ?? 'unknown') + '); the phone may get an authentication page after a restart')
    }
  }

  if (compactionFlash.state !== 'absent' && compactionFlash.state !== 'script-missing' && compactionFlash.state !== 'error') {
    const patchedFlash = inspectCompactionFlash(kit, ['--apply', '--in-place'])
    if (patchedFlash.state === 'patched') {
      applied.push('patch-harness-compaction-flash')
      log('harness.compaction-flash-patched', { path: patchedFlash.path })
    } else {
      warn('Deepseek-flash compaction patch did not apply (state: ' + (patchedFlash.state ?? patchedFlash.detail ?? 'unknown') + '); the harness presets keep thresholdRatio 0.8')
    }
  }

  // Provision the optional external binaries the features degrade without. Same shape as
  // the MCP projection below: reported, never thrown, because a machine that cannot reach
  // a release server is still a converged machine for every kit-owned artefact.
  //
  // This is what makes a fresh machine complete without a human running a second command.
  // The kit-owned half of the deployment always converged in one call; the binary half did
  // not, and the consequence was a machine that reported converged while rtk,
  // marp, mermaid and d2 were silently absent for weeks. Provisioning is part
  // of convergence now, opt-out with --no-tools or SKIP_TOOLS=1.
  if (opts.tools && process.env.SKIP_TOOLS !== '1') {
    const provisionArgs = [join(kit, 'scripts', 'provision-tools.mjs'), '--apply', '--kit', kit]
    const provisioned = run(process.execPath, provisionArgs, { cwd: kit })
    if (provisioned === null) {
      warn('external tool provisioning did not run to completion; run it directly for the reason:')
      warn(`  node ${join(kit, 'scripts', 'provision-tools.mjs')} --apply`)
    } else {
      applied.push('provision-tools')
      log('tools.provisioned', { report: provisioned.split('\n').filter(Boolean).slice(-3) })
    }
  } else {
    log('tools.skipped', { reason: opts.tools ? 'SKIP_TOOLS=1' : '--no-tools' })
  }

  // Project the declared MCP servers into the home patch layer. This runs LAST and its
  // failure is reported rather than thrown: the spec file has just been projected, so a
  // refusal here (a launcher missing on this machine, or a foreign patch layer) is a
  // fact about this machine and not a reason to leave the rest of the convergence
  // unrecorded. A deployment with no MCP tools still works; a machine that believes it
  // converged when it did not does not.
  //
  // `process.execPath`, not `runTool('node', …)`: the `tool()` resolver only knows the
  // npm-family CLIs and answers null for anything else, so routing this through it would
  // silently never run the sync on Windows — a failure that looks exactly like success.
  //
  // The project directory comes from an EXPLICIT environment variable, never from the
  // working directory. The cwd here is the kit, and a project directory is load-bearing (it
  // is where the editor addon is discovered), so inferring it would record a `cwd` that has
  // no Godot project in it. It is also the launcher's home in the default layout — the
  // provisioned `uvx` lives under `<project>/vendor/uv` — so without it the sync cannot find
  // `uvx` at all. A machine that keeps its Godot project somewhere else sets `GODOT_PROJECT`
  // once in its environment; a machine that has not provisioned anything gets a named
  // refusal from the sync instead of a row that cannot start.
  const godotProject = process.env.GODOT_PROJECT
  const syncArgs = [join(kit, 'scripts', 'dsh-mcp-sync.mjs'), '--apply', '--home', home]
  if (typeof godotProject === 'string' && godotProject.trim() !== '') {
    if (existsSync(join(godotProject, 'project.godot'))) {
      syncArgs.push('--project', godotProject)
    } else {
      warn(`GODOT_PROJECT=${godotProject} holds no project.godot; ignoring it`)
    }
  }
  const sync = run(process.execPath, syncArgs, { cwd: kit })
  if (sync === null) {
    warn('MCP server sync did not run to completion; run it directly for the reason:')
    warn(`  node ${join(kit, 'scripts', 'dsh-mcp-sync.mjs')} --apply`)
  } else {
    applied.push('sync-mcp-servers')
    log('mcp.synced', { report: sync.split('\n').filter(Boolean).slice(-6) })
  }

  const next = buildState({ items, kit, repo, harness: harnessPin, home, profile: opts.profile })
  writeFileSync(statePath(home), `${JSON.stringify(next, null, 2)}\n`)
  log('kit.state-written', { path: statePath(home) })
  log('kit.applied', { actions: applied, restart: 'required — the profile is composed at boot' })
  emit({ ok: true, kit, home, profile: opts.profile, drift, plan, applied, harness: harnessPin, repo, state: next, server: serverView(server, opts.port), backup })
  return 0
}

/** Emit the single JSON object in JSON mode; human mode already logged. */
function emit(result) {
  if (JSON_MODE) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}
