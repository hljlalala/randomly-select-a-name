<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ImportDialog from './components/ImportDialog.vue'
import TemplateGuideDialog from './components/TemplateGuideDialog.vue'
import { downloadTemplate } from './utils/excel.js'
import { createResultImage } from './utils/resultImage.js'
import { loadJSON, removeKeys, STORAGE_KEYS, samplePeople, saveJSON } from './utils/storage.js'

const people = ref([])
const history = ref({})
const current = ref({})
const selectedGroups = ref([])
const flashing = ref({})
const isSample = ref(false)
const showImport = ref(false)
const templateGuideOpen = ref(false)
const resultImageOpen = ref(false)
const resultImageUrl = ref('')
const imageBusy = ref(false)
const toast = ref({ visible: false, text: '', type: 'success' })

let ready = false
let toastTimer = null

const groups = computed(() => {
  const map = new Map()
  people.value.forEach((person) => {
    if (!map.has(person.group)) map.set(person.group, [])
    map.get(person.group).push(person.name)
  })
  return [...map.entries()].map(([name, members]) => ({ name, members, count: members.length }))
})

const activeGroups = computed(() => groups.value.filter((group) => selectedGroups.value.includes(group.name)))
const totalPeople = computed(() => people.value.length)
const drawnCount = computed(() => activeGroups.value.filter((group) => current.value[group.name]).length)

function notify(text, type = 'success') {
  toast.value = { visible: true, text, type }
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value.visible = false }, 2600)
}

function draw() {
  if (!activeGroups.value.length) {
    notify('请先勾选参与抽签的组别', 'warn')
    return
  }

  const nextHistory = { ...history.value }
  const nextCurrent = { ...current.value }

  activeGroups.value.forEach((group) => {
    const members = [...new Set(group.members)]
    if (!members.length) return

    // 只保留仍在本组名单内的记录，名单变动后不会出现「已抽完」的假状态
    let drawn = (nextHistory[group.name] || []).filter((name) => members.includes(name))
    if (drawn.length >= members.length) drawn = []

    const remaining = members.filter((name) => !drawn.includes(name))
    const picked = remaining[Math.floor(Math.random() * remaining.length)]

    nextHistory[group.name] = [...drawn, picked]
    nextCurrent[group.name] = picked

    flashing.value[group.name] = true
    setTimeout(() => { flashing.value[group.name] = false }, 320)
  })

  history.value = nextHistory
  current.value = nextCurrent
  notify(`已为 ${activeGroups.value.length} 个组抽取主备人`)
}

function shuffle() {
  if (!activeGroups.value.length) {
    notify('请先勾选参与抽签的组别', 'warn')
    return
  }
  if (!window.confirm('确定重新洗牌吗？已勾选组别的抽取记录将清空，重新开始一轮。')) return

  const nextHistory = { ...history.value }
  const nextCurrent = { ...current.value }
  activeGroups.value.forEach((group) => {
    delete nextHistory[group.name]
    delete nextCurrent[group.name]
  })
  history.value = nextHistory
  current.value = nextCurrent
  notify('已重新洗牌，重新开始一轮')
}

function clearRoster() {
  if (!window.confirm('确定清空全部名单吗？所有人员、抽取记录和组别选择都将被删除，此操作不可恢复。')) return
  people.value = []
  history.value = {}
  current.value = {}
  selectedGroups.value = []
  isSample.value = false
  removeKeys(Object.values(STORAGE_KEYS))
  notify('名单已清空，可导入 Excel 开始')
}

function toggleGroup(name) {
  selectedGroups.value = selectedGroups.value.includes(name)
    ? selectedGroups.value.filter((item) => item !== name)
    : [...selectedGroups.value, name]
}

function selectAll() {
  selectedGroups.value = groups.value.map((group) => group.name)
}

function clearSelection() {
  selectedGroups.value = []
}

function openTemplateGuide() {
  showImport.value = false
  templateGuideOpen.value = true
}

async function downloadTemplateNow() {
  templateGuideOpen.value = false
  try {
    await downloadTemplate()
    notify('模板已开始下载')
  } catch {
    notify('模板下载失败，请稍后重试', 'warn')
  }
}

function releaseResultImage() {
  if (resultImageUrl.value) URL.revokeObjectURL(resultImageUrl.value)
  resultImageUrl.value = ''
}

async function openResultImage() {
  if (!activeGroups.value.length) {
    notify('请先勾选参与抽签的组别', 'warn')
    return
  }
  imageBusy.value = true
  try {
    const blob = await createResultImage({
      groups: activeGroups.value.map((group) => ({ name: group.name, count: group.count })),
      current: current.value,
      history: history.value
    })
    releaseResultImage()
    resultImageUrl.value = URL.createObjectURL(blob)
    resultImageOpen.value = true
  } catch {
    notify('结果图生成失败，请重试', 'warn')
  } finally {
    imageBusy.value = false
  }
}

function closeResultImage() {
  resultImageOpen.value = false
  releaseResultImage()
}

function saveResultImage() {
  if (!resultImageUrl.value) return
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const link = document.createElement('a')
  link.href = resultImageUrl.value
  link.download = `抽取结果-${stamp}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function handleImport(payload) {
  const imported = payload.people
  let next
  if (payload.mode === 'append') {
    const seen = new Set(people.value.map((person) => `${person.group}::${person.name}`))
    const additions = imported.filter((person) => {
      const key = `${person.group}::${person.name}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    next = [...people.value, ...additions]
  } else {
    next = imported
  }

  people.value = next
  history.value = {}
  current.value = {}
  selectedGroups.value = []
  isSample.value = false
  showImport.value = false
  notify(`导入成功：${next.length} 人 / ${selectedGroups.value.length} 组`)
}

watch(groups, (value) => {
  if (!ready) return
  // 名单变化后只保留仍然存在的组，不自动勾选新组
  const valid = new Set(value.map((group) => group.name))
  selectedGroups.value = selectedGroups.value.filter((name) => valid.has(name))
})

watch(people, (value) => { if (ready) saveJSON(STORAGE_KEYS.roster, value) }, { deep: true })
watch(history, (value) => { if (ready) saveJSON(STORAGE_KEYS.history, value) }, { deep: true })
watch(selectedGroups, (value) => { if (ready) saveJSON(STORAGE_KEYS.selected, value) }, { deep: true })

onMounted(() => {
  const savedRoster = loadJSON(STORAGE_KEYS.roster, null)
  if (Array.isArray(savedRoster)) {
    people.value = savedRoster.filter((person) => person && person.name && person.group)
  } else {
    people.value = [...samplePeople]
    isSample.value = true
  }

  const savedHistory = loadJSON(STORAGE_KEYS.history, null)
  if (savedHistory && typeof savedHistory === 'object') history.value = savedHistory

  // 组别默认都不勾选，由使用者自行选择
  selectedGroups.value = []

  ready = true
})

onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  releaseResultImage()
})
</script>

<template>
  <div class="app">
    <header class="hero">
      <div class="hero-inner">
        <div class="brand">
          <div class="brand-mark">抽</div>
          <div>
            <h1>随机抽签 · 分组抽取</h1>
            <p>按组随机抽取主备人，一轮内不重复，结果自动保存在本机</p>
          </div>
        </div>
        <div class="stats">
          <div class="stat"><b>{{ groups.length }}</b><span>组别</span></div>
          <div class="stat"><b>{{ totalPeople }}</b><span>人员</span></div>
          <div class="stat"><b>{{ drawnCount }}/{{ activeGroups.length }}</b><span>已抽取</span></div>
        </div>
      </div>
    </header>

    <main class="main">
      <section class="data-bar panel">
        <div class="data-actions">
          <button class="btn btn-soft" @click="showImport = true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 17v3h16v-3"/></svg>
            导入 Excel
          </button>
          <button class="btn btn-soft" @click="openTemplateGuide">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>
            下载模板
          </button>
          <button class="btn btn-quiet" @click="clearRoster">清空名单</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>参与组别</h2>
            <p>勾选本次要抽取的组别，未勾选的组不会参与</p>
          </div>
          <div class="panel-actions">
            <button class="link" @click="selectAll">全选</button>
            <span class="divider"></span>
            <button class="link" @click="clearSelection">清空</button>
          </div>
        </div>
        <div class="chips">
          <button
            v-for="group in groups"
            :key="group.name"
            class="chip"
            :class="{ active: selectedGroups.includes(group.name) }"
            @click="toggleGroup(group.name)"
          >
            <span class="check">✓</span>{{ group.name }}<em>{{ group.count }}</em>
          </button>
          <div v-if="!groups.length" class="empty-hint">暂无名单，请先导入 Excel 或下载模板填写</div>
        </div>
      </section>

      <section class="toolbar panel">
        <div class="toolbar-group">
          <button class="btn btn-primary" @click="draw">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M8 8h2v2H8zM14 8h2v2h-2zM8 14h2v2H8zM14 14h2v2h-2z"/></svg>
            一键抽取
          </button>
          <button class="btn btn-ghost" @click="shuffle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h4l10 10h4"/><path d="M17 4l3 3-3 3"/><path d="M3 17h4l3-3"/><path d="M17 14l3 3-3 3"/></svg>
            重新洗牌
          </button>
        </div>
      </section>

      <section class="board-section">
        <div class="board-head">
          <h2>抽取结果</h2>
          <span v-if="isSample" class="badge">示例名单 · 导入 Excel 后可替换</span>
          <button class="btn btn-image" :disabled="!activeGroups.length || imageBusy" @click="openResultImage">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
            {{ imageBusy ? '生成中…' : '生成结果图' }}
          </button>
        </div>

        <div v-if="activeGroups.length" class="grid-container">
          <div v-for="group in activeGroups" :key="group.name" class="tile">
            <div class="tile-top">
              <span class="subject">{{ group.name }}</span>
              <span class="status" :class="{ done: current[group.name] }">{{ current[group.name] ? '已抽取' : '待抽取' }}</span>
            </div>
            <div class="name" :class="{ flash: flashing[group.name], muted: !current[group.name] }">
              {{ current[group.name] || '待抽取' }}
            </div>
            <div class="tile-bottom">共 {{ group.count }} 人 · 本轮已抽 {{ (history[group.name] || []).length }} 人</div>
          </div>
        </div>
        <div v-else class="empty-board panel">
          <div class="empty-icon">—</div>
          <p>还没有选中任何组别</p>
          <span>在上方勾选组别，或导入名单后即可开始抽签</span>
        </div>

        <p class="footer">同页展示已选组别，抽完定格姓名；点击「生成结果图」可把整张名单合成一张图片，手机端一次保存即可分享，无需拼图。</p>
      </section>
    </main>

    <ImportDialog v-if="showImport" @close="showImport = false" @import="handleImport" @download-template="openTemplateGuide" />

    <TemplateGuideDialog v-if="templateGuideOpen" @close="templateGuideOpen = false" @download="downloadTemplateNow" />

    <div v-if="resultImageOpen" class="overlay" @click.self="closeResultImage">
      <div class="dialog image-dialog">
        <div class="dialog-head">
          <div>
            <h2>抽取结果长图</h2>
            <p>已选组别的名单已合并为一张图片，可一次保存或分享</p>
          </div>
          <button class="icon-btn" aria-label="关闭" @click="closeResultImage">×</button>
        </div>
        <div class="dialog-body image-body">
          <img :src="resultImageUrl" alt="抽取结果长图" />
          <p class="image-tip">手机上长按图片保存到相册后直接分享，无需逐屏截图再拼图。</p>
        </div>
        <div class="dialog-foot">
          <button class="btn btn-soft" @click="closeResultImage">关闭</button>
          <button class="btn btn-primary" @click="saveResultImage">下载图片</button>
        </div>
      </div>
    </div>

    <div v-if="toast.visible" class="toast" :class="toast.type">{{ toast.text }}</div>
  </div>
</template>
