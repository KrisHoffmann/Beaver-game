// Tries to cheat the online part as three made-up players, then removes them again.
// Run with: node scripts/check-online.mjs
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const config = readFileSync(new URL('../src/online/config.ts', import.meta.url), 'utf8')
const [url, key] = [config.match(/https:[^']+/)[0], config.match(/sb_publishable_[^']+/)[0]]
const player = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
let bad = 0
const check = (what, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : JSON.stringify(detail)); if (!ok) bad++ }
const refused = async (what, call, message) => { const { data, error } = await call; check(what, Boolean(error) && (!message || error.message === message), { data, error }) }

const stranger = player()
const people = [player(), player(), player()]
const [ann, bob, eve] = people
try {
  await Promise.all(people.map(async (p) => { const { error } = await p.auth.signInAnonymously(); if (error) throw error }))
  await refused('a visitor without account can call nothing', stranger.rpc('overview'))
  await refused('no saving without a name', ann.rpc('save_village', { p_save: '{}', p_revision: 0, p_dam: 1, p_animals: 1, p_nights: 0, p_alarm: null }), 'no_player')
  await refused('names cannot hold code', ann.rpc('set_name', { p_name: '<img src=x>' }))
  await Promise.all(people.map((p, i) => p.rpc('set_name', { p_name: ['Test Ann', 'Test Bob', 'Test Eve'][i] })))
  await Promise.all([...['players', 'villages', 'colonies', 'members', 'parcels'].flatMap((t) => [
    refused(`table ${t} cannot be read`, eve.from(t).select('*')), refused(`table ${t} is closed to visitors`, stranger.from(t).select('*'))]),
    refused('villages cannot be written directly', eve.from('villages').insert({ save: '{}' })),
    refused('helper functions are hidden', eve.schema('private').rpc('new_code'))])

  const save = (p, text, revision) => p.rpc('save_village', { p_save: text, p_revision: revision, p_dam: 2, p_animals: 5, p_nights: 3, p_alarm: 'cave' })
  check('first save', (await save(ann, '{"a":1}', 0)).data === 1)
  check('next save', (await save(ann, '{"a":2}', 1)).data === 2)
  check('an old device cannot overwrite', (await save(ann, '{"a":0}', 1)).data === null)
  await refused('a huge save', save(ann, `{${'x'.repeat(500001)}`, 2))
  check('load gives the latest', (await ann.rpc('load_village')).data?.save === '{"a":2}')

  await ann.rpc('found_colony', { p_name: 'Test Lodge' })
  const { colony } = (await ann.rpc('overview')).data
  check('the colony has a code of 8', colony?.code?.length === 8, colony)
  await refused('a wrong code', bob.rpc('join_colony', { p_code: 'WRONG' }), 'no_colony')
  await bob.rpc('join_colony', { p_code: colony.code.toLowerCase() })
  const seen = (await bob.rpc('overview')).data
  check('members see each other', seen.colony?.members.length === 2 && seen.colony.members[0].alarm === 'cave', seen)
  const [annId, bobId] = [seen.colony.members[0].id, seen.colony.members[1].id]
  check('members can visit', (await bob.rpc('visit', { p_player: annId })).data === '{"a":2}')
  await refused('outsiders cannot visit', eve.rpc('visit', { p_player: annId }), 'not_in_colony')
  check('outsiders see no colony', (await eve.rpc('overview')).data.colony === null)

  const send = (from, to, good, amount, guard = null) => from.rpc('send_parcel', { p_to: to, p_good: good, p_amount: amount, p_guard: guard })
  await Promise.all([refused('outsiders cannot send', send(eve, annId, 'log', 5), 'not_in_colony'), refused('not to yourself', send(ann, annId, 'log', 5), 'not_in_colony'),
    refused('not too much', send(ann, bobId, 'crystal', 4), 'bad_parcel'), refused('not less than nothing', send(ann, bobId, 'log', -5), 'bad_parcel'), refused('no unknown goods', send(ann, bobId, 'cheese', 1), 'bad_parcel'),
    refused('no goods hidden in a guard', send(ann, bobId, 'log', 5, { name: 'x' }), 'bad_parcel')])
  const many = await Promise.all(Array.from({ length: 8 }, () => send(ann, bobId, 'log', 20)))
  check('five parcels a day, also when sent at once', many.filter((r) => !r.error).length === 5, many.map((r) => r.error?.message))
  const guards = await Promise.all(Array.from({ length: 4 }, () => send(ann, bobId, null, 0, { name: 'Otis', species: 'bear', tier: 2, practice: 10 })))
  check('two guards a day', guards.filter((r) => !r.error).length === 2, guards.map((r) => r.error?.message))
  const { parcels } = (await bob.rpc('overview')).data
  check('they arrive', parcels.length === 7 && parcels[0].from === 'Test Ann', parcels)
  await eve.rpc('took_parcels', { p_ids: parcels.map((p) => p.id) })
  check('nobody else can take them', (await bob.rpc('overview')).data.parcels.length === 7)
  await bob.rpc('took_parcels', { p_ids: parcels.map((p) => p.id) })
  check('taken once', (await bob.rpc('overview')).data.parcels.length === 0)

  await bob.rpc('leave_colony')
  await refused('no visits after leaving', bob.rpc('visit', { p_player: annId }), 'not_in_colony')
  await ann.rpc('leave_colony')
  await refused('an empty colony disappears', bob.rpc('join_colony', { p_code: colony.code }), 'no_colony')
} finally {
  const gone = await Promise.all(people.map((p) => p.rpc('delete_me')))
  check('test players removed', gone.every((r) => !r.error), gone.map((r) => r.error))
  await refused('a removed player is really gone', ann.rpc('load_village').then((r) => (r.data === null ? { error: { message: 'gone' } } : r)))
}
process.exitCode = bad ? 1 : 0
