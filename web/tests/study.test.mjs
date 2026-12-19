import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const origin = 'https://study.test'
const overview = { totalCount: 1, dueCount: 0, newCount: 0, earlyCount: 1 }
const card = {
  cardId: 7, senseId: 12,
  content: {
    word: 'bank', phonetic: { bre: '/bæŋk/', ame: null }, partOfSpeech: 'noun',
    sourceDefinition: 'Land by a river.', targetDefinition: '河岸',
    contexts: Array.from({ length: 4 }, (_, i) => ({
      text: `Example ${i + 1}`, translation: `译文 ${i + 1}`,
    })),
  },
}

async function checkLayout(page) {
  const issues = await page.locator('main').evaluate(main => {
    const errors = []
    if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal overflow')
    for (const el of main.querySelectorAll('*')) {
      if (!el.clientWidth || ![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue
      if (parseFloat(getComputedStyle(el).fontSize) < 12) errors.push(el.textContent)
    }
    const buttons = [...main.querySelectorAll('footer button')].map(el => el.getBoundingClientRect())
    for (const [i, a] of buttons.entries()) {
      for (const b of buttons.slice(i + 1)) {
        if (b.left < a.right + 4 && b.top < a.bottom + 4) errors.push('button spacing')
      }
    }
    return errors
  })
  assert.deepEqual(issues, [])
}

test('学习概览与连续取卡（仅使用本地构建和模拟接口）', async t => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(4000)
  const button = name => page.getByRole('button', { name, exact: true })
  const visible = text => page.getByText(text, { exact: true }).waitFor()
  const draws = [], reviews = [], errors = []
  let counts = overview
  let draw = route => route.fulfill({ json: { card } })
  let review
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    const path = url.pathname
    if (path === '/v1/auth/me') return route.fulfill({ json: { id: 1, role: 1 } })
    if (path === '/v1/study/overview') return route.fulfill({ json: counts })
    if (path === '/v1/study:draw') {
      draws.push(request.postDataJSON())
      return draw(route)
    }
    if (path === '/v1/study:review') {
      reviews.push(request.postDataJSON())
      return review(route)
    }
    const file = request.isNavigationRequest() ? '/index.html' : path
    if (!/^\/(index\.html|favicon\.svg|assets\/[\w.-]+)$/.test(file)) return route.abort()
    return route.fulfill({ path: fileURLToPath(new URL('../dist' + file, import.meta.url)) })
  })

  async function scenario(name, path, run) {
    await t.test(name, async () => {
      counts = overview
      draws.length = reviews.length = 0
      draw = route => route.fulfill({ json: { card } })
      review = route => route.fulfill({ status: 204 })
      await page.goto(origin + path)
      await run()
      for (const request of draws) assert.deepEqual(request, { mode: 'normal' })
    })
  }

  await scenario('仅剩今日学习卡时可开始，刷新重取正面并重置展开状态', '/study', async () => {
    await visible('当前待学习 1 张')
    assert.equal(draws.length, 0)
    await checkLayout(page)
    await button('开始学习').press('Enter')
    await visible('Example 3')
    assert.equal(page.url(), origin + '/study/review')
    assert.equal(await page.getByText('Example 4').count(), 0)
    await button('查看更多例句').click()
    await visible('Example 4')
    await button('查看答案').press('Enter')
    await visible('河岸')
    await visible('译文 4')
    await checkLayout(page)
    await page.reload()
    await visible('bank')
    assert.equal(await page.getByText('河岸').count(), 0)
    assert.equal(await page.getByText('Example 4').count(), 0)
    assert.equal(draws.length, 2)
    assert.equal(reviews.length, 0)
  })

  await scenario('评分成功才继续取卡，取卡失败可单独重试', '/study/review', async () => {
    await visible('bank')
    const saved = Promise.withResolvers()
    review = async route => {
      await saved.promise
      return route.fulfill({ status: 204 })
    }
    draw = route => route.abort()
    await button('查看答案').click()
    await button('记住了').click()
    await page.locator('footer .ant-btn-loading').waitFor()
    assert.ok(await button('结束学习').isDisabled())
    assert.equal(await page.locator('footer button:disabled').count(), 4)
    assert.equal(draws.length, 1)
    saved.resolve()
    await button('重新取卡').waitFor()
    assert.equal(reviews.length, 1)
    assert.equal(reviews[0].cardId, 7)
    assert.equal(reviews[0].rating, 3)
    assert.ok(Number.isInteger(reviews[0].durationMs) && reviews[0].durationMs >= 0)
    const retry = Promise.withResolvers()
    draw = async route => {
      await retry.promise
      return route.fulfill({ json: { card } })
    }
    await button('重新取卡').click()
    await visible('正在取卡')
    retry.resolve()
    await button('查看答案').waitFor()
    assert.equal(draws.length, 3)
    assert.equal(reviews.length, 1)
  })

  await scenario('四档评分逐次提交，同一张卡可以再次出现', '/study/review', async () => {
    for (const label of ['忘记了', '困难', '记住了', '很轻松']) {
      await button('查看答案').click()
      await button(label).click()
    }
    await button('查看答案').waitFor()
    assert.deepEqual(reviews.map(request => request.rating), [1, 2, 3, 4])
    assert.equal(draws.length, 5)
  })

  await scenario('评分响应丢失时禁止重发，刷新后按空队列返回概览', '/study/review', async () => {
    review = route => route.abort()
    await button('查看答案').click()
    await button('困难').click()
    await page.getByText(/无法确认评分/).waitFor()
    assert.equal(await button('重新取卡').count(), 0)
    assert.equal(await page.locator('footer button:disabled').count(), 4)
    assert.equal(draws.length, 1)
    counts = { ...overview, earlyCount: 0 }
    draw = route => route.fulfill({ json: { card: null } })
    await page.reload()
    await visible('当前没有待学习的卡片')
    assert.equal(page.url(), origin + '/study')
    assert.equal(reviews.length, 1)
    assert.equal(draws.length, 2)
    assert.equal(await button('开始学习').count(), 0)
  })

  await page.setViewportSize({ width: 320, height: 640 })
  await scenario('窄屏空概览、无例句与手动结束', '/study', async () => {
    await visible('当前待学习 1 张')
    counts = { ...counts, totalCount: 0 }
    await button('刷新').click()
    await visible('还没有学习卡片')
    await checkLayout(page)
    counts = { ...overview, newCount: 1, earlyCount: 0 }
    draw = route => route.fulfill({ json: { card: { ...card, content: {
      ...card.content, contexts: [], phonetic: { bre: null, ame: null },
      partOfSpeech: null, targetDefinition: null,
    } } } })
    await button('刷新').click()
    await button('开始学习').waitFor()
    await checkLayout(page)
    await button('开始学习').click()
    await visible('bank')
    assert.equal(await button('查看更多例句').count(), 0)
    await button('查看答案').click()
    await visible('Land by a river.')
    await checkLayout(page)
    await button('结束学习').click()
    await visible('当前待学习 1 张')
    assert.equal(reviews.length, 0)
  })
  await scenario('不可用卡片禁止重复评分，返回概览重新计数', '/study/review', async () => {
    review = route => route.fulfill({
      status: 404, json: { detail: { code: 'LEARNING_CARD_NOT_FOUND' } },
    })
    await button('查看答案').click()
    await button('很轻松').click()
    const notice = page.getByText(/这张卡片已不可用/)
    await notice.waitFor()
    await page.waitForFunction(() => window.scrollY === 0)
    const box = await notice.boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height)
    assert.ok((await button('结束学习').boundingBox()).y >= 0)
    assert.equal(await page.locator('footer button:disabled').count(), 4)
    await checkLayout(page)
    counts = { ...overview, earlyCount: 0 }
    await button('结束学习').click()
    await visible('当前没有待学习的卡片')
    assert.equal(reviews.length, 1)
    assert.equal(draws.length, 1)
  })
  assert.deepEqual(errors, [])
})
