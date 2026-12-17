import * as vscode from 'vscode';
import { SvgFileDecorationProvider } from './SvgFileDecorationProvider.js';

export function activate(context: vscode.ExtensionContext): void {
  const provider = new SvgFileDecorationProvider();
  context.subscriptions.push(vscode.window.registerFileDecorationProvider(provider));
}
