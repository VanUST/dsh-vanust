---
name: "jinja-macro-import-without-context"
description: "A menu or block that exists in the deployed template but renders zero elements: check Jinja macro imports for `with context` before blaming the cache, the deploy or a handler."
whenToUse: "Use when a partial renders nothing although the file is deployed and current; especially when a context processor \"should\" be supplying the variable."
metadata:
  evolvedFrom: "session e45098b0 (autolabel_pipeline): theme control absent on the stand, buttons: 0 while the container template carried 5; cause was `{% from \"_shell.html\" import topbar %}` without `with context` in five templates; fixed and proven with 1 menu / 3 buttons on four pages and a click-persisted theme."
  evolvedAt: "2026-11-12T17:25:11.659Z"
---

# A Jinja/Flask menu that is in the template but renders zero elements

## Symptom

A block of markup exists in a template, the deployed file in the container is the current one, the process started after the file - and the rendered page contains **zero** elements from that block. In this case: a profile menu with 3 menu blocks and 5 theme buttons in `_ui_user.html` rendered `0` on every page, while `grep` in the container found the markup 3-5 times.

## The two causes, in the order that hides them

1. **Macro import without `with context`.** A template does
   `{% from "_shell.html" import topbar %}` and the macro body includes another template whose content is guarded by a context variable. Without `with context`, the macro sees only its arguments and the template globals - **not** the variables a context processor injects. The guard is false, the include renders nothing, and no error is raised.

   ```jinja
   {# broken: the macro cannot see context-processor variables #}
   {% from "_shell.html" import topbar %}
   {{ topbar() }}

   {# fixed #}
   {% from "_shell.html" import topbar with context %}
   ```

2. **The context value genuinely is never supplied.** Check before assuming:
   `grep -rn "context_processor\|ui_user\s*=" web/*.py` - if a processor exists, cause 1 is the one to test; if nothing supplies it, add the processor (additively) instead.

## Procedure

1. Reproduce with counts, not impressions:
   `curl -b <cookie> <page> | grep -c 'ui-profile-menu'` → `0`, against
   `docker exec <c> grep -c 'ui-profile-menu' /app/web/templates/_ui_user.html` → `3`.
   A file that exists and a page that renders nothing is either a guard or a cache.

2. Rule out the stale cache **first**: compare the file's mtime against the container process start (`docker ps --format '{{.Status}}'`, or `docker inspect -f '{{.State.StartedAt}}'`). If the process is newer than the file, it is not a cache.

3. Find the guard: read the first line of the partial. `{% if ui_user is defined and ui_user %}` is the classic shape.

4. Decide the cause:
   - `grep -n "context_processor" db-ui/web/*.py` finds a processor → **cause 1**. Fix the import lines of every template that renders the shell.
   - no processor → **cause 2**. Add one `@app.context_processor` that returns the identity and the theme list, additively, leaving every existing guard in place.

5. Fix every import of that macro in one sweep - the defect returns page by page otherwise:
   `grep -rn 'from "_shell.html" import' web/templates/` and add `with context` to each.

6. Prove it on **several** pages, not one (the gallery may pass while the queue does not): count the menu and the buttons per page in a real browser, then exercise the control itself (click → attribute changes → reload keeps it).

## Traps found alongside

- A session-authenticated page can have Flask-Login's `current_user` anonymous while the session identity exists; the processor then needs a fallback `auth.current_identity()`, and any `is_superuser` must be guarded for a `None` user.
- Do not delete the template guard when adding the processor: legacy partials include the same file directly and rely on it.
- A macro import is a **contract**: note it in the docstring or the task note, because the next author adding a page will forget it and the menu will vanish silently on that page only.

## Why this is worth a skill

It cost a full session of reconnaissance and looked like a cache bug, a deploy bug and a handler bug in turn. The check is four commands and the fix is one word per import line.
