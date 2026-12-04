import { defaultPeople } from './defaultRoster.js'

const PREFIX = 'random-name-draw:'

export const STORAGE_KEYS = {
  roster: `${PREFIX}roster`,
  history: `${PREFIX}history`,
  selected: `${PREFIX}selected`
}

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 隐私模式或存储空间不足时忽略，不影响抽签功能
  }
}

export function removeKeys(keys) {
  try {
    keys.forEach((key) => localStorage.removeItem(key))
  } catch {
    // 忽略本地存储不可用的情况
  }
}

export const samplePeople = defaultPeople
