import { defaultRoster } from './defaultRoster.js'

let xlsxPromise = null

// 模板只放少量演示数据，避免下载后还要删掉大量示例行
const demoPeople = [
  { name: '张三', group: '语文' },
  { name: '李四', group: '语文' },
  { name: '王五', group: '数学' },
  { name: '赵六', group: '数学' },
  { name: '孙七', group: '英语' }
]
const demoGroups = ['语文', '数学', '英语']
function loadXLSX() {
  if (!xlsxPromise) xlsxPromise = import('xlsx')
  return xlsxPromise
}

const NAME_ALIASES = ['姓名', '名字', '人员', '姓名列表', 'name']
const GROUP_ALIASES = ['组别', '组', '小组', '分组', '学科', '科目', '部门', 'group']

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const headerKey = (value) => clean(value).replace(/\s/g, '').toLowerCase()

function findColumn(headers, aliases) {
  const keys = aliases.map(headerKey)
  let exact = headers.findIndex((h) => keys.includes(headerKey(h)))
  if (exact !== -1) return exact
  // 兼容「姓名(必填)」这类带说明的表头
  return headers.findIndex((h) => {
    const key = headerKey(h)
    return key && keys.some((alias) => key.includes(alias))
  })
}

/**
 * 解析名单表格。支持两种格式：
 * 1. 长表：表头含「姓名」「组别」，每行一个人（推荐，模板默认格式）
 * 2. 宽表：首行为组名，每列下方为组成员
 */
export function parseRowsToRoster(rows) {
  const table = rows.filter((row) => Array.isArray(row) && row.some((cell) => clean(cell) !== ''))
  if (table.length < 2) {
    throw new Error('表格内容为空，或只有表头。请至少填写一行名单。')
  }

  const headers = table[0]
  const nameIndex = findColumn(headers, NAME_ALIASES)
  const groupIndex = findColumn(headers, GROUP_ALIASES)
  const warnings = []
  const collected = []

  if (nameIndex !== -1 && groupIndex !== -1 && nameIndex !== groupIndex) {
    for (let i = 1; i < table.length; i += 1) {
      const row = table[i]
      const name = clean(row[nameIndex])
      const group = clean(row[groupIndex])
      if (!name && !group) continue
      if (!name || !group) {
        warnings.push(`第 ${i + 1} 行缺少${!name ? '姓名' : '组别'}，已跳过`)
        continue
      }
      collected.push({ name, group })
    }
  } else {
    // 首列是姓名列时排除它；纯宽表时首列本身也是组名
    const columns = headers
      .map((header, index) => ({ group: clean(header), index }))
      .filter((column) => column.group && column.index !== nameIndex)

    if (!columns.length) {
      throw new Error('未识别到「姓名」「组别」表头，也没有找到以组名开头的列。请下载模板参考填写格式。')
    }

    for (const column of columns) {
      for (let i = 1; i < table.length; i += 1) {
        const name = clean(table[i][column.index])
        if (name) collected.push({ name, group: column.group })
      }
    }
    warnings.push('已按「宽表」格式解析：首行为组名，每列为该组成员')
  }

  if (!collected.length) {
    throw new Error('没有读取到有效名单，请检查姓名与组别是否填写正确。')
  }

  // 同一组内姓名去重
  const seen = new Set()
  const people = []
  for (const person of collected) {
    const key = `${person.group}::${person.name}`
    if (seen.has(key)) {
      warnings.push(`「${person.group}」组的 ${person.name} 重复，已自动去重`)
      continue
    }
    seen.add(key)
    people.push(person)
  }

  const groups = [...new Set(people.map((person) => person.group))]
  return { people, groups, warnings }
}

/** 读取 Excel / CSV 文件（File 或 ArrayBuffer） */
export async function parseRosterFile(file) {
  const XLSX = await loadXLSX()
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  if (!workbook.SheetNames.length) throw new Error('文件中没有可读取的工作表')
  const sheetName = workbook.SheetNames[0]
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    blankrows: false
  })
  const result = parseRowsToRoster(rows)
  return { ...result, sheetName }
}

/** 构建模板工作簿，浏览器下载与仓库静态模板共用 */
export async function buildTemplateWorkbook() {
  const XLSX = await loadXLSX()
  const workbook = XLSX.utils.book_new()

  // 第一个工作表只放简单演示数据，用户按自己的名单替换/增删即可
  const roster = XLSX.utils.aoa_to_sheet([
    ['姓名', '组别'],
    ...demoPeople.map((person) => [person.name, person.group])
  ])
  roster['!cols'] = [{ wch: 18 }, { wch: 18 }]
  XLSX.utils.book_append_sheet(workbook, roster, '名单')

  const wide = XLSX.utils.aoa_to_sheet([
    demoGroups,
    ['张三', '王五', '孙七'],
    ['李四', '赵六', '周八']
  ])
  wide['!cols'] = demoGroups.map(() => ({ wch: 18 }))
  XLSX.utils.book_append_sheet(workbook, wide, '宽表示例')

  // 填写说明保留在文档内，内容与下载前弹窗的使用说明一致
  const defaultGroups = Object.keys(defaultRoster)
  const guide = XLSX.utils.aoa_to_sheet([
    ['抽签名单填写说明'],
    [''],
    ['默认组别', `页面首次打开的默认组别为：${defaultGroups.join('、')}。模板里是简单演示数据，可按需增删。`],
    ['方式一（推荐）', '在第一个工作表「名单」按「姓名 / 组别」两列填写，每行一个人。要新增组别，直接在末尾加行，填上新组名和姓名即可。'],
    ['方式二', '在「宽表示例」这样的表中，第一行是组名，下方每列是该组成员。要新增组别，在第一行右侧加一列新组名，再在下方填姓名；使用前请先把它移到第一个工作表。'],
    ['导入提示', '从模板填写后导入，建议选「覆盖现有名单」；若只想把新组加到当前名单而不改动已有组，选「追加到现有名单」。'],
    ['识别范围', '程序只读取文件的第一个工作表，请把有效名单放在第一个工作表。'],
    ['去重规则', '同一组内同名人员会自动去重；不同组可以有同名人员。'],
    ['支持格式', '.xlsx / .xls / .csv'],
    ['组别选择', '导入后可在页面上勾选本次参与的组别，未勾选的组不参与抽取。']
  ])
  guide['!cols'] = [{ wch: 18 }, { wch: 72 }]
  XLSX.utils.book_append_sheet(workbook, guide, '填写说明')

  return workbook
}

/** 在浏览器端下载模板文件 */
export async function downloadTemplate() {
  const XLSX = await loadXLSX()
  XLSX.writeFile(await buildTemplateWorkbook(), '抽签名单模板.xlsx')
}
