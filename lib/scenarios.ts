import type { WheelMode, WheelState } from './wheel-state';

export type ScenarioFaq = { question: string; answer: string };

export type WheelScenario = {
  slug: string;
  title: string;
  description: string;
  options: string[];
  mode: WheelMode;
  faqs: ScenarioFaq[];
  relatedSlugs: string[];
};

export const SCENARIOS: WheelScenario[] = [
  {
    slug: 'what-to-eat',
    title: '吃什么转盘',
    description: '午餐、晚餐或和朋友聚餐时不知道吃什么，就转一次快速决定。默认选项覆盖快餐、轻食和在家做饭，也能按附近店铺、预算和人数批量修改。',
    options: ['沙县小吃', '麦当劳', '轻食沙拉', '隆江猪脚饭', '麻辣烫', '自己煮'],
    mode: 'retain',
    faqs: [
      { question: '吃什么转盘适合什么时候用？', answer: '适合午餐、晚餐、聚餐前需要快速做决定的时候。' },
      { question: '可以改成附近餐厅吗？', answer: '可以，直接删除默认选项并添加附近餐厅即可。' },
      { question: '会不会连续抽到同一个结果？', answer: '点击再转一次会排除刚刚抽中的结果。' },
    ],
    relatedSlugs: ['milk-tea', 'weekend-plan'],
  },
  {
    slug: 'milk-tea',
    title: '奶茶喝什么转盘',
    description: '点奶茶时总在口味之间犹豫，可以用转盘从常见奶茶、果茶和咖啡饮品中随机选一个。默认选项可替换为附近门店菜单，适合和朋友一起下单。',
    options: ['珍珠奶茶', '杨枝甘露', '生椰拿铁', '芋泥波波', '柠檬茶', '乌龙奶茶'],
    mode: 'retain',
    faqs: [
      { question: '奶茶转盘能加入具体品牌吗？', answer: '可以，把默认口味改成门店实际出售的饮品即可。' },
      { question: '可以多人一起决定吗？', answer: '可以，复制分享链接后，朋友打开同一组饮品即可继续玩。' },
      { question: '抽中后还能再转吗？', answer: '可以，再转一次会避免立刻抽到相同饮品。' },
    ],
    relatedSlugs: ['what-to-eat', 'date-ideas'],
  },
  {
    slug: 'weekend-plan',
    title: '周末去哪玩转盘',
    description: '周末不知道安排什么时，用转盘在户外、文化和轻松社交活动中选一个。默认内容适合朋友或情侣，也可以按天气、城市和预算改成自己的待办清单。',
    options: ['公园散步', '看电影', '逛展览', '桌游', '骑行', '探店'],
    mode: 'retain',
    faqs: [
      { question: '下雨天能用这个转盘吗？', answer: '可以，把户外项目替换成室内活动后再转动。' },
      { question: '能否按预算筛选？', answer: '可以，只保留符合预算的选项即可。' },
      { question: '适合几个人一起玩？', answer: '两个人约会或多人朋友聚会都可以使用。' },
    ],
    relatedSlugs: ['date-ideas', 'travel-destination'],
  },
  {
    slug: 'travel-destination',
    title: '旅行目的地转盘',
    description: '准备旅行却难以决定去哪里时，用转盘从城市目的地中选出下一站。默认城市覆盖不同风格的短途旅行，你也可以按季节、交通时间和预算换成候选地点。',
    options: ['北京', '上海', '成都', '杭州', '厦门', '重庆'],
    mode: 'retain',
    faqs: [
      { question: '旅行目的地可以加入国外城市吗？', answer: '可以，转盘不限制城市或国家名称。' },
      { question: '适合最终订票前使用吗？', answer: '适合在预算和出行日期已确定后做最后选择。' },
      { question: '可以排除已经去过的城市吗？', answer: '可以，先删除已去过的城市再开始转动。' },
    ],
    relatedSlugs: ['weekend-plan', 'what-to-eat'],
  },
  {
    slug: 'movie-picker',
    title: '看什么电影转盘',
    description: '想看电影却在类型之间摇摆时，用转盘挑选今晚的观影方向。默认提供常见电影类型，适合先决定氛围，再根据流媒体或影院片单继续缩小选项。',
    options: ['喜剧片', '动作片', '悬疑片', '爱情片', '动画片', '纪录片'],
    mode: 'retain',
    faqs: [
      { question: '能否放入具体电影名称？', answer: '可以，把类型替换为想看的具体片名即可。' },
      { question: '两个人口味不同怎么办？', answer: '各自加入候选电影后一起转动即可。' },
      { question: '再转一次会避开刚才的类型吗？', answer: '会，保留模式的再转一次会排除上一次结果。' },
    ],
    relatedSlugs: ['date-ideas', 'weekend-plan'],
  },
  {
    slug: 'date-ideas',
    title: '情侣约会做什么转盘',
    description: '约会前不想把时间耗在反复讨论上，就让转盘决定今天的活动。默认项目覆盖轻松聊天、散步和手作体验，双方都可以先删掉不想做的选择。',
    options: ['一起做饭', '逛公园', '看电影', '咖啡馆聊天', '手作体验', '夜间散步'],
    mode: 'retain',
    faqs: [
      { question: '情侣约会转盘适合临时计划吗？', answer: '适合，默认活动不需要复杂准备。' },
      { question: '可以加纪念日活动吗？', answer: '可以，直接加入双方想做的特别安排。' },
      { question: '抽中活动后能换一个吗？', answer: '可以，点击再转一次即可得到不同结果。' },
    ],
    relatedSlugs: ['weekend-plan', 'movie-picker'],
  },
  {
    slug: 'truth-or-dare',
    title: '真心话大冒险转盘',
    description: '朋友聚会时用安全、轻松的真心话大冒险题目快速开始互动。每次确认后可移除已抽项目，直到所有人都完成一轮；也可以替换成只适合当前朋友的题目。',
    options: ['分享一个小秘密', '模仿一种动物', '给朋友一个真诚赞美', '讲一次尴尬经历', '用方言说一句话', '做十个开合跳'],
    mode: 'remove',
    faqs: [
      { question: '题目会重复吗？', answer: '点击移除并继续后，已抽题目不会再次出现。' },
      { question: '可以删除不适合的挑战吗？', answer: '可以，在开始前删除或批量修改任何题目。' },
      { question: '默认题目安全吗？', answer: '默认题目避免危险、羞辱、违法和成人暗示内容。' },
    ],
    relatedSlugs: ['icebreaker', 'date-ideas'],
  },
  {
    slug: 'icebreaker',
    title: '聚会破冰游戏转盘',
    description: '陌生朋友或新团队聚在一起时，用转盘抽取简单的破冰活动，让每个人都有参与机会。抽中后移除项目并继续，能自然推进整场聚会而不重复内容。',
    options: ['两个真相一个谎言', '30 秒自我介绍', '说出最近的快乐事', '推荐一首歌', '猜一个童年爱好', '分享一张手机里的照片故事'],
    mode: 'remove',
    faqs: [
      { question: '破冰游戏适合新同事吗？', answer: '适合，默认题目不要求熟人之间的隐私信息。' },
      { question: '如何让每个人轮流参与？', answer: '先用随机点名转盘选择参与者，再使用本页抽活动。' },
      { question: '活动抽完后怎么办？', answer: '剩最后一项后页面会提示重新开始。' },
    ],
    relatedSlugs: ['truth-or-dare', 'random-picker'],
  },
  {
    slug: 'random-picker',
    title: '随机点名转盘',
    description: '课堂、会议或团体分工时，把参与者名字放进转盘后依次抽取。点击移除并继续会保留抽取进度，避免重复点名；默认姓名仅用于展示，可立即批量替换。',
    options: ['同学 1', '同学 2', '同学 3', '同学 4', '同学 5', '同学 6'],
    mode: 'remove',
    faqs: [
      { question: '随机点名会重复抽到同一个人吗？', answer: '选择移除并继续后，该名字不会再次出现。' },
      { question: '能否一次导入全班名单？', answer: '可以，在批量编辑中每行填写一个名字。' },
      { question: '名单超过十五人能分享吗？', answer: '可以继续点名，但超过十五人时不会生成分享链接。' },
    ],
    relatedSlugs: ['icebreaker', 'truth-or-dare'],
  },
];

export function getScenario(slug: string): WheelScenario | null {
  return SCENARIOS.find((scenario) => scenario.slug === slug) ?? null;
}

export function toWheelState(scenario: WheelScenario): WheelState {
  return { title: scenario.title, options: scenario.options, mode: scenario.mode };
}
