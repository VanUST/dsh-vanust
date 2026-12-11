---
id: TASK-898
kind: task
title: "Маркет плагинов: включить бандл Discover в профиле web"
status: done
revision: 3
createdAt: 2026-12-11T17:23:06.084Z
updatedAt: 2026-12-11T17:24:54.114Z
acceptance:
  - text: "--dump-config показывает plugin-market и ui-plugin-market и не сообщает о пропущенном бандле"
    done: false
  - text: "живой сервер :3092 отдаёт вкладку Discover в Plugins"
    done: false
  - text: "make verify не добавляет находок от этой правки: два его отказа (docs/OWNER-BRIEF.md не зарегистрирован, PLAN.md просмотрен до коммита GUIDE) уже есть в HEAD"
    done: false
boardId: task-mxj97ygi-ng71pf
chore: true
choreReason: "прямая просьба владельца установить маркет плагинов; это настройка состава профиля, нового требования продукта нет"
inline: true
nonScope: ["plugins/** — маркет не плагин кита", "profile/cordis.patch.yml — подключается бандлом, без строк в патче"]
resultEvidence: ["profile/package.json: bundles [dsh-base, dsh-web-app, dsh-experimental-plugin-market-bundle]; живой $DSH_HOME/profiles/web/package.json — тот же список (сравнение JSON: same=true)", "node <dsh>/lib/bin.js --profile web --dump-config → строки plugin-market: '@deepseek-ai/dsh-plugin-market', ui-plugin-market: '@deepseek-ai/dsh-client-ui-plugin-market', tool-plugin-market в пресетах; exit 0, пропущенных бандлов нет", "альтернативный сервер :3092 поднялся без ошибок; Playwright: в Plugins есть вкладка «Откройте для себя», панель — «Индексы плагинов ещё не добавлены»", "make verify: 22/22 portability PASS, boundaries ok; documentation gate FAIL только по двум находкам, которые есть в HEAD: git ls-tree HEAD docs/OWNER-BRIEF.md → blob 6afcad2, строка PLAN.md в HEAD:docs/INDEX.md reviewed=2026-12-05, git log -1 --format=%cs -- docs/GUIDE.md → 2026-12-06"]
resultSummary: "Бандл @deepseek-ai/dsh-experimental-plugin-market-bundle добавлен в список бандлов канонического профиля кита (profile/package.json) и в живой профиль web. Композиция показывает plugin-market и ui-plugin-market, живой сервер на :3092 отдаёт вкладку «Откройте для себя» на странице плагинов. Вкладка пуста, пока владелец не добавит адрес индекса. docs/GUIDE.md §1.1 называет третий бандл."
scope: [profile/package.json, docs/GUIDE.md, "$DSH_HOME/profiles/web/package.json"]
steps: ["добавить бандл в profile/package.json кита", "повторить в живом профиле web", "проверить --dump-config", "проверить живой запуск :3092 и вкладку Discover", "добавить бандл в описание слоёв в docs/GUIDE.md", "прогнать make verify"]
stepsDone: 6
---

В профиле web появляется вкладка Discover на странице плагинов и инструмент plugin_market: бандл @deepseek-ai/dsh-experimental-plugin-market-bundle добавлен в список бандлов канонического профиля кита и живого профиля, композиция и живой запуск подтверждают вкладку.
