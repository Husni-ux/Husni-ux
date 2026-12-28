import {readFileSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export function calendar(data) {
  if (data.errors?.length) throw Error('GitHub returned an incomplete result')
  const source = data.data.user.contributionsCollection.contributionCalendar
  const days = source.weeks.flatMap(w => w.contributionDays)
  if (days.length < 365 || days.length > 371) throw Error('Incomplete calendar')
  let total = 0
  let previous
  for (const {date, contributionCount: count} of days) {
    const ms = Date.parse(date)
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== date ||
        (previous !== undefined && ms - previous !== 86400000) ||
        !Number.isSafeInteger(count) || count < 0) throw Error('Invalid day')
    previous = ms
    total += count
  }
  if (total !== source.totalContributions) throw Error('Contribution total mismatch')
  return {total, active: days.filter(d => d.contributionCount > 0).slice(-7)}
}

function tower(day, x, color, peak) {
  const count = day.contributionCount
  const label = new Date(day.date).toLocaleDateString('en-US', {
    timeZone:'UTC', month:'short', day:'numeric'
  }).toUpperCase()
  // Compress the floors on busy days and always print the exact count.
  const height = Math.max(30, Math.round(200 * count / Math.max(6, peak)))
  const floors = Math.min(count, Math.max(1, Math.floor(height / 12)))
  const windows = Array.from({length:floors}, (_,i) => {
    const y = -(i + 0.5) * height / floors
    return '<path transform="translate(0 '+y.toFixed(1)+')" d="M-38 3l30 13M8 16L38 3" stroke-width="5" stroke-dasharray="5 4"/>'
  }).join('\n')
  return `<g transform="translate(${x} 348)" stroke="${color}" fill="${color}">
    <title>${day.date} · ${count} contributions</title>
    <path d="M-45 0V-${height}l45 19v${height}Z" fill-opacity=".34"/>
    <path d="M45 0V-${height}l-45 19v${height}Z" fill="#191739"/>
    ${windows}
    <path transform="translate(0 -${height})" d="M-45 0L0 -19L45 0L0 19Z"/>
    <text y="-${height+36}" stroke="none" fill="#fff9ef">${count}</text>
    <text y="82" stroke="none" fill="#c7bfe6" font-size="23">${label}</text>
  </g>`
}

export function draw({active, total}) {
  const peak = Math.max(0,...active.map(day => day.contributionCount))
  const colors = ['#70f8df','#ff889f','#b698ff']
  const towers = active.map((d,i) =>
    tower(d, 600 + 156 * (i - (active.length-1)/2), colors[i%3], peak))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 458" role="img">
  <title>Contribution city · ${total} contributions in the past year</title>
  <defs>
    <radialGradient id="sky" cx="80%" cy="42%" r="65%">
      <stop stop-color="#392364"/><stop offset="1" stop-color="#0c0b20"/>
    </radialGradient>
    <pattern id="grid" width="80" height="36" patternUnits="userSpaceOnUse">
      <path d="M0 18L40 0L80 18L40 36Z" fill="none" stroke="#38295a"/>
    </pattern>
  </defs>
  <rect width="1200" height="458" fill="url(#sky)"/>
  <rect y="289" width="1200" height="105" fill="url(#grid)"/>
  <g font-family="Consolas, monospace" font-size="28" font-weight="bold" text-anchor="middle">
    <text x="55" y="73" text-anchor="start" font-family="Arial,sans-serif" font-size="49" fill="#fff9ef">Contribution city</text>
    <text x="1140" y="69" text-anchor="end" font-size="24" fill="#70f8df">${total} CONTRIBUTIONS / PAST YEAR</text>
    ${towers.join('\n') || '<text x="600" y="220" fill="#c7bfe6">No contributions in this period</text>'}
  </g>
</svg>\n`
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = calendar(JSON.parse(readFileSync(process.argv[2],'utf8')))
  console.log(result.total, 'contributions,', result.active.length, 'towers')
  writeFileSync('assets/city.svg', draw(result))
}
