import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import plugin, { NodeDirectoryAdapter } from '@svgframe/plugin-dir';
import manifest from '../package.json' with { type: 'json' };

function activate(options) {
  const entries = [];
  plugin.activate({
    register: (category, name, implementation) => entries.push({ category, name, implementation }),
  }, options);
  assert.equal(entries.length, 1);
  const [{ category, name, implementation }] = entries;
  assert.deepEqual(manifest.contributes, { [category]: [name] });
  assert.equal(category, 'commands');
  assert.equal(name, 'dir');
  return implementation;
}

test('activates independent dir providers matching package manifest contributes', () => {
  const first = activate();
  const second = activate();
  assert.notEqual(first, second);
  assert.equal(first.name, 'dir');
  assert.equal(first.syntax, 'dir');
  assert.equal(first.description, 'list current directory');
  assert.equal(first.requiresDocument, false);
});

test('sorts directories, files, symlinks and hidden items stably using two spaces after every tag', () => {
  const entries = [
    { name: '.', kind: 'directory' },
    { name: '..', kind: 'directory' },
    { name: 'package.json', kind: 'file' },
    { name: '.env', kind: 'file' },
    { name: 'plugins', kind: 'directory' },
    { name: 'demo.svg', kind: 'file' },
    { name: '.git', kind: 'directory' },
    { name: 'docs', kind: 'directory' },
    { name: 'alias.svg', kind: 'symlink' },
    { name: 'sock', kind: 'other' },
  ];

  const stubPort = {
    currentPath: () => '/virtual/project',
    readEntries: () => entries,
  };
  const reversedStubPort = {
    currentPath: () => '/virtual/project',
    readEntries: () => [...entries].reverse(),
  };

  const expected = [
    '[DIR]  .git',
    '[DIR]  docs',
    '[DIR]  plugins',
    '[FILE]  .env',
    '[FILE]  demo.svg',
    '[FILE]  package.json',
    '[LINK]  alias.svg',
    '[OTHER]  sock',
  ];

  assert.deepEqual(activate({ directory: stubPort }).parse([]).execute(), expected);
  assert.deepEqual(activate({ directory: reversedStubPort }).parse([]).execute(), expected);
});

test('handles empty directory, read errors, recovery, and invalid arity via test doubles', () => {
  let shouldFail = false;
  let list = [];
  const port = {
    currentPath: () => '/virtual/work',
    readEntries: () => {
      if (shouldFail) throw new Error('EACCES');
      return list;
    },
  };
  const provider = activate({ directory: port });

  assert.deepEqual(provider.parse([]).execute(), ['(empty directory)']);
  shouldFail = true;
  assert.throws(() => provider.parse([]).execute(), { message: 'cannot read directory: /virtual/work' });

  shouldFail = false;
  list = [{ name: 'recovered.svg', kind: 'file' }];
  assert.deepEqual(provider.parse([]).execute(), ['[FILE]  recovered.svg']);

  assert.throws(() => provider.parse([{ value: 'extra', quoted: false }]), { message: 'usage: dir' });
});

test('lists real temporary directories with NodeDirectoryAdapter without traversing symlinks or mutating files', () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'svg-dir-plugin-'));
  const emptyDir = mkdtempSync(join(tmpdir(), 'svg-dir-empty-'));
  const missingDir = join(tempRoot, 'missing-subdir');

  try {
    mkdirSync(join(tempRoot, 'plugins'));
    mkdirSync(join(tempRoot, 'docs'));
    mkdirSync(join(tempRoot, '.hidden-dir'));
    writeFileSync(join(tempRoot, 'package.json'), '{}');
    writeFileSync(join(tempRoot, 'demo.svg'), '<svg/>');
    writeFileSync(join(tempRoot, '.env'), 'KEY=1');
    symlinkSync(join(tempRoot, 'demo.svg'), join(tempRoot, 'link-to-file'));
    symlinkSync(join(tempRoot, 'docs'), join(tempRoot, 'link-to-dir'));
    symlinkSync(join(tempRoot, 'does-not-exist'), join(tempRoot, 'broken-link'));

    const provider = activate({ directory: new NodeDirectoryAdapter(() => tempRoot) });
    const first = provider.parse([]).execute();
    const second = provider.parse([]).execute();

    assert.deepEqual(first, [
      '[DIR]  .hidden-dir',
      '[DIR]  docs',
      '[DIR]  plugins',
      '[FILE]  .env',
      '[FILE]  demo.svg',
      '[FILE]  package.json',
      '[LINK]  broken-link',
      '[LINK]  link-to-dir',
      '[LINK]  link-to-file',
    ]);
    assert.deepEqual(second, first);

    const emptyProvider = activate({ cwd: emptyDir });
    assert.deepEqual(emptyProvider.parse([]).execute(), ['(empty directory)']);

    let current = missingDir;
    const dynamicProvider = activate({ cwd: () => current });
    assert.throws(
      () => dynamicProvider.parse([]).execute(),
      { message: `cannot read directory: ${missingDir}` },
    );
    current = tempRoot;
    assert.deepEqual(dynamicProvider.parse([]).execute(), first);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
    rmSync(emptyDir, { recursive: true, force: true });
  }
});
