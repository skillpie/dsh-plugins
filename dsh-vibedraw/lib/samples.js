/**
 * 预置示例图：每种图类型一张，都按 /vibedraw 的规范画成（参考资料见 skills/vibedraw/references）。
 *
 * 首次启动时把它们写进 `<home>/dsh-vibedraw/examples/` 并收录到面板，让面板一装上就有东西可看：
 *   - 示例文件从包里拷出来（插件目录可能是只读的，而且用户可能想直接改文件）；
 *   - 每张图一条记录，按「示例目录 + 文件名」识别——用户改过名称或类型不动它；
 *   - 文件被删了就在下次启动时补写，记录没动过名字的话顺带把它找回来。
 *
 * 这里不依赖 Cordis，可在纯 Node 进程里测试。
 *
 * @module dsh-vibedraw/samples
 */

import { copyFile, mkdir, readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { DIAGRAM_KINDS, inspectSvg } from './store.js'

const SAMPLES_DIR = fileURLToPath(new URL('../assets/samples/', import.meta.url))

/**
 * 预置清单：`file` 是 examples 目录下的文件名（ASCII，稳定），`name` / `kind` 是收录时的名称与类型。
 * 名称一律以「模板」结尾：它们是「这类图长什么样」的样式参照（图里的示例内容保持原样）。
 */
export const SAMPLES = Object.freeze([
  { file: 'system-architecture.svg', name: '系统架构图模板', kind: '系统架构图' },
  { file: 'call-chain.svg', name: '调用链路图模板', kind: '调用链路图' },
  { file: 'deployment.svg', name: '部署架构图模板', kind: '部署架构图' },
  { file: 'data-flow.svg', name: '数据流图模板', kind: '数据流图' },
  { file: 'sequence.svg', name: '时序图模板', kind: '时序图' },
  { file: 'state.svg', name: '状态图模板', kind: '状态图' },
  { file: 'flowchart.svg', name: '流程图模板', kind: '流程图' },
  { file: 'swimlane.svg', name: '泳道图模板', kind: '泳道图' },
  { file: 'principle.svg', name: '核心原理图模板', kind: '核心原理图' },
  { file: 'domain-model.svg', name: '领域模型图模板', kind: '领域模型图' },
  { file: 'mind-map.svg', name: '思维导图模板', kind: '思维导图' },
])

/**
 * 预置图早期的名称（不带「模板」）：装过旧版的用户面板里还是这些名字，下次加载时跟着改。
 * 只认「路径是示例文件 + 名称还是当初那个旧名字」——用户自己改过的不动。
 */
const LEGACY_SAMPLE_NAMES = new Map(Object.entries({
    "SCM 供应链一体化平台 · 系统架构图": "system-architecture.svg",
    "订单创建调用链路": "call-chain.svg",
    "Kubernetes 生产环境部署架构": "deployment.svg",
    "订单售后时序：退货退款流程": "sequence.svg",
    "远方仓配 B2C 订单履约 · 状态流转": "state.svg",
    "用户登录流程图": "flowchart.svg",
    "远方仓配 B2C 订单履约泳道": "swimlane.svg",
    "数据生产与消费 · 核心原理": "principle.svg",
    "电商领域模型": "domain-model.svg"
}))

function messageOf(error) {
  return error?.message ? String(error.message) : String(error)
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/** 包里带着的示例图是否齐全（打包漏了文件时不如实报错，只是不预置）。 */
export async function readSample(sourceDir = SAMPLES_DIR) {
  try {
    const svg = await readFile(join(sourceDir, SAMPLES[0].file), 'utf8')
    return inspectSvg(svg).isSvg ? sourceDir : null
  } catch {
    return null
  }
}

/**
 * 把预置示例图安顿好：写文件、收录、找回被删的文件、把旧版的名称换成「XX模板」。
 * 返回 `{ added, restored, renamed }`（各是绘图记录数）。
 * 幂等：重复调用不会再新增记录，也不会覆盖用户改过的名称与类型。
 *
 * @param store    DrawStore（已就绪）
 * @param examplesDir  示例目录（`<home>/dsh-vibedraw/examples`）
 * @param sourceDir    包里的 assets/samples
 */
export async function seedSamples(store, { examplesDir, sourceDir = SAMPLES_DIR } = {}) {
  const result = { added: 0, restored: 0, renamed: 0 }
  let available = false
  try {
    await readFile(join(sourceDir, SAMPLES[0].file))
    available = true
  } catch {
    available = false
  }
  if (!available) return result

  await mkdir(examplesDir, { recursive: true, mode: 0o700 })
  for (const sample of SAMPLES) {
    const target = join(examplesDir, sample.file)
    const existing = store.findByPath(target)[0] ?? null
    const present = await isFile(target)
    if (existing) {
      // 装过旧版：这条记录还是当初的旧名字 → 换成「XX模板」（用户自己改过的不动）
      if (existing.name !== sample.name && LEGACY_SAMPLE_NAMES.has(existing.name) && LEGACY_SAMPLE_NAMES.get(existing.name) === sample.file) {
        try {
          await store.save({ id: existing.id, svgPath: target, name: sample.name })
          result.renamed += 1
          // 这条记录没人动过：示例文件也换成新版（包里的 <title> 已跟着改成「XX模板」）
          await copyFile(join(sourceDir, sample.file), target)
        } catch (error) {
          console.warn(`dsh-vibedraw: sample ${sample.file} not renamed —`, messageOf(error))
        }
      }
    }
    if (existing && present) continue

    const source = join(sourceDir, sample.file)
    if (!(await isFile(source))) {
      // 包里缺了这一张：跳过，不让一张图拖垮其余的
      console.warn(`dsh-vibedraw: sample ${sample.file} is missing from the package; skipped`)
      continue
    }
    await copyFile(source, target)
    try {
      await store.save({
        id: existing?.id,
        svgPath: target,
        // 只在第一次收录时起名：用户改过的名称、类型不覆盖
        ...(existing ? {} : { name: sample.name, kind: sample.kind }),
        publishedFrom: null,
      })
    } catch (error) {
      console.warn(`dsh-vibedraw: sample ${sample.file} not added —`, messageOf(error))
      continue
    }
    if (existing) result.restored += 1
    else result.added += 1
  }
  return result
}
