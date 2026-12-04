<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { downloadTemplate, parseRosterFile } from '../utils/excel.js'

const emit = defineEmits(['close', 'import'])

const fileInput = ref(null)
const file = ref(null)
const result = ref(null)
const error = ref('')
const parsing = ref(false)
const dragOver = ref(false)
const mode = ref('replace')

const preview = computed(() => result.value?.people.slice(0, 8) ?? [])
const groupSummary = computed(() => {
  if (!result.value) return []
  const counts = new Map()
  result.value.people.forEach((person) => counts.set(person.group, (counts.get(person.group) || 0) + 1))
  return [...counts.entries()].map(([name, count]) => ({ name, count }))
})

function openPicker() {
  fileInput.value?.click()
}

function onFileChange(event) {
  const picked = event.target.files?.[0]
  if (picked) readFile(picked)
  event.target.value = ''
}

function onDrop(event) {
  dragOver.value = false
  const dropped = event.dataTransfer?.files?.[0]
  if (dropped) readFile(dropped)
}

async function readFile(picked) {
  error.value = ''
  result.value = null
  const valid = /\.(xlsx|xls|csv)$/i.test(picked.name)
  if (!valid) {
    error.value = '请选择 .xlsx、.xls 或 .csv 格式的文件'
    return
  }
  if (picked.size > 10 * 1024 * 1024) {
    error.value = '文件不能超过 10 MB'
    return
  }

  file.value = picked
  parsing.value = true
  try {
    result.value = await parseRosterFile(picked)
  } catch (err) {
    error.value = err?.message || '文件解析失败，请检查表格格式'
  } finally {
    parsing.value = false
  }
}

async function download() {
  try {
    await downloadTemplate()
  } catch {
    error.value = '模板下载失败，请稍后重试'
  }
}

function confirmImport() {
  if (!result.value) return
  emit('import', { people: result.value.people, mode: mode.value })
}

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="overlay" @mousedown.self="emit('close')">
    <div class="dialog" role="dialog" aria-modal="true" aria-label="导入 Excel 名单">
      <div class="dialog-head">
        <div>
          <h2>导入 Excel 名单</h2>
          <p>支持 .xlsx / .xls / .csv，读取第一个工作表</p>
        </div>
        <button class="icon-btn" aria-label="关闭" @click="emit('close')">✕</button>
      </div>

      <div class="dialog-body">
        <div
          class="dropzone"
          :class="{ 'drag-over': dragOver, 'has-file': result }"
          @click="openPicker"
          @dragover.prevent="dragOver = true"
          @dragleave.prevent="dragOver = false"
          @drop.prevent="onDrop"
        >
          <input ref="fileInput" type="file" accept=".xlsx,.xls,.csv" hidden @change="onFileChange" />
          <div class="drop-icon">{{ result ? '✓' : '↑' }}</div>
          <div class="drop-title">
            {{ parsing ? '正在解析文件…' : result ? file.name : '点击选择文件，或将 Excel 拖到此处' }}
          </div>
          <div class="drop-sub">{{ result ? '点击可重新选择文件' : '没有模板？点下方按钮下载标准模板' }}</div>
        </div>

        <div class="template-row">
          <span>按「姓名 / 组别」两列填写最稳妥</span>
          <button class="link" @click="download">下载 Excel 模板</button>
        </div>

        <p v-if="error" class="error-box">{{ error }}</p>

        <template v-if="result">
          <div class="result-summary">
            <div class="summary-item"><b>{{ result.people.length }}</b><span>有效人员</span></div>
            <div class="summary-item"><b>{{ groupSummary.length }}</b><span>组别</span></div>
            <div class="summary-item"><b>{{ result.warnings.length }}</b><span>提示</span></div>
            <span class="sheet-tag">工作表：{{ result.sheetName }}</span>
          </div>

          <div v-if="groupSummary.length" class="group-list">
            <span v-for="group in groupSummary" :key="group.name" class="group-tag">
              {{ group.name }} <em>{{ group.count }}</em>
            </span>
          </div>

          <div class="preview-title">数据预览（前 8 行）</div>
          <div class="preview-wrap">
            <table class="preview-table">
              <thead><tr><th>姓名</th><th>组别</th></tr></thead>
              <tbody>
                <tr v-for="(person, index) in preview" :key="index">
                  <td>{{ person.name }}</td><td>{{ person.group }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <ul v-if="result.warnings.length" class="warnings">
            <li v-for="(warning, index) in result.warnings" :key="index">{{ warning }}</li>
          </ul>

          <div class="mode-block">
            <div class="mode-title">导入方式</div>
            <label class="radio" :class="{ checked: mode === 'replace' }">
              <input v-model="mode" type="radio" value="replace" />
              <span><b>覆盖现有名单</b><small>用文件内容替换当前全部人员，抽取记录清零</small></span>
            </label>
            <label class="radio" :class="{ checked: mode === 'append' }">
              <input v-model="mode" type="radio" value="append" />
              <span><b>追加到现有名单</b><small>同名同组的人员自动跳过，抽取记录清零</small></span>
            </label>
          </div>
        </template>
      </div>

      <div class="dialog-foot">
        <button class="btn btn-ghost" @click="emit('close')">取消</button>
        <button class="btn btn-primary" :disabled="!result" @click="confirmImport">确认导入</button>
      </div>
    </div>
  </div>
</template>
