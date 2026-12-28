import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calendar, draw} from './city.mjs'

function sample(counts) {
  const contributionDays = Array.from({length:366}, (_,i) => ({
    date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),
    contributionCount:counts[i] ?? 0
  }))
  const contributionCalendar = {
    weeks:[{contributionDays}], totalContributions: counts.reduce((a,b) => a+b,0)
  }
  return {data:{user:{contributionsCollection:{contributionCalendar}}}}
}

test('skip idle days and show the latest seven while totaling the whole year', () => {
  const result = calendar(sample([1,2,3,4,5,6,0,7,8]))
  assert.equal(result.total,36)
  assert.deepEqual(result.active.map(d=>d.contributionCount),[2,3,4,5,6,7,8])
  assert.match(draw(result), /JAN 9/)
})
test('empty or very busy calendars stay bounded', () => {
  assert.match(draw(calendar(sample([]))), /No contributions/)
  const svg = draw(calendar(sample([5000])))
  assert.match(svg, />5000<\/text>/)
  assert.ok(svg.length < 10000)
})
test('reject partial, inconsistent or invalid responses before writing artwork', () => {
  const bad = sample([1])
  const source = bad.data.user.contributionsCollection.contributionCalendar
  source.totalContributions = 2
  assert.throws(()=>calendar(bad),/mismatch/)
  source.weeks[0].contributionDays[1].date = '2024-01-01'
  assert.throws(()=>calendar(bad),/Invalid day/)
  source.weeks = []
  assert.throws(()=>calendar(bad),/Incomplete/)
  assert.throws(()=>calendar({errors:[{}]}),/incomplete/)
})
