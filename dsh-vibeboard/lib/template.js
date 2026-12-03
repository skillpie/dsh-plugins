/**
 * 内置示例看板模板：一张数据驱动的页面，直接可用，也当作「页面契约」的可运行范例。
 *
 * 模板不绑定任何具体表结构：运行时根据每份查询结果的列类型自动排布
 * KPI 卡、饼图/折线图/柱状图与明细表。页面通过 `window.DSH_VIBEBOARD` 取数与跟随主题，
 * 契约见 docs/page-spec.md。
 *
 * @module dsh-vibeboard/template
 */

import { ASSETS } from './store.js'

/** 页面脚本：不使用模板字符串，避免与本文件的字符串拼接互相转义。 */
const PAGE_SCRIPT = String.raw`
(function () {
  var rt = window.DSH_VIBEBOARD;
  var app = document.getElementById('app');
  var titleNode = document.getElementById('title');
  var clockNode = document.getElementById('clock');
  var stampNode = document.getElementById('stamp');
  var banner = document.getElementById('banner');
  var charts = [];
  var sampleMode = false;

  var SAMPLE = {
    orders: {
      columns: ['region', 'amount', 'orders', 'day'],
      rows: [
        { region: '华东', amount: 186.4, orders: 1204, day: '2026-11-25' },
        { region: '华南', amount: 142.8, orders: 988, day: '2026-11-25' },
        { region: '华北', amount: 118.2, orders: 801, day: '2026-11-25' },
        { region: '西南', amount: 76.5, orders: 522, day: '2026-11-25' },
        { region: '华中', amount: 69.1, orders: 470, day: '2026-11-25' }
      ]
    },
    trend: {
      columns: ['day', 'amount', 'orders'],
      rows: [
        { day: '11-19', amount: 386.2, orders: 2710 },
        { day: '11-20', amount: 412.7, orders: 2905 },
        { day: '11-21', amount: 398.4, orders: 2801 },
        { day: '11-22', amount: 465.9, orders: 3188 },
        { day: '11-23', amount: 441.3, orders: 3042 },
        { day: '11-24', amount: 512.6, orders: 3467 },
        { day: '11-25', amount: 593.0, orders: 3985 }
      ]
    }
  };

  function isNum(value) {
    if (value === null || value === undefined || value === '') return false;
    if (typeof value === 'number') return isFinite(value);
    return typeof value === 'string' && /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(value.trim());
  }
  function isDate(value) {
    if (value instanceof Date) return true;
    return typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(value);
  }
  function toNum(value) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    return isFinite(n) ? n : null;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function short(value, max) { return value.length > max ? value.slice(0, max - 1) + '…' : value; }

  // CSS 颜色统一换算成 canvas 认识的具体颜色，图表库拿不到可解析的值时会画成黑色。
  var probe = null;
  function colorOf(value, fallback) {
    if (!value) return fallback;
    try {
      if (!probe) probe = document.createElement('canvas').getContext('2d');
      probe.fillStyle = 'rgba(0, 0, 0, 0)';
      probe.fillStyle = value;
      return probe.fillStyle === 'rgba(0, 0, 0, 0)' ? fallback : probe.fillStyle;
    } catch (error) {
      return fallback;
    }
  }
  function tokens() {
    var cs = getComputedStyle(document.documentElement);
    var dark = document.documentElement.getAttribute('data-dsh-theme') === 'dark';
    function read(name, fallback) {
      return colorOf(cs.getPropertyValue('--dsw-alias-' + name).trim(), fallback);
    }
    return {
      dark: dark,
      text: read('label-primary', dark ? '#e6eaf2' : '#171a21'),
      muted: read('label-tertiary', dark ? '#8b94a7' : '#6b7280'),
      line: dark ? 'rgba(255,255,255,.1)' : 'rgba(20,24,33,.1)',
      panel: read('bg-layer-1', dark ? '#141a29' : '#ffffff'),
      // 调色板只用彩色 token：这版宿主的 brand-primary / chart-system 是黑、白、灰，拿来做图表会一片灰。
      palette: [
        read('state-business-primary', dark ? '#5b8cff' : '#3b6cf6'),
        read('state-done-primary', dark ? '#c4b5fd' : '#7c3aed'),
        read('state-warn-primary', dark ? '#fbbf24' : '#d97706'),
        read('state-success-primary', '#16a34a'),
        read('chart-messages', dark ? '#7cd0ff' : '#0ea5a4'),
        read('state-error-primary', dark ? '#f87171' : '#dc2626')
      ]
    };
  }

  function profile(table) {
    var columns = (table && table.columns) || [];
    var rows = (table && table.rows) || [];
    var types = {};
    columns.forEach(function (column) {
      var numeric = 0;
      var date = 0;
      var total = 0;
      for (var i = 0; i < rows.length && i < 200; i++) {
        var value = rows[i][column];
        if (value === null || value === undefined || value === '') continue;
        total++;
        if (typeof value === 'boolean') continue;
        if (isNum(value)) numeric++;
        else if (isDate(value)) date++;
      }
      types[column] = total === 0 ? 'empty' : numeric === total ? 'number' : date === total ? 'date' : 'text';
    });
    return types;
  }
  function firstOf(columns, types, kind, offset) {
    var found = 0;
    for (var i = 0; i < columns.length; i++) {
      if (types[columns[i]] === kind || (kind === 'text' && types[columns[i]] === 'empty')) {
        if (found === (offset || 0)) return columns[i];
        found++;
      }
    }
    return null;
  }
  function format(value) {
    if (value === null || value === undefined || value === '') return '-';
    if (typeof value === 'number') return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (isNum(value)) return toNum(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function disposeCharts() {
    charts.forEach(function (chart) { try { chart.dispose(); } catch (error) {} });
    charts = [];
  }

  // KPI 卡片打上 data-dsh-kpi 标记：运行时给列表卡片「拍」缩略图时靠它取到标签与数值。
  function kpiCard(label, value, note) {
    var card = el('div', 'kpi');
    card.setAttribute('data-dsh-kpi', '');
    // 标签形如「orders · 行数」：缩略图的小片上放不下数据键前缀，所以标记只打在指标名那一段上。
    var labelNode = el('div', 'kpi-label');
    var dot = label.indexOf(' · ');
    if (dot >= 0) labelNode.appendChild(el('span', 'kpi-key', label.slice(0, dot + 3)));
    var metricNode = el('span', 'kpi-metric', dot >= 0 ? label.slice(dot + 3) : label);
    metricNode.setAttribute('data-dsh-kpi-label', '');
    labelNode.appendChild(metricNode);
    var valueNode = el('div', 'kpi-value', value);
    valueNode.setAttribute('data-dsh-kpi-value', '');
    card.appendChild(labelNode);
    card.appendChild(valueNode);
    if (note) card.appendChild(el('div', 'kpi-note', note));
    return card;
  }

  function chartOption(kind, table, types, tk) {
    var columns = table.columns || [];
    var rows = table.rows || [];
    // 折线图按时间看；饼图和柱状图按类别看（文本列优先），与选图时的口径一致。
    var labelCol = kind === 'line'
      ? (firstOf(columns, types, 'date') || firstOf(columns, types, 'text'))
      : (firstOf(columns, types, 'text') || firstOf(columns, types, 'date'));
    var valueCol = firstOf(columns, types, 'number');
    var maxLabel = 14;
    var names = rows.map(function (row, index) {
      return labelCol ? short(String(row[labelCol] == null ? '-' : row[labelCol]), maxLabel) : '#' + (index + 1);
    });
    var values = rows.map(function (row) { return valueCol ? toNum(row[valueCol]) : null; });
    var axis = {
      axisLine: { lineStyle: { color: tk.line } },
      axisTick: { show: false },
      axisLabel: { color: tk.muted },
    };
    var grid = { left: 8, right: 16, top: 36, bottom: 8, containLabel: true };
    if (kind === 'pie') {
      return {
        color: tk.palette,
        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
        legend: { type: 'scroll', orient: 'vertical', right: 8, top: 'middle', textStyle: { color: tk.muted, fontSize: 12 } },
        series: [{
          type: 'pie',
          radius: ['50%', '74%'],
          center: ['38%', '50%'],
          itemStyle: { borderColor: tk.panel, borderWidth: 2 },
          label: { show: false },
          emphasis: { scaleSize: 6 },
          data: rows.slice(0, 12).map(function (row, index) {
            return { name: names[index], value: toNum(row[valueCol]) || 0 };
          })
        }]
      };
    }
    if (kind === 'line') {
      return {
        color: tk.palette,
        tooltip: { trigger: 'axis' },
        grid: grid,
        xAxis: Object.assign({ type: 'category', boundaryGap: false, data: names }, axis),
        yAxis: Object.assign({ type: 'value', splitLine: { lineStyle: { color: tk.line } } }, axis),
        series: [{
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: names.length <= 40,
          data: values,
          lineStyle: { width: 2.5 },
          itemStyle: { color: tk.palette[0] },
          areaStyle: { opacity: 0.12 }
        }]
      };
    }
    return {
      color: tk.palette,
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(127,127,127,.08)' } } },
      grid: grid,
      xAxis: Object.assign({ type: 'category', data: names }, axis, {
        axisLabel: { color: tk.muted, interval: 0, rotate: names.length > 8 ? 28 : 0 }
      }),
      yAxis: Object.assign({ type: 'value', splitLine: { lineStyle: { color: tk.line } } }, axis),
      series: [{
        type: 'bar',
        data: values,
        barMaxWidth: 38,
        itemStyle: { borderRadius: [6, 6, 0, 0] }
      }]
    };
  }

  function panel(title, badge) {
    var node = el('section', 'panel');
    var head = el('div', 'panel-head');
    head.appendChild(el('h2', 'panel-title', title));
    if (badge) head.appendChild(el('span', 'badge', badge));
    node.appendChild(head);
    return node;
  }

  function tableNode(table) {
    var columns = table.columns || [];
    var rows = table.rows || [];
    var wrap = el('div', 'table-wrap');
    var table = document.createElement('table');
    table.className = 'table';
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    var types = profile(table);
    columns.forEach(function (column) {
      var th = document.createElement('th');
      th.textContent = column;
      if (types[column] === 'number') th.className = 'num';
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    var limit = 30;
    rows.slice(0, limit).forEach(function (row) {
      var tr = document.createElement('tr');
      columns.forEach(function (column) {
        var td = document.createElement('td');
        td.textContent = format(row[column]);
        if (types[column] === 'number') td.className = 'num';
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    if (rows.length > limit) {
      wrap.appendChild(el('div', 'table-more', '仅显示前 ' + limit + ' 行，共 ' + rows.length + ' 行'));
    }
    return wrap;
  }

  function renderPanel(key, table, index, tk, pending) {
    var types = profile(table);
    var rows = table.rows || [];
    var node = panel(key, rows.length + ' 行');
    var labelCol = firstOf(table.columns || [], types, 'text') || firstOf(table.columns || [], types, 'date');
    var valueCol = firstOf(table.columns || [], types, 'number');
    var body = el('div', 'panel-body');
    node.appendChild(body);
    if (rows.length === 0) {
      body.appendChild(el('div', 'placeholder', '这条查询没有返回数据'));
      return node;
    }
    if (window.echarts && labelCol && valueCol && rows.length > 1) {
      var kind = 'bar';
      if (index === 0 && rows.length <= 12 && types[labelCol] !== 'date') kind = 'pie';
      else if (types[labelCol] === 'date' || index === 1) kind = 'line';
      var stage = el('div', 'chart');
      body.appendChild(stage);
      // 图表等面板挂进文档后再建（见 mountCharts）：脱离文档的容器量不到宽高，图表库会按 0×0 初始化，画出来是一片空白。
      pending.push({ stage: stage, kind: kind, table: table, types: types, tk: tk });
    }
    body.appendChild(tableNode(table));
    return node;
  }

  function mountCharts(pending) {
    pending.forEach(function (item) {
      try {
        var chart = window.echarts.init(item.stage, null, { renderer: 'canvas' });
        chart.setOption(chartOption(item.kind, { columns: item.table.columns, rows: item.table.rows }, item.types, item.tk));
        charts.push(chart);
      } catch (error) {
        // 单个图表建不起来不拖累其余内容：撤掉占位，表格照常显示。
        console.error(error);
        if (item.stage.parentNode) item.stage.parentNode.removeChild(item.stage);
      }
    });
  }

  function render(data, state) {
    disposeCharts();
    app.textContent = '';
    var tk = tokens();
    var keys = Object.keys(data || {});
    var failed = !!(state && state.errors && state.errors.length);
    // 一份查询都没绑定时展示内置示例；查询失败导致的空数据不算，那时要让人看到的是报错。
    sampleMode = keys.length === 0 && !failed;

    if (failed) {
      banner.textContent = '';
      state.errors.forEach(function (item) {
        var line = el('div', 'banner-line');
        line.appendChild(el('strong', null, item.key ? item.key + '：' : '取数失败：'));
        line.appendChild(document.createTextNode(item.error));
        banner.appendChild(line);
      });
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }

    if (sampleMode) {
      data = SAMPLE;
      keys = Object.keys(SAMPLE);
      var hint = el('div', 'sample-hint');
      hint.appendChild(el('span', 'badge sample', '示例数据'));
      hint.appendChild(document.createTextNode('还没有绑定取数脚本，正在展示内置示例。'));
      app.appendChild(hint);
    }

    var kpis = el('div', 'kpis');
    keys.forEach(function (key) {
      var table = data[key];
      var types = profile(table);
      var rows = table.rows || [];
      var valueCol = firstOf(table.columns || [], types, 'number');
      var textCol = firstOf(table.columns || [], types, 'text') || firstOf(table.columns || [], types, 'date');
      var sum = 0;
      var seen = {};
      rows.forEach(function (row) {
        if (valueCol) { var n = toNum(row[valueCol]); if (n !== null) sum += n; }
        if (textCol && row[textCol] != null) seen[String(row[textCol])] = true;
      });
      kpis.appendChild(kpiCard(key + ' · 行数', format(rows.length), table.truncated ? '结果已截断' : ''));
      if (valueCol) kpis.appendChild(kpiCard(key + ' · ' + valueCol + ' 合计', format(Math.round(sum * 100) / 100), rows.length ? '' : ''));
      if (textCol) kpis.appendChild(kpiCard(key + ' · ' + textCol + ' 去重', format(Object.keys(seen).length), ''));
    });
    if (keys.length) {
      app.appendChild(kpis);
      var pending = [];
      var grid = el('div', 'grid');
      keys.forEach(function (key, index) {
        grid.appendChild(renderPanel(key, data[key], index, tk, pending));
      });
      app.appendChild(grid);
      mountCharts(pending);
    } else {
      app.appendChild(el('div', 'placeholder', '没有可展示的数据'));
    }

    var ranAt = state && state.ranAt ? new Date(state.ranAt) : null;
    stampNode.textContent = sampleMode
      ? '静态页面'
      : (ranAt ? '更新于 ' + clock(ranAt) : '') + (state && state.elapsedMs != null ? ' · ' + state.elapsedMs + ' ms' : '');
  }

  function resize() {
    charts.forEach(function (chart) { try { chart.resize(); } catch (error) {} });
  }

  function start() {
    var meta = rt ? rt.meta : null;
    if (meta && meta.dataset && meta.dataset.name) {
      document.getElementById('subtitle').textContent = '取数脚本：' + meta.dataset.name;
    }
    window.addEventListener('resize', resize);
    // 宿主把面板藏起来时尺寸是 0：重新显示后让图表跟着容器重新量尺寸。
    if (window.ResizeObserver) new window.ResizeObserver(resize).observe(app);
    if (rt) {
      rt.onData(function (data, state) { render(data, state); });
      rt.onTheme(function () {
        render(rt.data, { errors: rt.errors, ranAt: rt.ranAt, elapsedMs: rt.elapsedMs });
      });
    } else {
      render(SAMPLE, null);
    }
  }

  setInterval(function () { clockNode.textContent = clock(new Date()); }, 1000);
  clockNode.textContent = clock(new Date());

  // 宿主内的本地图表库拿不到时（例如直接双击打开文件），退回公共 CDN。
  if (window.echarts) start();
  else {
    var loader = document.createElement('script');
    loader.src = 'https://cdn.jsdelivr.net/npm/echarts@6/dist/echarts.min.js';
    loader.onload = start;
    loader.onerror = start;
    document.head.appendChild(loader);
  }
})();
`

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 生成一张可直接发布的示例看板页面。
 * 不传数据也能看（内置示例数据），绑定取数脚本后自动切换为真实数据。
 */
export function buildTemplateHtml({ title = '数据看板', echarts = ASSETS.echarts } = {}) {
  const safeTitle = escapeHtml(title)
  return `<!doctype html>
<html lang="zh-CN" data-dsh-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>
:root {
  --vibeboard-bg: var(--dsw-alias-bg-base, #f5f6fa);
  --vibeboard-panel: var(--dsw-alias-bg-layer-1, #ffffff);
  --vibeboard-panel-2: var(--dsw-alias-bg-layer-2, #f1f3f8);
  --vibeboard-text: var(--dsw-alias-label-primary, #171a21);
  --vibeboard-muted: var(--dsw-alias-label-tertiary, #6b7280);
  --vibeboard-line: var(--dsw-alias-border-l2, rgba(20, 24, 33, .1));
  --vibeboard-brand: var(--dsw-alias-brand-primary, #3b6cf6);
  --vibeboard-bad: var(--dsw-alias-state-error-primary, #dc2626);
}
html[data-dsh-theme="dark"] {
  --vibeboard-bg: var(--dsw-alias-bg-base, #0d111c);
  --vibeboard-panel: var(--dsw-alias-bg-layer-1, #141a29);
  --vibeboard-panel-2: var(--dsw-alias-bg-layer-2, #1a2133);
  --vibeboard-text: var(--dsw-alias-label-primary, #e6eaf2);
  --vibeboard-muted: var(--dsw-alias-label-tertiary, #8b94a7);
  --vibeboard-line: var(--dsw-alias-border-l2, rgba(255, 255, 255, .1));
  --vibeboard-brand: var(--dsw-alias-brand-primary, #5b8cff);
}
* { box-sizing: border-box; }
html, body { height: 100%; }
body {
  margin: 0;
  color: var(--vibeboard-text);
  background:
    radial-gradient(1100px 520px at 8% -12%, color-mix(in srgb, var(--vibeboard-brand) 16%, transparent), transparent 70%),
    var(--vibeboard-bg);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.bar {
  position: sticky; top: 0; z-index: 5;
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 14px 24px;
  background: color-mix(in srgb, var(--vibeboard-bg) 82%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--vibeboard-line);
}
.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--vibeboard-brand); box-shadow: 0 0 0 4px color-mix(in srgb, var(--vibeboard-brand) 22%, transparent); flex: none; }
h1 { margin: 0; font-size: 18px; font-weight: 650; letter-spacing: .2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sub { color: var(--vibeboard-muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.status { display: flex; align-items: center; gap: 12px; color: var(--vibeboard-muted); font-size: 12px; white-space: nowrap; }
.clock { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--vibeboard-text); font-size: 14px; }
main { padding: 20px 24px 28px; max-width: 1800px; margin: 0 auto; }
#banner { margin-bottom: 16px; padding: 10px 14px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--vibeboard-bad) 45%, transparent); background: color-mix(in srgb, var(--vibeboard-bad) 10%, transparent); font-size: 12.5px; }
.banner-line { display: flex; gap: 6px; flex-wrap: wrap; }
.sample-hint { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; color: var(--vibeboard-muted); font-size: 12.5px; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 16px; }
.kpi { padding: 14px 16px 13px; border-radius: 14px; border: 1px solid var(--vibeboard-line); background: var(--vibeboard-panel); min-width: 0; }
.kpi-label { color: var(--vibeboard-muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi-value { font-size: 28px; font-weight: 700; letter-spacing: -.3px; font-variant-numeric: tabular-nums; line-height: 1.25; margin-top: 2px; }
.kpi-note { color: var(--vibeboard-muted); font-size: 12px; min-height: 18px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 14px; }
.panel { min-width: 0; padding: 14px 16px 16px; border-radius: 14px; border: 1px solid var(--vibeboard-line); background: var(--vibeboard-panel); }
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.panel-title { margin: 0; font-size: 14px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.badge { flex: none; padding: 1px 8px; border-radius: 999px; font-size: 11.5px; color: var(--vibeboard-muted); border: 1px solid var(--vibeboard-line); background: var(--vibeboard-panel-2); }
.badge.sample { color: var(--vibeboard-brand); border-color: color-mix(in srgb, var(--vibeboard-brand) 40%, transparent); }
.chart { height: 260px; margin: 0 -4px 8px; }
.placeholder { padding: 34px 0; text-align: center; color: var(--vibeboard-muted); }
.table-wrap { overflow: auto; max-height: 340px; border: 1px solid var(--vibeboard-line); border-radius: 10px; }
.table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12.5px; }
.table th { position: sticky; top: 0; z-index: 1; background: var(--vibeboard-panel-2); color: var(--vibeboard-muted); font-weight: 600; text-align: left; padding: 8px 12px; white-space: nowrap; }
.table td { padding: 7px 12px; border-top: 1px solid var(--vibeboard-line); white-space: nowrap; font-variant-numeric: tabular-nums; }
.table tr:nth-child(even) td { background: var(--vibeboard-panel-2); }
.table .num { text-align: right; }
.table-more { padding: 7px 12px; color: var(--vibeboard-muted); font-size: 12px; }
@media (max-width: 640px) { .bar { padding: 12px 16px; } main { padding: 16px; } .grid { grid-template-columns: 1fr; } .sub { display: none; } }
</style>
</head>
<body>
<header class="bar">
  <div class="brand"><span class="dot"></span><h1 id="title">${safeTitle}</h1><span class="sub" id="subtitle"></span></div>
  <div class="status"><span class="clock" id="clock"></span><span id="stamp"></span></div>
</header>
<div id="banner" hidden></div>
<main id="app"></main>
<script src="${escapeHtml(echarts)}"></script>
<script>${PAGE_SCRIPT}</script>
</body>
</html>
`
}
