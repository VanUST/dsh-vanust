import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const argv = process.argv.slice(2)
const value = (name, fallback) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : fallback
}
const OUT = resolve(value('--out', join(KIT, 'reports', 'presenter-proof')))
const JSON_ONLY = argv.includes('--json')
const NO_BROWSER = argv.includes('--no-browser')
const CSS = readFileSync(join(KIT, 'plugins', 'presentation', 'theme.css'), 'utf8')
/** The chart gutter the renderer used before 2026-11-20: a constant that clipped a long tick. */
const PRE_FIX_GUTTER = 62
/** A negative control replays the old defect on demand, so the check can be seen to fail. */
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''

const checks = []
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
  if (!JSON_ONLY) console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

/** A deck that exercises every slide type and every block the renderer knows. */
const DECK = {
  theme: 'ember',
  title: 'Проверка рендера презентации',
  lang: 'ru',
  foot: 'dsh-kit',
  slides: [
    {
      type: 'cover', kicker: 'проверка', title: 'Колода, собранная из спецификации',
      lede: 'Одна мысль на кадр, движение только там, где оно показывает изменение.',
      meta: ['2026-11-20', 'dsh-kit', 'presentation 0.2.0'],
    },
    {
      type: 'section', kicker: 'часть первая', title: 'Как устроен рендер',
      lede: 'Спецификация → один автономный документ.',
    },
    {
      kicker: 'карточки', title: 'Три карточки одного уровня',
      cards: [
        { title: 'Токены', text: 'Палитра, типографика и шаги сетки живут в одном слое.', color: 'info' },
        { title: 'Компоненты', text: 'Карточка, показатель, шаги, сравнение, график.', color: 'ok' },
        { title: 'Плеер', text: 'Клавиатура, фрагменты, обзор, заметки, печать.', color: 'violet' },
      ],
    },
    {
      kicker: 'показатели', title: 'Числа оживают на входе',
      kpis: [
        { value: '162', label: 'закрытых задач', color: 'ok' },
        { value: '93,8 %', label: 'промпта из кэша' },
        { value: '5', label: 'тем на выбор', color: 'info' },
      ],
      callout: { text: 'Число в плитке считается от нуля — читатель видит масштаб, а не только итог.', tone: 'info' },
    },
    {
      type: 'steps', kicker: 'порядок', title: 'Шаги открываются по одному',
      steps: [
        { title: 'Сначала показать состояние', text: 'Читатель должен увидеть, что было.' },
        { title: 'Потом — изменение', text: 'Один шаг на одно изменение.' },
        { title: 'Затем — вывод', text: 'Итог появляется последним.' },
      ],
    },
    {
      type: 'compare', kicker: 'сравнение', title: 'Было и стало',
      compare: {
        left: { head: 'было', title: 'Всё заново', text: 'Каждый запрос перечитывает тот же текст с нуля.', list: ['дорого', 'медленно'] },
        right: { head: 'стало', title: 'Из памяти', text: 'Готовая часть берётся из кэша, считается только хвост.', list: ['дешевле', 'быстрее'] },
      },
    },
    {
      type: 'chart', kicker: 'график', title: 'Столбики показывают разницу',
      chart: {
        kind: 'bar',
        data: [
          { label: 'без кэша', value: 100, tone: 'danger' },
          { label: 'с кэшем', value: 18, tone: 'ok' },
        ],
        caption: 'Время первого токена, условные единицы',
      },
    },
    {
      type: 'visual', kicker: 'схема', title: 'Схема остаётся схемой',
      visual: {
        svg: '<svg viewBox="0 0 720 260" role="img" aria-label="Префикс и хвост"><rect x="20" y="80" width="380" height="100" rx="12" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="420" y="80" width="180" height="100" rx="12" fill="none" stroke="var(--info)" stroke-width="2" stroke-dasharray="6 6"/><text x="210" y="140" text-anchor="middle" fill="var(--ink)" font-size="22">кэшируемый префикс</text><text x="510" y="140" text-anchor="middle" fill="var(--info)" font-size="18">хвост</text></svg>',
        caption: 'Слева — то, что считается один раз; справа — то, что каждый раз новое.',
      },
    },
    {
      kicker: 'списки', title: 'Таблица, цитата и мелочи',
      table: { header: ['слой', 'что делает'], rows: [['рендер', 'одна страница без сети'], ['темы', 'пять наборов токенов'], ['печать', 'слайд на страницу']] },
      quote: { text: 'Презентация — это порядок кадров, а не набор фактов.', by: 'правило рендера' },
    },
    {
      type: 'raw', title: 'Сырой слайд',
      html: '<div class="wrap" style="justify-content:center"><div class="kicker">raw</div><h2 class="title title--lg">Собственная разметка и движение</h2><p class="lede">Слайд raw принимает любой HTML, CSS и классический скрипт — выход для того, чего нет в спецификации.</p></div>',
    },
  ],
}

/** A board that exercises tiles, every chart kind and a status list. */
const BOARD = {
  theme: 'graphite',
  kicker: 'dsh-kit',
  title: 'Сводка проекта',
  subtitle: 'Показатели, графики и открытые вопросы на одном экране.',
  meta: ['обновлено 20.11.2026', 'источник: state/views'],
  tiles: [
    { value: '162', label: 'задач закрыто', delta: '+6', tone: 'ok' },
    { value: '154', label: 'требований', delta: '+9', tone: 'info' },
    { value: '76', label: 'проверок', tone: 'violet' },
    { value: '3', label: 'открытых задачи', delta: '-2', tone: 'danger', note: 'доска в работе' },
  ],
  charts: [
    { kind: 'bar', title: 'Задачи по статусам', unit: 'шт', data: [{ label: 'done', value: 162 }, { label: 'review', value: 4 }, { label: 'open', value: 3 }, { label: 'cancel', value: 82 }], foot: 'из state/views/index.json' },
    { kind: 'line', title: 'Требования по неделям', unit: 'шт', data: [{ label: '1', value: 98 }, { label: '2', value: 112 }, { label: '3', value: 121 }, { label: '4', value: 154 }], foot: 'прирост за ноябрь' },
    { kind: 'donut', title: 'Доля проверенных требований', data: [{ label: 'проверено', value: 71, tone: 'ok' }, { label: 'в работе', value: 83, tone: 'info' }], centerLabel: 'из 154' },
    { kind: 'sparkline', title: 'Активность по дням', data: [4, 9, 7, 12, 10, 18, 14, 20], foot: 'число задач за день' },
  ],
  lists: [
    { title: 'открытые риски', items: [{ label: 'нет проверки на живом сервере', value: 'high', tone: 'danger' }, { label: 'документация отстаёт', value: 'med', tone: 'warn' }, { label: 'шум в консоли MCP', value: 'low', tone: 'ok' }] },
    { title: 'роли', items: [{ label: 'orchestrator', value: 'активен', tone: 'ok' }, { label: 'presenter', value: 'новый', tone: 'info' }, { label: 'backend', value: 'активен', tone: 'ok' }] },
  ],
  foot: ['собрано 2026-11-20', 'dsh-kit · presentation 0.2.0'],
}

export { KIT, OUT, JSON_ONLY, NO_BROWSER, CSS, PRE_FIX_GUTTER, CONTROL, checks, check, DECK, BOARD }
