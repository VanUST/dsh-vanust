import { AUTHORITY_APPROVAL_KEYS, AUTHORITY_DOCUMENT_KEYS, AUTHORITY_KINDS, AUTHORITY_MESSAGE_KEYS, AUTHORITY_OWNER_FOREIGN_KEYS, AUTHORITY_SOURCE_KEYS, CHANGE_CLASSES, CONTRACT_CHANGES, EVIDENCE_KEYS, LIMITS, RECORD_STATUSES, REQUIREMENT_KINDS, REQUIREMENT_STATUSES, REQUIREMENT_TIERS, TOP_LEVEL_KEYS, TRACE_STATUSES, plainObject } from '../store.mjs'
/**
 * PURPOSE
 *   Validate a normalized record: every finding in one pass, ok when none is an error.
 * INPUTS
 *   raw - the record to validate; options - allowAmbiguousOwnership/requireContent/enforceLimits/tolerateUnknownKeys.
 * OUTPUTS
 *   {ok, findings} - findings carry code, severity, path and message.
 * KEYWORDS
 *   validation, findings, strict, record
 */
export function validateStrict(raw, options = {}) {
  const findings = []
  const add = (code, path, message, extra) => findings.push({ code, path, message, severity: 'error', ...(extra === undefined ? {} : extra) })
  // E-W1 / E-D8: A READER TOLERATES WHAT A NEWER WRITER ADDED. With this option an unknown key is
  // a named WARNING, so a record written by a newer shape stays readable by an older reader (the
  // quoteHash crash: a newer plugin wrote it, an older one could not read the record at all). The
  // option is never passed on a WRITE: every write keeps the strict refusal below.
  const tolerant = options.tolerateUnknownKeys === true
  const unknownKey = (path, key, label) => {
    if (tolerant) {
      findings.push({ code: 'unknown_key', path, message: `${label} "${key}" was written by a newer shape; this reader ignores it and keeps the record readable`, severity: 'warning', key })
      return
    }
    add('unknown_key', path, `${label} "${key}"`)
  }
  if (!plainObject(raw)) {
    add('invalid_type', '', 'the record must be a JSON object')
    return { ok: false, findings }
  }
  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.has(key)) unknownKey(key, key, 'unknown top-level key')
  }
  const keys = (value, path, allowed) => {
    if (!plainObject(value)) {
      add('invalid_type', path, 'must be an object')
      return null
    }
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) unknownKey(path === '' ? key : `${path}.${key}`, key, 'unknown key')
    }
    return value
  }
  const object = (parent, key, path) => {
    const value = parent[key]
    if (value === undefined || value === null) return null
    if (!plainObject(value)) {
      add('invalid_type', path, 'must be an object')
      return null
    }
    return value
  }
  const list = (parent, key, path) => {
    const value = parent[key]
    if (value === undefined) return []
    if (!Array.isArray(value)) {
      add('invalid_type', path, 'must be an array')
      return []
    }
    return value
  }
  const enforcing = options.enforceLimits !== false
  const string = (parent, key, path, required = false, max = 0) => {
    const value = parent[key]
    if (value === undefined) {
      if (required && options.requireContent !== false) add('missing_field', path, 'is required')
      return ''
    }
    if (typeof value !== 'string') {
      add('invalid_type', path, 'must be a string')
      return ''
    }
    const text = value.trim()
    if (text === '' && required && options.requireContent !== false) add('missing_field', path, 'must not be empty')
    if (max > 0 && enforcing && text.length > max) {
      add('limit_exceeded', path, `must be at most ${max} UTF-16 code units (got ${text.length})`, { max, actual: text.length })
    }
    return text
  }
  const strings = (parent, key, path, max = 0) => {
    const value = parent[key]
    if (value === undefined) return []
    if (!Array.isArray(value)) {
      add('invalid_type', path, 'must be an array of strings')
      return []
    }
    for (let at = 0; at < value.length; at += 1) {
      if (typeof value[at] !== 'string') add('invalid_type', `${path}[${at}]`, 'must be a string')
    }
    if (max > 0 && enforcing && value.length > max) {
      add('limit_exceeded', path, `must have at most ${max} items (got ${value.length})`, { max, actual: value.length })
    }
    return value.filter((entry) => typeof entry === 'string')
  }
  const unique = (rows, path) => {
    const seen = new Set()
    for (let at = 0; at < rows.length; at += 1) {
      // Ids are compared AFTER the same trim the normalizer applies, so " REQ-1 " and
      // "REQ-1" are the duplicate they become on write, reported in this same response.
      const id = typeof rows[at]?.id === 'string' ? rows[at].id.trim() : ''
      if (id === '') continue
      if (seen.has(id)) add('duplicate_id', `${path}[${at}].id`, `duplicate id "${id}"`)
      seen.add(id)
    }
    return seen
  }
  // title and requestedSolution are semantic content too: same limit rule, same refusal.
  string(raw, 'title', 'title', false, LIMITS.title)
  string(raw, 'requestedSolution', 'requestedSolution', false, LIMITS.requestedSolution)
  const status = raw.status === undefined ? 'draft' : string(raw, 'status', 'status')
  if (!RECORD_STATUSES.includes(status)) add('invalid_enum', 'status', `status must be one of ${RECORD_STATUSES.join(', ')}`)
  if (raw.id !== undefined && string(raw, 'id', 'id') === '') add('missing_field', 'id', 'must not be empty')
  // businessOutcome
  const business = object(raw, 'businessOutcome', 'businessOutcome')
  if (business !== null) {
    keys(business, 'businessOutcome', ['problem', 'outcome', 'successMetrics'])
    string(business, 'problem', 'businessOutcome.problem', false, LIMITS.outcomeText)
    string(business, 'outcome', 'businessOutcome.outcome', false, LIMITS.outcomeText)
    strings(business, 'successMetrics', 'businessOutcome.successMetrics', LIMITS.successMetrics)
  }
  // process {current,target}
  const process = object(raw, 'process', 'process')
  const processIds = new Set()
  if (process !== null) {
    keys(process, 'process', ['current', 'target'])
    for (const section of ['current', 'target']) {
      const rows = list(process, section, `process.${section}`)
      for (let at = 0; at < rows.length; at += 1) {
        const path = `process.${section}[${at}]`
        const item = keys(rows[at], path, ['id', 'name', 'actors', 'steps'])
        if (item === null) continue
        const id = string(item, 'id', `${path}.id`, true)
        if (id !== '') {
          if (processIds.has(id)) add('duplicate_id', `${path}.id`, `duplicate process id "${id}" across process.current/process.target`)
          processIds.add(id)
        }
        string(item, 'name', `${path}.name`, true, LIMITS.processName)
        strings(item, 'actors', `${path}.actors`, LIMITS.processActors)
        strings(item, 'steps', `${path}.steps`, LIMITS.processSteps)
      }
    }
  }

  // requirements
  const requirementIds = new Set()
  const requirements = list(raw, 'requirements', 'requirements')
  for (let at = 0; at < requirements.length; at += 1) {
    const path = `requirements[${at}]`
    // E-W2a: `expectedRev` is a delta's CONTROL field (the record revision the row was read at),
    // accepted here so a one-field delta passes validation, and never stored: mergePatchByIds strips
    // it after the compare-and-set.
    const item = keys(requirements[at], path, ['id', 'kind', 'text', 'acceptance', 'status', 'capability', 'newRequirementWhy', 'reason', 'tier', 'source', 'expiresAt', 'ownerQuote', 'ownerReview', 'by', 'build', 'provenAt', 'criteriaHash', 'criteria', 'draft', 'archivedAt', 'archiveReason', 'updatedAt', 'expectedRev', 'version', 'forecast', 'falsification'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') requirementIds.add(id)
    if (item.version !== undefined && (!Number.isSafeInteger(item.version) || item.version < 1)) add('invalid_value', `${path}.version`, 'version must be an integer of at least 1')
    const kind = string(item, 'kind', `${path}.kind`, true).toUpperCase()
    if (kind !== '' && !REQUIREMENT_KINDS.includes(kind)) add('invalid_enum', `${path}.kind`, `kind must be one of ${REQUIREMENT_KINDS.join(', ')}`)
    string(item, 'text', `${path}.text`, false, LIMITS.requirementText)
    strings(item, 'acceptance', `${path}.acceptance`, LIMITS.acceptance)
    string(item, 'capability', `${path}.capability`, false, LIMITS.capability)
    string(item, 'newRequirementWhy', `${path}.newRequirementWhy`, false, LIMITS.newRequirementWhy)
    string(item, 'forecast', `${path}.forecast`, false, LIMITS.forecast)
    string(item, 'falsification', `${path}.falsification`, false, LIMITS.falsification)
    const reqStatus = item.status === undefined ? 'unverified' : string(item, 'status', `${path}.status`)
    if (!REQUIREMENT_STATUSES.includes(reqStatus)) add('invalid_enum', `${path}.status`, `status must be one of ${REQUIREMENT_STATUSES.join(', ')}`)
    string(item, 'reason', `${path}.reason`, false, LIMITS.reason)
    const tier = string(item, 'tier', `${path}.tier`)
    if (tier !== '' && !REQUIREMENT_TIERS.includes(tier)) add('invalid_enum', `${path}.tier`, `tier must be one of ${REQUIREMENT_TIERS.join(', ')}`)
    string(item, 'expiresAt', `${path}.expiresAt`)
    string(item, 'ownerQuote', `${path}.ownerQuote`, false, LIMITS.reason)
    string(item, 'by', `${path}.by`)
    if (item.expectedRev !== undefined && !Number.isSafeInteger(item.expectedRev)) {
      add('invalid_type', `${path}.expectedRev`, 'must be an integer revision: the rev the delta was read at')
    }
    string(item, 'provenAt', `${path}.provenAt`)
    string(item, 'criteriaHash', `${path}.criteriaHash`)
    if (item.ownerReview !== undefined && typeof item.ownerReview !== 'boolean') add('invalid_type', `${path}.ownerReview`, 'must be a boolean')
    const source = object(item, 'source', `${path}.source`)
    if (source !== null) {
      keys(source, `${path}.source`, AUTHORITY_SOURCE_KEYS)
      // The legacy pair stays optional here: a source written before CT-AUTHORITY carries both,
      // and a new basis names its kind instead of claiming an author in `by`.
      const by = string(source, 'by', `${path}.source.by`)
      if (by !== '' && by !== 'owner' && by !== 'agent') add('invalid_enum', `${path}.source.by`, "source.by must be 'owner' or 'agent'")
      const quote = string(source, 'quote', `${path}.source.quote`, false, LIMITS.reason)
      const kind = string(source, 'kind', `${path}.source.kind`)
      if (kind !== '' && !AUTHORITY_KINDS.includes(kind)) add('invalid_enum', `${path}.source.kind`, `source.kind must be one of ${AUTHORITY_KINDS.join(', ')}`)
      const quoteHash = string(source, 'quoteHash', `${path}.source.quoteHash`)
      string(source, 'capturedAt', `${path}.source.capturedAt`)
      string(source, 'specHash', `${path}.source.specHash`)
      const basisMessage = (value, at) => {
        if (value === null) return
        keys(value, at, AUTHORITY_MESSAGE_KEYS)
        string(value, 'sessionId', `${at}.sessionId`)
        string(value, 'messageId', `${at}.messageId`)
      }
      basisMessage(object(source, 'message', `${path}.source.message`), `${path}.source.message`)
      const document = object(source, 'document', `${path}.source.document`)
      if (document !== null) {
        keys(document, `${path}.source.document`, AUTHORITY_DOCUMENT_KEYS)
        string(document, 'path', `${path}.source.document.path`)
        string(document, 'sha256', `${path}.source.document.sha256`)
        string(document, 'section', `${path}.source.document.section`)
      }
      const approval = object(source, 'approval', `${path}.source.approval`)
      if (approval !== null) {
        keys(approval, `${path}.source.approval`, AUTHORITY_APPROVAL_KEYS)
        string(approval, 'specHash', `${path}.source.approval.specHash`)
        basisMessage(object(approval, 'message', `${path}.source.approval.message`), `${path}.source.approval.message`)
      }
      // CT-AUTHORITY (ARCH-AUTH-2): the owner basis is the quote, its hash and the capture moment.
      // A reference to a path, a message or a document INSIDE it is the defect this kind exists to
      // close, so it is refused here as an unknown key rather than stored beside the owner's words.
      if (kind === 'owner') {
        if (by !== 'owner') add('invalid_enum', `${path}.source.by`, "an owner basis is written by the owner: source.by must be 'owner'")
        if (quote === '') add('missing_field', `${path}.source.quote`, "an owner basis needs the owner's verbatim quote")
        if (quoteHash === '') add('missing_field', `${path}.source.quoteHash`, 'an owner basis needs quoteHash, the sha256 of the stored quote bytes')
        for (const foreign of AUTHORITY_OWNER_FOREIGN_KEYS) {
          if (source[foreign] !== undefined) add('unknown_key', `${path}.source.${foreign}`, `an owner basis is the owner's quote alone; ${foreign} cannot be part of it`)
        }
      } else if (source.quoteHash !== undefined || source.capturedAt !== undefined) {
        add('unknown_key', `${path}.source.quoteHash`, `quoteHash and capturedAt belong to the owner basis; this source names kind "${kind}"`)
      }
    }
    const build = object(item, 'build', `${path}.build`)
    if (build !== null) {
      keys(build, `${path}.build`, ['kind', 'hash'])
      const buildKind = string(build, 'kind', `${path}.build.kind`, true)
      if (buildKind !== '' && buildKind !== 'tree' && buildKind !== 'build') add('invalid_enum', `${path}.build.kind`, "build.kind must be 'tree' or 'build'")
      const buildHash = string(build, 'hash', `${path}.build.hash`, true)
      if (buildHash === '') add('missing_field', `${path}.build.hash`, 'must name the bytes the run checked')
    }
    if (item.criteria !== undefined) {
      const criteria = list(item, 'criteria', `${path}.criteria`)
      for (let criterionAt = 0; criterionAt < criteria.length; criterionAt += 1) {
        const criterionPath = `${path}.criteria[${criterionAt}]`
        const criterion = keys(criteria[criterionAt], criterionPath, ['id', 'text'])
        if (criterion === null) continue
        string(criterion, 'id', `${criterionPath}.id`)
        string(criterion, 'text', `${criterionPath}.text`)
      }
      unique(criteria, `${path}.criteria`)
    }
  }
  unique(requirements, 'requirements')

  // architecture components
  const componentIds = new Set()
  const components = []
  const architecture = object(raw, 'architecture', 'architecture')
  if (architecture !== null) {
    keys(architecture, 'architecture', ['contractImpact', 'components'])
    const impact = architecture.contractImpact === undefined ? '' : string(architecture, 'contractImpact', 'architecture.contractImpact')
    if (impact !== '' && !CONTRACT_CHANGES.includes(impact)) add('invalid_enum', 'architecture.contractImpact', `contractImpact must be one of ${CONTRACT_CHANGES.join(', ')} or empty`)
    const rows = list(architecture, 'components', 'architecture.components')
    for (let at = 0; at < rows.length; at += 1) {
      const path = `architecture.components[${at}]`
      const item = keys(rows[at], path, ['id', 'name', 'responsibility', 'owner', 'owns', 'dependsOn'])
      if (item === null) continue
      const id = string(item, 'id', `${path}.id`, true)
      if (id !== '') componentIds.add(id)
      string(item, 'name', `${path}.name`, false, LIMITS.name)
      string(item, 'responsibility', `${path}.responsibility`, false, LIMITS.responsibility)
      string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
      const owns = strings(item, 'owns', `${path}.owns`)
      const dependsOn = strings(item, 'dependsOn', `${path}.dependsOn`)
      components.push({ id, owns, dependsOn })
    }
    unique(rows, 'architecture.components')
  }

  // data
  const dataIds = new Set()
  const dataItems = []
  const dataRows = list(raw, 'data', 'data')
  for (let at = 0; at < dataRows.length; at += 1) {
    const path = `data[${at}]`
    const item = keys(dataRows[at], path, ['id', 'name', 'owner', 'ownerComponentId', 'description'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') dataIds.add(id)
    string(item, 'name', `${path}.name`, false, LIMITS.name)
    string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
    const ownerComponentId = string(item, 'ownerComponentId', `${path}.ownerComponentId`, false, LIMITS.ownerComponentId)
    string(item, 'description', `${path}.description`, false, LIMITS.description)
    dataItems.push({ id, ownerComponentId })
  }
  unique(dataRows, 'data')

  // contracts: removed is deliberately not an enum value.
  const contractIds = new Set()
  const contracts = list(raw, 'contracts', 'contracts')
  for (let at = 0; at < contracts.length; at += 1) {
    const path = `contracts[${at}]`
    const item = keys(contracts[at], path, ['id', 'name', 'between', 'change', 'register', 'description'])
    if (item === null) continue
    const id = string(item, 'id', `${path}.id`, true)
    if (id !== '') contractIds.add(id)
    string(item, 'name', `${path}.name`, false, LIMITS.name)
    strings(item, 'between', `${path}.between`)
    const register = string(item, 'register', `${path}.register`, false)
    if (register !== '' && register !== 'behaviour' && register !== 'implementation') {
      add('invalid_enum', `${path}.register`, 'register must be behaviour or implementation')
    }
    const change = string(item, 'change', `${path}.change`, true)
    if (change === 'removed') {
      add('invalid_enum', `${path}.change`, 'change:"removed" is not supported; use change:"breaking" and describe the removal in description')
    } else if (change !== '' && !CONTRACT_CHANGES.includes(change)) {
      add('invalid_enum', `${path}.change`, `change must be one of ${CONTRACT_CHANGES.join(', ')}`)
    }
    string(item, 'description', `${path}.description`, false, LIMITS.description)
  }
  unique(contracts, 'contracts')

  // invariants
  const invariants = list(raw, 'invariants', 'invariants')
  for (let at = 0; at < invariants.length; at += 1) {
    const path = `invariants[${at}]`
    const item = keys(invariants[at], path, ['id', 'text', 'scope'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'text', `${path}.text`, true, LIMITS.invariantText)
    string(item, 'scope', `${path}.scope`, false, LIMITS.invariantScope)
  }
  unique(invariants, 'invariants')

  // decisions
  const decisions = list(raw, 'decisions', 'decisions')
  for (let at = 0; at < decisions.length; at += 1) {
    const path = `decisions[${at}]`
    const item = keys(decisions[at], path, ['id', 'decision', 'rationale', 'alternatives', 'requirementIds', 'forecast', 'falsification', 'observation'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'decision', `${path}.decision`, true, LIMITS.decision)
    string(item, 'rationale', `${path}.rationale`, true, LIMITS.rationale)
    strings(item, 'alternatives', `${path}.alternatives`, LIMITS.alternatives)
    strings(item, 'requirementIds', `${path}.requirementIds`)
    string(item, 'forecast', `${path}.forecast`, false, LIMITS.forecast)
    string(item, 'falsification', `${path}.falsification`, false, LIMITS.falsification)
    string(item, 'observation', `${path}.observation`, false, LIMITS.observation)
  }
  unique(decisions, 'decisions')

  // openQuestions
  const questions = list(raw, 'openQuestions', 'openQuestions')
  for (let at = 0; at < questions.length; at += 1) {
    const path = `openQuestions[${at}]`
    const item = keys(questions[at], path, ['id', 'question', 'owner', 'blocks', 'answer'])
    if (item === null) continue
    string(item, 'id', `${path}.id`, true)
    string(item, 'question', `${path}.question`, true, LIMITS.question)
    string(item, 'owner', `${path}.owner`, false, LIMITS.owner)
    if (item.blocks !== undefined && typeof item.blocks !== 'boolean') add('invalid_type', `${path}.blocks`, 'must be a boolean')
    string(item, 'answer', `${path}.answer`, false, LIMITS.answer)
  }
  unique(questions, 'openQuestions')

  // sizing
  const sizing = object(raw, 'sizing', 'sizing')
  if (sizing !== null) {
    keys(sizing, 'sizing', ['class', 'reasons'])
    const klass = sizing.class === undefined || sizing.class === null ? '' : string(sizing, 'class', 'sizing.class')
    if (klass !== '' && !CHANGE_CLASSES.includes(klass)) add('invalid_enum', 'sizing.class', `class must be one of ${CHANGE_CLASSES.join(', ')}`)
    strings(sizing, 'reasons', 'sizing.reasons', LIMITS.sizingReasons)
  }

  // designRef: mapRev is the drift key; at is a validated timestamp when supplied.
  const designRef = object(raw, 'designRef', 'designRef')
  if (designRef !== null) {
    keys(designRef, 'designRef', ['mapRev', 'at', 'source'])
    if (!Number.isSafeInteger(designRef.mapRev) || designRef.mapRev < 0) add('invalid_type', 'designRef.mapRev', 'must be a non-negative integer')
    const at = string(designRef, 'at', 'designRef.at')
    if (at !== '' && Number.isNaN(Date.parse(at))) add('invalid_timestamp', 'designRef.at', 'must be a parseable ISO timestamp')
    string(designRef, 'source', 'designRef.source')
  }

  // goalId / goalHistory
  string(raw, 'goalId', 'goalId', false, LIMITS.goalId)
  strings(raw, 'goalHistory', 'goalHistory', LIMITS.goalHistory)

  // trace
  const trace = list(raw, 'trace', 'trace')
  for (let at = 0; at < trace.length; at += 1) {
    const path = `trace[${at}]`
    const item = keys(trace[at], path, ['requirementId', 'processId', 'componentId', 'contractIds', 'dataIds', 'status', 'tasks', 'reason'])
    if (item === null) continue
    const requirementId = string(item, 'requirementId', `${path}.requirementId`, true)
    if (requirementId !== '' && !requirementIds.has(requirementId)) add('invalid_reference', `${path}.requirementId`, `unknown requirementId "${requirementId}"`)
    const processId = string(item, 'processId', `${path}.processId`)
    if (processId !== '' && !processIds.has(processId)) add('invalid_reference', `${path}.processId`, `unknown processId "${processId}"`)
    const componentId = string(item, 'componentId', `${path}.componentId`)
    if (componentId !== '' && !componentIds.has(componentId)) add('invalid_reference', `${path}.componentId`, `unknown componentId "${componentId}"`)
    for (const id of strings(item, 'contractIds', `${path}.contractIds`)) {
      if (!contractIds.has(id)) add('invalid_reference', `${path}.contractIds`, `unknown contract id "${id}"`)
    }
    for (const id of strings(item, 'dataIds', `${path}.dataIds`)) {
      if (!dataIds.has(id)) add('invalid_reference', `${path}.dataIds`, `unknown data id "${id}"`)
    }
    const traceStatus = item.status === undefined ? 'planned' : string(item, 'status', `${path}.status`)
    if (!TRACE_STATUSES.includes(traceStatus)) add('invalid_enum', `${path}.status`, `status must be one of ${TRACE_STATUSES.join(', ')}`)
    string(item, 'reason', `${path}.reason`, false, LIMITS.reason)
    const tasks = list(item, 'tasks', `${path}.tasks`)
    for (let taskAt = 0; taskAt < tasks.length; taskAt += 1) {
      const taskPath = `${path}.tasks[${taskAt}]`
      const task = keys(tasks[taskAt], taskPath, ['taskId', 'role', 'at', 'evidence'])
      if (task === null) continue
      string(task, 'taskId', `${taskPath}.taskId`, true)
      string(task, 'role', `${taskPath}.role`, false, LIMITS.taskRole)
      string(task, 'at', `${taskPath}.at`)
      // An entry is the six-field evidence object, or a string written before that object
      // existed. The string is read as legacy text; the object is the only new shape.
      const evidence = list(task, 'evidence', `${taskPath}.evidence`)
      if (evidence.length > LIMITS.evidence && enforcing) add('limit_exceeded', `${taskPath}.evidence`, `must have at most ${LIMITS.evidence} items (got ${evidence.length})`)
      for (let evidenceAt = 0; evidenceAt < evidence.length; evidenceAt += 1) {
        const evidencePath = `${taskPath}.evidence[${evidenceAt}]`
        const entry = evidence[evidenceAt]
        if (typeof entry === 'string') {
          if (entry.trim() === '') add('missing_field', evidencePath, 'must not be empty')
          continue
        }
        const objectEntry = keys(entry, evidencePath, EVIDENCE_KEYS)
        if (objectEntry === null) continue
        string(objectEntry, 'runId', `${evidencePath}.runId`, true)
        string(objectEntry, 'caseId', `${evidencePath}.caseId`, true)
        string(objectEntry, 'finishedAt', `${evidencePath}.finishedAt`, true)
        if (typeof objectEntry.exitCode !== 'number' || !Number.isSafeInteger(objectEntry.exitCode)) add('invalid_type', `${evidencePath}.exitCode`, 'must be an integer')
        strings(objectEntry, 'coveredCriterionIds', `${evidencePath}.coveredCriterionIds`, 0)
        const evidenceBuild = object(objectEntry, 'build', `${evidencePath}.build`)
        if (evidenceBuild === null) {
          add('missing_field', `${evidencePath}.build`, 'must name the tree or build the run checked')
        } else {
          keys(evidenceBuild, `${evidencePath}.build`, ['kind', 'hash'])
          const evidenceKind = string(evidenceBuild, 'kind', `${evidencePath}.build.kind`, true)
          if (evidenceKind !== '' && evidenceKind !== 'tree' && evidenceKind !== 'build') add('invalid_enum', `${evidencePath}.build.kind`, "build.kind must be 'tree' or 'build'")
          string(evidenceBuild, 'hash', `${evidencePath}.build.hash`, true)
        }
      }
    }
  }

  // ownership: data.ownerComponentId is canonical, component.owns is legacy input/projection.
  for (const component of components) {
    for (const owned of component.owns) {
      if (!dataIds.has(owned)) add('invalid_reference', `architecture.components[${components.indexOf(component)}].owns`, `unknown owned data "${owned}"`)
    }
    for (const dependency of component.dependsOn) {
      if (!componentIds.has(dependency)) add('invalid_reference', `architecture.components[${components.indexOf(component)}].dependsOn`, `unknown dependency "${dependency}"`)
    }
  }
  for (const data of dataItems) {
    const legacyOwners = components.filter((component) => component.owns.includes(data.id)).map((component) => component.id)
    if (data.ownerComponentId !== '' && !componentIds.has(data.ownerComponentId)) {
      add('invalid_reference', `data[${dataItems.indexOf(data)}].ownerComponentId`, `unknown component id "${data.ownerComponentId}"`)
    }
    if (data.ownerComponentId !== '' && legacyOwners.length > 0 && (legacyOwners.length !== 1 || legacyOwners[0] !== data.ownerComponentId)) {
      add('ownership_conflict', `data[${dataItems.indexOf(data)}].ownerComponentId`, `data "${data.id}" says ownerComponentId "${data.ownerComponentId}" but legacy owns says ${legacyOwners.join(', ')}`)
    }
    if (data.ownerComponentId === '' && legacyOwners.length > 1 && options.allowAmbiguousOwnership !== true) {
      add('ownership_ambiguous', `data[${dataItems.indexOf(data)}].id`, `data "${data.id}" has multiple legacy owners: ${legacyOwners.join(', ')}`)
    }
  }

  // ok means "nothing an ERROR refuses"; a tolerated unknown key is a warning and keeps the record readable.
  return { ok: findings.filter((finding) => finding.severity === 'error').length === 0, findings }
}
