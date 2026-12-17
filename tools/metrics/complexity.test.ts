import { expect, it } from 'vitest'
import { measure } from './complexity.ts'

it('空文件、注释、字符串和正则字面量不产生复杂度', () => {
  for (const source of ['', '// if (a && b) {}', '/* while (x) {} */ const s = "a || b ? c : d"; const re = /if|for/;']) {
    expect(measure('empty.ts', source)).toEqual({ functions: 0, decisions: 0, complexity: 0 })
  }
})

it('忽略条件类型、函数类型、无实现的签名和重载声明', () => {
  const result = measure('types.ts', `
    type Pick<T> = T extends string ? () => T : never;
    interface Port { lookup(key?: string): void }
    abstract class Base { abstract run(): void }
    declare function log(value: string): void;
    function read(key: string): string;
    function read(key = "default") { return key }
  `)
  expect(result).toEqual({ functions: 1, decisions: 0, complexity: 1 })
})

it('构造器、访问器和方法各计一次，参数默认值本身不计', () => {
  const result = measure('model.ts', `
    class Model {
      constructor(private n = 0) {}
      get value() { return this.n }
      set value(v: number) { this.n = v }
      reset() { this.n = 0 }
    }
    const port = { run() {} }
  `)
  expect(result).toEqual({ functions: 5, decisions: 0, complexity: 5 })
})

it('嵌套函数、函数表达式和箭头函数中的决定点只计一次', () => {
  const result = measure('nested.js', `
    function outer(x) {
      if (!x) return;
      const choose = y => y ? x : 0;
      return function inner(z) { return z && choose(z) }
    }
  `)
  expect(result).toEqual({ functions: 3, decisions: 3, complexity: 6 })
})

it('顶层分支与五种循环逐个计数，不为模块另加基数', () => {
  const result = measure('loops.ts', `
    for (;;) { break }
    for (const key in obj) {}
    for (const item of items) {}
    while (x) { x-- }
    do { x++ } while (x < 10);
    if (x) {} else if (y) {} else {}
  `)
  expect(result).toEqual({ functions: 0, decisions: 7, complexity: 7 })
})

it('只计非默认 case 和 catch，不计 switch、default、try 或 finally', () => {
  const result = measure('control.ts', 'try { switch (x) { case 1: case 2: break; default: break } } catch {} finally {}')
  expect(result).toEqual({ functions: 0, decisions: 3, complexity: 3 })
})

it('短路表达式与逻辑赋值各计一个决定点', () => {
  const result = measure('logic.js', 'x &&= a && b; y ||= c || d; z ??= e ?? f;')
  expect(result).toEqual({ functions: 0, decisions: 6, complexity: 6 })
})

it('可选属性、下标和调用只计实际出现的 ?.，普通链式访问不计', () => {
  const result = measure('lookup.ts', 'const name = user?.profile.names?.[index].trim?.();')
  expect(result).toEqual({ functions: 0, decisions: 3, complexity: 3 })
})

it('JSX 仅计表达式中的控制流', () => {
  const result = measure('view.jsx', 'const View = ok => <div title="if">{ok && <b>{ok ? 1 : 0}</b>}</div>')
  expect(result).toEqual({ functions: 1, decisions: 2, complexity: 3 })
})

it('语法错误包含文件路径', () => {
  expect(() => measure('src/示例 错误.ts', 'const value = ;')).toThrow('src/示例 错误.ts')
})
