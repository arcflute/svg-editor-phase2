"""Compare real activated capabilities in all subsets of the five shipped plugins."""
import json
import subprocess
import tempfile
from pathlib import Path

if not __debug__:
    raise RuntimeError('assertions required')
repo = Path(__file__).resolve().parents[2]
entries = json.loads((repo / 'plugins.config.json').read_bytes())['plugins']
names = ['stats', 'dir', 'box', 'box-type', 'modified-star']
assert [item['module'] for item in entries] == ['./plugins/' + name for name in names]
bootstrap = (repo / 'dist/bootstrap').as_uri()
driver = """
import { plugins } from 'ROOT/codePlugins.js';
import { createEditor } from 'ROOT/editor.js';
import { CliShell } from 'ROOT/../cli/CliShell.js';
const code = plugins.map((item, i) => ({...item, enabled: !!(Number(process.argv[1]) & (1 << i))}));
const editor = await createEditor({ code }, console.error);
for (const diagnostic of editor.diagnostics) console.error(diagnostic);
await new CliShell(process.stdin, process.stdout, process.stderr, editor.dispatcher, false).run();
""".replace('ROOT', bootstrap)


def invoke(argv, data, cwd):
    process = subprocess.run(['node', '--unhandled-rejections=strict', *argv],
                             cwd=cwd, input=data, capture_output=True, timeout=15)
    assert process.returncode == 0, process.stderr
    return process.stdout, process.stderr


with tempfile.TemporaryDirectory(prefix='svg subsets # ') as temp:
    root = Path(temp)
    config = root / 'options.json'
    session = root / 'fixed'
    session.mkdir()
    (session / 'docs').mkdir()
    (session / '.note').touch()
    trap = root / 'disabled'
    trap.mkdir()
    (trap / 'package.json').write_text('{"name":"disabled","main":"index.mjs","contributes":{}}')
    (trap / 'index.mjs').write_text(
        'import {writeFileSync} from "node:fs";writeFileSync("trap","");throw Error("disabled")')
    for mask in range(32):
        active = [bool(mask & (1 << i)) for i in range(len(names))]
        stats, directory, box, label, star = active
        items = [dict(item, module=str(repo / item['module']), enabled=enabled)
                 for item, enabled in zip(entries, active)]
        items.insert(0, dict(module='./disabled', enabled=False))
        config.write_text(json.dumps({'plugins': items}))
        data = b'dir\ninit\ncreate g layer\n'
        if box:
            data += b'create box n 1 2 60 20 "hi" in layer\n'
        data += b'stats\ntree\n'
        out, err = invoke(['--input-type=module', '-e', driver, str(mask)], data, session)
        assert (out, err) == invoke([repo / 'dist/bootstrap/main.js', '--config', config], data, session), mask
        expected = b'' if directory else b'error: unknown command: dir\n'
        if not stats:
            expected += b'error: unknown command: stats\n'
        assert err == expected, (mask, err)
        assert (b'[DIR]  docs\n[FILE]  .note' in out) == directory
        total = b'rect: 1  text: 1  (total 2, containers 2)' if box else b'(total 0, containers 1)'
        assert (total in out) == stats, (mask, out)
        assert b'g#layer' in out and (b'g#layer *' in out) == star
        assert (b'g#n (box)' in out) == (box and label)
        assert (b'box#n created' in out) == box and not (session / 'trap').exists()
    print('32/32 code and config subsets match, disabled evaluation marker absent')
    data = (b'init\ncreate g layer\ncreate box n 1 2 60 20 "hi" in layer\nset n label test\nundo\n'
            b'addto layer n-label\nungroup n\ngroup g1 n-rect n-label\ncreate box n 0 0 2 3 "a"\nredo\ntree\n')
    main = repo / 'dist/bootstrap/main.js'
    out, err = invoke([main, '--code'], data, session)
    assert (out, err) == invoke([main, '--config', config], data, session)
    assert err == (b'error: cannot detach required child: n-label\n'
                   b'error: cannot ungroup composite shape: n\n'
                   b'error: cannot detach required child: n-rect\n'
                   b'error: id already exists: n\n'), err
    assert b'g#n (box) *' in out and b'text#n-label  (21,17) "test" *' in out, out
    print('4 rejected edits preserve required children and redo in both CLI modes')
