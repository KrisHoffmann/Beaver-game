// Watch how people play: reads the online villages every minute and logs what changed. It only reads.
// Usage: node scripts/watch-play.mjs [minutes]. Log: .playlog/<date>.jsonl (gitignored, it is about real people).
import { execFile } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const until = Date.now() + Number(process.argv[2] ?? 60) * 60_000
const SQL = 'select p.name, p.created_at, v.revision, v.saved_at, v.save from public.villages v join public.players p on p.id = v.player_id order by p.created_at'
const seen = new Map()
mkdirSync('.playlog', { recursive: true })

/** The numbers that tell how far a village is. */
function summary(save) {
  const { realm } = JSON.parse(save)
  const facts = {}
  for (const [place, s] of Object.entries(realm.places)) {
    const add = (key, value) => (facts[`${place}.${key}`] = value)
    add('dam', s.damLevel)
    add('nights', s.nights)
    add('animals', s.beavers.length)
    add('canals', s.canals.filter(Boolean).length)
    add('decor', s.decor.filter(Boolean).length)
    add('hearts', Object.values(s.hearts).join('/'))
    const kinds = {}
    for (const b of s.buildings) (kinds[b.kind] ??= []).push(b.level)
    for (const [kind, levels] of Object.entries(kinds)) add(kind, levels.sort().join('+'))
  }
  return { facts, stock: Object.fromEntries(Object.entries(realm.places).map(([p, s]) => [p, s.stock])) }
}

async function look() {
  const { stdout } = await run('supabase', ['db', 'query', '--linked', SQL], { maxBuffer: 5e7, timeout: 40_000 })
  for (const row of JSON.parse(stdout).rows) {
    const before = seen.get(row.name)
    if (before?.revision === row.revision) continue
    const now = summary(row.save)
    const changed = Object.entries(now.facts).filter(([k, v]) => before?.facts[k] !== v)
    seen.set(row.name, { revision: row.revision, facts: now.facts })
    appendFileSync(`.playlog/${new Date().toISOString().slice(0, 10)}.jsonl`, JSON.stringify({ at: row.saved_at, name: row.name, ...now }) + '\n')
    if (changed.length) console.log(row.saved_at.slice(11, 16), row.name, changed.map(([k, v]) => `${k}: ${before?.facts[k] ?? '-'} > ${v}`).join(', '))
  }
}

while (Date.now() < until) {
  await look().catch((error) => console.log('could not look:', String(error.message).slice(0, 200)))
  await sleep(60_000)
}
