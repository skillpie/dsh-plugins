/**
 * 回归:Windows 下 resolve() 返回反斜杠,技能安装/解压的路径归属判断不能再用 '/' 拼前缀(issue #4)。
 * Run: node test/market-path.mjs
 */
import assert from 'node:assert/strict'
import { posix, win32 } from 'node:path'
import { isPathInside } from '../lib/skillhub/market.js'

const winRoot = win32.resolve('C:\\Users\\alice\\.agents\\skills')
assert.equal(isPathInside(winRoot, win32.resolve(winRoot, 'grill'), win32.sep), true)
assert.equal(isPathInside(winRoot, win32.resolve(winRoot, 'grill', 'SKILL.md'), win32.sep), true)
assert.equal(isPathInside(winRoot, win32.resolve(winRoot, '..', 'evil'), win32.sep), false)
assert.equal(isPathInside(winRoot, winRoot + '-evil', win32.sep), false, '仅前缀相同的兄弟目录不算在根内')

const winTarget = win32.resolve('C:\\Temp\\extract')
assert.equal(isPathInside(winTarget, win32.resolve(winTarget, ...'references/a.md'.split('/')), win32.sep), true)
assert.equal(isPathInside(winTarget, win32.resolve(winTarget, 'D:', 'evil.txt'), win32.sep), false, '跨盘符条目仍被拒')

assert.equal(isPathInside('C:\\', 'C:\\grill', win32.sep), true, '盘符根不多拼一个分隔符')
assert.equal(isPathInside('/', '/grill', posix.sep), true, 'POSIX 根不受影响')
assert.equal(isPathInside('/tmp/skills', '/tmp/skills/grill', posix.sep), true)
assert.equal(isPathInside('/tmp/skills', '/tmp/skills-evil/grill', posix.sep), false)

console.log('dsh-tokenbank-provider skillhub path test: OK')
