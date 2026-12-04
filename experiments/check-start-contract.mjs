import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { buildStartCommand } from '../src/server/bot-lifecycle.js';
import { buildInstallScript } from '../src/server/ssh-installer.js';

// Run with the path to start-command/src/lib/args-parser.js from an installed
// copy of start-command. Only the parser runs, without launching a backend.
const parserPath = process.argv[2];
assert.ok(parserPath, 'Pass the path to start-command/src/lib/args-parser.js');
const require = createRequire(import.meta.url);
const { parseArgs, getEffectiveMode } = require(resolve(parserPath));

const session = 'vk-bot-contract';
const image = 'node:22';
const command = ['node', 'src/bot/runner.js'];

for (const isolation of ['screen', 'docker']) {
  test(`start accepts the ${isolation} lifecycle arguments`, () => {
    const argv = buildStartCommand({ isolation, session, image });
    assertLaunch(argv.slice(1), isolation);
  });

  test(`start accepts the ${isolation} SSH installer arguments`, () => {
    const script = buildInstallScript({
      isolation,
      session,
      nodeVersion: '22',
      bundleArchiveBase64: 'Zml4dHVyZQ==',
    });
    const launch = script
      .split('\n')
      .find((line) => line.startsWith('$ --isolated '));
    assert.ok(launch);
    // Let Bash tokenize the generated line by replacing the wrapper with printf.
    const output = execFileSync(
      'bash',
      ['-c', `printf '%s\\0' ${launch.slice(2)}`],
      {
        encoding: 'utf8',
      }
    );
    assertLaunch(output.split('\0').slice(0, -1), isolation);
  });
}

function assertLaunch(argv, isolation) {
  const { wrapperOptions, rawCommand } = parseArgs(argv);
  assert.equal(wrapperOptions.isolated, isolation);
  assert.equal(wrapperOptions.session, session);
  assert.equal(getEffectiveMode(wrapperOptions), 'detached');
  assert.equal(wrapperOptions.image, isolation === 'docker' ? image : null);
  assert.deepEqual(rawCommand, command);
}
