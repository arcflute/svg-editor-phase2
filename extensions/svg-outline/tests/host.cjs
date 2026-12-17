const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vscode = require('vscode');
const {pathToFileURL} = require('node:url');
exports.run = async function () {
  const extension = vscode.extensions.getExtension('cyy251.svg-outline');
  assert.ok(extension);
  await extension.activate();
  const root = vscode.workspace.workspaceFolders[0].uri.fsPath;
  assert.equal(path.basename(root), 'fixtures');
  assert.ok(fs.existsSync(path.join(root, '..', '.svg-host-test')));
  const uri = name => vscode.Uri.file(path.join(root, name));
  const result = {version:vscode.version, active:extension.isActive};
  const {SvgFileDecorationProvider} = await import(pathToFileURL(path.join(extension.extensionPath, 'dist/SvgFileDecorationProvider.js')).href);
  const provider = new SvgFileDecorationProvider();
  for (const [name,want] of [['example.svg','[]'],['folder.svg/child.SVG','[]'],['folder.svg',undefined],['notes.txt',undefined]]) {
    assert.equal((await provider.provideFileDecoration(uri(name)))?.badge, want);
  }
  result.badges = '2 SVG badges, folder and txt excluded';
  const open = name => vscode.workspace.openTextDocument(uri(name));
  const symbols = doc => vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', doc.uri);
  const nav=await open('navigation.svg');
  const roots=await symbols(nav);
  const group=roots.find(n=>n.name==='svg').children.find(n=>n.name==='g#流程');
  const rect=group.children.find(n=>n.name==='rect#start');
  assert.equal(nav.getText(rect.selectionRange),'rect');
  assert.deepEqual([rect.selectionRange.start.line,rect.selectionRange.start.character],[2,5]);
  assert.equal(group.children.find(n=>n.name==='circle#终点').selectionRange.start.line,5);
  const outline=await symbols(await open('outline.svg'));
  assert.equal(outline.find(n=>n.name==='svg').children[0].children[0].children[1].name,'text');
  result.selection='rect#start 3:6, circle#终点 6, unnamed text';
  const doc=await open('editing.svg');
  const edit=async source=>{
    const change=new vscode.WorkspaceEdit();
    change.replace(doc.uri,new vscode.Range(doc.positionAt(0),doc.positionAt(doc.getText().length)),source);
    assert.ok(await vscode.workspace.applyEdit(change));
    return symbols(doc);
  };
  const original=doc.getText(), newer=original.replace('before','after').replace('<rect','\n    <rect');
  const node=roots=>roots.find(n=>n.name==='svg').children[0].children[0];
  assert.equal(node(await symbols(doc)).name,'rect#before');
  const moved=node(await edit(newer));
  assert.equal(moved.name,'rect#after');
  assert.equal(moved.selectionRange.start.line,3);
  // VS Code may coalesce empty provider arrays to undefined.
  const incomplete = await edit(newer.trimEnd().slice(0, -1));
  assert.ok(incomplete === undefined || (Array.isArray(incomplete) && incomplete.length === 0));
  result.incomplete = incomplete === undefined ? 'no symbols' : 'empty array';
  assert.equal(node(await edit(newer)).name,'rect#after');
  assert.equal(node(await edit(original)).name,'rect#before');
  await doc.save();
  result.edit='rename, move, invalid, recover PASS';
  fs.writeFileSync(path.join(root,'..','host-result.json'),JSON.stringify(result,null,2));
};
