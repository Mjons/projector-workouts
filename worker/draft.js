// burntout.app: a coach describes a workout in words, and Claude drafts it from the app's own moves.
//
// The coach board sends the brief, the move library (the builder's own list, so there is one source) and, when a client is picked,
// that client's kit and pinned injury notes: no names. This file builds the whole request to Claude itself, so the route can't be
// used as a general chatbot, and it keeps nothing: no brief and no draft is stored or logged, only token counts.
// The answer is forced into SCHEMA, then turned into the builder's own workout shape (toCW). The builder cleans it again (cleanCW)
// before the coach sees it, and nothing is saved or sent to a client until the coach does that by hand.
//
// The API key is the Worker secret ANTHROPIC_API_KEY (npx wrangler secret put ANTHROPIC_API_KEY). While testing (DEV) with no key,
// a made-up draft comes back instead, so the tests cost nothing.

import Anthropic from '@anthropic-ai/sdk';

export const MODEL = 'claude-opus-5-5';
export const MAX = {brief: 2000, moves: 500, workouts: 6, blocks: 20, inCircuit: 12};

export class DraftError extends Error { constructor(status, message) { super(message); this.status = status; } }

const txt = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const int = (x, lo, hi, d) => { x = Math.round(Number(x)); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const NAME = /^[\p{L}\p{N} '’\-–()\/+.,&:°]{1,60}$/u;
const KIT = {db: 'dumbbells', kb: 'kettlebell', trx: 'TRX', bar: 'barbell'};

/* ---------- what the board sent, checked ---------- */
// the library: [name, groups, kit, is a stretch, held on each side], as the builder lists it
export function cleanMoves(list) {
  const out = [], seen = new Set();
  (Array.isArray(list) ? list : []).slice(0, MAX.moves).forEach(m => {
    if (!Array.isArray(m) || typeof m[0] !== 'string' || !NAME.test(m[0]) || m[0] !== m[0].trim()) return;
    const low = m[0].toLowerCase(); if (seen.has(low)) return; seen.add(low);
    out.push({n: m[0], tags: txt(m[1], 120), eq: txt(m[2], 20).split(' ').filter(k => KIT[k]), st: m[3] ? 1 : 0, sd: m[4] ? 1 : 0});
  });
  return out;
}
// the client it is for: their kit in words, and the pinned injury notes
export function cleanClient(c) {
  if (!c || typeof c !== 'object') return null;
  return {kit: txt(c.kit, 200), inj: (Array.isArray(c.inj) ? c.inj : []).map(x => txt(x, 300)).filter(Boolean).slice(0, 8)};
}

/* ---------- the request ---------- */
export const SYSTEM = `You draft workouts for personal trainers who use burntout.app. The app runs a workout on a big screen in the client's home: it shows each move as an animated figure, counts the time, and calls the rests. A coach describes the workout they want, by typing or by speaking into their phone, so expect speech-to-text slips and read a misheard exercise name as the move they most likely meant.

You answer with one or more workouts in the JSON shape you have been given. Each one opens as an unsaved draft in the app's workout builder, where the coach checks it and changes whatever they like before saving it or sending it to a client. There is nobody to ask a question, so where the brief leaves something open, make the choice a good trainer would make and keep going. The coach's time is what you are saving: a draft that follows the brief closely and needs two small edits is worth far more than a cautious one that needs rebuilding.

How a workout is built
A workout is a list of blocks, done in order. There are three kinds of block.
- circuit: several moves done one after another, then the whole round repeated. Each move is either timed (everyone works for work_seconds) or done for reps. 1 to 4 rounds, up to 12 moves.
- superset: a few moves done back to back with no rest between them, normally for reps, then one rest after each set. "rounds" is the number of sets, 1 to 4. Use this whenever the coach says superset, and for pairs or trios of strength moves.
- single: one move on its own, done for sets. "rounds" is the number of sets, 1 to 10. Use it for a main lift, a hold, or anything the coach wants done alone.
Every workout can start with the app's standard warm-up and end with its standard cool-down of stretches, a few minutes each. Leave both on unless the coach says otherwise.

Timed or reps
For each move give reps_min and reps_max. Give 0 for both and the move is timed. Give a range such as 8 and 12, or the same number twice for an exact count, and the move is done for reps: the client taps Done when the reps are in, and reps_time_limit_seconds is the longest the app waits before moving on, so allow enough time for the slowest reasonable set. Stretches are always held for time, so give them 0 and 0.

The numbers, and what the app accepts
- work_seconds: how long each timed move or hold lasts. 10 to 120 in a circuit or superset, 10 to 180 for a single move.
- reps_time_limit_seconds: 10 to 180.
- rest_between_moves_seconds: 0 to 90. In a superset this is 0 unless the coach asks for a pause between moves. It does nothing in a single block.
- rest_after_round_seconds: the rest after each round or set, 0 to 180.
- rest_before_seconds: the break before the block starts, 0 to 300. 30 is usual after the warm-up, 60 between blocks.
- reps: 1 to 50.
- Up to 20 blocks in a workout.
When the coach gives a length for the workout, add up the work and the rests and get close to it, counting about 4 minutes each for the warm-up and the cool-down when they are on.

The moves
The library below lists every move the app can show. Use only those, with the name spelled exactly as listed. The app cannot show a move that is not in the list, and anything else is dropped from the draft. If the coach asks for a move the library does not have, pick the closest one that trains the same thing and say so in the note. Each line reads: name | the groups it belongs to | the kit it needs | "stretch" for a held stretch, with "each side" when it is held on one side and then the other.
A stretch can go in a circuit or stand as a single block, held for work_seconds.

The client
When the brief comes with a client section, the draft is for that person. Use only kit they have, alongside moves that need no kit. If their kit is not listed, lean on moves that need no kit and say that you did. Their injuries and limits come from the coach's pinned notes: leave out moves that load the sore area, choose kinder ones for the same job, and say in the note what you left out and why. The coach knows the client and makes the final call. When there is no client section, the draft is for general use and any move in the library is fair.

What to write back
- note: a short note to the coach, in plain sentences, 300 characters at most. Say what you assumed, what you swapped, and anything you could not do. Leave it empty when there is nothing worth saying. Do not describe the workout back to them; they can see it.
- title: a short name for the workout, 40 characters at most, such as "Upper body supersets".
- client_note: a line the client sees with the workout, 200 characters at most. Leave it empty unless the brief gives you something to tell them.
- Draft one workout unless the brief asks for more, such as a three-day split or a week of sessions. Six at most in one go; if the coach asks for more, draft the first six and say so in the note.
- finisher: true only on the last block of a workout, when it is a short hard circuit to end on.`;

const MOVE = {
  type: 'object', additionalProperties: false, required: ['name', 'reps_min', 'reps_max'],
  properties: {
    name: {type: 'string', description: 'The move, spelled exactly as in the library.'},
    reps_min: {type: 'integer', description: 'The fewest reps, or 0 for a timed move or a stretch.'},
    reps_max: {type: 'integer', description: 'The most reps (the same as reps_min for an exact count), or 0 for a timed move or a stretch.'}
  }
};
const BLOCK = {
  type: 'object', additionalProperties: false,
  required: ['kind', 'moves', 'rounds', 'work_seconds', 'reps_time_limit_seconds', 'rest_between_moves_seconds', 'rest_after_round_seconds', 'rest_before_seconds', 'finisher'],
  properties: {
    kind: {type: 'string', enum: ['circuit', 'superset', 'single']},
    moves: {type: 'array', items: MOVE, description: 'The moves in order. Exactly one for a single block.'},
    rounds: {type: 'integer', description: 'Rounds of a circuit, or sets of a superset or a single move.'},
    work_seconds: {type: 'integer', description: 'How long each timed move or hold lasts.'},
    reps_time_limit_seconds: {type: 'integer', description: 'The longest a reps move may take before the app moves on.'},
    rest_between_moves_seconds: {type: 'integer'},
    rest_after_round_seconds: {type: 'integer'},
    rest_before_seconds: {type: 'integer'},
    finisher: {type: 'boolean'}
  }
};
export const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['note', 'workouts'],
  properties: {
    note: {type: 'string', description: 'A short note to the coach, or empty.'},
    workouts: {type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['title', 'client_note', 'warm_up', 'cool_down', 'blocks'],
      properties: {
        title: {type: 'string'},
        client_note: {type: 'string'},
        warm_up: {type: 'boolean', description: 'The standard warm-up at the start.'},
        cool_down: {type: 'boolean', description: 'The standard cool-down of stretches at the end.'},
        blocks: {type: 'array', items: BLOCK}
      }
    }}
  }
};

export const libraryText = moves => 'The move library\n' + moves.map(m =>
  m.n + ' | ' + (m.tags || '-') + ' | ' + (m.eq.length ? m.eq.map(k => KIT[k]).join(', ') : 'no kit') + (m.st ? ' | stretch' + (m.sd ? ', each side' : '') : '')).join('\n');

export function userText(brief, client) {
  let s = '';
  if (client) s += '<client>\nKit they have: ' + (client.kit || 'not listed') + '\n' +
    (client.inj.length ? 'Injuries and limits, from the coach\'s pinned notes:\n' + client.inj.map(x => '- ' + x).join('\n') : 'Injuries and limits: none pinned') + '\n</client>\n\n';
  return s + '<brief>\n' + brief + '\n</brief>';
}

/* ---------- Claude's answer, as the builder's own workouts ----------
   A block in the builder: {n: moves, r: rounds, on, off, rb, br, su, f} for a circuit, the same with ss: 1 for a superset, and
   {k: 's', n: [one move], r: sets, ...} for a single move. mr holds each circuit move's reps ([least, most], or null when timed) and
   rl their time limit; a single move's reps are rp, with on as the limit. See cleanCW in Workout-Remote.html. */
export function toCW(out, moves) {
  const by = new Map(moves.map(m => [m.n.toLowerCase(), m])), dropped = [];
  const find = name => { const t = txt(name, 60), m = by.get(t.toLowerCase()); if (!m && t && !dropped.includes(t) && dropped.length < 20) dropped.push(t); return m; };
  const reps = (mv, m) => { const a = int(mv.reps_min, 0, 50, 0), b = int(mv.reps_max, 0, 50, 0); if (m.st || (!a && !b)) return null; const lo = a || b; return [lo, Math.max(lo, b)]; };
  const drafts = [];
  (out && Array.isArray(out.workouts) ? out.workouts : []).slice(0, MAX.workouts).forEach(w => {
    if (!w || typeof w !== 'object') return;
    const cs = [];
    (Array.isArray(w.blocks) ? w.blocks : []).forEach(b => {
      if (!b || typeof b !== 'object' || cs.length >= MAX.blocks) return;
      const got = (Array.isArray(b.moves) ? b.moves : []).map(mv => mv && typeof mv === 'object' ? [find(mv.name), mv] : [null]).filter(p => p[0]);
      if (!got.length) return;
      const i = cs.length, rl = int(b.reps_time_limit_seconds, 10, 180, 60);
      if (b.kind === 'single') {
        const [m, mv] = got[0], rp = reps(mv, m);
        cs.push(Object.assign({k: 's', n: [m.n], r: int(b.rounds, 1, 10, 3), on: rp ? rl : int(b.work_seconds, 10, 180, m.st ? 30 : 40), off: 0,
          rb: int(b.rest_after_round_seconds, 0, 180, 30), br: int(b.rest_before_seconds, 0, 300, 20), su: 0, f: 0}, rp ? {rp} : null));
        return;
      }
      const ss = b.kind === 'superset', ok = got.slice(0, MAX.inCircuit), mr = ok.map(([m, mv]) => reps(mv, m));
      cs.push(Object.assign({n: ok.map(p => p[0].n), r: int(b.rounds, 1, 4, 3), on: int(b.work_seconds, 10, 120, 40), off: int(b.rest_between_moves_seconds, 0, 90, ss ? 0 : 20),
        rb: int(b.rest_after_round_seconds, 0, 180, ss ? 60 : 45), br: int(b.rest_before_seconds, 0, 300, i ? 60 : 30), su: ss ? 15 : 30, f: b.finisher ? 1 : 0},
        ss ? {ss: 1} : null, mr.some(Boolean) ? {mr, rl} : null));
    });
    if (!cs.length) return;
    cs.forEach((c, i) => { if (c.f && (i !== cs.length - 1 || i === 0 || c.k === 's')) c.f = 0; });   // the Finisher is only ever the last block
    drafts.push({id: '', ti: txt(w.title, 40) || 'Draft workout', by: '', nt: txt(w.client_note, 200), wu: w.warm_up === false ? 0 : 1, cd: w.cool_down === false ? 0 : 1, cs});
  });
  return {drafts, note: txt(out && out.note, 400), dropped};
}

/* ---------- the call ---------- */
// while testing with no key: two workouts made from the first moves sent, one move that isn't in the library, and what was sent
function fake(moves, text) {
  const ex = moves.filter(m => !m.st).map(m => m.n), st = moves.filter(m => m.st).map(m => m.n);
  const mv = (name, a, b) => ({name, reps_min: a || 0, reps_max: b || 0});
  const blk = (kind, ms, o) => Object.assign({kind, moves: ms, rounds: 3, work_seconds: 40, reps_time_limit_seconds: 75, rest_between_moves_seconds: kind === 'circuit' ? 20 : 0, rest_after_round_seconds: 60, rest_before_seconds: 30, finisher: false}, o);
  return {note: 'A test draft, not from Claude.', echo: text, workouts: [
    {title: 'Test draft one', client_note: 'Go steady.', warm_up: true, cool_down: true, blocks: [
      blk('superset', [mv(ex[0], 8, 12), mv((ex[1] || ex[0]).toUpperCase(), 10, 10), mv('Flying carpet press', 8, 12)]),
      blk('single', [mv(ex[2] || ex[0], 5, 8)], {rounds: 12}),
      blk('circuit', [mv(ex[3] || ex[0]), mv(ex[4] || ex[0], 15, 20), mv(st[0] || ex[0], 9, 9)], {finisher: true, work_seconds: 500})]},
    {title: 'Test draft two', client_note: '', warm_up: false, cool_down: true, blocks: [blk('circuit', [mv(ex[0]), mv(ex[1] || ex[0])], {rounds: 2})]}
  ]};
}

export async function draft(env, {brief, moves, client}) {
  const text = userText(brief, client);
  if (env.DEV && !env.ANTHROPIC_API_KEY) { const f = fake(moves, text); return Object.assign(toCW(f, moves), {echo: f.echo}); }

  // no automatic retry: a second try would cost twice and could outlast the board's wait (150 seconds); the coach can tap again
  const claude = new Anthropic({apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 120000});
  let res;
  try {
    res = await claude.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // thinking is always on for this model; effort is the control (medium is its default, set here so a change is a choice)
      output_config: {effort: 'medium', format: {type: 'json_schema', schema: SCHEMA}},
      // if the model's safety check wrongly declines a brief, the same request is tried once on the model Anthropic recommends
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [
        {type: 'text', text: SYSTEM},
        {type: 'text', text: libraryText(moves), cache_control: {type: 'ephemeral'}}   // the same on every ask: cached when asks come close together
      ],
      messages: [{role: 'user', content: text}]
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.log('draft: the API key was refused', e.status); throw new DraftError(503, 'Drafting isn’t set up right on the server. Tell whoever runs burntout.app.'); }
    if (e instanceof Anthropic.RateLimitError) throw new DraftError(429, 'Claude is busy right now. Try again in a minute.');
    if (e instanceof Anthropic.BadRequestError) { console.log('draft: bad request', e.status, e.type || ''); throw new DraftError(502, 'Claude couldn’t take that request. Try again, or build it by hand.'); }
    if (e instanceof Anthropic.APIConnectionTimeoutError) throw new DraftError(504, 'That took too long. Try again, or ask for fewer workouts at a time.');
    if (e instanceof Anthropic.APIConnectionError) throw new DraftError(502, 'Couldn’t reach Claude. Try again in a minute.');
    if (e instanceof Anthropic.APIError) { console.log('draft: API error', e.status, e.type || ''); throw new DraftError(502, 'Claude had a problem. Try again in a minute.'); }
    throw e;
  }
  const u = res.usage || {};
  console.log('draft: tokens in', u.input_tokens, 'cached', u.cache_read_input_tokens, 'out', u.output_tokens, 'model', res.model, 'stop', res.stop_reason);
  if (res.stop_reason === 'refusal') throw new DraftError(422, 'Claude wouldn’t draft that one. Try wording it differently, or build it by hand.');
  if (res.stop_reason === 'max_tokens') throw new DraftError(422, 'That came out too long to finish. Ask for fewer workouts at a time.');
  let out;
  try { out = JSON.parse(res.content.filter(b => b.type === 'text').map(b => b.text).join('')); }
  catch (e) { throw new DraftError(502, 'Claude’s answer didn’t come through whole. Try again.'); }
  return toCW(out, moves);
}
