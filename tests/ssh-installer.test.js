import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildInstallScript,
  buildInstallPlan,
} from '../src/server/ssh-installer.js';

describe('buildInstallScript', () => {
  const baseOptions = {
    bundleArchiveBase64: 'BASE64DATAEXAMPLE',
    configLino: 'vk\n  token "abc"\n',
  };

  it('emits a detached docker launch using the documented start options', () => {
    const script = buildInstallScript({
      ...baseOptions,
      isolation: 'docker',
      session: 'remote-bot',
      nodeVersion: '22',
    });
    assert.match(script, /^#!\/usr\/bin\/env bash/);
    assert.match(script, /set -euo pipefail/);
    assert.match(
      script,
      /^\$ --isolated docker --session 'remote-bot' --image node:22 --detached -- node src\/bot\/runner\.js$/m
    );
  });

  it('emits a detached screen launch using the documented start options', () => {
    const script = buildInstallScript({ ...baseOptions, isolation: 'screen' });
    assert.match(
      script,
      /^\$ --isolated screen --session 'vk-bot-desktop' --detached -- node src\/bot\/runner\.js$/m
    );
  });

  it('stops any prior session before starting a new one', () => {
    const script = buildInstallScript({
      ...baseOptions,
      session: 'remote-bot',
    });
    assert.match(
      script,
      /^\$ --stop 'remote-bot' >\/dev\/null 2>&1 \|\| true\n\n[\s\S]*^\$ --isolated screen --session 'remote-bot' /m
    );
  });

  it('uses screen isolation by default', () => {
    const script = buildInstallScript({ ...baseOptions });
    assert.match(script, /^\$ --isolated screen --session /m);
  });

  it('throws when the bundle archive is missing', () => {
    assert.throws(() => buildInstallScript({}), /bundleArchiveBase64/);
  });

  it('throws on unknown isolation', () => {
    assert.throws(
      () => buildInstallScript({ ...baseOptions, isolation: 'lxc' }),
      /Unsupported isolation/
    );
  });

  it('escapes the remote dir', () => {
    const script = buildInstallScript({
      ...baseOptions,
      remoteDir: "~/dir with 'quote'",
    });
    assert.match(script, /mkdir -p '~\/dir with '\\''quote'\\'/);
  });
});

describe('buildInstallPlan', () => {
  it('returns plan metadata alongside the script', () => {
    const plan = buildInstallPlan({
      bundleArchiveBase64: 'BASE',
      configLino: '',
      isolation: 'screen',
    });
    assert.equal(plan.isolation, 'screen');
    assert.equal(plan.nodeVersion, '20');
    assert.match(plan.script, /isolated screen/);
  });
});
