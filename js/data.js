// 練習メニューの文章と時間
const STEPS = {
  stretch: { title: '脱力・ストレッチ', sec: 120, cues: [
    [0, '肩をすくめて、ストン', '3回くり返す'],
    [30, '首をゆっくり右へ', '10秒キープ'],
    [42, '首をゆっくり左へ', '10秒キープ'],
    [54, '奥歯の少し前をほぐす', '指でぐるぐる。口は軽く開けて'],
    [90, '「はぁ〜」と吐き切る', '大きなため息で、力を抜く'],
  ] },
  breath: { title: 'ロングブレス', sec: 0 },
  sovt: { title: 'リップロール', sec: 180 },
  hum: { title: 'ハミング', sec: 120 },
  vowel: { title: '母音と音程', sec: 180 },
  song: { title: '課題曲 1フレーズ', sec: 180 },
  songFull: { title: '課題曲 通し録音', sec: 900 },
};
const COURSES = {
  ume: { name: '梅', min: 5, when: '残業・疲れた日', steps: ['stretch', 'sovt'] },
  take: { name: '竹', min: 15, when: 'いつもの日', steps: ['stretch', 'breath', 'sovt', 'hum', 'vowel', 'song'] },
  matsu: { name: '松', min: 27, when: '余裕がある日', steps: ['stretch', 'breath', 'sovt', 'hum', 'vowel', 'songFull'] },
};
const DRILLS = [
  { tab: '母音スライド', say: 'い → え → あ → お → う', tip: 'ひと息で、なめらかに', off: 5, scale: false },
  { tab: '5音の上下', say: '', tip: '階段を水平に歩くつもりで。喉の高さは変えない', off: 0, scale: true },
  { tab: '高音の母音', say: '「あ」は「お」寄り、「い」は「え」寄り', tip: '口の中を縦に。少し丸める', off: 9, scale: false },
];
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
