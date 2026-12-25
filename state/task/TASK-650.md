---
id: TASK-650
kind: task
title: "R-H60/DEVOPS — установить исправленный снимок защиты доказательств"
status: review
revision: 5
createdAt: 2026-12-22T13:35:02.592Z
updatedAt: 2026-12-22T13:38:07.316Z
acceptance:
  - text: "Названы sha256, команды/вывод/коды, статус :3080 и что не проверено."
    done: false
boardId: task-mxyqx8by-ejw8k4
nonScope: ["Не останавливать и не перезапускать :3080; не менять profile/cordis.patch.yml, state, проектную документацию; не выводить секреты", "Временный инстанс только на альтернативном порту и с отдельным DSH_HOME/профилем"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 18a68229-f660-4f3d-a74c-4a7d95c8dd2a
preset: devops
reqId: R-H60
reqIds: [R-H60]
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-proof-guard/, /tmp/proof-guard-install/]
sessions:
  - sessionId: 18a68229-f660-4f3d-a74c-4a7d95c8dd2a
    label: DEVOPS
    role: DEVOPS
    status: sleeping
    createdAt: 2026-12-21T14:55:21.580Z
---

Установить исправленный plugins/proof-guard/lib/policy.mjs (и нужные файлы пакета) в установленный профиль @cc/dsh-proof-guard (/home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-proof-guard/) с резервной копией старого файла в /tmp/proof-guard-install/; не менять ничего кроме пакета proof-guard и не перезапускать работающий :3080 (PID 1976461). Проверить: sha256 установленного policy.mjs совпадает с исходником; пакет импортируется; временный инстанс на альтернативном порту (не :3080, throwaway DSH_HOME/профиль или копия; не трогать :3080) загружает новую версию и не показывает чтения всех .pth при bash тестера — если временный инстанс поднять нельзя, назвать причину. Записать текущий RSS/CPU :3080 до/после установки и что процесс продолжает работать. Вернуть команды/вывод/коды, sha256, статус :3080 и что не проверено.
