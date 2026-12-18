// Voice-over for the promo videos, with the user's cloned voice « Mateo (Reboxed) » in VoiceStudio (local only:
// VoiceStudio must be open on this PC; ~ several minutes per sentence on the CPU). Run it BEFORE the video is
// rendered; the GitHub Action then renders with the committed audio.
//   node scripts/make-voice.mjs 34            lines of video/specs/34.json "voice" without audio (or whose text changed)
//   node scripts/make-voice.mjs 34 --force    all lines again
// Writes video/public/voice/<id>/lN.mp3 and stores file + duration (s) in the spec.
import fs from 'node:fs';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = new URL(process.env.VOICESTUDIO_URL || 'http://127.0.0.1:3900');
const VOICE_NAME = 'Mateo (Reboxed)';
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const FORCE = args.includes('--force');
if (!id) { console.log('usage : node scripts/make-voice.mjs <id> [--force]'); process.exit(1); }

function findTool(name) {
  const wg = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(wg)) for (const d of fs.readdirSync(wg).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
    for (const b of fs.readdirSync(join(wg, d))) { const f = join(wg, d, b, 'bin', `${name}.exe`); if (fs.existsSync(f)) return f; }
  }
  return name;
}
const FF = findTool('ffmpeg'), FP = findTool('ffprobe');

/** HTTP without timeout (CPU generation takes minutes). */
async function call(method, route, form) {
  let data = null; const headers = {};
  if (form) { const r = new Response(form); data = Buffer.from(await r.arrayBuffer()); headers['content-type'] = r.headers.get('content-type'); headers['content-length'] = data.length; }
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(route, BASE), { method, headers }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => { const buf = Buffer.concat(chunks); res.statusCode >= 400 ? reject(new Error(`${route} → ${res.statusCode} ${buf.toString().slice(0, 200)}`)) : resolve({ type: res.headers['content-type'] || '', buf }); });
    });
    req.on('error', () => reject(new Error(`VoiceStudio ne répond pas sur ${BASE.origin} : ouvre l'application VoiceStudio.`)));
    if (data) req.write(data);
    req.end();
  });
}

const specFile = join(root, 'video', 'specs', `${id}.json`);
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
if (!spec.voice?.length) { console.log(`vidéo ${id} : pas de "voice" dans la fiche`); process.exit(0); }
const profiles = JSON.parse((await call('GET', '/profiles')).buf.toString());
const profile = profiles.find((p) => p.name === VOICE_NAME);
if (!profile) { console.error(`✗ voix « ${VOICE_NAME} » absente de VoiceStudio`); process.exit(1); }
const dir = join(root, 'video', 'public', 'voice', id);
fs.mkdirSync(dir, { recursive: true });
const barS = (4 * 60) / spec.bpm;
const hash = (t) => createHash('sha1').update(t).digest('hex').slice(0, 12);

for (const [i, line] of spec.voice.entries()) {
  const n = i + 1, rel = `voice/${id}/l${n}.mp3`, out = join(root, 'video', 'public', rel);
  if (!FORCE && line.file === rel && line.hash === hash(line.text) && fs.existsSync(out)) { console.log(`· l${n} déjà faite`); continue; }
  console.log(`… l${n} : ${line.text}`);
  const t0 = Date.now();
  const f = new FormData();
  f.append('text', line.text); f.append('language', 'French'); f.append('profile_id', profile.id); f.append('engine', 'voxcpm2');
  // VoiceStudio's engine sometimes crashes and restarts under memory pressure: wait for it, retry (3 tries).
  let r;
  for (let attempt = 1; ; attempt++) {
    try { r = await call('POST', '/generate', f); break; }
    catch (e) {
      if (attempt >= 3) throw e;
      console.log(`  ⚠ ${e.message.slice(0, 80)} — attente du redémarrage de VoiceStudio (essai ${attempt + 1}/3)`);
      for (let w = 0; w < 60; w++) { await new Promise((res) => setTimeout(res, 5000)); try { await call('GET', '/health'); break; } catch {} }
    }
  }
  if (!/audio/.test(r.type)) throw new Error(`réponse inattendue : ${r.type}`);
  const wav = join(dir, `l${n}.wav`);
  fs.writeFileSync(wav, r.buf);
  // trim edge silence, normalise, mp3
  execFileSync(FF, ['-v', 'error', '-y', '-i', wav, '-af', 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.08,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-b:a', '192k', out]);
  fs.rmSync(wav);
  const dur = Number(execFileSync(FP, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim());
  Object.assign(line, { file: rel, dur: +dur.toFixed(2), hash: hash(line.text) });
  fs.writeFileSync(specFile, JSON.stringify(spec, null, 2) + '\n');
  console.log(`✓ l${n}.mp3 ${dur.toFixed(2)} s (${Math.round((Date.now() - t0) / 1000)} s de calcul)`);
}
// Check the lines fit: each one before the next starts, the last before the end (13 bars).
const ends = spec.voice.map((l, i) => ({ n: i + 1, start: l.bar * barS, end: l.bar * barS + (l.dur ?? 0), next: i + 1 < spec.voice.length ? spec.voice[i + 1].bar * barS : 13 * barS - 0.4 }));
for (const e of ends) if (e.end > e.next) console.log(`⚠ l${e.n} dépasse de ${(e.end - e.next).toFixed(2)} s sur la suite : raccourcis la phrase`);
console.log(`vidéo ${id} : ${spec.voice.filter((l) => l.file).length}/${spec.voice.length} phrases prêtes`);
