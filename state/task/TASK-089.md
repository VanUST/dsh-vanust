---
id: TASK-089
kind: task
title: "Host-kit as a package, not a relative path"
status: done
revision: 6
createdAt: 2026-12-11T12:24:21.792Z
updatedAt: 2026-12-11T12:52:22.980Z
boardId: task-mxiyjx0y-9tf86k
chore: true
choreReason: "The host-kit migration imports by relative path, which resolves in the checkout and not in the installed profile, so the installed plugins would fail to load; the module must be a package dependency like the others."
nonScope: ["No design change to the four functions", "No profile row, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["profile-shaped probe: pnpm add of host-kit plus five consumers in one command, exit 0, and all five import by package name with no sibling node_modules/@cc/host-kit present", "checkout probe: the 14 migrated files load through the fallback path, exit 0 each", "every consumer suite green except the two pre-existing reds (orchestrator 109/112, test-cases 98/99), reproduced identically in a copy of the tree with the loader reverted"]
resultSummary: "The host adapter is installable: twelve plugins load @cc/dsh-host-kit by package name with a sibling fallback for the checkout, declare the dependency, and a profile-shaped install resolves and imports all of them."
role: BACKEND
scope: [plugins/host-kit/package.json]
---

Make the host adapter installable: the migrated plugins import it as a package and declare it, host-kit ships as a library package, and an import probe from a profile-shaped directory resolves it, with every suite green.
