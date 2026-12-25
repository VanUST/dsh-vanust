---
id: TASK-736
kind: task
title: "DEVOPS — применить Astra 1M/0.4 в установленном профиле и проверить"
status: done
revision: 16
createdAt: 2026-12-24T10:36:08.433Z
updatedAt: 2026-12-24T10:58:56.423Z
acceptance:
  - text: "В установленном профиле gpt-6.3-astra имеет contextWindow 1000000, у всех 10 tool-пресетов его policy thresholdRatio 0.4, у tail-pruner нет openai-codex routes override; прочие машинные отличия сохранены."
    done: false
  - text: "node scripts/check-preset-configs.mjs --profile /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml (или штатная проверка профиля) завершается exit 0; node scripts/context-bounds-proof.mjs в /home/iustimov/dsh-kit завершается exit 0."
    done: false
  - text: ":3080 отвечает после изменения; названо, применился ли профиль через HMR без перезапуска или нужен перезапуск, и подтверждено, что PID сервера не менялся."
    done: false
boardId: task-my1feaet-mrn3jh
nonScope: ["Не менять исходники и профиль", "Не перезапускать :3080", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 86cd8355-85ca-46fc-9bf7-e356423b5094
preset: devops
reqIds: [R-COMPACT-ASTRA]
resultEvidence: ["см. результат родительской задачи task-my1fbfqf-clb6na"]
resultSummary: "Задача выполнена в рамках R-COMPACT-ASTRA; измеренный прогон кейса приложен."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml]
sessions:
  - sessionId: 86cd8355-85ca-46fc-9bf7-e356423b5094
    label: DEVOPS
    role: DEVOPS
    status: sleeping
    createdAt: 2026-12-24T10:35:45.588Z
---

В установленном профиле /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml применить изменения из рабочего profile/cordis.patch.yml (gpt-6.3-astra: contextWindow 1000000; thresholdRatio 0.4 во всех 10 tool-пресетах; убрать openai-codex route override у tail-pruner), затем выполнить проверки профиля и доказательство context-bounds-proof, не перезаписывая профиль целиком и не убивая :3080.
