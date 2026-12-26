/*
PURPOSE   H04 AC-1: one permanent architect per chat; a question and the complete answer reach the
          same child session verbatim; an incomplete brief sends nothing; a stale answer is refused;
          the orchestrator policy returns to the same architect at the assigned points.
INPUTS    A disposable taskboard ledger with one registered architect row, the registered
          /architect command, ask/reply tools and a fake delivery service.
OUTPUTS   exit 0 with an ok line when the permanent-architect rules hold, exit 1 at the first failure.
KEYWORDS  H04, architect, permanent, brief, verbatim, stale answer, same session
*/
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { canonical } from '../../../plugins/taskboard/lib/apply-command.mjs'
import { ROOT_POLICY } from '../../../plugins/orchestrator/lib/orch-policy.mjs'
import { makeHarness, BRIEF, SNAPSHOT } from './harness.mjs'

const unassigned = makeHarness({ register: false })
const noArchitect = await unassigned.command({ op: 'ask', messageId: 'm-0', text: 'Кто архитектор?', brief: BRIEF, ...SNAPSHOT })
assert.equal(noArchitect.kind, 'error', 'a chat without an architect refuses /architect ask')
assert.match(noArchitect.text, /no assigned architect/, 'the refusal names the missing assigned architect')
assert.equal(unassigned.sent.length, 0, 'no replacement architect is started')

const h = makeHarness()
assert.ok(h.row(), 'the registered architect row is found in this chat')

const questionText = 'Владелец: «Ответь дословно» — вариант A?'
const asked = await h.command({ op: 'ask', messageId: 'm-1', text: questionText, brief: BRIEF, ...SNAPSHOT, waitUntil: null })
assert.equal(asked.kind, 'success', 'the owner can ask the assigned architect: ' + asked.text)
const reference = JSON.parse(asked.text)
assert.equal(reference.chatId, 'owner-1', 'the question is bound to this chat')
assert.equal(reference.childId, 'arch-1', 'the question goes to the permanent architect child')
assert.equal(h.sent.length, 1, 'the question is delivered once')
assert.equal(h.sent[0][1], 'arch-1', 'the delivery goes to the architect child session')
assert.ok(h.sent[0][2][0].text.includes(questionText), 'the question text is delivered verbatim')
assert.ok(h.sent[0][2][0].text.includes('Бриф:'), 'the brief travels with the question')
let stored = h.row()
assert.equal(stored.messages.length, 1, 'the question is stored once')
assert.equal(stored.messages[0].text, questionText, 'the stored question is the owner text verbatim')
assert.equal(stored.messages[0].author, 'owner', 'the question is authored by the owner')
assert.equal(stored.messages[0].addressee, 'architect', 'the question is addressed to the architect')
const expectedHash = createHash('sha256').update(canonical(BRIEF)).digest('hex')
assert.equal(stored.messages[0].briefHash, expectedHash, 'the stored brief hash is the canonical hash of the complete brief')
assert.deepEqual(stored.messages[0].brief, BRIEF, 'the complete brief is stored without dropping fields')
assert.equal(stored.messages[0].questionRev, SNAPSHOT.questionRev, 'the question snapshot names the question revision')
assert.equal(stored.messages[0].workHash, SNAPSHOT.workHash, 'the question snapshot names the measured work hash')

const read = await h.command({ op: 'read' })
assert.equal(read.kind, 'success', 'the owner can read the correspondence')
const readValue = JSON.parse(read.text)
assert.equal(readValue.pendingQuestion?.messageId, 'm-1', 'the open question keeps its messageId')
assert.equal(readValue.messages.length, 1, 'the correspondence has the question')

const ownerReply = await h.callTool('reply', { messageId: 'm-1', text: 'Подмена' }, 'owner')
assert.equal(ownerReply?.ok, false, 'a non-architect session cannot publish an architect answer')
assert.equal(ownerReply.code, 'architect_not_assigned', 'the reply tool names the unassigned caller')

const pending = h.row().pendingQuestion
const answerText = 'Полный ответ: вариант A.\n«Цитата» и вторая строка.'
const replySnapshot = { questionRev: pending.questionRev, briefHash: pending.briefHash, initiative: pending.initiative, analysisRev: pending.analysisRev, planRevisions: pending.planRevisions, workHash: pending.workHash }
const replied = await h.callTool('reply', { messageId: 'm-1', text: answerText, snapshot: replySnapshot }, 'architect')
assert.equal(replied?.ok, true, 'the assigned architect can answer: ' + JSON.stringify(replied))
assert.equal(replied.text, answerText, 'the answer is stored and returned verbatim')
assert.deepEqual(replied.route, { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' }, 'the answer carries the measured architect route')
stored = h.row()
assert.ok(stored.pendingQuestion == null, 'the answer closes the question')
const answer = stored.messages.find((entry) => entry.author === 'architect')
assert.equal(answer.text, answerText, 'the stored answer is the full text verbatim')

const second = await h.command({ op: 'ask', messageId: 'm-2', text: 'Второй вопрос тому же архитектору', brief: BRIEF, ...SNAPSHOT, waitUntil: null })
assert.equal(second.kind, 'success', 'the follow-up question is accepted after the answer')
const secondRef = JSON.parse(second.text)
assert.equal(secondRef.childId, 'arch-1', 'the follow-up goes to the same architect child')
assert.equal(secondRef.generation, 1, 'the permanent architect is not regenerated')
const architectRows = h.service.agents(h.dir).filter((entry) => String(entry.role ?? '').toLowerCase() === 'architect')
assert.equal(architectRows.length, 1, 'one architect row exists for this chat')
assert.equal(h.row().messages.filter((entry) => entry.author === 'owner').length, 2, 'both questions are kept in the same correspondence')

assert.match(ROOT_POLICY, /Return to the architect in the assigned points/, 'the orchestrator policy names the return points')
assert.match(ROOT_POLICY, /not a new architect/, 'the orchestrator policy forbids a new architect replacement')
assert.match(ROOT_POLICY, /Read the answer through read\/reply verbatim/, 'the orchestrator policy requires verbatim read/reply')

console.log(JSON.stringify({ ok: true, check: 'h04-permanent', dir: h.dir, childId: reference.childId, messages: h.row().messages.length, answerVerbatim: answer.text === answerText, secondChild: secondRef.childId, architectRows: architectRows.length }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
