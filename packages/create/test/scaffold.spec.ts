/**
 * The scaffolder (docs/ARCHITECTURE.md §22.4): the arguments, the files, the
 * placeholders, and the refusals.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isProbeUrl } from '@webkrnl/state';
import { afterEach, describe, expect, it } from 'vitest';

import {
  DEFAULT_PROBE_URL,
  isServer,
  isServerPlatform,
  isSupportedServer,
  nextSteps,
  parseArguments,
  probeUrlProblem,
  scaffold,
  SERVER_PORT,
  SERVER_SUPPORT,
  TEMPLATES,
  type TServer,
} from '../src/index.ts';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});
const temp = () => {
  const folder = mkdtempSync(join(tmpdir(), 'webkrnl-create-'));
  folders.push(folder);
  return folder;
};

describe('parseArguments', () => {
  it('reads a folder and the options', () => {
    expect(parseArguments(['shop'])).toEqual({ directory: 'shop' });
    expect(
      parseArguments([
        'shop',
        '--template',
        'vanilla',
        '--server',
        'plain',
        '--platform=deno',
        '--name=my-shop',
        '--probe-url',
        'https://api.example.com/health',
        '--local',
        '..',
      ]),
    ).toEqual({
      directory: 'shop',
      template: 'vanilla',
      server: 'plain',
      platform: 'deno',
      name: 'my-shop',
      probeUrl: 'https://api.example.com/health',
      local: '..',
    });
    expect(parseArguments(['--help'])).toEqual({ help: true });
  });

  it('refuses unknown options, missing values and a missing folder', () => {
    expect(() => parseArguments(['shop', '--colour'])).toThrow('Unknown option --colour.');
    expect(() => parseArguments(['shop', '--template'])).toThrow('--template needs a value.');
    expect(() => parseArguments([])).toThrow('Give one folder');
    expect(() => parseArguments(['a', 'b'])).toThrow('Give one folder');
  });
});

describe('scaffold', () => {
  it('writes every template with its name and the registry version', async () => {
    for (const template of TEMPLATES) {
      const directory = join(temp(), `my-${template}`);
      const result = await scaffold({ directory, template, version: '1.2.3' });
      expect(result.name).toBe(`my-${template}`);
      expect(result.files).toContain('.gitignore');
      expect(result.files).toContain('src/platform.ts');
      expect(result.files).toContain('tests/offline.test.ts');
      expect(result.files).toContain('public/i18n/en/common.json');
      const pkg = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
      expect(pkg.name).toBe(`my-${template}`);
      expect(pkg.dependencies['@webkrnl/platform']).toBe('^1.2.3');
      if (template === 'angular') {
        // The Angular CLI builds the app, and the mock API is a server of its own.
        const workspace = JSON.parse(readFileSync(join(directory, 'angular.json'), 'utf8'));
        expect(Object.keys(workspace.projects)).toEqual([`my-${template}`]);
        expect(readFileSync(join(directory, 'dev-api.ts'), 'utf8')).toContain('createServer');
      } else {
        const config = readFileSync(join(directory, 'vite.config.ts'), 'utf8');
        expect(config).toContain("allow: ['.']");
      }
      const platform = readFileSync(join(directory, 'src/platform.ts'), 'utf8');
      expect(platform).toContain(`appName: 'my-${template}'`);
      expect(platform).toContain(`PROBE_URL = '${DEFAULT_PROBE_URL}'`);
      expect(platform).toContain('createReachabilityProbe({ url: PROBE_URL })');
      const all = result.files.map((f) => readFileSync(join(directory, f), 'utf8')).join('\n');
      expect(all).not.toMatch(/\{\{(name|template|version|dep:|localAllow|localPaths|probeUrl)/);
    }
    expect((await scaffold({ directory: join(temp(), 'v') })).template).toBe('vue');
  });

  it('links a local checkout', async () => {
    const directory = join(temp(), 'linked');
    await scaffold({ directory, template: 'vanilla', local: REPO });
    const pkg = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
    expect(pkg.dependencies['@webkrnl/platform']).toMatch(/^link:.*\/packages\/platform$/);
    expect(readFileSync(join(directory, 'vite.config.ts'), 'utf8')).toMatch(
      /allow: \['\.', ".*"\]/,
    );
    const result = {
      directory,
      name: 'linked',
      template: 'vanilla' as const,
      server: 'none' as const,
      platform: 'node' as const,
      files: ['a'],
    };
    // The Vue app: TypeScript sees one copy of vue and vue-router; the registry app has no paths.
    const vue = join(temp(), 'linked-vue');
    await scaffold({ directory: vue, template: 'vue', local: REPO });
    const tsconfig = JSON.parse(readFileSync(join(vue, 'tsconfig.json'), 'utf8'));
    expect(tsconfig.compilerOptions.paths).toEqual({
      vue: ['./node_modules/vue'],
      'vue-router': ['./node_modules/vue-router'],
    });
    const react = join(temp(), 'linked-react');
    await scaffold({ directory: react, template: 'react', local: REPO });
    const reactConfig = JSON.parse(readFileSync(join(react, 'tsconfig.json'), 'utf8'));
    expect(reactConfig.compilerOptions.paths).toEqual({
      react: ['./node_modules/@types/react'],
      'react/*': ['./node_modules/@types/react/*'],
      'react-dom': ['./node_modules/@types/react-dom'],
      'react-dom/*': ['./node_modules/@types/react-dom/*'],
      'react-router': ['./node_modules/react-router'],
    });
    const registry = join(temp(), 'registry-vue');
    await scaffold({ directory: registry, template: 'vue', version: '1.2.3' });
    const plain = JSON.parse(readFileSync(join(registry, 'tsconfig.json'), 'utf8'));
    expect(plain.compilerOptions.paths).toBeUndefined();
    expect(nextSteps(result, join(directory, '..'), true)).toContain('pnpm install');
  });

  it('writes each supported server in server/, and points the client at it', async () => {
    for (const [server, platforms] of Object.entries(SERVER_SUPPORT)) {
      for (const platform of platforms) {
        const directory = join(temp(), `${server}-${platform}`);
        const result = await scaffold({
          directory,
          template: 'react',
          server: server as TServer,
          platform,
          version: '1.2.3',
        });
        expect([result.server, result.platform]).toEqual([server, platform]);
        expect(result.files).toContain('server/package.json');
        expect(result.files).toContain('server/src/auth.ts');
        expect(result.files).toContain('server/README.md');
        expect(result.files.some((file) => /^server\/tests\/server\.test\.ts$/.test(file))).toBe(
          true,
        );
        const pkg = JSON.parse(readFileSync(join(directory, 'server/package.json'), 'utf8'));
        expect(pkg.name).toBe(`${server}-${platform}-server`);
        expect(pkg.dependencies['@webkrnl/server-core']).toBe('^1.2.3');
        const devApi = readFileSync(join(directory, 'dev-api.ts'), 'utf8');
        expect(devApi).toContain(`SERVER: string = 'http://localhost:${SERVER_PORT}'`);
        const all = result.files.map((f) => readFileSync(join(directory, f), 'utf8')).join('\n');
        expect(all).not.toMatch(
          /\{\{(name|server|platform|serverUrl|serverReadme|apiScript|dep:|localDeno)/,
        );
      }
    }
    // Without a server, the client has the mock and no server folder.
    const plain = join(temp(), 'no-server');
    const result = await scaffold({ directory: plain, template: 'vue' });
    expect(result.files.some((file) => file.startsWith('server/'))).toBe(false);
    expect(readFileSync(join(plain, 'dev-api.ts'), 'utf8')).toContain("SERVER: string = ''");
    // Angular with a server: no mock, and `npm run api` starts the server.
    const angular = join(temp(), 'angular-server');
    const withServer = await scaffold({ directory: angular, template: 'angular', server: 'plain' });
    expect(withServer.files).not.toContain('dev-api.ts');
    const scripts = JSON.parse(readFileSync(join(angular, 'package.json'), 'utf8')).scripts;
    expect(scripts.api).toBe('npm --prefix server run dev');
    // Deno with --local: sloppy imports for the linked sources.
    const deno = join(temp(), 'deno');
    await scaffold({
      directory: deno,
      template: 'vanilla',
      server: 'plain',
      platform: 'deno',
      local: REPO,
    });
    expect(readFileSync(join(deno, 'server/deno.jsonc'), 'utf8')).toContain(
      '"unstable": ["sloppy-imports"]',
    );
  }, 20_000); // seven scaffolds: slow on a loaded machine

  it('refuses an unknown server, an unknown runtime, a runtime alone and an unsupported pair', async () => {
    const at = () => join(temp(), 'x');
    await expect(scaffold({ directory: at(), server: 'koa' as never })).rejects.toThrow(
      'Unknown server "koa"',
    );
    await expect(
      scaffold({ directory: at(), server: 'plain', platform: 'lambda' as never }),
    ).rejects.toThrow('Unknown platform "lambda"');
    await expect(scaffold({ directory: at(), platform: 'deno' })).rejects.toThrow(
      'give --server too',
    );
    await expect(scaffold({ directory: at(), server: 'nest', platform: 'bun' })).rejects.toThrow(
      'The server "nest" runs on node only. Use --server plain for bun.',
    );
    expect(isSupportedServer('plain', 'workers')).toBe(true);
    expect(isSupportedServer('none', 'deno')).toBe(true);
    expect(isServer('express') && isServerPlatform('bun')).toBe(true);
  });

  it('writes the probe URL that the user gives, and refuses a local one', async () => {
    const directory = join(temp(), 'probed');
    await scaffold({ directory, template: 'vanilla', probeUrl: 'https://api.example.com/health' });
    expect(readFileSync(join(directory, 'src/platform.ts'), 'utf8')).toContain(
      "PROBE_URL = 'https://api.example.com/health'",
    );
    await expect(
      scaffold({ directory: join(temp(), 'local'), probeUrl: 'http://localhost:3000/health' }),
    ).rejects.toThrow('The probe URL is not valid: localhost is a local host.');
  });

  it('keeps the same URL rule as @webkrnl/state', () => {
    const values = [
      DEFAULT_PROBE_URL,
      'https://api.example.com/health',
      'http://203.0.113.7:8080/ping',
      'https://[2001:db8::1]/health',
      'http://localhost/',
      'http://localhost./',
      'http://app.localhost/',
      'http://127.0.0.1/',
      'http://127.1/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://0.0.0.0/',
      'ftp://example.com/',
      '/health',
      'https://user:secret@example.com/',
    ];
    for (const value of values) {
      expect(probeUrlProblem(value) === null, value).toBe(isProbeUrl(value));
    }
  });

  it('refuses a folder that is not empty, a bad name, an unknown template and a wrong checkout', async () => {
    const full = temp();
    writeFileSync(join(full, 'x.txt'), 'x');
    await expect(scaffold({ directory: full, name: 'full' })).rejects.toThrow('is not empty');
    await expect(scaffold({ directory: join(temp(), 'Bad Name') })).rejects.toThrow(
      'not a valid package name',
    );
    await expect(
      scaffold({ directory: join(temp(), 'a'), template: 'solid' as never }),
    ).rejects.toThrow('Unknown template');
    const notRepo = temp();
    mkdirSync(join(notRepo, 'packages'));
    await expect(scaffold({ directory: join(temp(), 'b'), local: notRepo })).rejects.toThrow(
      'not a checkout of the WebKrnl monorepo',
    );
  });
});
