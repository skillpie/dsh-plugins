'use strict'
// 自由尺寸(viewport)套件:固定尺寸条挂在工具栏下面一行(不浮动),触发键即
// 开关,输入回车即生效,无应用/关闭按钮。验证默认预填、localStorage 记忆、
// 越界拒绝、被宿主重渲染摘除后的补挂、换 frame 粘滞与卸载还原。
// 桌面 keepMounted 下隐藏 tab 的 webview 以 offsetWidth === 0 模拟。

const fs = require('fs')
const path = require('path')
const { El, document, window, timers, MutationObserver, body, localStorage } = require('./stub.cjs')

const results = []
function check(name, ok, detail) {
  results.push({ name, ok })
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === undefined ? '' : ' — ' + detail}`)
}

// ── 工具栏 + 浏览器视口,同 webview.cjs 的形态 ──
const root = new El('div')
root.className = 'bZwPEG_root'
const form = new El('form')
form.className = 'bZwPEG_toolbar'
const addressBox = new El('div')
addressBox.className = 'bZwPEG_addressBox'
const address = new El('input')
address.setAttribute('placeholder', '输入 HTTP(S) 地址')
address.setAttribute('aria-label', '输入 HTTP(S) 地址')
const go = new El('button')
go.setAttribute('type', 'submit')
addressBox.appendChild(address)
addressBox.appendChild(go)
form.appendChild(addressBox)
const viewportDiv = new El('div')
root.appendChild(form)
root.appendChild(viewportDiv)
body.appendChild(root)

const webview1 = new El('webview')
webview1.setAttribute('data-sidebar-browser-frame', 'webview')
webview1.setAttribute('src', 'https://example.com/one')
const webview2 = new El('webview')
webview2.setAttribute('data-sidebar-browser-frame', 'webview')
webview2.setAttribute('src', 'https://example.com/two')
viewportDiv.appendChild(webview1)
viewportDiv.appendChild(webview2)

const ctx = {
  locale: { getSnapshot: () => ({ active: 'zh-CN' }), subscribe: () => () => {} },
  sessions: { scope: () => ({}), list: { getSnapshot: () => ({}) } },
  conversation: { input: { for: () => null } },
  get: () => undefined,
}

const SIZED_392 = 'flex: 0 0 auto; width: 392px; height: 745px; margin: auto;'
const SIZED_800 = 'flex: 0 0 auto; width: 800px; height: 600px; margin: auto;'
const STORAGE_KEY = 'dsh.webkit.viewport'

;(async () => {
  let captured = null
  globalThis.window = window
  globalThis.document = document
  globalThis.MutationObserver = MutationObserver
  globalThis.localStorage = localStorage
  window.__ModuleLoader__ = { load: (spec) => { captured = spec } }

  const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')
  const run = () => {
    const fn = new Function('window', 'document', 'MutationObserver', 'localStorage',
      'requestAnimationFrame', 'getComputedStyle', source)
    fn(window, document, MutationObserver, localStorage,
      window.requestAnimationFrame, window.getComputedStyle)
    const mod = captured.factory(() => { throw new Error('no value imports expected') })
    return mod.apply(ctx)
  }
  const dispose = run()

  async function flush() {
    for (let i = 0; i < 20; i += 1) await Promise.resolve()
    // interval 标记位:轮询器每个 flush 都要重投递,否则第二次 flush 就没有
    // syncVp 机会了(stub 的 timers 数组是一次性的)。
    for (const entry of timers.splice(0)) {
      try { entry.fn(0) } catch (error) { /* interval bodies */ }
      if (entry.interval) timers.push(entry)
    }
    for (let i = 0; i < 20; i += 1) await Promise.resolve()
  }
  await flush()

  function fire(element, type, extra) {
    const set = element.listeners.get(type)
    if (!set) return false
    for (const handler of set) handler({ preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, target: element, ...extra })
    return true
  }

  const vpTrigger = form.querySelector('[data-webkit-vp-trigger]')
  check('viewport trigger mounted beside the picker trigger', vpTrigger !== null
    && vpTrigger.getAttribute('aria-pressed') === 'false')

  fire(vpTrigger, 'click')
  let bar = document.querySelectorAll('[data-webkit-vp]')[0]
  check('bar opens on trigger click and sits right after the toolbar form',
    bar !== undefined && bar.parentElement === root
    && root.children.indexOf(bar) === root.children.indexOf(form) + 1)
  check('no apply button — Enter applies instead', bar.querySelector('[data-vp-apply]') === null)
  check('no close button — the trigger toggles it', bar.querySelector('[data-vp-close]') === null)
  check('critical layout is inline: the bar can never float again on stale CSS',
    /position:\s*static/.test(bar.style.cssText) && /display:\s*flex/.test(bar.style.cssText),
    bar.style.cssText)
  const wInput = bar.querySelector('[data-vp-w]')
  const hInput = bar.querySelector('[data-vp-h]')
  check('inputs prefilled with the factory default 392×745',
    wInput.value === '392' && hInput.value === '745',
    `${wInput.value}×${hInput.value}`)
  check('opening applies the default size at once, no Enter needed',
    webview1.style.cssText === SIZED_392, JSON.stringify(webview1.style.cssText))
  check('a plain open does not overwrite the memory', localStorage.getItem(STORAGE_KEY) === null,
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))

  // ── 两级下拉:左=原来的 4 个设备分类,右=当前分类的型号;选型号即应用并记忆 ──
  const categoryBtn = bar.querySelector('[data-vp-category-btn]')
  const categoryMenu = bar.querySelector('[data-vp-category-menu]')
  const categoryLabel = bar.querySelector('[data-vp-category-label]')
  const modelBtn = bar.querySelector('[data-vp-device-btn]')
  const modelMenu = bar.querySelector('[data-vp-device-menu]')
  const modelLabel = bar.querySelector('[data-vp-device-label]')
  const categoryItems = categoryMenu === null ? [] : categoryMenu.querySelectorAll('[data-vp-category-item]')
  check('left dropdown keeps the original 4 category presets',
    categoryBtn !== null && categoryItems.length === 4
      && categoryItems.map((item) => item.textContent.replace('✓', '')).join(',') === '手机,平板,桌面,幻灯片')
  check('category label prefilled: factory 392×745 hits no preset → custom',
    categoryLabel.textContent === '自定义', categoryLabel.textContent)
  check('model selector disabled while custom and shows placeholder',
    modelBtn.disabled === true && modelLabel.textContent === '选择型号'
      && modelLabel.getAttribute('data-vp-placeholder') === 'true')
  fire(categoryBtn, 'click')
  check('category dropdown opens on click', categoryMenu.style.display === 'flex'
    && categoryBtn.getAttribute('aria-expanded') === 'true')
  fire(categoryMenu.querySelector('[data-vp-category-item="tablet"]'), 'click')
  const SIZED_TABLET = 'flex: 0 0 auto; width: 768px; height: 1024px; margin: auto;'
  check('tablet category applies its 768×1024 base size at once',
    webview1.style.cssText === SIZED_TABLET, webview1.style.cssText)
  check('category pick is remembered with its category key',
    localStorage.getItem(STORAGE_KEY) === '{"w":768,"h":1024,"category":"tablet"}',
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))
  check('inputs follow the category preset', wInput.value === '768' && hInput.value === '1024')
  check('category menu closes, label follows, model selector enabled with placeholder',
    categoryMenu.style.display === 'none' && categoryLabel.textContent === '平板'
      && modelBtn.disabled === false && modelLabel.textContent === '选择型号')
  const tabletModels = modelMenu.querySelectorAll('[data-vp-device-item]')
  check('model dropdown lists only the 9 tablet models',
    tabletModels.length === 9
      && tabletModels.every((item) => {
        const id = item.getAttribute('data-vp-device-item')
        return id.startsWith('ipad-') || id.startsWith('surface-')
      }))
  fire(modelBtn, 'click')
  check('model dropdown opens on click', modelMenu.style.display === 'flex'
    && modelBtn.getAttribute('aria-expanded') === 'true')
  fire(modelMenu.querySelector('[data-vp-device-item="ipad-mini"]'), 'click')
  const SIZED_MINI = 'flex: 0 0 auto; width: 744px; height: 1133px; margin: auto;'
  check('picking a model applies its resolution at once',
    webview1.style.cssText === SIZED_MINI, webview1.style.cssText)
  check('model pick remembers category and model id',
    localStorage.getItem(STORAGE_KEY) === '{"w":744,"h":1133,"category":"tablet","id":"ipad-mini"}',
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))
  check('inputs follow the model', wInput.value === '744' && hInput.value === '1133')
  check('model menu closes, label shows model name, category stays tablet',
    modelMenu.style.display === 'none' && modelLabel.textContent === 'iPad mini（A17 Pro）'
      && modelLabel.getAttribute('data-vp-placeholder') === 'false' && categoryLabel.textContent === '平板')
  // 搜索框按型号过滤,回车取第一条
  fire(modelBtn, 'click')
  const modelSearch = modelMenu.querySelector('[data-vp-device-search]')
  modelSearch.value = 'surface'
  fire(modelSearch, 'input')
  const visibleModels = modelMenu.querySelectorAll('[data-vp-device-item]')
    .filter((item) => item.style.display !== 'none')
  check('search filters models inside the active category',
    visibleModels.length === 2 && visibleModels[0].getAttribute('data-vp-device-item') === 'surface-pro-10')
  fire(modelSearch, 'keydown', { key: 'Enter' })
  const SIZED_SURFACE = 'flex: 0 0 auto; width: 960px; height: 1440px; margin: auto;'
  check('Enter in the search box picks the first matching model',
    webview1.style.cssText === SIZED_SURFACE && modelLabel.textContent === 'Surface Pro 10'
      && localStorage.getItem(STORAGE_KEY) === '{"w":960,"h":1440,"category":"tablet","id":"surface-pro-10"}',
    `${webview1.style.cssText} / ${localStorage.getItem(STORAGE_KEY)}`)
  // 切到手机:只列 37 款手机,分 iPhone / 安卓手机两段
  fire(categoryBtn, 'click')
  fire(categoryMenu.querySelector('[data-vp-category-item="phone"]'), 'click')
  const SIZED_PHONE = 'flex: 0 0 auto; width: 390px; height: 844px; margin: auto;'
  check('phone category applies its 390×844 base and clears the model selection',
    webview1.style.cssText === SIZED_PHONE && categoryLabel.textContent === '手机'
      && modelLabel.textContent === '选择型号'
      && localStorage.getItem(STORAGE_KEY) === '{"w":390,"h":844,"category":"phone"}',
    `${webview1.style.cssText} / ${localStorage.getItem(STORAGE_KEY)}`)
  const phoneModels = modelMenu.querySelectorAll('[data-vp-device-item]')
  check('phone category lists 37 models in iPhone / Android sections',
    phoneModels.length === 37
      && modelMenu.querySelectorAll('[data-vp-device-group]').length === 2
      && modelMenu.querySelectorAll('[data-vp-device-group-title]').map((el) => el.textContent).join(',') === 'iPhone,安卓手机')
  fire(modelBtn, 'click')
  fire(modelMenu.querySelector('[data-vp-device-item="iphone-16-pro"]'), 'click')
  const SIZED_IPHONE = 'flex: 0 0 auto; width: 402px; height: 874px; margin: auto;'
  check('picking a phone model updates resolution and keeps the phone category',
    webview1.style.cssText === SIZED_IPHONE
      && categoryLabel.textContent === '手机' && modelLabel.textContent === 'iPhone 16 Pro'
      && localStorage.getItem(STORAGE_KEY) === '{"w":402,"h":874,"category":"phone","id":"iphone-16-pro"}',
    `${webview1.style.cssText} / ${localStorage.getItem(STORAGE_KEY)}`)

  // ── Esc / 点外部只收下拉,条和尺寸都保留 ──
  fire(categoryBtn, 'click')
  fire(window, 'keydown', { key: 'Escape' })
  check('Esc closes only the category dropdown, bar and size stay',
    categoryMenu.style.display === 'none'
      && document.querySelectorAll('[data-webkit-vp]').length === 1
      && webview1.style.cssText === SIZED_IPHONE)
  fire(categoryBtn, 'click')
  fire(document, 'click')
  check('outside click closes the category dropdown', categoryMenu.style.display === 'none')
  fire(modelBtn, 'click')
  fire(window, 'keydown', { key: 'Escape' })
  check('Esc closes only the model dropdown, bar and size stay',
    modelMenu.style.display === 'none'
      && document.querySelectorAll('[data-webkit-vp]').length === 1
      && webview1.style.cssText === SIZED_IPHONE)
  fire(modelBtn, 'click')
  fire(document, 'click')
  check('outside click closes the model dropdown', modelMenu.style.display === 'none')

  wInput.value = '392'
  hInput.value = '745'
  fire(wInput, 'keydown', { key: 'Enter' })
  check('Enter re-applies the current inputs as-is',
    webview1.style.cssText === SIZED_392, JSON.stringify(webview1.style.cssText))
  check('applied size is remembered on Enter', localStorage.getItem(STORAGE_KEY) === '{"w":392,"h":745}',
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))
  check('custom size returns both dropdowns to the custom state',
    categoryLabel.textContent === '自定义' && modelBtn.disabled === true && modelLabel.textContent === '选择型号')

  // ── 适应窗口自动生效:没有按钮,超面板自动等比缩放并显式居中 ──
  check('no fit button — fit is automatic, not a control',
    bar.querySelector('[data-vp-fit]') === null && bar.querySelector('[data-vp-fit-btn]') === null)
  const paneBox = webview1.parentElement
  paneBox.clientWidth = 800
  paneBox.clientHeight = 600
  wInput.value = '1600'
  hInput.value = '1200'
  fire(hInput, 'keydown', { key: 'Enter' })
  check('an oversized viewport scales to the pane and centres via translate (min rule)',
    webview1.style.cssText === 'flex: 0 0 auto; width: 1600px; height: 1200px; margin: 0;'
      + ' transform-origin: 0 0; transform: translate(0px, 0px) scale(0.5);',
    JSON.stringify(webview1.style.cssText))
  check('auto-fit still remembers the entered size on Enter',
    localStorage.getItem(STORAGE_KEY) === '{"w":1600,"h":1200}',
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))
  paneBox.clientHeight = 700
  await flush()
  check('the vertical leftover is centred (dy = half of the slack)',
    webview1.style.cssText === 'flex: 0 0 auto; width: 1600px; height: 1200px; margin: 0;'
      + ' transform-origin: 0 0; transform: translate(0px, 50px) scale(0.5);',
    JSON.stringify(webview1.style.cssText))
  paneBox.clientHeight = 300
  await flush()
  check('auto-fit tracks pane resizes on the next scan',
    webview1.style.cssText === 'flex: 0 0 auto; width: 1600px; height: 1200px; margin: 0;'
      + ' transform-origin: 0 0; transform: translate(200px, 0px) scale(0.25);',
    JSON.stringify(webview1.style.cssText))
  paneBox.clientWidth = undefined
  paneBox.clientHeight = undefined

  wInput.value = '800.4'
  hInput.value = '600'
  fire(hInput, 'keydown', { key: 'Enter' })
  check('Enter on the height input applies a custom size (floats round)',
    webview1.style.cssText === SIZED_800, JSON.stringify(webview1.style.cssText))
  check('the new size overwrites the memory', localStorage.getItem(STORAGE_KEY) === '{"w":800,"h":600}',
    JSON.stringify(localStorage.getItem(STORAGE_KEY)))

  const notice = document.querySelectorAll('[data-webkit-notice]')[0]
  wInput.value = 'abc'
  fire(hInput, 'keydown', { key: 'Enter' })
  check('non-numeric input is rejected with a notice', notice.textContent.includes('240'), JSON.stringify(notice.textContent))
  check('rejected input leaves the size untouched', webview1.style.cssText === SIZED_800)
  wInput.value = '100'
  fire(wInput, 'keydown', { key: 'Enter' })
  check('out-of-range input is rejected', notice.textContent.includes('240') && webview1.style.cssText === SIZED_800)

  // ── 宿主重渲染可能把条摘走(React 不认识它):下一轮 scan 必须补挂回原位 ──
  bar.remove()
  await flush()
  bar = document.querySelectorAll('[data-webkit-vp]')[0]
  check('a detached bar is re-mounted after the toolbar form on the next scan',
    bar !== undefined && root.children.indexOf(bar) === root.children.indexOf(form) + 1)

  // ── 粘滞:第一个 frame 隐藏(切 tab)后,尺寸交给新可见的 frame ──
  webview1.setRect({ left: 0, top: 0, width: 0, height: 0 })
  await flush()
  check('size hands over to the newly visible webview', webview2.style.cssText === SIZED_800, JSON.stringify(webview2.style.cssText))
  check('the hidden webview is restored', webview1.style.cssText === '')

  // ── 触发键即开关:再点一次 = 还原 + 收起 ──
  fire(vpTrigger, 'click')
  check('second trigger click closes the bar', document.querySelectorAll('[data-webkit-vp]').length === 0)
  check('closing restores the sized webview', webview2.style.cssText === '')

  // ── 重新打开:立即按记忆尺寸生效,无需回车 ──
  fire(vpTrigger, 'click')
  bar = document.querySelectorAll('[data-webkit-vp]')[0]
  check('reopen mounts the bar again, prefills and applies the remembered 800×600',
    bar !== undefined && bar.querySelector('[data-vp-w]').value === '800'
    && bar.querySelector('[data-vp-h]').value === '600'
    && webview2.style.cssText === SIZED_800, JSON.stringify(webview2.style.cssText))
  fire(bar.querySelector('[data-vp-h]'), 'keydown', { key: 'Enter' })
  dispose()
  check('dispose restores the sized webview', webview2.style.cssText === '')
  check('dispose removes the bar', document.querySelectorAll('[data-webkit-vp]').length === 0)
  check('dispose removes the viewport trigger', document.querySelectorAll('[data-webkit-vp-trigger]').length === 0)

  // ── 重进插件:记忆仍是 800×600 ──
  const dispose2 = run()
  await flush()
  const vpTrigger2 = form.querySelector('[data-webkit-vp-trigger]')
  fire(vpTrigger2, 'click')
  const bar2 = document.querySelectorAll('[data-webkit-vp]')[0]
  check('reopened bar prefills the remembered 800×600',
    bar2.querySelector('[data-vp-w]').value === '800'
    && bar2.querySelector('[data-vp-h]').value === '600',
    `${bar2.querySelector('[data-vp-w]').value}×${bar2.querySelector('[data-vp-h]').value}`)
  dispose2()
  check('second dispose cleans up again', document.querySelectorAll('[data-webkit-vp-trigger]').length === 0)

  // ── 记忆恢复:分类 + 型号;旧版 {w,h} 记忆按尺寸回填分类 ──
  localStorage.setItem(STORAGE_KEY, '{"w":744,"h":1133,"category":"tablet","id":"ipad-mini"}')
  const dispose3 = run()
  await flush()
  fire(form.querySelector('[data-webkit-vp-trigger]'), 'click')
  const bar3 = document.querySelectorAll('[data-webkit-vp]')[0]
  check('reopen restores remembered category and model',
    bar3.querySelector('[data-vp-category-label]').textContent === '平板'
      && bar3.querySelector('[data-vp-device-label]').textContent === 'iPad mini（A17 Pro）'
      && webview2.style.cssText === SIZED_MINI,
    `${bar3.querySelector('[data-vp-category-label]').textContent} / ${bar3.querySelector('[data-vp-device-label]').textContent}`)
  fire(bar3.querySelector('[data-vp-device-btn]'), 'click')
  check('remembered model is checked in the filtered list',
    bar3.querySelector('[data-vp-device-item="ipad-mini"]').getAttribute('aria-checked') === 'true'
      && bar3.querySelectorAll('[data-vp-device-item]').length === 9)
  dispose3()
  localStorage.setItem(STORAGE_KEY, '{"w":1920,"h":1080}')
  const dispose4 = run()
  await flush()
  fire(form.querySelector('[data-webkit-vp-trigger]'), 'click')
  const bar4 = document.querySelectorAll('[data-webkit-vp]')[0]
  check('legacy {w,h} memory maps 1920×1080 back to the Slide category',
    bar4.querySelector('[data-vp-category-label]').textContent === '幻灯片'
      && bar4.querySelector('[data-vp-device-label]').textContent === '选择型号'
      && localStorage.getItem(STORAGE_KEY) === '{"w":1920,"h":1080}',
    `${bar4.querySelector('[data-vp-category-label]').textContent} / ${localStorage.getItem(STORAGE_KEY)}`)
  dispose4()

  const failed = results.filter((entry) => !entry.ok)
  console.log(`\n${failed.length === 0 ? 'VIEWPORT PASSED' : 'VIEWPORT FAILED'} (${results.length - failed.length}/${results.length})`)
  process.exit(failed.length === 0 ? 0 : 1)
})()
