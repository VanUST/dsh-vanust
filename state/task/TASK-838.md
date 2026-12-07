---
id: TASK-838
kind: task
title: "ARCH-PHONE-1: где живёт адрес tailnet, чтобы пережить сходимость"
status: done
revision: 4
createdAt: 2026-12-06T14:55:53.315Z
updatedAt: 2026-12-06T14:59:48.976Z
acceptance:
  - text: "В docs/analysis/phone-access.json есть решение вида ARCH- с id, решением, причиной, отвергнутыми альтернативами и requirementIds: ['R-1']"
    done: false
  - text: "Решение называет владельца машинного адреса и точку, где он вычисляется; отвергнутые варианты названы с причиной (в т.ч. вариант «только --trusted-host в обёртке» — перезапуск с панели не передаёт флаг)"
    done: false
  - text: "Названы компоненты и инварианты, которые решение сохраняет, и проверка, доказывающая его (что именно запускается и что должно быть в результате)"
    done: false
  - text: "Назван путь отката: что вернуть, если сходимость начнёт ломать профиль без tailscale"
    done: false
  - text: "Запись остаётся ready, требования не подтверждаются этой задачей; документ ARCHITECTURE.md не переписывается без нужды — если меняется владелец адреса, добавлена строка о сходимости"
    done: false
boardId: task-mxbyrix3-zk4whj
nonScope: ["Реализация в scripts/kit-update.mjs и install.ps1", "Перезапуск харнесса и установка", "Подтверждение R-1", "Автозапуск: только вопрос владельцу"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 85a2a16e-4c0b-4e5c-88fa-c65123cb1651
preset: architect
reqIds: [REQ-352]
resultEvidence: ["docs/ARCHITECTURE.md:34 — строка о владельце адреса: сходимость кита пишет адрес tailnet в trustedHosts", "docs/analysis/phone-access.json rev 6, decisions[0] ARCH-PHONE-1: владелец — сходимость кита; имя из tailscale status --json Self.DNSName; отвергнуты плейсхолдер, --trusted-host в обёртке, отдельный машинный слой; откат — restore из бэкапа сходимости", "Приёмка реализации задана: два apply на временном доме, строка не дублируется; без tailscale — exit 0; защищённый запрос 401/403 на отдельном харнессе"]
resultSummary: "Решение ARCH-PHONE-1 принято и записано в запись анализа: адрес tailnet вычисляет сходимость кита из состояния Tailscale и пишет в trustedHosts профиля читаемого дома; при отсутствии имени профиль остаётся валидным; откат — restore из бэкапа сходимости."
role: ARCHITECT
scope: [docs/analysis/phone-access.json, docs/ARCHITECTURE.md]
sessions:
  - sessionId: 85a2a16e-4c0b-4e5c-88fa-c65123cb1651
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
---

Принять архитектурное решение: где живёт машинно-специфичный адрес tailnet, который предохранитель /api принимает, чтобы он переживал kit-update --apply, перезапуск харнесса и перезагрузку ПК. Сейчас он записан только в установленном профиле, а сходимость перезаписывает профиль из кита — после следующей сходимости телефон получит 403. Записать решение в docs/analysis/phone-access.json: решение, причина, отвергнутые альтернативы, компоненты и инварианты, проверка, откат.
