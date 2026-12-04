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

const sampleRoster = {
  语文: ['王喜春', '孙志娟', '韩童', '王平', '李佳慧', '杨笔逍', '任德兰', '闫甜', '杨德辉', '赵倩倩', '崔月平', '胡燕娜', '吕含雪'],
  数学: ['赵帅欣', '杜倩倩', '郭静怡', '牛文然', '丁温雪', '姜婧杰', '朱明昆', '姜乐园', '宋晓瑶', '刘茹雪', '王雁', '张湘萍', '关爱英', '张明晖', '任书杰', '王艳慧'],
  英语: ['董怡菲', '王文凯', '赵永芳', '刘春晓', '申红玲', '孟欣欣', '史肖肖', '牛志敏', '庞慧贤', '李慧', '刘艳丹', '孙悦', '田爱华', '康琼月', '张祎琳'],
  物理: ['田泽浩', '张红梅', '李亚茹', '马发威', '刘振兴', '唐晓杰', '李仪祥', '李智中', '李文全', '郝志伟', '申丁慧'],
  化学: ['范慧慧', '李雪', '张梦阳', '景利明', '刘苗苗', '李树煌', '王文东', '彭学锋', '杨玲', '杨新平', '李志辉', '王梦瑶'],
  生物: ['邓爽', '张玉姣', '刘丹辉', '孙振中', '孔卫旗', '王学敏', '陈素娜', '杨俊荣'],
  政治: ['辛舒畅', '冯进', '刘现敏', '李玉冰', '付艳玲'],
  历史: ['吴敬伟', '周默涵', '吴照展'],
  地理: ['袁育涵', '李凤华', '卢双', '段涛', '胡月林']
}

export const samplePeople = Object.entries(sampleRoster).flatMap(([group, names]) =>
  names.map((name) => ({ name, group }))
)
