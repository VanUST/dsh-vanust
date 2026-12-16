---
id: TASK-437
kind: task
title: "Windows compatibility fixes W-1..W-6: home, Chromium, env prefix, NUL, pdftotext, notify"
status: cancelled
revision: 6
createdAt: 2026-12-16T12:10:45.244Z
updatedAt: 2026-12-16T12:17:49.378Z
acceptance:
  - text: "W-1 (home resolution): one helper `resolveHome()` for scripts: DSH_HOME env if set; else ~/.dsh canonical; if ~/.dsh has no profiles dir but legacy ~/.npm/dsh does, fall back to ~/.npm/dsh (legacy alias, log/comment it) so the current machine keeps working; use it in scripts/kit-update.mjs:161, scripts/lib/provision-tools/core.mjs:18, scripts/lib/provision-tools/catalog.mjs:90, plugins/rtk/rtk.mjs:256 and any other script/plugin that hardcodes ~/.npm/dsh or joins HOME with .npm/dsh; update help text (kit-update.mjs:13), scripts/dsh-wrapper.ps1:42, start.ps1:9 stale `%USERPROFILE%\\.npm\\dsh` default to `~/.dsh` (the code at start.ps1:55 already uses .dsh); keep install.sh/install.ps1 consistent; tests for resolveHome precedence (DSH_HOME, ~/.dsh, legacy fallback)"
    done: false
  - text: "W-2 (designmap Chromium on Windows): plugins/designmap/src/excalidraw-render.mjs:167-172 find the browser per platform: Linux ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome; Windows %LOCALAPPDATA%\\ms-playwright\\chromium-*\\chrome-win64\\chrome.exe (and chrome-win/chrome.exe fallback); macOS ~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium; or prefer playwright-core executablePath if importable; keep null → renderer_unavailable honest; unit test with injected fake dirs for win32 path shape (path.win32)"
    done: false
  - text: "W-3 (case_run on Windows): in plugins/test-cases/lib/runner.mjs:74-76 do not rely on cmd.exe breaking POSIX env prefixes — parse a leading sequence of `NAME=VALUE ` assignments from the stored runCommand into the child env on every platform, spawn the remaining command; keep the rest working on Linux; tests that a command like `CASE_COVERED=AC-1,AC-2 node --test file` runs with the env var set and works under the Windows path logic (unit test the parser + spawn path with a temp script)"
    done: false
  - text: "W-4: plugins/taskboard/lib/budget.mjs:40 — on win32 use `NUL` (or count lines in Node with readFileSync) instead of `/dev/null` for untracked file numstat; test both branches. W-5: plugins/papers/papers.mjs:373 — document or guard the external pdftotext dependency (clear refusal/warning naming pdftotext, no crash) with a test; W-6: plugins/notify/plugin-notify.mjs:101,120 — explicit win32 branch: do not read /proc or /tmp/.X11-unix on win32, keep PowerShell toast path; test the platform branch if feasible"
    done: false
  - text: "bump patch versions + repack every changed plugin (`node scripts/pack-plugin.mjs --dir plugins/<name>`), run check-portability 25/25, check-chain 60, check-file-size (--write-baseline if needed report), run affected suites (designmap, test-cases, taskboard, papers, notify, rtk tests) and quote counts+exit codes; do NOT edit docs/GUIDE.md or rules/DEPLOYMENT.md (DOCS does W-7 in parallel); do NOT apply/restart servers; no commit; report SHORT ≤25 lines: files changed per finding, tests+exit codes, versions packed, anything skipped"
    done: false
boardId: task-mxq39az9-0ssnll
chore: true
choreReason: "Owner agreed to the Windows compatibility fixes from the analysis: W-1 unified home resolution (~/.dsh canonical, DSH_HOME override, legacy ~/.npm/dsh alias), W-2 designmap Chromium per platform, W-3 POSIX env prefix in case_run on Windows, W-4 /dev/null in taskboard budget, W-5 papers pdftotext guard, W-6 notify win32 branch."
nonScope: ["no docs/GUIDE.md, rules/DEPLOYMENT.md edits", "no apply/restart of :3080/:3081/:3082", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-HOST]
role: BACKEND
scope: ["Windows compatibility fixes W-1..W-6 (scripts, rtk, designmap, test-cases, taskboard, papers, notify, installers)"]
---

Implement the Windows compatibility fixes W-1..W-6 from the analysis: unified home resolution (DSH_HOME, ~/.dsh canonical, legacy ~/.npm/dsh fallback), designmap Chromium per platform, case runner POSIX env prefix, taskboard budget NUL on win32, papers pdftotext guard, notify win32 branch; tests, repack; no apply. Short report.
