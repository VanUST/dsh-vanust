// The scope limits work and effort together. Workspace-wide unlinked turns are
// visible as gaps, never silently charged to a result, a specialist or a build.
const knownCost=turns.filter(t=>metricNumber(t.cost)),knownTokens=turns.filter(t=>metricNumber(t.tokens));
const attributed=turns.filter(t=>t.work),routes=real.flatMap(t=>t.routes);
const observedTotal=(sample,all,field,format)=>!sample.length?'—':(sample.length<all.length?'≥ ':'')+format(metricSum(sample,t=>t[field]));
const portion=(data,all=turns)=>data.length+' of '+all.length+' turns';
add('Cost','cost','Observed spend',observedTotal(knownCost,turns,'cost',money),book.rates?portion(knownCost):'No valid rates',
 'Sum of measured model calls in this selection. Rates per million tokens from the plan, including separate cache rates. Only recent visible turns, not a bill.',[],knownCost);
add('Cost','tokens','Observed tokens',observedTotal(knownTokens,turns,'tokens',metricNum),portion(knownTokens),'Input, output and cache tokens with exact counters. Not a monetary price. Missing turns never count as zero.',[],knownTokens);
add('Cost','resultCost','Cost per result',money(price),book.rates?typed.length+' of '+verified.length+' results':'No valid rates',
 'Mean recorded cost for verified works with measured turns covering each journal step, including reviews and fixes. Shared or unmatched calls cannot be allocated. Not total project cost.',typed,typed.flatMap(r=>r.turns));
add('Cost','resultTokens','Tokens per result',metricNum(perWork),metered.length+' of '+verified.length+' results','Mean measured tokens for verified works with all recorded steps covered. Not an estimate for missing turns.',metered,metered.flatMap(r=>r.turns));
const phase=(key,name,label,hint)=>{
 const sample=attributed.filter(t=>t.phase===name),priced=sample.filter(t=>metricNumber(t.cost));
 const counted=sample.filter(t=>metricNumber(t.tokens));
 add('Cost',key,label,observedTotal(priced,sample,'cost',money),counted.length?observedTotal(counted,sample,'tokens',metricNum)+' tokens':sample.length+' linked turns',hint+' These buckets classify whole linked turns, not individual messages.',[],sample);
};
phase('execution','Execution','Implementation cost','Non-reviewer specialists outside correction work.');
phase('reviewCost','Verification','Verification cost','Tester turns or turns linked to a check or an issue.');
phase('rework','Rework','Rework cost','Implementation after a returned issue, excluding the independent check itself.');
phase('architect','Architect','Architect cost','Architect and orchestrator turns outside corrections. This includes direct work and is not pure coordination.');
const meteredWork=attributed.filter(t=>metricNumber(t.tokens)),fixes=meteredWork.filter(t=>t.phase==='Rework');
add('Cost','reworkRate','Rework share',metricPercent(metricSum(fixes,t=>t.tokens),metricSum(meteredWork,t=>t.tokens)),portion(fixes,meteredWork),
 'Share of measured linked tokens spent on corrections. Counts the turn containing a fix, not a second copy of the reviewer effort.',[],meteredWork);
const splits=routes.filter(r=>metricNumber(r.tokens)),input=metricSum(splits,r=>r.input+r.cacheRead+r.cacheWrite),cached=metricSum(splits,r=>r.cacheRead);
add('Cost','cache','Cache read share',metricPercent(cached,input),input?metricNum(cached)+' cached input tokens':'No split counters','Cache reads divided by all measured input (fresh, read and written). Cache hits are not a claim of savings. See cost for actual rates.',[],real.filter(t=>t.routes.length));
const observedAttempts=real.filter(t=>t.attempts);
function routeSubset(field,base){
 const details=base.flatMap(t=>t.routes.filter(r=>r[field]).map(r=>metricRoute({provider:r.provider,model:r.model,...r[field]},book.rates)));
 const measured=details.filter(r=>metricNumber(r.cost)),amount=metricSum(measured,r=>r.cost);
 const calls=metricSum(measured,r=>r.calls),all=metricSum(base,t=>field==='failed'?t.attempts:t.compactions);
 return {value:calls?(calls<all?'≥ ':'')+money(amount):'—',note:calls+' of '+all+' priced',tokens:metricSum(details,r=>r.tokens??0)};
}
const failed=routeSubset('failed',observedAttempts);
add('Cost','failureCost','Failed attempt cost',failed.value,failed.note,'Failed streams with reported usage and matching rates. A subset of spend, not an additional charge. Unreported attempts are not free.',[],observedAttempts);
const summaries=real.filter(t=>t.compactions),maintenance=routeSubset('summary',summaries);
add('Harness','summaryCost','Summary overhead',maintenance.value,maintenance.tokens?metricNum(maintenance.tokens)+' measured tokens':maintenance.note,'Measured summary calls, a subset of spend. Does not include orchestration, system instructions or lost context.',[],summaries);
observation('Cost','overhead','Coordination time','overhead','ms','Only explicitly measured management intervals. All architect time is not overhead. See Harness for automatic signals.');
const tools=measured('Harness','tools','Tool calls','tools','Native and nested tool executions. The outer program is not counted twice.');
const failures=measured('Harness','errors','Tool failures','errors','Tool errors and explicit rejections, not an assessment of answer quality.');
add('Harness','failureRate','Tool failure rate',metricPercent(failures,tools),metricNum(failures)+' of '+metricNum(tools)+' calls','Failed tool calls divided by executed tool calls. No calls means no rate.',[],real.filter(t=>t.tools));
measured('Harness','invalid','Invalid calls','invalid','Requests rejected for invalid arguments. This is a subset of tool failures.');
measured('Harness','planRefusals','Blocked outside Plan','planRefusals','Attempts to change the project or delegate execution without a valid work link. Read-only calls are not counted.');
measured('Harness','textEdits','Small text edits','textEdits','Successful short document edits, whether or not a work was active. No file names or text are stored.');
measured('Harness','minorExceptions','Minor edit exceptions','minorExceptions','Single-edit exceptions requested with a reason. Not proof that the edit succeeded.');
measured('Harness','nested','Nested calls','nestedTools','Calls inside a program. Already included in tool calls.');
measured('Harness','attempts','Attempts without reply','attempts','Failed model attempts, not necessarily billable retries. Only measured usage enters cost.');
const calls=measured('Harness','calls','Model calls','calls','Recorded replies, failed attempts and model-based summaries.');
const retries=measured('Harness','retries','Retries','retries','A further non-summary model call after an incomplete attempt in the same turn.');
add('Harness','retry','Retry rate',metricPercent(retries,calls),metricNum(retries)+' of '+metricNum(calls)+' calls','Share of model calls that followed a failed attempt. A failed final attempt alone is not a retry.',[],real);
measured('Harness','reminders','Repeat warnings','reminders','Repeat-tool warnings issued by DSH. Not every repeated read is a waste.');
const compactions=measured('Harness','compactions','Compactions','compactions','Recorded history summaries. A summary is not proof of restored constraints.');
add('Harness','frequency','Compactions per turn',metricNum(real.length?compactions/real.length:null),real.length+' measured turns','Recorded compactions per visible measured turn.',[],real.filter(t=>t.compactions));
const after=real.filter(t=>t.compactions&&t.duration!==null),finished=after.filter(t=>!t.compactionErrors&&['completed','end-turn','end_turn'].includes(t.reason));
add('Harness','afterCompact','Finished after compaction',metricPercent(finished.length,after.length),finished.length+' of '+after.length+' closed turns','Normal endings of turns that included compaction, without a recorded compaction error. Not proof the right task was completed.',[],after);
const peak=real.filter(t=>metricNumber(t.peakTokens)),windows=peak.filter(t=>t.contextWindow>0);
add('Harness','peak','Peak context',metricPercent(metricPeak(windows.map(t=>t.peakTokens/t.contextWindow)),windows.length?1:0),peak.length?metricNum(metricPeak(peak.map(t=>t.peakTokens)))+' peak input tokens':'No prompt counters',
 'Largest measured request as a share of its known context window. Without a denominator, only the input high-water mark is available.',[],peak);
const architects=peak.filter(t=>['architect','orchestrator'].includes(t.role));
add('Harness','archContext','Architect context',metricNum(metricPeak(architects.map(t=>t.peakTokens))),architects.length+' measured turns','Largest architect request in input tokens. This is not a sum of repeated context.',[],architects);
const arch=meteredWork.filter(t=>t.phase==='Architect');
add('Harness','coord','Architect share',metricPercent(metricSum(arch,t=>t.tokens),metricSum(meteredWork,t=>t.tokens)),portion(arch,meteredWork),'Architect tokens outside review and correction turns divided by all measured linked tokens. An upper bound for coordination, not measured waste.',[],meteredWork);
const rated=rows.flatMap(r=>r.observations.filter(a=>['instructionPass','instructionFail'].includes(a.kind))),pass=rated.filter(a=>a.kind==='instructionPass');
add('Harness','instructions','Instruction compliance',metricPercent(pass.length,rated.length),rated.length+' explicit assessments','Recorded assessments only. A successful tool call is not proof an instruction was followed.',[],[],{facts:rated});
measured('Harness','feedback','Instruction complaints','instructionFeedback','Turns with recorded negative feedback about following instructions. Missing feedback does not count as positive.');
const replacements=metricSum(real,t=>t.replacements??0),continued=metricSum(real,t=>t.continued??0);
add('Harness','continuation','Context recovery',metricPercent(continued,replacements),continued+' of '+replacements+' replacements','History replacements followed by a model reply in the same turn. This does not certify recall of every instruction.',[],real.filter(t=>t.replacements));
const switched=real.filter(t=>new Set(t.routes.map(r=>JSON.stringify([r.provider,r.model,r.effort]))).size>1);
add('Agents','switches','Route changes',real.length?metricNum(switched.length):'—','Turns with multiple routes','Turns using several providers, models or effort levels. A different route does not necessarily mean a more expensive model.',[],switched);
const delegation=attributed.filter(t=>t.child);
add('Agents','delegation','Delegated turns',metricPercent(delegation.length,attributed.length),portion(delegation,attributed),'Linked child turns divided by all linked turns. Delegation is a choice, not a score.',[],attributed);
for(const reuse of [false,true]){
 const sample=turns.filter(t=>reuse?t.turn>1:t.turn===1);
 const cost=sample.filter(t=>metricNumber(t.cost));
 add('Agents',reuse?'reused':'fresh',reuse?'Reused session':'First turn',metricTime(metricMedian(sample.map(t=>t.duration))),
  sample.length+' turns · '+metricNum(metricMedian(sample.map(t=>t.tokens)))+' median tokens','Median turn time and tokens. Preparation is counted separately as the first turn. Median spend: '+money(metricMedian(cost.map(t=>t.cost)))+'. Compare similar work; this is not measured savings.',[],sample);
}
const shared=turns.filter(t=>t.shared),unassigned=turns.filter(t=>!t.work&&!t.shared);
if(shared.length||unassigned.length){
 add('Data','shared','Shared turns',metricNum(shared.length),'Not split across works','A turn with several work references or incomplete identifiers stays outside per-result totals.',[],shared);
 add('Data','unassigned','Unlinked turns',metricNum(unassigned.length),'No matching step','Missing work references or time outside the revision. Included once in total observed spend.',[],unassigned);
}
const untagged=rows.filter(r=>!r.release||r.release==='mixed'||r.release.includes('?'));
add('Data','builds','Incomplete versions',metricNum(untagged.length),'of '+rows.length+' works','Missing release, mixed builds or a partial fingerprint. Never assigned to the currently installed version.',untagged);
add('Data','meter','Work attribution',metricPercent(attributed.length,turns.length),portion(attributed),'Turn references must agree on one work. Ambiguous turns are not split or charged to a result.',[],attributed);
add('Data','prices','Priced turns',metricPercent(knownCost.length,turns.length),portion(knownCost),book.rates?'Every route must have matching provider and model rates for its non-zero fields.':'Define unique model rates per million tokens and a currency in the plan budget. Missing rates are not free usage.',[],turns);
add('Data','uncosted','Incomplete results',metricNum(verified.length-typed.length),'of '+verified.length+' verified','Verified work with no uniquely linked, completely priced set of recorded steps.',verified.filter(r=>!metricNumber(r.cost)));
