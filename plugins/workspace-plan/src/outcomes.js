// One row per recorded start. Reopens count changes across the history;
// issues, times, firstPass and coverage describe the current revision. Intents are
// history and forecasts, not part of the work's lifecycle chain.
function outcomeRows(state, plan, now) {
  const nodes = Array.isArray(state?.nodes) ? state.nodes : [];
  const clock = value => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
    if (typeof value === 'string') {
      const time = Date.parse(value);
      return Number.isFinite(time) ? time : null;
    }
    return null;
  };
  const nowMs = clock(now);
  const checked = new Set();
  for (const node of Array.isArray(state?.checked) ? state.checked : []) {
    const id = node?.record?.id;
    if (typeof id === 'string') checked.add(id);
  }

  // A step intent can live in the journal or in the legacy manual events.
  const forecasts = new Map();
  const noteForecast = event => {
    if (!event || event.planned !== true || typeof event.work !== 'string' || !event.work) return;
    const minutes = event.durationMinutes;
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) return;
    const at = clock(event.at);
    const previous = forecasts.get(event.work);
    if (previous && !(at !== null && (previous.at === null || at >= previous.at))) return;
    forecasts.set(event.work, { at, durationMs: minutes * 60000 });
  };
  for (const node of nodes) noteForecast(node?.record);
  if (Array.isArray(plan?.events)) for (const event of plan.events) noteForecast(event);

  const byWork = new Map();
  for (const node of nodes) {
    const record = node?.record;
    if (!record || typeof record.work !== 'string' || !record.work) continue;
    let group = byWork.get(record.work);
    if (!group) {
      group = { nodes: [], start: null };
      byWork.set(record.work, group);
    }
    group.nodes.push(node);
    if (record.op === 'start' && !group.start) group.start = node;
  }

  const rows = [];
  for (const [work, group] of byWork) {
    if (!group.start) continue;
    const items = group.nodes.map(node => ({ node, record: node.record }));
    items.sort((left, right) => {
      const a = clock(left.record.at), b = clock(right.record.at);
      if (a === null) return b === null ? 0 : 1;
      if (b === null) return -1;
      return a - b;
    });
    const events = items.map(item => item.record);
    // A plan record is a root of its own and is never a work head.
    const life = items.filter(item => item.record.op !== 'plan');
    const byId = new Map(life.map(item => [item.record.id, item]));
    const parentIds = new Set();
    for (const item of life) {
      if (!Array.isArray(item.record.parents)) continue;
      for (const id of item.record.parents) parentIds.add(id);
    }
    const heads = life.filter(item => !parentIds.has(item.record.id));
    const conflict = heads.length > 1;
    const headItem = conflict ? null : heads[0] ?? null;
    const head = headItem?.record ?? null;
    const startRecord = group.start.record;
    const requirement = group.start.req ?? headItem?.node.req ?? null;
    const criteria = Array.isArray(requirement?.criteria) ? requirement.criteria : [];
    const criterionIds = new Set(criteria.map(criterion => criterion?.id).filter(id => typeof id === 'string'));

    const onVersion=life.filter(item=>item.record.version===head?.version);
    const submissions=onVersion.filter(item=>item.record.op==='submit').length;
    const issues=onVersion.filter(item=>item.record.op==='issue').length;
    const questions=onVersion.filter(item=>item.record.op==='question').length;
    let reopens=0;
    // A reopen is a new version directly after a confirmed result. Old journals
    // recorded that version change as a resume.
    for (const { record } of life) {
      if (record.op !== 'revision' && record.op !== 'resume') continue;
      if (!Array.isArray(record.parents) || record.parents.length !== 1) continue;
      const parent = byId.get(record.parents[0]);
      if (!parent || parent.record.op !== 'checked') continue;
      if (record.op === 'revision' || String(parent.record.version) !== String(record.version)) reopens++;
    }

    const verified = !!head && checked.has(head.id);
    const stale = conflict
      ? heads.some(item => !!item.node.stale)
      : !!headItem?.node.stale;
    const inactive = !!requirement && (
      (requirement.withdrawn !== undefined && requirement.withdrawn !== false) ||
      requirement.replacedBy != null ||
      !!requirement.links?.inactive
    );

    let start = null, end = null, deliveryMs = null, firstMs = null, reviewMs = null, blockedMs = null;
    let firstPass = null, covered = 0;
    if (head && !conflict) {
      const lineage = [];
      const seen = new Set();
      const stack = [headItem];
      while (stack.length) {
        const item = stack.pop();
        if (seen.has(item.record.id)) continue;
        seen.add(item.record.id);
        lineage.push(item);
        if (!Array.isArray(item.record.parents)) continue;
        for (const id of item.record.parents) {
          const parent = byId.get(id);
          if (parent) stack.push(parent);
        }
      }
      const version = String(head.version);
      const current = lineage.filter(item => String(item.record.version) === version);
      const currentTimes = current.map(item => clock(item.record.at));
      if (current.length && !currentTimes.some(time => time === null)) start = Math.min(...currentTimes);

      const submitTimes = current.filter(item => item.record.op === 'submit').map(item => clock(item.record.at));
      const submitTimesValid = submitTimes.length > 0 && !submitTimes.some(time => time === null);
      if (submitTimesValid) {
        const first = Math.min(...submitTimes);
        if (start !== null && first >= start) firstMs = first - start;
      }

      if (verified) {
        end = clock(head.at);
        if (start !== null && end !== null && end >= start) deliveryMs = end - start;
        if (submitTimesValid && end !== null) {
          const last = Math.max(...submitTimes);
          if (end >= last) reviewMs = end - last;
        }
        firstPass = submissions===1 && issues===0;
        if (Array.isArray(head.observations)) {
          const confirmed = new Set();
          for (const observation of head.observations) {
            const id = observation?.criterionId;
            if (criterionIds.has(id)) confirmed.add(id);
          }
          covered = confirmed.size;
        }
      }

      // Measure the union of blocked intervals once, even across a branch join.
      let from=null, total=0;
      for(const {record} of onVersion){
        if(record.op==='blocked'||record.op==='pause')from??=clock(record.at);
        if(from!==null&&['resume','resolve'].includes(record.op)){
          total+=clock(record.at)-from;from=null;
        }
      }
      if(start!==null&&(from===null||nowMs!==null&&nowMs>=from))blockedMs=total+(from===null?0:nowMs-from);

    }

    let forecastErrorMs = null;
    const forecast = forecasts.get(work);
    if (verified && forecast && start !== null && deliveryMs !== null) {
      forecastErrorMs = Math.abs(deliveryMs - forecast.durationMs);
    }

    rows.push({
      work,
      requirement: requirement?.id ?? startRecord.requirement ?? null,
      version: head ? String(head.version) : null,
      title: String(startRecord.title ?? group.start.title ?? work),
      events,
      head,
      start,
      end,
      verified,
      firstPass,
      submissions,
      issues,
      questions,
      reopens,
      deliveryMs,
      firstMs,
      reviewMs,
      blockedMs,
      stale,
      conflict,
      inactive,
      build: head?.build ?? null,
      criteria: criteria.length,
      covered,
      forecastErrorMs
    });
  }
  return rows;
}
