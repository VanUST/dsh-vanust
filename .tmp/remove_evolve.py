import io, json, sys
root = '/home/iustimov/dsh-kit/'
NL = chr(10)
BT = chr(96)
BBT = chr(92) + BT
EM = chr(8212)
DASH = chr(9472) * 2
def edit(rel, pairs):
    path = root + rel
    s = io.open(path, encoding='utf-8').read()
    for old, new in pairs:
        n = s.count(old)
        if n != 1:
            print('FAIL', rel, n, old[:70].replace(NL, '|'))
            sys.exit(1)
        s = s.replace(old, new)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('ok', rel)
L7 = '7. Close the loop on what the work taught. If the task produced a non-obvious procedure - a build incantation, a trap, an order of operations that cost a retry - call ' + BBT + 'skill_inventory' + BBT + ' and, when nothing covers it, ' + BBT + 'skill_evolve' + BBT + ' with the exact steps. That library is the only place the knowledge survives this chat: a solution nobody can find again gets rediscovered.'
BEFORE = '- BEFORE you report the task done, close the loop on what the work taught. If it produced a procedure that is not obvious from the code - a build incantation, a trap, an order of operations that cost a retry - call ' + BBT + 'skill_inventory' + BBT + '; if nothing covers it, call ' + BBT + 'skill_evolve' + BBT + ' with the exact steps, the failure it prevents and this task as the evidence. Never record trivia, one-off facts or a secret. A task that found nothing reusable simply reports that; do not invent a skill to look productive.'
old = 'The orchestrator owns acceptance and the final report.' + NL + BEFORE
new = 'The orchestrator owns acceptance and the final report.' + BT
edit('plugins/orchestrator/orchestrator.mjs', [(L7 + NL, ''), (old, new)])
rows = '              - skill_evolve' + NL + '              - skill_forget' + NL + '              - skill_grow' + NL + '              - skill_inventory' + NL
edit('profile/cordis.patch.yml', [(rows, '')])
path = root + 'profile/cordis.patch.yml'
s = io.open(path, encoding='utf-8').read()
start = s.index('# ' + DASH + ' skill-evolve')
marker = "      name: '@cc/dsh-skill-evolve'" + NL
stop = s.index(marker, start) + len(marker)
while s[stop:stop+1] == NL: stop += 1
s = s[:start] + s[stop:]
io.open(path, 'w', encoding='utf-8').write(s)
print('ok profile block')
path = root + 'plugins/inventory.json'
data = json.load(io.open(path, encoding='utf-8'))
before = len(data['plugins'])
data['plugins'] = [x for x in data['plugins'] if x.get('id') != 'skill-evolve']
assert len(data['plugins']) == before - 1, before
io.open(path, 'w', encoding='utf-8').write(json.dumps(data, indent=2, ensure_ascii=False) + NL)
print('ok inventory', before, '->', len(data['plugins']))
g1_old = '- **Skills**: ' + BT + 'skill' + BT + ' loads a ' + BT + 'SKILL.md' + BT + ' procedure; ' + BT + 'skill_inventory' + BT + '/' + BT + 'skill_grow' + BT + '/' + BT + 'skill_evolve' + BT + NL + '  manage the machine-wide library. A skill is a procedure, not a fact: facts live in the tree.'
g1_new = '- **Skills**: ' + BT + 'skill' + BT + ' loads a ' + BT + 'SKILL.md' + BT + ' procedure from the project library under' + NL + '  `.agents/skills/`. A skill is a procedure, not a fact: facts live in the tree.'
g2_old = '- **A skill**: ' + BT + 'skill_evolve' + BT + ' with the exact steps, the failure it prevents and the session evidence;' + NL + '  ' + BT + 'skill_inventory' + BT + ' first so the library does not grow a duplicate.'
g2_new = '- **A skill**: write `.agents/skills/<name>/SKILL.md` with a name and a one-line description,' + NL + '  and commit it with the project; the catalog re-reads it without a restart.'
edit('docs/GUIDE.md', [(g1_old, g1_new), (g2_old, g2_new)])
path = root + 'rules/DEPLOYMENT.md'
s = io.open(path, encoding='utf-8').read()
start = s.index('**Skills that grow ' + EM + ' ' + BT + '@cc/dsh-skill-evolve' + BT)
end = s.index('SkillClaw without a server.' + NL) + len('SkillClaw without a server.' + NL)
while s[end:end+1] == NL: end += 1
s = s[:start] + s[end:]
io.open(path, 'w', encoding='utf-8').write(s)
print('ok DEPLOYMENT')
path = root + 'NOTICE'
s = io.open(path, encoding='utf-8').read()
s = s.replace(', **' + BT + '@cc/dsh-skill-evolve' + BT + '**', '', 1)
ps = s.index('- **SkillClaw** ' + EM + ' no SkillClaw code is installed or redistributed.')
pe = s.index("format SkillClaw's library uses." + NL, ps) + len("format SkillClaw's library uses." + NL)
while s[pe:pe+1] == NL: pe += 1
s = s[:ps] + s[pe:]
io.open(path, 'w', encoding='utf-8').write(s)
print('ok NOTICE')
edit('README.md', [('plus the 30 plugins', 'plus the 29 plugins')])
edit('scripts/tool-families-proof.mjs', [("'skill_evolve', 'skill_inventory', ", '')])
print('done')
