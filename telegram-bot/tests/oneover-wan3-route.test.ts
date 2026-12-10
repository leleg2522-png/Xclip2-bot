import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const node = ast.statements.find(statement => ts.isFunctionDeclaration(statement)
  && statement.name?.text === 'handleOneOverWan3Txt');
assert.ok(node, 'Wan .txt handler exists');

const compiled = ts.transpileModule(node.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const draft = { mode: 'picsart_i2v_wait_prompt', picsartI2vModel: 'wan_v3' };
let activeDraft: any = draft;
const calls: any[] = [];
const replies: string[] = [];
let downloadGate = Promise.resolve();
let downloadGateRelease: () => void = () => {};
let downloadStarted: () => void = () => {};
let waitForDownload = Promise.resolve();
const context = vm.createContext({
  Buffer,
  ONEOVER_WAN3_PROMPT_LIMIT: 15_000,
  getSession: () => activeDraft,
  validateSeedance25TxtDocument: (doc: any, max: number) => {
    assert.equal(doc.file_name, 'prompt.txt');
    assert.equal(max, 15_000);
  },
  telegramHttp: {
    get: async (_url: string, options: any) => {
      downloadStarted();
      await downloadGate;
      assert.equal(options.maxContentLength, 60_003);
      return { data: Buffer.from('text from file') };
    },
  },
  decodeSeedance25Txt: (bytes: Buffer, max: number) => {
    assert.equal(bytes.toString(), 'text from file');
    assert.equal(max, 15_000);
    return 'text from file';
  },
  submitPicsartI2vPrompt: async (_ctx: unknown, prompt: string, expectedDraft: unknown) => {
    calls.push({ prompt, expectedDraft });
  },
});
vm.runInContext(compiled, context);

function makeCtx() {
  return {
    from: { id: 1 },
    message: { document: { file_id: 'telegram-file', file_name: 'prompt.txt' } },
    telegram: { getFileLink: async () => ({ href: 'https://telegram.example/file' }) },
    reply: async (text: string) => { replies.push(text); },
  };
}

async function main() {
  await context.handleOneOverWan3Txt(makeCtx());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].prompt, 'text from file');
  assert.equal(calls[0].expectedDraft, draft);

  activeDraft = { ...draft, generationDraft: 'replaced' };
  activeDraft = draft;
  downloadGate = new Promise<void>(resolve => { downloadGateRelease = resolve; });
  waitForDownload = new Promise<void>(resolve => { downloadStarted = resolve; });
  const pending = context.handleOneOverWan3Txt(makeCtx());
  await waitForDownload;
  activeDraft = { ...draft, generationDraft: 'replaced' };
  downloadGateRelease();
  await pending;
  assert.equal(calls.length, 1, 'late file reads cannot submit for a replaced session');

  const helper = source.match(/function supportsMultiplePicsartI2vImages\(model\?: picsart\.PicsartI2vModelKey\): boolean \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.doesNotMatch(helper, /wan_v3/, 'regular Wan is text-only');
  assert.match(source, /model === 'kling_v4_t2v' \|\| model === 'wan_v3' \? 'picsart_i2v_wait_prompt'/);
  assert.match(source, /wanPromptSession[\s\S]{0,180}\\.txt/);
  assert.match(source, /Wan 3\.0 T2V tidak menerima foto referensi/);
  assert.match(source, /Wan 3\.0 T2V tidak menerima video referensi/);
  assert.match(source, /picsart_wan_v3: 4500/);
  assert.match(source, /runNewtakeWan3\(/);
  const runNewtakeWan3 = source.match(/async function runNewtakeWan3\([\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(runNewtakeWan3, /newtakeVideoStore\.create/);
  assert.match(runNewtakeWan3, /model: 'wan3', duration: 30/);
  assert.doesNotMatch(source, /generateOneOverWan3FromPool\(/);
  const workerStart = source.indexOf('const newtakeVideoWorker =');
  const workerEnd = source.indexOf('const octopusxWorker =', workerStart);
  const delivery = source.slice(workerStart, workerEnd);
  assert.match(delivery, /input\.model === 'happywan' \|\| input\.model === 'wan3'/);
  assert.match(delivery, /WAN3_1080_FINISH_FAILED/);
  assert.doesNotMatch(readFileSync('src/picsart.ts', 'utf8'), /WAN_V3_USES_ONEOVER/);
  assert.match(readFileSync('src/picsart.ts', 'utf8'), /WAN_V3_ROUTE_REPLACED_BY_NEWTAKE/);

  console.log('Wan 3.0 routing tests passed: TXT prompts, text-only input, Newtake queue, Rp4,500 price, mandatory 1080p finish.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
