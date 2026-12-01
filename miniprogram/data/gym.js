const presets = {
  chest: {
    label: '胸部',
    moves: [
      ['器械推胸', '总重量'],
      ['上斜哑铃卧推', '单只哑铃'],
      ['蝴蝶机夹胸', '总重量']
    ]
  },
  back: {
    label: '背部',
    moves: [
      ['高位下拉', '总重量'],
      ['坐姿划船', '总重量'],
      ['单臂哑铃划船', '单只哑铃']
    ]
  },
  legs: {
    label: '下肢',
    moves: [
      ['腿举', '总重量'],
      ['坐姿腿弯举', '总重量'],
      ['徒手深蹲', '自重']
    ]
  },
  shoulders: {
    label: '肩部',
    moves: [
      ['哑铃肩推', '单只哑铃'],
      ['侧平举', '单只哑铃'],
      ['面拉', '总重量']
    ]
  },
  arms: {
    label: '手臂',
    moves: [
      ['绳索下压', '总重量'],
      ['哑铃弯举', '单只哑铃'],
      ['锤式弯举', '单只哑铃']
    ]
  }
};

const exerciseNames = [
  '杠铃深蹲',
  '腿举',
  '坐姿腿弯举',
  '器械推胸',
  '上斜哑铃卧推',
  '蝴蝶机夹胸',
  '高位下拉',
  '坐姿划船',
  '单臂哑铃划船',
  '哑铃肩推',
  '侧平举',
  '面拉',
  '绳索下压',
  '哑铃弯举',
  '锤式弯举',
  '罗马尼亚硬拉',
  '引体向上',
  '俯卧撑',
  '平板支撑'
];

const CUSTOM_TEMPLATE_KEY = 'rizhi_gym_custom_templates_v1';

function customTemplates() {
  const saved = wx.getStorageSync(CUSTOM_TEMPLATE_KEY);
  return Array.isArray(saved) ? saved : [];
}

function saveCustomTemplate(name, exercises) {
  const value = String(name || '').trim().slice(0, 20);
  if (!value) throw new Error('请输入模板名称');
  const moves = (exercises || [])
    .filter(exercise => exercise && exercise.name)
    .map(exercise => ({
      name: String(exercise.name).slice(0, 40),
      load: String(exercise.load || '总重量').slice(0, 20),
      rest: Math.max(0, Number(exercise.rest) || 0),
      note: String(exercise.note || '').slice(0, 200),
      sets: (exercise.sets || []).map(set => ({
        kg: set.kg === '' || set.kg == null ? '' : String(set.kg),
        reps: set.reps === '' || set.reps == null ? '' : String(set.reps),
        rpe: set.rpe === '' || set.rpe == null ? '' : String(set.rpe),
        type: set.type || '正式'
      }))
    }));
  if (!moves.length) throw new Error('请先添加训练动作');
  const templates = customTemplates();
  const template = {
    id: `custom_${Date.now().toString(36)}`,
    name: value,
    moves,
    updatedAt: new Date().toISOString()
  };
  const duplicate = templates.findIndex(item => item.name === value);
  if (duplicate >= 0) {
    template.id = templates[duplicate].id;
    templates[duplicate] = template;
  } else {
    templates.unshift(template);
  }
  wx.setStorageSync(CUSTOM_TEMPLATE_KEY, templates.slice(0, 10));
  return templates.slice(0, 10);
}

function removeCustomTemplate(id) {
  const templates = customTemplates().filter(item => item.id !== id);
  wx.setStorageSync(CUSTOM_TEMPLATE_KEY, templates);
  return templates;
}

module.exports = {
  presets,
  exerciseNames,
  customTemplates,
  saveCustomTemplate,
  removeCustomTemplate
};
