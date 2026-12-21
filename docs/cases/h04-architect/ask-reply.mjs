/*
PURPOSE   H04 AC-2 and AC-1: tool ask/reply carry the question and the complete answer verbatim, one
          open question per assignment, a repeat of messageId leaves no duplicate and no new
          delivery, waitUntil overdue is only a mark, a stale snapshot is refused, and an incomplete
          brief sends nothing.
INPUTS    A disposable taskboard ledger with a registered architect, tool ask/reply and a fake
          delivery service that records what was sent.
OUTPUTS   exit 0 with an ok line when the ask/reply rules hold, exit 1 at the first failure.
KEYWORDS  H04, ask, reply, verbatim, duplicate messageId, waitUntil, overdue, stale snapshot, brief
*/
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { makeHarness, BRIEF, SNAPSHOT } from './harness.mjs'

const h = makeHarness()
const incomplete = await h.callTool('ask', { messageId: 'q-bad', text: 'Неполный бриф', brief: { ...BRIEF, check: '' } })
assert.equal(incomplete?.ok, false, 'tool ask refuses an incomplete brief')
assert.equal(incomplete.code, 'architect_brief_incomplete', 'the incomplete brief refusal is named')
assert.match(incomplete.message, /check/, 'the missing brief field is named')
assert.equal(h.sent.length, 0, 'an incomplete brief sends nothing')

const questionText = 'Оркестратор: какой вариант принять? «Дословно»\nвторая строка'
const asked = await h.callTool('ask', { messageId: 'q-1', text: questionText, brief: BRIEF, snapshot: SNAPSHOT, waitUntil: '2020-01-01T00:00:00.000Z' })
assert.equal(asked?.ok, true, 'the orchestrator can ask the assigned architect: ' + JSON.stringify(asked))
assert.equal(asked.childId, 'arch-1', 'the ask goes to the permanent architect child')
assert.equal(asked.questionId, 'q-1-q-1', 'the question id names the generation and messageId')
assert.equal(h.sent.length, 1, 'the question is delivered once')
assert.ok(h.sent[0][2][0].text.startsWith(questionText + '\n\nБриф:\n'), 'the question text is sent verbatim before the brief')
assert.equal(h.row().pendingQuestion.messageId, 'q-1', 'the open question is stored')

const duplicate = await h.callTool('ask', { messageId: 'q-1', text: questionText, brief: BRIEF, snapshot: SNAPSHOT, waitUntil: '2020-01-01T00:00:00.000Z' })
assert.equal(duplicate?.ok, true, 'the repeat of messageId is answered idempotently')
assert.equal(duplicate.duplicate, true, 'the repeat is marked as a duplicate')
assert.equal(duplicate.questionId, asked.questionId, 'the repeat returns the same questionId')
assert.equal(h.sent.length, 1, 'the repeat sends nothing new')
assert.equal(h.row().messages.length, 1, 'the repeat stores no duplicate question')

const busy = await h.callTool('ask', { messageId: 'q-2', text: 'Второй открытый вопрос', brief: BRIEF, snapshot: SNAPSHOT })
assert.equal(busy?.ok, false, 'a second open question is refused')
assert.equal(busy.code, 'architect_busy_question', 'the one-open-question refusal is named')
assert.equal(h.sent.length, 1, 'the refused second question sends nothing')

// The ask tool works from the root session only; a child session cannot open a second conversation.
const childAsk = await h.callTool('ask', { messageId: 'q-child', text: 'Вопрос из дочерней сессии', brief: BRIEF, snapshot: SNAPSHOT }, 'architect')
assert.equal(childAsk?.ok, false, 'a child session cannot call the ask tool')
assert.equal(childAsk.code, 'ask_root_only', 'the non-root refusal is named ask_root_only')
assert.equal(h.sent.length, 1, 'the refused child ask sends nothing')
assert.equal(h.row().messages.length, 1, 'the refused child ask stores no duplicate question')

const readOpen = await h.command({ op: 'read' })
const openValue = JSON.parse(readOpen.text)
assert.equal(openValue.pendingQuestion?.messageId, 'q-1', 'the question stays open before the answer')
assert.equal(openValue.pendingQuestion?.overdue, true, 'an expired waitUntil marks the question overdue')
assert.equal(h.row().pendingQuestion !== null, true, 'the overdue mark does not close the question')

const pending = h.row().pendingQuestion
const snapshotOf = (pendingRow, overrides = {}) => ({
  questionRev: pendingRow.questionRev,
  briefHash: pendingRow.briefHash,
  initiative: pendingRow.initiative,
  analysisRev: pendingRow.analysisRev,
  planRevisions: pendingRow.planRevisions,
  workHash: pendingRow.workHash,
  ...overrides,
})
const stale = await h.callTool('reply', { messageId: 'q-1', text: 'Ответ к старой версии', snapshot: snapshotOf(pending, { questionRev: pending.questionRev + 1 }) }, 'architect')
assert.equal(stale?.ok, false, 'an answer to a stale snapshot is refused')
assert.equal(stale.code, 'architect_answer_stale', 'the stale answer refusal is named')
assert.equal(h.row().pendingQuestion?.messageId, 'q-1', 'the stale answer leaves the question open')

const answerText = 'Ответ архитектора: вариант A.\nПричина: «контракт не меняется».\n\nПолный текст без сокращений.'
const answered = await h.callTool('reply', { messageId: 'q-1', text: answerText, snapshot: snapshotOf(pending) }, 'architect')
assert.equal(answered?.ok, true, 'the assigned architect can answer the open question: ' + JSON.stringify(answered))
assert.equal(answered.text, answerText, 'the answer text is returned verbatim')
assert.deepEqual(answered.route, { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' }, 'the answer stores the measured route')
const rowAfter = h.row()
assert.ok(rowAfter.pendingQuestion == null, 'the answer closes the open question')
const storedAnswer = rowAfter.messages.find((entry) => entry.author === 'architect')
assert.equal(storedAnswer.text, answerText, 'the stored answer is verbatim')
assert.equal(storedAnswer.overdue, true, 'the answer records that the question was overdue')
assert.equal(storedAnswer.addressee, 'owner', 'the answer is addressed to the owner')

const repeatReply = await h.callTool('reply', { messageId: 'q-1', text: answerText, snapshot: snapshotOf(pending) }, 'architect')
assert.equal(repeatReply?.ok, true, 'a repeat of the answered messageId is idempotent')
assert.equal(repeatReply.duplicate, true, 'the repeat answer is marked as a duplicate')
assert.equal(repeatReply.text, answerText, 'the repeat returns the stored answer verbatim')
assert.equal(h.row().messages.filter((entry) => entry.author === 'architect').length, 1, 'the repeat stores no duplicate answer')

const readClosed = await h.command({ op: 'read' })
const closedValue = JSON.parse(readClosed.text)
assert.equal(closedValue.pendingQuestion, null, 'no question is open after the answer')
assert.equal(closedValue.overdue, false, 'no open question means no overdue mark')
assert.equal(closedValue.messages.find((entry) => entry.author === 'architect')?.text, answerText, 'read returns the complete answer verbatim')

const second = await h.callTool('ask', { messageId: 'q-3', text: 'Следующий вопрос', brief: BRIEF, snapshot: SNAPSHOT })
assert.equal(second?.ok, true, 'a new question is accepted after the answer: ' + JSON.stringify(second))
assert.equal(second.childId, 'arch-1', 'the next question goes to the same architect child')
assert.equal(second.questionId, 'q-1-q-3', 'the next question gets its own id')

console.log(JSON.stringify({ ok: true, check: 'h04-ask-reply', dir: h.dir, questionId: asked.questionId, duplicateAsk: duplicate.duplicate, busyRefused: busy.code, overdue: openValue.pendingQuestion.overdue, staleRefused: stale.code, replyVerbatim: storedAnswer.text === answerText, duplicateReply: repeatReply.duplicate, nextChild: second.childId, sent: h.sent.length, childAsk: childAsk.code }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
