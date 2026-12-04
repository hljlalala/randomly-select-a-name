const FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", Roboto, Arial, sans-serif'

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function fitText(ctx, text, maxWidth) {
  const value = String(text ?? '')
  if (ctx.measureText(value).width <= maxWidth) return value
  let result = value
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }
  return `${result}…`
}

function drawPill(ctx, text, right, top, background, color) {
  ctx.font = `600 15px ${FONT_FAMILY}`
  const width = ctx.measureText(text).width + 20
  const height = 26
  ctx.fillStyle = background
  roundedRect(ctx, right - width, top, width, height, height / 2)
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, right - width / 2, top + height / 2 + 0.5)
}

function formatTime(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * 把当前抽取结果绘制成一张完整 PNG（长图），手机端可直接保存/分享。
 * 不依赖第三方截图库，纯 Canvas 绘制，避免跨域图片和移动端长截图限制。
 */
export function createResultImage({ groups, current = {}, history = {} }) {
  const visibleGroups = Array.isArray(groups) ? groups : []
  const columns = Math.min(3, Math.max(1, visibleGroups.length))
  const rows = Math.max(1, Math.ceil(visibleGroups.length / columns))

  const width = 750
  const padding = 32
  const gap = 4
  const border = 10
  const tileHeight = 168
  const gridY = 168
  const gridWidth = width - padding * 2
  const tileWidth = (gridWidth - gap * (columns - 1)) / columns
  const gridHeight = rows * tileHeight + (rows - 1) * gap
  const height = gridY + gridHeight + 110

  const scale = Math.max(1, Math.min(2, 8000 / height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Canvas is not supported'))

  ctx.scale(scale, scale)
  ctx.fillStyle = '#f4f6fa'
  ctx.fillRect(0, 0, width, height)

  // 标题区
  ctx.fillStyle = '#3b71eb'
  roundedRect(ctx, padding, 36, 6, 44, 3)
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `900 34px ${FONT_FAMILY}`
  ctx.fillStyle = '#1a2233'
  ctx.fillText('抽取结果公示', padding + 20, 72)

  ctx.font = `400 17px ${FONT_FAMILY}`
  ctx.fillStyle = '#6b7488'
  const drawn = visibleGroups.filter((group) => current[group.name]).length
  const totalPeople = visibleGroups.reduce((sum, group) => sum + (group.count || 0), 0)
  ctx.fillText(`已抽取 ${drawn}/${visibleGroups.length} 组 · 共 ${totalPeople} 人`, padding + 20, 102)

  ctx.textAlign = 'right'
  ctx.font = `400 15px ${FONT_FAMILY}`
  ctx.fillStyle = '#9aa3b5'
  ctx.fillText(formatTime(new Date()), width - padding, 70)

  // 深色底板 + 卡片
  ctx.fillStyle = '#111'
  roundedRect(ctx, padding - border / 2, gridY - border / 2, gridWidth + border, gridHeight + border, 18)
  ctx.fill()

  visibleGroups.forEach((group, index) => {
    const x = padding + (index % columns) * (tileWidth + gap)
    const y = gridY + Math.floor(index / columns) * (tileHeight + gap)
    const isDone = Boolean(current[group.name])
    const drawnCount = (history[group.name] || []).length

    ctx.fillStyle = '#fff'
    ctx.fillRect(x, y, tileWidth, tileHeight)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 19px ${FONT_FAMILY}`
    ctx.fillStyle = '#333'
    ctx.fillText(fitText(ctx, group.name, tileWidth - 118), x + 18, y + 34)

    drawPill(ctx, isDone ? '已抽取' : '待抽取', x + tileWidth - 16, y + 14, isDone ? '#e9f8f0' : '#f0f2f6', isDone ? '#1a9c62' : '#9aa3b5')

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `900 ${isDone ? 40 : 26}px ${FONT_FAMILY}`
    ctx.fillStyle = isDone ? '#c12a2a' : '#b8bec9'
    ctx.fillText(fitText(ctx, isDone ? current[group.name] : '待抽取', tileWidth - 24), x + tileWidth / 2, y + tileHeight / 2 + 6)

    ctx.textBaseline = 'alphabetic'
    ctx.font = `400 14px ${FONT_FAMILY}`
    ctx.fillStyle = '#a1a8b6'
    ctx.fillText(`共 ${group.count || 0} 人 · 本轮已抽 ${drawnCount} 人`, x + tileWidth / 2, y + tileHeight - 16)
  })

  ctx.textAlign = 'center'
  ctx.font = `400 15px ${FONT_FAMILY}`
  ctx.fillStyle = '#8b93a4'
  ctx.fillText('随机抽签 · 整张名单一次保存，无需拼图', width / 2, gridY + gridHeight + 52)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Failed to create result image'))
    }, 'image/png')
  })
}
