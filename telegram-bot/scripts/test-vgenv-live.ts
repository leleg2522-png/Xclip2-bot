import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { VgenvClient } from '../src/vgenv';
import { inspectVgenv } from '../src/vgenv-media';

// One authorized paid job only. Re-running this script can only poll its saved ID.
const directory = path.resolve(__dirname, '../../generated-artifacts/vgenv-live');
const journal = path.join(directory, 'job.json');
const output = path.join(directory, 'xclip-30s-768p.mp4');
async function main() {
  const client = new VgenvClient(process.env.VGENV_API_KEY ?? '');
  await fs.mkdir(directory, { recursive: true });
  let state: any;
  let exists = true;
  try { state = JSON.parse(await fs.readFile(journal, 'utf8')); }
  catch (e: any) { if (e.code !== 'ENOENT') throw e; exists = false; }
  let url: string;
  if (exists) {
    if (!state.id) throw Error('EXISTING_TEST_WITHOUT_ID_DO_NOT_RESUBMIT');
    console.log(JSON.stringify({ action: 'resume_same_job', id: state.id }));
    url = await client.poll(state.id);
  } else {
    if (!process.argv.includes('--allow-paid')) throw Error('EXPLICIT_PAID_TEST_PERMISSION_REQUIRED');
    state = { key: randomUUID(), stage: 'initialized' };
    await fs.writeFile(journal, JSON.stringify(state), { flag: 'wx', mode: 0o600 });
    url = await client.generate({
      prompt: 'A single continuous peaceful cinematic shot of a small wooden boat floating slowly across a quiet mountain lake at sunrise. The camera gently tracks beside the boat. Soft ripples, distant green mountains, natural light and quiet water sounds. No people, no text, no logos. Maintain the same boat and location throughout.',
      ratio: '16:9',
    }, async event => {
      state = { ...state, ...event };
      const temp = journal + `.${process.pid}.tmp`;
      await fs.writeFile(temp, JSON.stringify(state), { mode: 0o600 });
      await fs.rename(temp, journal);
      console.log(JSON.stringify({ stage: event.stage, ...(event.id ? { id: event.id } : {}) }));
    }, undefined, state.key);
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw Error('OUTPUT_DOWNLOAD_FAILED');
  const declared = Number(r.headers.get('content-length'));
  if (declared > 250 * 1024 * 1024) throw Error('OUTPUT_TOO_LARGE');
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > 250 * 1024 * 1024) throw Error('OUTPUT_TOO_LARGE');
  const facts = await inspectVgenv(bytes, '16:9');
  await fs.writeFile(output, bytes);
  await fs.writeFile(path.join(directory, 'facts.json'), JSON.stringify({ ...facts, bytes: bytes.length }, null, 2));
  console.log(JSON.stringify({ completed: true, ...facts, bytes: bytes.length,
    file: 'generated-artifacts/vgenv-live/xclip-30s-768p.mp4' }));
}
main().catch(e => {
  const code = e instanceof Error && /^[A-Z0-9_]+$/.test(e.message) ? e.message : 'LIVE_TEST_FAILED';
  console.error(JSON.stringify({ failed: true, code, instruction: 'Do not start another paid job; inspect the saved journal.' }));
  process.exitCode = 1;
});
