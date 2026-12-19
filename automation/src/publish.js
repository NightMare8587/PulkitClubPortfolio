import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { BOT, COMMIT_PREFIX, REPO } from './config.js';

const run = promisify(execFile);

export class Git {
  constructor(dir, token = '') { this.dir = dir; this.token = token; }

  /** Runs git, with the token supplied as a header and scrubbed from any output. */
  async git(args, { auth = false } = {}) {
    const full = auth && this.token
      ? ['-c', `http.extraheader=AUTHORIZATION: basic ${Buffer.from(`x-access-token:${this.token}`).toString('base64')}`, ...args]
      : args;
    try {
      const { stdout } = await run('git', full, { cwd: this.dir, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, maxBuffer: 20 * 1024 * 1024 });
      return stdout.trim();
    } catch (error) {
      const scrub = (s) => String(s ?? '').split(this.token || '\u0000').join('***');
      throw new Error(`git ${args[0]} failed: ${scrub(error.stderr || error.message).slice(0, 300)}`);
    }
  }

  static async clone(token, dir) {
    fs.mkdirSync(dir, { recursive: true });
    const git = new Git(dir, token);
    await git.git(['init', '-q', '-b', 'main']);
    await git.git(['remote', 'add', 'origin', `https://github.com/${REPO}.git`]);
    await git.git(['fetch', '--depth', '50', 'origin', 'main', '-q'], { auth: true });
    await git.git(['checkout', '-q', '-B', 'main', 'FETCH_HEAD']);
    await git.git(['config', 'user.name', BOT.name]);
    await git.git(['config', 'user.email', BOT.email]);
    return git;
  }

  /** Auto articles committed recently, so a second run the same day does nothing. */
  async recentAutoCommits(hours = 20) {
    const out = await this.git(['log', `--since=${hours} hours ago`, `--grep=^${COMMIT_PREFIX}`, '--format=%H']);
    return out ? out.split('\n').length : 0;
  }

  /** Writes the files, commits them as one commit and pushes it. */
  async publish({ files, message }) {
    for (const [rel, content] of Object.entries(files)) {
      const target = path.join(this.dir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    await this.git(['add', '-A', '--', ...Object.keys(files)]);
    await this.git(['commit', '-q', '-m', message]);
    try {
      await this.git(['push', '-q', 'origin', 'HEAD:main'], { auth: true });
    } catch {
      await this.git(['pull', '--rebase', '-q', 'origin', 'main'], { auth: true });
      await this.git(['push', '-q', 'origin', 'HEAD:main'], { auth: true });
    }
    return this.git(['rev-parse', '--short', 'HEAD']);
  }

  /** Same commit, but pushed to a branch and opened as a pull request for a person to merge. */
  async publishAsPr({ files, message, slug }) {
    const branch = `auto/${slug}`;
    await this.git(['checkout', '-q', '-b', branch]);
    try {
      const sha = await this.publishTo({ files, message, ref: branch });
      const [title, ...rest] = message.split('\n');
      const res = await fetch(`https://api.github.com/repos/${REPO}/pulls`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'pulkit-club-article-bot' },
        body: JSON.stringify({ title, head: branch, base: 'main', body: rest.join('\n').trim() }),
      });
      if (!res.ok) throw new Error(`could not open the pull request (${res.status})`);
      return `${sha} (pull request: ${(await res.json()).html_url})`;
    } finally {
      await this.git(['checkout', '-q', 'main']);
    }
  }

  async publishTo({ files, message, ref }) {
    for (const [rel, content] of Object.entries(files)) {
      const target = path.join(this.dir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    await this.git(['add', '-A', '--', ...Object.keys(files)]);
    await this.git(['commit', '-q', '-m', message]);
    await this.git(['push', '-q', 'origin', `HEAD:${ref}`], { auth: true });
    return this.git(['rev-parse', '--short', 'HEAD']);
  }

  /** Undo one auto-published article by reverting its commit. */
  async unpublish(slug) {
    const sha = await this.git(['log', `--grep=^${COMMIT_PREFIX} .*\\[${slug}\\]`, '--format=%H', '-n', '1']);
    if (!sha) throw new Error(`no auto article commit found for "${slug}"`);
    await this.git(['revert', '--no-edit', sha]);
    await this.git(['push', '-q', 'origin', 'HEAD:main'], { auth: true });
    return sha;
  }
}
