import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as XLSX from 'xlsx'
import { buildTemplateWorkbook } from '../src/utils/excel.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDir = resolve(root, 'public')
mkdirSync(outputDir, { recursive: true })

const target = resolve(outputDir, '抽签名单模板.xlsx')
XLSX.writeFile(await buildTemplateWorkbook(), target)
console.log(`模板已生成：${target}`)
