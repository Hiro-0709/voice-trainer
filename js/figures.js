// 姿勢ガイドの絵（横から見た図。右が前）
const POSTURES = [
  { k: 'good', mark: '◯', name: '良い姿勢', text: '耳・肩・腰・くるぶしが一直線。力まない', pts: { ear: [50, 22], sh: [50, 52], hip: [50, 100], ank: [50, 158] }, body: 'M50 34V52Q53 76 50 100L51 130L50 158' },
  { k: 'bad', mark: '×', name: '猫背', text: '頭が前に出て、喉が締まる', pts: { ear: [70, 30], sh: [56, 56], hip: [47, 100], ank: [50, 158] }, body: 'M67 41Q64 50 56 56Q36 74 47 100L53 130L50 158' },
  { k: 'bad', mark: '×', name: '反り腰', text: '腰が固まり、深く吸えない', pts: { ear: [46, 22], sh: [44, 52], hip: [44, 100], ank: [50, 158] }, body: 'M46 34L44 52Q70 80 44 100L54 130L50 158' },
];
function postureHTML() {
  return '<div class="postures">' + POSTURES.map(p => {
    const [ex, ey] = p.pts.ear;
    return `<figure class="${p.k}"><svg viewBox="8 0 90 172" role="img" aria-label="${p.name}">
      <line class="plumb" x1="50" x2="50" y1="2" y2="170"/>
      <path class="body" d="${p.body}"/><path class="body foot" d="M50 162H64"/>
      <circle class="head" cx="${ex + 3}" cy="${ey - 3}" r="14"/><path class="head" d="M${ex + 14} ${ey - 8}l8 6l-8 5z"/>
      ${Object.values(p.pts).map(([x, y]) => `<circle class="dot" cx="${x}" cy="${y}" r="3.6"/>`).join('')}
    </svg><figcaption><b>${p.mark} ${p.name}</b>${p.text}</figcaption></figure>`;
  }).join('') + '</div>';
}
