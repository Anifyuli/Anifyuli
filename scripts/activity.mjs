// Memperbarui sapaan di hero-*.svg dan menggambar ulang activity-*.svg dari GitHub API. Jalan: GITHUB_TOKEN=... node scripts/activity.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const query = `{ user(login: "Anifyuli") {
  followers { totalCount }
  contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }
  repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
    nodes { stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
  }
} }`

const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query }),
})
const { data, errors } = await res.json()
// Gagal di sini supaya kartu lama tetap dipakai, bukan ditimpa kartu kosong.
if (!data?.user) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(errors)}`)

const { followers, contributionsCollection, repositories } = data.user
const calendar = contributionsCollection.contributionCalendar
const days = calendar.weeks.flatMap((w) => w.contributionDays)
const stars = repositories.nodes.reduce((n, r) => n + r.stargazerCount, 0)

// Hari ini boleh masih kosong tanpa memutus streak.
let streak = 0
for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount) streak++
    else if (i < days.length - 1) break
}

// Notebook menyimpan keluaran dan gambar, jadi ukurannya menenggelamkan bahasa lain.
const skip = new Set(['Jupyter Notebook'])
const sizes = {}
for (const { languages } of repositories.nodes)
    for (const { size, node } of languages.edges)
        if (!skip.has(node.name)) sizes[node.name] = (sizes[node.name] ?? 0) + size
const total = Object.values(sizes).reduce((a, b) => a + b, 0) || 1
const top = Object.entries(sizes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, size]) => ({ name, share: size / total }))

const petal = (n, depth) =>
    `M${Array.from({ length: n * 16 }, (_, i) => {
        const a = (i / (n * 16)) * 2 * Math.PI
        const r = 1 - depth + depth * Math.cos(n * a)
        return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`
    }).join('L')}Z`
const shapes = { clover: petal(4, 0.16), flower: petal(6, 0.12), cookie: petal(9, 0.06), sunny: petal(12, 0.08) }
const mix = (a, b, k) =>
    '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const num = (n) => n.toLocaleString('en-US')

const themes = {
    dark: { panel: '#32302f', fg: '#fbf1c7', muted: '#bdae93' },
    light: { panel: '#f2e5bc', fg: '#282828', muted: '#665c54' },
}
const green = '#b8bb26'
const colors = ['#83a598', '#fe8019', '#b8bb26', '#d3869b', '#fabd2f', '#8ec07c']
// Ikon lucide (ISC)
const icons = {
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.900 1.200 6.800L12 17.800 5.800 21 7 14.200 2 9.300l6.900-1z"/>',
    commit: '<circle cx="12" cy="12" r="3"/><path d="M3 12h6"/><path d="M15 12h6"/>',
    flame: '<path d="M8.5 14.5A2.500 2.500 0 0 0 11 12c0-1.380-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.500 2 4.900 4 6.500 2 1.600 3 3.500 3 5.500a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.500 2.500 0 0 0 2.500 2.500z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.870"/><path d="M16 3.130a4 4 0 0 1 0 7.750"/>',
}

function draw(theme, phone) {
    const c = themes[theme]
    const W = phone ? 420 : 880
    const pad = phone ? 20 : 32
    const tile = mix(c.panel, green, theme === 'dark' ? 0.24 : 0.3)
    const text = (x, y, s, size, fill = c.fg, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`
    const badge = (shape, x, y, r, fill, icon) =>
        `<g transform="translate(${x} ${y})"><g transform="scale(${r})"><path class="spin" d="${shapes[shape]}" fill="${fill}"/></g><g transform="scale(${r / 27}) translate(-12 -12)" fill="none" stroke="#282828" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${icons[icon]}</g></g>`

    let o = badge('sunny', pad + 24, phone ? 46 : 52, phone ? 22 : 26, green, 'chart')
    o += text(pad + (phone ? 58 : 64), phone ? 53 : 61, 'GitHub activity', phone ? 21 : 26, c.fg, 'font-weight="700"')

    const left = phone ? W - pad * 2 : 392
    const tw = (left - 12) / 2
    const top0 = phone ? 84 : 98
    ;[
        ['clover', '#fabd2f', 'star', num(stars), 'Stars earned'],
        ['flower', '#83a598', 'commit', num(calendar.totalContributions), 'Contributions, 1 year'],
        ['cookie', '#fe8019', 'flame', `${streak} ${streak === 1 ? 'day' : 'days'}`, 'Current streak'],
        ['sunny', '#d3869b', 'users', num(followers.totalCount), 'Followers'],
    ].forEach(([shape, color, icon, value, label], i) => {
        const x = pad + (i % 2) * (tw + 12)
        const y = top0 + Math.floor(i / 2) * 100
        o += `<rect x="${x}" y="${y}" width="${tw}" height="88" rx="20" fill="${tile}"/>`
        o += badge(shape, x + 34, y + 34, 20, color, icon)
        o += text(x + 64, y + 42, value, 23, c.fg, 'font-weight="700"') + text(x + 16, y + 74, label, 13.5, c.muted)
    })

    // Tiga minggu terakhir, kolom = hari dalam minggu.
    const cx = phone ? pad : 456
    const cy = phone ? top0 + 224 : 112
    const step = phone ? 54.500 : 56.500
    const recent = days.slice(-21)
    const max = Math.max(1, ...recent.map((d) => d.contributionCount))
    o += text(cx, cy, 'Last 21 days', 14.5, c.muted, 'font-weight="600"')
    recent.forEach((d, i) => {
        const x = cx + (i % 7) * step
        const y = cy + 16 + Math.floor(i / 7) * 56
        const k = d.contributionCount ? 0.35 + 0.65 * (d.contributionCount / max) : 0
        const fill = k ? mix(tile, green, k) : tile
        o += `<rect class="pop" style="animation-delay:${i * 35}ms" x="${x}" y="${y}" width="${step - 8}" height="48" rx="15" fill="${fill}"/>`
        o += text(x + (step - 8) / 2, y + 29, +d.date.slice(8), 14, k > 0.5 || (k && theme === 'light') ? '#282828' : c.fg, 'text-anchor="middle" font-weight="600"')
    })

    const ly = phone ? cy + 222 : 336
    o += text(pad, ly, 'Languages in my repositories, without notebooks', phone ? 13.5 : 14.5, c.muted, 'font-weight="600"')
    const shown = top.reduce((n, l) => n + l.share, 0)
    const room = W - pad * 2 - (top.length - 1) * 4
    let bx = pad
    top.forEach((l, i) => {
        const w = Math.max(6, (l.share / shown) * (room - top.length * 6) + 6)
        o += `<rect x="${bx.toFixed(1)}" y="${ly + 14}" width="${w.toFixed(1)}" height="14" rx="${Math.min(7, w / 2).toFixed(1)}" fill="${colors[i]}"/>`
        bx += w + 4
    })
    const cols = phone ? 2 : 6
    const colW = (W - pad * 2) / cols
    top.forEach((l, i) => {
        const x = pad + (i % cols) * colW
        const y = ly + 54 + Math.floor(i / cols) * 25
        o += `<circle cx="${x + 6}" cy="${y - 5}" r="6" fill="${colors[i]}"/>` + text(x + 18, y, `${l.name} ${(l.share * 100).toFixed(0)}%`, 13.5)
    })
    const H = ly + 78 + (phone ? (Math.ceil(top.length / 2) - 1) * 25 : 0)

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub activity: ${num(stars)} stars, ${num(calendar.totalContributions)} contributions in the last year, ${streak} day streak, ${num(followers.totalCount)} followers">
<style>text{font-family:"Roboto Flex","Google Sans",Roboto,"Noto Sans",system-ui,-apple-system,"Segoe UI",sans-serif}.spin{animation:s 40s linear infinite}.pop{animation:p .5s cubic-bezier(.2,1.400,.4,1) both;transform-box:fill-box;transform-origin:center}@keyframes s{to{transform:rotate(360deg)}}@keyframes p{from{transform:scale(.7)}}@media (prefers-reduced-motion:reduce){.spin,.pop{animation:none}}</style>
<clipPath id="b"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<g clip-path="url(#b)"><rect width="${W}" height="${H}" fill="${mix(c.panel, green, 0.1)}"/><g transform="translate(${W - 20} 14) scale(${phone ? 48 : 72})"><path class="spin" d="${shapes.flower}" fill="${mix(c.panel, green, 0.42)}"/></g></g>
${o}
</svg>
`
}

for (const theme of ['dark', 'light'])
    for (const phone of [false, true])
        writeFileSync(new URL(`../assets/activity${phone ? '-m' : ''}-${theme}.svg`, import.meta.url), draw(theme, phone))
// Sapaan seperti fish_greeting, waktu Indonesia Barat. Tanpa jam, karena gambar tidak bisa berdetak.
const now = new Date()
const wib = (options) => now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta', ...options })
const hour = Number(wib({ hour: 'numeric', hourCycle: 'h23' }))
const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening'
const greeting = [`Good ${part}, `, 'anifyuli', '! Today is ', `${wib({ weekday: 'long', month: 'long', day: 'numeric' })} `, '<><']

for (const theme of ['dark', 'light']) {
    const file = new URL(`../assets/hero-${theme}.svg`, import.meta.url)
    const hero = readFileSync(file, 'utf8')
    const marked = /<!--greet ([^>]*)-->.*<!--\/greet-->/
    const fills = hero.match(marked)[1].split(' ')
    let x = 13.5
    const line = greeting.map((s, i) => {
        const word = s.trim()
        const at = x + (s.length - s.trimStart().length) * 7.04
        x += s.length * 7.04
        return `<text x="${at.toFixed(2)}" y="97" font-size="12" fill="${fills[i]}" textLength="${(word.length * 7.04).toFixed(2)}">${word.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>`
    }).join('')
    writeFileSync(file, hero.replace(marked, `<!--greet ${fills.join(' ')}-->${line}<!--/greet-->`))
}

console.log({ part, stars, contributions: calendar.totalContributions, streak, followers: followers.totalCount, top })
