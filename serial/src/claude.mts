/**
 * Asks Claude on this host and gets a checked JSON answer. It uses the Claude Code sign-in of this Mac (a flat
 * subscription), never an API key, and stops if an answer would be billed on top of the subscription. The model has
 * no tools, no files and no settings of this host: it sees the text and the pictures in the question and nothing else.
 */
import { spawn } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

export const MODEL = 'claude-opus-5-6';
export type Part = { text: string } | { image: Uint8Array; type: 'image/webp' | 'image/png' | 'image/jpeg' };
export class LimitReached extends Error {}

/** Reads the stream of one answer. Throws when it was billed, refused or is not the JSON asked for. */
export function answerOf(stream: string): any {
  let result: any = null;
  for (const line of stream.split('\n')) {
    if (!line.startsWith('{')) continue;
    let m: any; try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'system' && m.subtype === 'init' && m.apiKeySource && m.apiKeySource !== 'none') throw new Error('Claude is signed in with an API key; only the subscription may be used');
    if (m.type === 'rate_limit_event') {
      if (m.rate_limit_info?.isUsingOverage) throw new LimitReached('the subscription is used up and more would be billed');
      if (m.rate_limit_info?.status === 'rejected') throw new LimitReached('the Claude subscription limit is reached');
    }
    if (m.type === 'result') result = m;
  }
  if (!result) throw new Error('Claude gave no answer');
  if (result.is_error || result.structured_output === undefined) throw new Error(`Claude gave no usable answer: ${String(result.result ?? result.subtype).slice(0, 200)}`);
  return result.structured_output;
}

export function ask(system: string, parts: Part[], schema: object, o: { effort?: 'medium' | 'high'; timeoutMs?: number; bin?: string } = {}): Promise<any> {
  const args = ['-p', '--safe-mode', '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--model', MODEL, '--effort', o.effort ?? 'medium', '--system-prompt', system, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--json-schema', JSON.stringify(schema)];
  // Only what the sign-in needs: no key and no setting of the calling process reaches it.
  const env = { HOME: homedir(), USER: process.env.USER ?? '', PATH: '/opt/homebrew/bin:/usr/bin:/bin', ...(process.env.CLAUDE_CONFIG_DIR ? { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR } : {}) };
  const content = parts.map((p) => ('text' in p ? { type: 'text', text: p.text } : { type: 'image', source: { type: 'base64', media_type: p.type, data: Buffer.from(p.image).toString('base64') } }));
  return new Promise((ok, no) => {
    const p = spawn(o.bin ?? join(homedir(), '.local/bin/claude'), args, { env, cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = ''; const stop = setTimeout(() => p.kill('SIGKILL'), o.timeoutMs ?? 900_000);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', no); p.stdin.on('error', () => { /* the exit tells why */ });
    p.on('close', (code) => { clearTimeout(stop); try { ok(answerOf(out)); } catch (e) { no(code === 0 || e instanceof LimitReached ? e : new Error(`${(e as Error).message}; exit ${code} ${err.slice(-200)}`)); } });
    p.stdin.end(`${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`);
  });
}
