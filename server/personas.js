export const ROLES = {
  werewolf: {
    key: 'werewolf', name: '狼人', team: 'wolf', short: '狼',
    blurb: '夜里睁眼，与同伴选一人下手；白天要把自己藏进人群。',
    icon: 'wolf', accent: '#B84A32',
  },
  seer: {
    key: 'seer', name: '预言家', team: 'good', short: '预',
    blurb: '每夜查验一人阵营。真相很重，亮牌之前先想好代价。',
    icon: 'eye', accent: '#C6A15B',
  },
  witch: {
    key: 'witch', name: '女巫', team: 'good', short: '巫',
    blurb: '一瓶解药，一瓶毒药，各用一次。救人还是毒人，都只有一次机会。',
    icon: 'flask', accent: '#7F9C8B',
  },
  hunter: {
    key: 'hunter', name: '猎人', team: 'good', short: '猎',
    blurb: '被狼刀或被放逐时，可开枪带走一人。被毒杀则无法开枪。',
    icon: 'crosshair', accent: '#A87945',
  },
  villager: {
    key: 'villager', name: '村民', team: 'good', short: '民',
    blurb: '没有技能，只有耳朵、判断和一张票。',
    icon: 'wheat', accent: '#BFAE8B',
  },
}

export const GAME_SIZES = {
  6: {
    players: 6, name: '六人局', blurb: '两狼、预言家、女巫、两村民。短兵相接，没有猎人。',
    roles: { werewolf: 2, seer: 1, witch: 1, hunter: 0, villager: 2 },
  },
  8: {
    players: 8, name: '八人局', blurb: '三狼、预言家、女巫、猎人、两村民。刀口更密，票也更重。',
    roles: { werewolf: 3, seer: 1, witch: 1, hunter: 1, villager: 2 },
  },
  9: {
    players: 9, name: '九人局', blurb: '三狼、预言家、女巫、猎人、三村民。完整的一桌人。',
    roles: { werewolf: 3, seer: 1, witch: 1, hunter: 1, villager: 3 },
  },
}

export function getGameSize(n) {
  return GAME_SIZES[Number(n)] || GAME_SIZES[9]
}

// 兼容旧引用：默认九人局
export const ROLE_COUNTS = GAME_SIZES[9].roles

export const DIFFICULTIES = {
  awake: {
    key: 'awake', name: '初醒', label: '说书人带路',
    blurb: 'AI 的判断更直接，偶尔会露出破绽。适合第一次进村。',
    temperature: 0.95, level: 1,
  },
  deep: {
    key: 'deep', name: '深算', label: '各怀心事',
    blurb: 'AI 会藏身份、带节奏、顺着票型自保。适合熟悉规则的人。',
    temperature: 0.78, level: 2,
  },
  eclipse: {
    key: 'eclipse', name: '月蚀', label: '没有人清白',
    blurb: 'AI 更擅长编造与反咬，狼队会主动做身份。请系好灯绳。',
    temperature: 0.62, level: 3,
  },
}

// Eight villagers. Visual language: paper-cut portrait parameters, not photos.
export const PERSONAS = [
  {
    key: 'shen-yan', name: '沈砚', title: '棋手', gender: '男', age: 34,
    trait: '冷静', bio: '前清秀才，如今在村塾教字。说话慢，喜欢把每个人的话拆成条件。',
    style: '先听后说，常用票型和动机推演，不轻易亮底牌。',
    voice: 'zh-CN-YunjianNeural', rate: '-8%', pitch: '-2Hz',
    localVoice: 'zm_009',
    vitsModel: 'fanchen',
    vitsSid: 110,
    qwenVoice: 'Ethan',
    avatar: { skin: '#D9C6A5', hair: '#2A2B26', hairStyle: 'scholar', robe: '#3C4B43', accent: '#B84A32', brow: 'calm' },
    bias: { logic: 0.82, emotion: 0.25, risk: 0.3 },
  },
  {
    key: 'bai-lu', name: '白露', title: '记者', gender: '女', age: 27,
    trait: '敏锐', bio: '省城来的记者，随身带着一支钢笔。她相信细节比誓言可靠。',
    style: '逼问矛盾，擅长把一句含糊的话翻过来问；语气不一定客气。',
    voice: 'zh-CN-XiaoxiaoNeural', rate: '+2%', pitch: '+1Hz',
    localVoice: 'zf_001',
    vitsModel: 'theresa',
    vitsSid: 0,
    qwenVoice: 'Serena',
    avatar: { skin: '#E1CDAE', hair: '#3A2A23', hairStyle: 'bob', robe: '#5A4C4A', accent: '#C6A15B', brow: 'sharp' },
    bias: { logic: 0.72, emotion: 0.5, risk: 0.55 },
  },
  {
    key: 'jiang-zhao', name: '江照', title: '猎户', gender: '男', age: 31,
    trait: '直率', bio: '山里的猎户，嗓门大，认定的事九头牛拉不回。最恨背后捅刀。',
    style: '短句、重话，敢于先投；被冤枉时容易急。',
    voice: 'zh-CN-YunxiNeural', rate: '+6%', pitch: '-3Hz',
    localVoice: 'zm_010',
    vitsModel: 'fanchen',
    vitsSid: 40,
    qwenVoice: 'Moon',
    avatar: { skin: '#C9A97F', hair: '#24211C', hairStyle: 'wild', robe: '#4E4435', accent: '#A8553B', brow: 'angry' },
    bias: { logic: 0.38, emotion: 0.82, risk: 0.85 },
  },
  {
    key: 'a-ruo', name: '阿箬', title: '药师', gender: '女', age: 25,
    trait: '温和', bio: '药铺的年轻药师，记得村里每个人怕苦还是怕疼。她的温柔里有分寸。',
    style: '语气轻，先安抚再判断；会用别人的反应补充自己的推理。',
    voice: 'zh-CN-XiaoyiNeural', rate: '-4%', pitch: '+2Hz',
    localVoice: 'zf_002',
    vitsModel: 'theresa',
    vitsSid: 88,
    qwenVoice: 'Cherry',
    avatar: { skin: '#E2C9A4', hair: '#2F2923', hairStyle: 'braid', robe: '#58635A', accent: '#BFAE8B', brow: 'soft' },
    bias: { logic: 0.62, emotion: 0.6, risk: 0.3 },
  },
  {
    key: 'lu-chi', name: '陆迟', title: '更夫', gender: '男', age: 42,
    trait: '寡言', bio: '打了半辈子更，见过太多深夜。他只说必要的话，但每一句都记仇。',
    style: '字数少，信息密度高；被逼近时用反问拖时间。',
    voice: 'zh-CN-YunyangNeural', rate: '-12%', pitch: '-4Hz',
    localVoice: 'zm_011',
    vitsModel: 'fanchen',
    vitsSid: 10,
    qwenVoice: 'Vincent',
    avatar: { skin: '#CBB08B', hair: '#1F211E', hairStyle: 'hood', robe: '#37403A', accent: '#A87945', brow: 'hidden' },
    bias: { logic: 0.7, emotion: 0.3, risk: 0.4 },
  },
  {
    key: 'wen-ying', name: '闻莺', title: '花旦', gender: '女', age: 24,
    trait: '巧言', bio: '戏班的花旦，唱念做打都拿手。她能把一段谎话说得比真话更好听。',
    style: '善用比喻和情绪感染，常把矛头引向说话最少的人。',
    voice: 'zh-CN-XiaoxiaoNeural', rate: '+12%', pitch: '+5Hz',
    localVoice: 'zf_003',
    vitsModel: 'theresa',
    vitsSid: 33,
    qwenVoice: 'Chelsie',
    avatar: { skin: '#E6CDAF', hair: '#2A2420', hairStyle: 'opera', robe: '#65423B', accent: '#C6A15B', brow: 'playful' },
    bias: { logic: 0.55, emotion: 0.9, risk: 0.7 },
  },
  {
    key: 'gu-shuang', name: '顾霜', title: '绣娘', gender: '女', age: 30,
    trait: '冷淡', bio: '替人绣嫁衣，也替人绣寿衣。她看线头，比看人脸更准。',
    style: '抓前后矛盾，少说感受；一旦下判断就不改口。',
    voice: 'zh-CN-XiaoyiNeural', rate: '-3%', pitch: '-4Hz',
    localVoice: 'zf_004',
    vitsModel: 'theresa',
    vitsSid: 150,
    qwenVoice: 'Maia',
    avatar: { skin: '#D8C1A0', hair: '#25231F', hairStyle: 'bun', robe: '#4A4F4C', accent: '#7F9C8B', brow: 'cool' },
    bias: { logic: 0.78, emotion: 0.2, risk: 0.45 },
  },
  {
    key: 'lao-mie', name: '老篾匠', title: '篾匠', gender: '男', age: 58,
    trait: '固执', bio: '编了一辈子竹器，手上全是口子。他认老理，也认自己看人的眼光。',
    style: '爱用俗语，投票早，常把“我吃的盐”挂在嘴边；不太会拐弯。',
    voice: 'zh-CN-YunjianNeural', rate: '-10%', pitch: '-5Hz',
    localVoice: 'zm_012',
    vitsModel: 'fanchen',
    vitsSid: 100,
    qwenVoice: 'Arthur',
    avatar: { skin: '#B99A74', hair: '#D2C7B2', hairStyle: 'old', robe: '#4C4738', accent: '#BFAE8B', brow: 'stubborn' },
    bias: { logic: 0.48, emotion: 0.55, risk: 0.65 },
  },
]

export const ROLE_ORDER = ['werewolf', 'seer', 'witch', 'hunter', 'villager']

export const SPEECH_TEMPLATES = {
  werewolf: [
    '我昨晚听得最清楚的是{target}那句“再看看”。好人不会把话留一半，留一半是怕圆不上。',
    '{target}一直在顺着别人说，自己没拿出过一条硬逻辑。我先投他，错了明天认。',
    '我不想把票浪费在情绪上。{target}的发言前后对不上，先把他放上桌。',
  ],
  seer: [
    '我不藏了，我是预言家。昨晚验的是{target}，狼。今天这一票请跟我。',
    '我本来想再听一轮，但{target}越说越像夜里睁过眼的人。我的验人结果就在这儿。',
    '把灯挑亮一点：我查过{target}，狼人。狼队今晚大概会来刀我，剩下的交给你们。',
  ],
  witch: [
    '我手里有药，但现在还不能说是什么药。{target}的票型太急，像在替谁收尾。',
    '昨晚的解药没用。{target}从第二轮开始就只跟票不表态，我记着他。',
    '别把身份逼得太干净，村里还要留一盏灯。{target}今天得给个像样的解释。',
  ],
  hunter: [
    '我脾气直，但不傻。{target}把矛头往我身上引得太顺了，顺得像练过。',
    '今天我投{target}。要是明天我倒下了，你们也别把票散掉。',
    '我不怕被刀，怕的是好人自己把门打开。{target}先出。',
  ],
  villager: [
    '我只是一介村民，靠耳朵吃饭。今天{target}最急，也最像在藏什么。',
    '我记着票，也记着谁在带节奏。{target}说得太满，反而让我不踏实。',
    '先别吵。{target}刚才把两个人的话都绕过去了，我想听他把这一段补完。',
    '我没有验人，只能讲感觉。{target}的发言像写好的，不像临时想的。',
  ],
}

export const ATMOSPHERE = [
  '油灯芯爆了一下，窗纸外有脚步，停在门口又走了。',
  '河面起雾，村口的石磨转得很慢，像有人在数还剩几张活人的嘴。',
  '远处传来一声犬吠，随后整条巷子都静了。',
  '风把檐下的灯笼吹斜，朱砂色的光在地上拉成一道细线。',
  '祠堂里的更漏滴了七下。没人说话，但每个人都听见了。',
  '夜风翻动桌上的旧历，纸页停在一页没有写字的空白上。',
]
