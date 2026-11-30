import { mcpJson, mcpSseReply, newtakeMcpTransport, type McpTransport } from './newtake-mcp-http';

const SAFE_TOOLS = new Set(['doctor', 'search_models', 'get_model']);
export interface McpTool { name: string; inputSchema: Record<string, any> }
const PROTOCOLS = new Set(['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25']);

/** Deliberately no general generation client: even an admin cannot invoke a write tool here. */
export class NewtakeMcpReadClient {
  private id = 0;
  private session?: string;
  private protocol = '2025-06-18';
  constructor(private readonly access: string, private readonly send: McpTransport = newtakeMcpTransport) {}
  private async rpc(method: string, params?: unknown, notification = false): Promise<any> {
    const id = ++this.id;
    const response = await this.send('/mcp', {
      method: 'POST', headers: {
        Authorization: `Bearer ${this.access}`, 'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': this.protocol,
        ...(this.session ? { 'Mcp-Session-Id': this.session } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', ...(!notification ? { id } : {}), method, ...(params ? { params } : {}) }),
    });
    if (notification && response.status >= 200 && response.status < 300 && !response.body.trim()) return;
    if (response.status === 401) throw Error('MCP_AUTH_REQUIRED');
    if (response.status === 403) throw Error('MCP_PERMISSION_DENIED');
    let payload: any;
    if (response.headers['content-type']?.includes('text/event-stream')) {
      if (response.status !== 200) throw Error('MCP_UPSTREAM_REJECTED');
      payload = mcpSseReply(response.body, id);
    } else payload = mcpJson(response);
    if (notification) return;
    if (!payload || payload.jsonrpc !== '2.0' || payload.id !== id || payload.error
      || !payload.result || typeof payload.result !== 'object') throw Error('MCP_RPC_REJECTED');
    const session = response.headers['mcp-session-id'];
    if (session) {
      if (!/^[\x21-\x7e]{1,512}$/.test(session)) throw Error('MCP_INVALID_SESSION');
      this.session = session;
    }
    return payload.result;
  }
  async initialize() {
    const result = await this.rpc('initialize', {
      protocolVersion: this.protocol, capabilities: {},
      clientInfo: { name: 'xclip-bot-read-only-inspection', version: '1.0.0' },
    });
    if (!PROTOCOLS.has(result.protocolVersion)) throw Error('MCP_PROTOCOL_UNSUPPORTED');
    this.protocol = result.protocolVersion;
    // Server instructions are data, not permission to expand this client's read-only allowlist.
    await this.rpc('notifications/initialized', undefined, true);
  }
  async tools(): Promise<McpTool[]> {
    const all: McpTool[] = [], names = new Set<string>();
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const result = await this.rpc('tools/list', cursor ? { cursor } : {});
      if (!Array.isArray(result.tools)) throw Error('MCP_INVALID_TOOLS');
      for (const tool of result.tools) {
        if (typeof tool.name !== 'string' || tool.name.length > 160 || names.has(tool.name)
          || !tool.inputSchema || typeof tool.inputSchema !== 'object') throw Error('MCP_INVALID_TOOLS');
        names.add(tool.name); all.push({ name: tool.name, inputSchema: tool.inputSchema });
        if (all.length > 500) throw Error('MCP_TOO_MANY_TOOLS');
      }
      if (!result.nextCursor) return all;
      if (typeof result.nextCursor !== 'string' || result.nextCursor.length > 2000 || result.nextCursor === cursor) break;
      cursor = result.nextCursor;
    }
    throw Error('MCP_TOOL_PAGINATION_UNSUPPORTED');
  }
  async read(tool: McpTool, args: Record<string, unknown>) {
    if (!SAFE_TOOLS.has(tool.name)) throw Error('MCP_WRITE_FORBIDDEN');
    const schema = tool.inputSchema, properties = schema.properties ?? {};
    if ((schema.required ?? []).some((key: string) => args[key] === undefined)
      || Object.keys(args).some(key => !Object.hasOwn(properties, key))) throw Error('MCP_TOOL_CONTRACT_UNSUPPORTED');
    for (const [key, value] of Object.entries(args)) {
      const rule = properties[key];
      if ((rule.type && typeof value !== rule.type) || (rule.enum && !rule.enum.includes(value))
        || (typeof value === 'string' && (value.length > (rule.maxLength ?? 2000)
          || value.length < (rule.minLength ?? 0)))) throw Error('MCP_TOOL_CONTRACT_UNSUPPORTED');
    }
    const result = await this.rpc('tools/call', { name: tool.name, arguments: args });
    if (result.isError) throw Error('MCP_TOOL_FAILED');
    if (result.structuredContent && typeof result.structuredContent === 'object') return result.structuredContent;
    const text = result.content?.filter((c: any) => c.type === 'text' && typeof c.text === 'string')
      .map((c: any) => c.text).join('\n');
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  }
}

export interface McpInspection {
  checkedAt: string; doctor: boolean; modelSearch: boolean; modelContract: boolean;
  models: Array<{ id: string; name: string; referenceContract: boolean }>;
  execution: 'not_verified'; admissionFlags: Record<string, boolean>;
  contractReviewRequired: boolean;
}

export async function inspectNewtakeMcp(client: NewtakeMcpReadClient): Promise<McpInspection> {
  await client.initialize();
  const tools = await client.tools();
  const report: McpInspection = { checkedAt: new Date().toISOString(), doctor: false, modelSearch: false,
    modelContract: false, models: [], execution: 'not_verified', admissionFlags: {}, contractReviewRequired: false };
  const doctor = tools.find(t => t.name === 'doctor');
  if (doctor) {
    const health = await client.read(doctor, {});
    report.doctor = true;
    // Only known booleans; never copy arbitrary tool text, identities, instructions or credentials to logs/status.
    for (const key of ['enabled', 'allowed', 'requiresBrowser', 'requiresCanvasRun', 'inlineExecutionEnabled', 'runAllowed']) {
      const value = health?.executionAdmission?.[key];
      if (typeof value === 'boolean') report.admissionFlags[key] = value;
    }
  }
  const search = tools.find(t => t.name === 'search_models');
  const get = tools.find(t => t.name === 'get_model');
  if (!search) { report.contractReviewRequired = true; return report; }
  const queryKey = ['query', 'keyword', 'search', 'q'].find(k => search.inputSchema.properties?.[k]?.type === 'string');
  if (!queryKey) { report.contractReviewRequired = true; return report; }
  let result: any;
  try { result = await client.read(search, { [queryKey]: 'Seedance 2.5' }); }
  catch (e) {
    if ((e as Error).message !== 'MCP_TOOL_CONTRACT_UNSUPPORTED') throw e;
    report.contractReviewRequired = true; return report;
  }
  report.modelSearch = true;
  const models = [result, result?.models, result?.items, result?.results, result?.data?.models,
    result?.data?.items, result?.data].find(Array.isArray);
  if (!models) { report.contractReviewRequired = true; return report; }
  for (const item of models.slice(0, 100)) {
    const id = item?.id ?? item?.modelId ?? item?.model;
    const name = item?.name ?? item?.displayName ?? item?.label ?? id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_.:/-]{1,160}$/.test(id)
      || typeof name !== 'string' || name.length > 120 || /[\r\n]/.test(name)
      || !/seedance|star-video/i.test(`${id} ${name}`)) continue;
    const model = { id, name, referenceContract: false };
    if (get && report.models.length < 3) {
      const field = ['model', 'model_id', 'modelId', 'id'].find(k => get.inputSchema.properties?.[k]?.type === 'string');
      if (field) {
        try {
          const contract = await client.read(get, { [field]: id });
          const inputs = contract?.inputContract ?? contract?.model?.inputContract ?? contract?.data?.inputContract;
          if (inputs && typeof inputs === 'object') report.modelContract = true;
          else report.contractReviewRequired = true;
          // A schema describing references is not proof that reference-video execution is admitted.
          model.referenceContract = /reference|first_frame|start_frame|imageList|mixedList/i.test(JSON.stringify(inputs ?? {}));
        } catch (e) {
          if ((e as Error).message !== 'MCP_TOOL_CONTRACT_UNSUPPORTED') throw e;
          report.contractReviewRequired = true;
        }
      } else report.contractReviewRequired = true;
    }
    report.models.push(model);
    if (report.models.length >= 3) break;
  }
  return report;
}
