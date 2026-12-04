import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import { buildTemplateWorkbook, parseRowsToRoster } from '../src/utils/excel.js'

const workbook = await buildTemplateWorkbook()
const readSheet = (name) =>
  XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: '', blankrows: false })

const longFormat = parseRowsToRoster(readSheet('名单'))
assert.equal(longFormat.people.length, 5)
assert.deepEqual(longFormat.groups, ['语文', '数学', '英语'])

const wideFormat = parseRowsToRoster(readSheet('宽表示例'))
assert.equal(wideFormat.people.length, 6)
assert.deepEqual(wideFormat.groups, ['语文', '数学', '英语'])

const withIssues = parseRowsToRoster([
  ['姓名', '组别'],
  ['张三', '语文'],
  ['张三', '语文'],
  ['', '数学'],
  ['李四', '数学']
])
assert.equal(withIssues.people.length, 2)
assert.equal(withIssues.warnings.length, 2)

console.log('模板与解析逻辑自检通过')
