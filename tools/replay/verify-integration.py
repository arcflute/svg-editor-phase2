"""Run against an already built SVG checkout, without changing that checkout."""
from pathlib import Path
import shutil,sys,json,subprocess as sp,tempfile,hashlib
if not __debug__:raise RuntimeError('assertions required')
repo=Path(sys.argv[1]).resolve()
main=repo/'dist/bootstrap/main.js'
sessions=repo/'tools/replay/sessions'
def digest(x):return hashlib.sha256(x).hexdigest()
def files(cwd):return {str(p.relative_to(cwd)):p.read_bytes() for p in cwd.rglob('*') if p.is_file()}
def run(args,cwd,data):
    p=sp.run(['node','--unhandled-rejections=strict',main,*args],input=data,cwd=cwd,capture_output=True,timeout=20)
    assert p.returncode==0,(p.returncode,p.stderr)
    return p.stdout,p.stderr,files(cwd)
A=['--code']
B=['--config',repo/'plugins.config.json']
with tempfile.TemporaryDirectory(prefix='svg-check-') as temp:
    root=Path(temp)
    cwd=root/'session'
    for case in ['phase1-basic','box-workflow','new-commands']:
        test=sessions/case
        def mode(args):
            if cwd.exists():shutil.rmtree(cwd)
            shutil.copytree(test/'fixture',cwd)
            return run(args,cwd,(test/'input.txt').read_bytes())
        pair=mode(A)
        assert pair==mode(B),case
        out,err,saved=pair
        if case=='phase1-basic':
            basic=mode([])
            assert basic[:2]==tuple((test/f'expected.{s}.txt').read_bytes() for s in ('stdout','stderr'))
            assert basic[2]==saved
        if case=='box-workflow':
            assert not err and b'g#n2 (box) *' in out and b'fill=#f5a623' in out and b'box#n2 moved' in out
            xml=saved['flowchart-box.svg']
            assert xml.count(b'data-kind="box"')==2 and b'fill="#f5a623"' in xml and b' v2' not in xml
        if case=='new-commands':
            assert err==b"error: no document. use 'init' or 'read' first\n",err
            assert out.count(b'[DIR]  docs\n[DIR]  plugins\n[FILE]  .hidden-note\n[FILE]  demo.svg')==3
            assert out.count(b'circle: 1  text: 1  rect: 2  (total 4, containers 2)')==2
            assert out.count(b'circle: 1  text: 1  rect: 1  (total 3, containers 2)')==2
            assert b'rect: 1  text: 1  circle: 1  (total 3, containers 1)' in out and saved==files(test/'fixture')
        for key, content in sorted(saved.items()):
            print(case, key, len(content), digest(content))
        print(case,len(out),len(err),digest(out),digest(err),'MATCH')
    data=b'init\ncreate box n 1 2 60 20 "hi"\nsave n.svg\ntree\nset n fill lime\ntree\nundo\ntree\nredo\ntree\nread n.svg\ntree\ndelete n-rect\ntree\n'
    def fresh(args):
        shutil.rmtree(cwd)
        cwd.mkdir()
        return run(args,cwd,data)
    result=fresh(A)
    assert result==fresh(B)
    out,err,saved=result
    assert [s.endswith(b' *') for s in out.splitlines() if b'g#n (box)' in s]==[False,True,False,True,False,False],out
    assert err==b'error: cannot detach required child: n-rect\n',err
    out,err,_=run([],cwd,b'read n.svg\ntree\nsave plain.svg\n')
    assert b'data-kind' not in (cwd/'plain.svg').read_bytes() and b'g#n' in out and b'warning' in (out+err)
    print('dirty, read, undo, redo, guards, fallback PASS')
    config=root/'test.json'
    def pkg(name,decl,body):
        home=root/name
        home.mkdir()
        (home/'package.json').write_text(json.dumps(dict(name=name,type='module',main='index.js',contributes=decl)))
        (home/'index.js').write_text(body)
    pkg('bad',{},'export const other = 1')
    pkg('dep',{},'import "./unavailable.js"')
    pkg('disabled',{},'throw Error("unexpected")')
    pkg('mismatch',{'commands':['extra']},'export default {activate(){}}')
    def register(name):return 'ctx.register("commands","'+name+'",{name:"'+name+'", syntax:"ok",description:"test",parse(){return {execute(){return ["ok-'+name+'"]}}}});'
    for name,key,fail in [('p','one',False),('q','next',True),('r','next',False),('s','one',False)]:
        pkg(name,{'commands':[key]},'export default { activate(ctx){'+register(key)+('throw Error("broken");' if fail else '')+'}}')
    config.write_text(json.dumps({'plugins':[{'module':'./'+name,'enabled':name!='disabled'} for name in
        ['p','missing','disabled','bad','dep','mismatch','q','r','s']]}))
    out,err,_=run(['--config',config],cwd,b'one\nnext\ninit\n')
    expected=['error: plugin not found: ./missing','error: plugin has no default export: ./bad',
        'error: plugin failed to load: ./dep',
        'error: plugin manifest mismatch: mismatch (declared: {"shapes":[],"commands":["extra"],"attributes":[],"decorators":[]}, registered: {"shapes":[],"commands":[],"attributes":[],"decorators":[]})',
        'error: plugin failed to activate: q (broken)','error: duplicate registration: commands/one']
    assert err==('\n'.join(expected)+'\n').encode(),err
    assert b'ok-one' in out and b'ok-next' in out and b'canvas 800x600 created' in out
    for invalid in ['{','{"plugins":[{"module":"./p"},null]}']:
        config.write_text(invalid)
        out,err,_=run(['--config',config],cwd,b'init\nhelp\n')
        assert err==b'error: invalid plugin config\n' and b'canvas 800x600 created' in out and b'one ' not in out
    print('ordered diagnostics, rollback, disabled, invalid config PASS')
