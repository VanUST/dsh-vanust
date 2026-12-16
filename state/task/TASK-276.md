---
id: TASK-276
kind: task
title: "Architect preset default route: gpt-6.3-astra at xhigh effort; model+budget shown in the panel tasks"
status: cancelled
revision: 2
createdAt: 2026-12-15T10:31:17.168Z
updatedAt: 2026-12-15T10:32:48.820Z
acceptance:
  - text: "role-model.architect primary reasoningEffort is xhigh in kit and installed profile; fallback stays high"
    done: false
  - text: "role-route-proof takes the rule's effort; devops-lane configEffort test expects xhigh primary and high fallback"
    done: false
  - text: "panel tasks show model with its reasoning budget"
    done: false
boardId: task-mxoka0sk-lhwhfr
chore: true
choreReason: "Owner's direct request: architect preset default astra 6.3 with xhigh budget and the taskboard shows the reasoning budget next to the model."
inline: true
nonScope: ["no handler or policy change"]
scope: [profile/cordis.patch.yml, scripts/role-route-proof.mjs, tests/devops-lane/driver.mjs, "~/.npm/dsh/profiles/web/cordis.patch.yml"]
---

Set the architect role default route to openai-codex/gpt-6.3-astra at reasoning effort xhigh (fallback deepseek-flash high) in the kit profile and the installed profile, update the two tests that assert the old effort, and have the panel tasks show the agent's reasoning budget next to the model.
