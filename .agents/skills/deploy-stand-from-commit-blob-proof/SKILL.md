---
name: "deploy-stand-from-commit-blob-proof"
description: "Deploy the autolabel stand from a git-commit snapshot instead of the working tree: mirror.sh ships foreign uncommitted bytes, rsync -c breaks verify-deployed mtimes, and only blob comparison proves what a container runs."
whenToUse: "Before any `make mirror` / stand deploy in autolabel while the working tree is dirty or several agents are mid-edit, and whenever verify-deployed disagrees with what the container actually runs."
metadata:
  evolvedFrom: "autolabel_pipeline, 2026-11-26: stand held uncommitted watermark detector bytes while verify-deployed was green; delivery from `git archive HEAD` + per-COPY blob check gave 13/14 services byte-identical (filter differed only in /app/weights/README.md); mtime restore was required or all 14 services reported STALE; --delete would have removed 1174 never-committed paths."
  evolvedAt: "2026-11-26T11:00:33.292Z"
---

# Выкатка стенда из коммита, а не из рабочего дерева (autolabel)

## Когда применять

Любая выкатка на стенд `cnn` (`/SSD/pkrv/autolabel`, выделенный демон), особенно при нескольких параллельных исполнителях, когда в рабочем дереве есть чужие незакоммиченные правки.

## Почему это обязательно

`deploy/mirror.sh` берёт источником **рабочее дерево** (`rsync "$REPO_ROOT/"`). Если просто вызвать `make mirror`, на стенд уедут **чужие незакоммиченные байты**, и служба начнёт работать не с тем, что в истории. Это уже случалось: на стенде оказались незакоммиченные детектор водяных знаков, debug-ui и скрипты сборки.

## Процедура

1. **Определи HEAD и что в нём есть:**
   ```
   git rev-parse --short HEAD
   git cat-file -e HEAD:<path>; git status --porcelain -- <path>
   ```
   Для каждого служебного пути проверь, что он **в HEAD** и **чист**. Не до-коммичивай «на всякий случай» — сначала посмотри, что уже закоммичено предыдущими кругами.

2. **Сделай снимок коммита, а не копию дерева:**
   ```
   git archive --format=tar HEAD | tar -x -C /tmp/snap-<sha>
   ```

3. **Доставь снимок с сохранением прав и без удаления:**
   ```
   rsync -rlpt -c --stats <исключения из deploy/mirror.sh> /tmp/snap-<sha>/ cnn:/SSD/pkrv/autolabel/
   ```
   **Без `--delete`.** На стенде живёт состояние, которого нет в git (735 файлов `benchmarks/`, `envs/*.env`, кеши): удаление снесёт чужие данные.

4. **Сверь содержимое по блобам коммита, а не по времени:**
   ```
   git ls-tree -r --name-only HEAD | while read p; do echo "$(git rev-parse HEAD:"$p")  $p"; done > /tmp/manifest
   ssh cnn 'cd /SSD/pkrv/autolabel && sha256sum -c /tmp/manifest.sha'
   ```
   Ожидаемые «провалы», которые не являются расхождением: пути, которые зеркало не доставляет (`reports/`, `media_paths/`), и **симлинки** (mode 120000 — их блоб есть текст ссылки).

5. **Собери поимённо** — одна служба за вызов, без пачки:
   ```
   bash scripts/build_services.sh <service>
   ```
   Пачка падает на первом отсутствующем базовом образе и отменяет остальные.

6. **Пересоздай поимённо:**
   ```
   docker compose --env-file ./data/config/compose.env up -d --no-deps --no-build --force-recreate <service>
   ```

7. **Докажи, что в контейнере лежит то, что в коммите** — по каждому пути `COPY`, не на выборку. Это единственное доказательство: `make verify-deployed` сравнивает **время**, и он был зелёным, пока служба несла незакоммиченный файл.

8. **Почини mtime, иначе проверка соврёт:** `rsync` обновляет mtime даже одинаковых файлов на время из `git archive` (время коммита), после чего `make verify-deployed` объявляет STALE **все** службы. Верни mtime из рабочего дерева:
   ```
   rsync -rlpt --size-only <snap>/ cnn:/SSD/pkrv/autolabel/
   ```
   Для файлов, у которых на стенде байты коммита, а mtime свежий от чужих правок, поставь время их последнего коммита (`git log -1 --format=%cd -- <path>`).

## Признаки, что ты сделал не то

- `git status` на стенде показывает изменённые файлы, которых нет в HEAD → приехали чужие байты.
- `make verify-deployed` STALE по всем службам сразу после доставки → это mtime, не код.
- После сборки образ совпал по id с прежним → собирать было нечего, проверь блобы.

## Что осталось починить в самом инструменте

Пока `deploy/mirror.sh` читает рабочее дерево, повторить ошибку может любой. Правильный режим — источник `git archive HEAD` плюс запись в `deploy.json` (`git_dirty: no`), чтобы штамп описывал развёрнутое.
