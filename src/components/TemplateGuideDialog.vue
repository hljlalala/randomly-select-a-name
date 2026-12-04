<script setup>
import { onBeforeUnmount, onMounted } from 'vue'

const emit = defineEmits(['close', 'download'])

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="overlay" @mousedown.self="emit('close')">
    <div class="dialog" role="dialog" aria-modal="true" aria-label="模板使用说明">
      <div class="dialog-head">
        <div>
          <h2>模板使用说明</h2>
          <p>下载前先看一眼，按下面方式填写就能正常导入</p>
        </div>
        <button class="icon-btn" aria-label="关闭" @click="emit('close')">✕</button>
      </div>

      <div class="dialog-body">
        <div class="guide-block">
          <h3>默认组别</h3>
          <p>页面首次打开的默认组别为：语文、数学、英语、物理、化学、生物、政治、历史、地理。模板里放的是简单演示数据，你可以按需增删。</p>
        </div>

        <div class="guide-block">
          <h3>方式一：长表（推荐）</h3>
          <p>在第一个工作表「名单」按「姓名 / 组别」两列填写，每行一个人。<b>要新增组别，直接在末尾加行，填上新组名和姓名即可。</b></p>
        </div>

        <div class="guide-block">
          <h3>方式二：宽表</h3>
          <p>在「宽表示例」这样的表中，第一行是组名，下方每列是该组成员。<b>要新增组别，在第一行右侧加一列新组名，再在下方填姓名。</b>使用前请先把它移到第一个工作表。</p>
        </div>

        <div class="guide-block">
          <h3>导入方式</h3>
          <p>从模板填写后导入，建议选「覆盖现有名单」；若只想把新组加到当前名单而不改动已有组，选「追加到现有名单」。</p>
        </div>

        <div class="guide-block">
          <h3>其他规则</h3>
          <p>程序只读取文件的第一个工作表；同一组内同名人员自动去重，不同组可以有同名人员；支持 .xlsx / .xls / .csv。</p>
        </div>
      </div>

      <div class="dialog-foot">
        <button class="btn btn-ghost" @click="emit('close')">取消</button>
        <button class="btn btn-primary" @click="emit('download')">下载模板</button>
      </div>
    </div>
  </div>
</template>
