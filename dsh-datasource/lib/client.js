window.__ModuleLoader__.load({
  id: "dsh-datasource",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    var React = require("react");
    var ReactDOM = null;
    try { ReactDOM = require("react-dom"); } catch (error) { ReactDOM = null; }
    var h = React.createElement;
    var NS = "dsh-datasource";
    var API = "/dsh-datasource/api";

    // ── copy ────────────────────────────────────────────────────────────
    var zh = {
      title: "数据源",
      subtitle: "连接、浏览和查询数据库，也可以直接在对话里让助手操作数据",
      connections: "连接",
      newConnection: "新建连接",
      refresh: "刷新",
      emptyTitle: "还没有数据源",
      emptyDesc: "连接 SQLite 文件或 PostgreSQL / MySQL 服务。也可以先用内置示例数据库体验。",
      useDemo: "使用示例数据库",
      demo: "示例",
      readOnly: "只读",
      tables: "表",
      schema: "结构",
      data: "数据",
      sql: "SQL",
      history: "查询历史",
      historyEmpty: "还没有查询记录。在 SQL 页运行查询后会出现在这里。",
      historySuccess: "成功",
      historyFailed: "失败",
      historyRows: "{n} 行",
      historyChanges: "影响 {n} 行",
      historyAgent: "助手",
      historyConsole: "控制台",
      historyOpen: "进入对话",
      historyOpenFailed: "无法打开对话",
      historyOpenFailedDetail: "打开对话失败：{error}",
      historyTurnNoPrompt: "未命名输入",
      run: "运行",
      running: "运行中…",
      searchTable: "搜索表…",
      noTables: "这个数据库里没有表",
      rows: "行",
      page: "第 {page} 页",
      prev: "上一页",
      next: "下一页",
      pageSize: "每页",
      loading: "加载中…",
      noRows: "没有数据",
      nullValue: "NULL",
      test: "测试连接",
      testing: "测试中…",
      save: "保存",
      saving: "保存中…",
      cancel: "取消",
      edit: "编辑",
      remove: "删除",
      removeTitle: "删除连接",
      removeDesc: "删除后不影响数据库本身，只移除这里的连接配置。",
      confirmRemove: "确认删除",
      name: "名称",
      kind: "类型",
      file: "SQLite 文件路径",
      fileHint: "支持 ~ 开头的路径；文件不存在时会新建。",
      host: "主机",
      port: "端口",
      database: "数据库",
      user: "用户名",
      password: "密码",
      passwordKeep: "已保存，留空表示不修改",
      ssl: "使用 SSL",
      advanced: "高级选项",
      readonlyConnection: "只读连接（禁止写操作）",
      testOk: "连接成功：{target}",
      testFail: "连接失败：{error}",
      saveFailed: "保存失败：{error}",
      loadFailed: "加载失败：{error}",
      queryFailed: "执行失败：{error}",
      sqlHint: "只读 SQL 会自动走 db_query（多条只读语句用分号分隔，按顺序执行）；INSERT / UPDATE / DELETE 等写操作会走 db_execute，并由你这次点击确认。",
      sqlPlaceholder: "SELECT * FROM users LIMIT 20;",
      result: "结果",
      stmt: "语句 {n}",
      affected: "影响 {n} 行",
      truncated: "结果已截断",
      columns: "字段",
      noConnection: "请选择一个连接",
      selectTable: "从左侧选择一张表",
      selectTableHint: "可以查看数据、结构和执行 SQL。",
      driverMissing: "未安装 {driver} 驱动，使用该类型连接前需要安装依赖。",
      demoNote: "示例数据库位于 {path}",
      sqlHistory: "最近查询",
      clear: "清空",
      copy: "复制",
      copied: "已复制",
      close: "关闭",
      table: "表",
      view: "视图",
      pk: "主键",
      notNull: "非空",
      defaultLabel: "默认值",
      dialect: "SQL 方言",
      notEditableDemo: "示例连接可以直接浏览和修改数据；删除后也可以从空状态重新创建。",
      kindSqlite: "SQLite",
      kindPostgres: "PostgreSQL",
      kindMysql: "MySQL",
      tabsAria: "数据库视图切换",
      closeDialog: "关闭对话框",
      rowIndex: "#",
      totalRows: "共 {n} 行",
      totalRowsAtLeast: "至少 {n} 行",
      serverError: "服务器返回错误",
      needConnectionName: "请填写连接名称",
      needDatabase: "请填写数据库名",
      needFile: "请填写 SQLite 文件路径",
      unsupportedAction: "这个操作在当前 DSH 版本不可用。",
      openPanel: "管理数据源",
      selectDatabase: "选择数据库",
      noConnections: "还没有数据源",
      tableCount: "{n} 张表",
      statusFailed: "连接失败",
      selected: "已选",
      databases: "数据库",
      databaseCount: "{n} 个数据库",
      schemaHint: "点击「结构」查看字段",
      commandLabel: "数据源",
      commandDesc: "打开数据源面板",
      dataSource: "数据源",
      countShort: "{n} 个",
      tagReadonly: "只读",
      tagReadWrite: "读写",
      notes: "手册",
      notesFull: "查数手册",
      notesHint: "人工维护的查数口径与陷阱（租户过滤、单号规则、跨表关联、统计口径…），随连接保存，助手写 SQL 前会先读这里。",
      notesPlaceholder: "例如：\n- 统计 GMV 一律用 orders.status <> 'cancelled'，退款单另算\n- tenant_id 必须带，否则全表扫描\n- biz_no 是业务单号，id 才是主键",
      notesSaved: "已保存",
      exportCsv: "导出 CSV",
      maxRows: "单次最大行数",
      maxRowsPlaceholder: "默认 200",
      maxRowsHint: "AI 单次查询与表格浏览最多返回的行数；留空使用全局默认 200。",
      needMaxRows: "最大行数必须是正整数"
    };
    var en = {
      title: "DataSource",
      subtitle: "Connect, browse and query databases — or ask the assistant to work with the data in chat",
      connections: "Connections",
      newConnection: "New connection",
      refresh: "Refresh",
      emptyTitle: "No database connections yet",
      emptyDesc: "Connect a SQLite file or a PostgreSQL / MySQL server. You can start with the built-in demo database.",
      useDemo: "Use demo database",
      demo: "Demo",
      readOnly: "Read-only",
      tables: "Tables",
      schema: "Schema",
      data: "Data",
      sql: "SQL",
      history: "Query history",
      historyEmpty: "No queries yet. Run one from the SQL tab and it will show up here.",
      historySuccess: "OK",
      historyFailed: "Failed",
      historyRows: "{n} rows",
      historyChanges: "{n} rows affected",
      historyAgent: "Assistant",
      historyConsole: "Console",
      historyOpen: "Open conversation",
      historyOpenFailed: "Could not open the conversation",
      historyOpenFailedDetail: "Could not open the conversation: {error}",
      historyTurnNoPrompt: "Untitled input",
      run: "Run",
      running: "Running…",
      searchTable: "Search tables…",
      noTables: "No tables in this database",
      rows: "rows",
      page: "Page {page}",
      prev: "Previous",
      next: "Next",
      pageSize: "Per page",
      loading: "Loading…",
      noRows: "No rows",
      nullValue: "NULL",
      test: "Test connection",
      testing: "Testing…",
      save: "Save",
      saving: "Saving…",
      cancel: "Cancel",
      edit: "Edit",
      remove: "Delete",
      removeTitle: "Delete connection",
      removeDesc: "The database itself is untouched; only this connection entry is removed.",
      confirmRemove: "Delete",
      name: "Name",
      kind: "Kind",
      file: "SQLite file path",
      fileHint: "~ paths are supported; a missing file is created.",
      host: "Host",
      port: "Port",
      database: "Database",
      user: "User",
      password: "Password",
      passwordKeep: "Saved — leave blank to keep",
      ssl: "Use SSL",
      advanced: "Advanced",
      readonlyConnection: "Read-only connection (writes disabled)",
      testOk: "Connected: {target}",
      testFail: "Connection failed: {error}",
      saveFailed: "Could not save: {error}",
      loadFailed: "Could not load: {error}",
      queryFailed: "Query failed: {error}",
      sqlHint: "Read-only SQL goes through db_query (several read-only statements separated by semicolons run in order); INSERT / UPDATE / DELETE etc. go through db_execute and are confirmed by this click.",
      sqlPlaceholder: "SELECT * FROM users LIMIT 20;",
      result: "Result",
      stmt: "Statement {n}",
      affected: "{n} rows affected",
      truncated: "Result truncated",
      columns: "Columns",
      noConnection: "Choose a connection",
      selectTable: "Choose a table on the left",
      selectTableHint: "Browse data, inspect the schema, or run SQL.",
      driverMissing: "The {driver} driver is not installed; install it before using this connection kind.",
      demoNote: "Demo database: {path}",
      sqlHistory: "Recent queries",
      clear: "Clear",
      copy: "Copy",
      copied: "Copied",
      close: "Close",
      table: "Table",
      view: "View",
      pk: "PK",
      notNull: "NOT NULL",
      defaultLabel: "default",
      dialect: "SQL dialect",
      notEditableDemo: "The demo connection can be browsed and modified. If deleted, recreate it from the empty state.",
      kindSqlite: "SQLite",
      kindPostgres: "PostgreSQL",
      kindMysql: "MySQL",
      tabsAria: "Database views",
      closeDialog: "Close dialog",
      rowIndex: "#",
      totalRows: "{n} rows",
      totalRowsAtLeast: "{n}+ rows",
      serverError: "Server error",
      needConnectionName: "Enter a connection name",
      needDatabase: "Enter a database name",
      needFile: "Enter a SQLite file path",
      unsupportedAction: "This action is not available in the current DSH version.",
      openPanel: "Manage data sources",
      selectDatabase: "Select databases",
      noConnections: "No database connections yet",
      tableCount: "{n} tables",
      statusFailed: "Connection failed",
      selected: "Selected",
      databases: "Databases",
      databaseCount: "{n} databases",
      schemaHint: "Use Schema to inspect columns",
      commandLabel: "Database",
      commandDesc: "Open the database panel",
      dataSource: "Data sources",
      countShort: "{n}",
      tagReadonly: "RO",
      tagReadWrite: "RW",
      notes: "Handbook",
      notesFull: "Query handbook",
      notesHint: "Human-maintained query rules and pitfalls (tenant filters, ID formats, joins, statistics conventions…) stored with the connection; the assistant reads it before writing SQL.",
      notesPlaceholder: "Examples:\n- GMV always excludes orders.status = 'cancelled'\n- tenant_id is mandatory, otherwise the query scans the full table\n- biz_no is the business ID; id is the primary key",
      notesSaved: "Saved",
      exportCsv: "Export CSV",
      maxRows: "Max rows per query",
      maxRowsPlaceholder: "default 200",
      maxRowsHint: "Maximum rows the assistant or the table browser fetches at once; leave blank for the global default (200).",
      needMaxRows: "Max rows must be a positive integer"
    };

    function interpolate(text, params) {
      return String(text).replace(/\{(\w+)\}/g, function (_, key) {
        return params && params[key] !== undefined ? String(params[key]) : "{" + key + "}";
      });
    }

    // ── API ─────────────────────────────────────────────────────────────
    async function api(body) {
      var response;
      try {
        response = await fetch(API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
      } catch (error) {
        throw new Error(error && error.message ? error.message : "network error");
      }
      var payload = null;
      try { payload = await response.json(); } catch (error) { payload = null; }
      if (!response.ok) throw new Error((payload && payload.error) || response.statusText || "HTTP " + response.status);
      if (!payload) throw new Error("empty response");
      if (payload.ok === false) throw new Error(payload.error || "request failed");
      return payload;
    }

    function fmtNumber(n) {
      var value = Number(n);
      return Number.isFinite(value) ? value.toLocaleString() : String(n);
    }

    function cellText(value) {
      if (value === null || value === undefined) return null;
      if (typeof value === "object") return JSON.stringify(value);
      return String(value);
    }

    /** Captured in apply(); lets any seat reach the global DB panel. */
    var APP_CTX = null;
    function openGlobalPanel() {
      var layout = APP_CTX && APP_CTX.get("layout");
      if (!layout || typeof layout.selectPanel !== "function") return false;
      try { layout.selectPanel("dba"); return true; } catch (error) { return false; }
    }

    // ── per-session database state ──────────────────────────────────────
    //
    // The composer picker is the one seat
    // over this host-owned answer. The database icon on each picker row
    // doubles as that connection's light (green / red), so the selection and
    // the polled status share this small store; the host remains the
    // authority and every mutation round-trips through /dsh-datasource/api.
    var SESSION_CACHE = new Map();
    var sessionListeners = new Map();

    function emptySessionEntry() {
      return { state: null, error: null, loading: false, status: null, statusLoading: false, statusKey: "", statusAgain: false };
    }

    function sessionEntry(sessionId) {
      var entry = SESSION_CACHE.get(sessionId);
      if (!entry) {
        entry = emptySessionEntry();
        SESSION_CACHE.set(sessionId, entry);
      }
      return entry;
    }

    function notifySession(sessionId) {
      var entry = sessionEntry(sessionId);
      var listeners = sessionListeners.get(sessionId);
      if (!listeners) return;
      listeners.forEach(function (listener) {
        try { listener(entry); } catch (error) { /* a seat must not break the others */ }
      });
    }

    function subscribeSession(sessionId, listener) {
      var listeners = sessionListeners.get(sessionId);
      if (!listeners) {
        listeners = new Set();
        sessionListeners.set(sessionId, listeners);
      }
      listeners.add(listener);
      return function () {
        listeners.delete(listener);
        if (listeners.size === 0) sessionListeners.delete(sessionId);
      };
    }

    async function loadSessionState(sessionId, force) {
      if (!sessionId) return null;
      var entry = sessionEntry(sessionId);
      if (entry.loading && !force) return entry.state;
      entry.loading = true;
      notifySession(sessionId);
      try {
        var data = await api({ action: "session-state", sessionId: sessionId });
        entry.state = data;
        entry.error = null;
      } catch (error) {
        // An older host (one that predates per-conversation selection) does
        // not know session-state/session-set. Fall back to the global
        // overview so the picker keeps working; the
        // selection is then page-local until the host is restarted.
        try {
          var overview = await api({ action: "overview" });
          var all = overview.connections || [];
          entry.state = Object.assign({}, overview, {
            sessionId: sessionId,
            legacy: true,
            selectedIds: all.map(function (row) { return row.id; }),
            selected: all,
          });
          entry.error = null;
        } catch (fallbackError) {
          entry.error = error.message;
        }
      } finally {
        entry.loading = false;
        notifySession(sessionId);
      }
      return entry.state;
    }

    async function setSessionSelection(sessionId, ids) {
      var entry = sessionEntry(sessionId);
      var previous = entry.state;
      if (previous) {
        var selected = ids
          .map(function (id) {
            return (previous.connections || []).find(function (row) { return row.id === id; });
          })
          .filter(Boolean);
        entry.state = Object.assign({}, previous, { selectedIds: ids, selected: selected });
        // 上一次的连接状态留着：还在选中的行沿用自己的颜色，等新一轮复查（选中
        // 集合一变就会发起）回来再更新；没选中的行渲染时不取状态。
        notifySession(sessionId);
      }
      if (previous && previous.legacy) {
        // Host has no session store yet: keep the page-local selection and
        // skip the round-trip that would fail with "unknown action".
        return entry.state;
      }
      try {
        var data = await api({ action: "session-set", sessionId: sessionId, ids: ids });
        entry.state = data;
        entry.error = null;
        notifySession(sessionId);
        return data;
      } catch (error) {
        entry.state = previous;
        entry.error = error.message;
        notifySession(sessionId);
        throw error;
      }
    }

    function selectionKeyOf(state) {
      return ((state && state.selected) || []).map(function (row) { return row.id; }).join(",");
    }

    async function loadSessionStatus(sessionId) {
      if (!sessionId) return null;
      var entry = sessionEntry(sessionId);
      var key = selectionKeyOf(entry.state);
      if (entry.statusLoading) {
        // 在途的那一轮是按它发起时的选中集合去查的：期间选中集合变过，就等它
        // 结束后按新的选中集合补查一次——否则新选上的库要等到下一次 30 秒
        // 轮询才有颜色。
        if (key !== entry.statusKey) entry.statusAgain = true;
        return entry.status;
      }
      entry.statusKey = key;
      entry.statusLoading = true;
      notifySession(sessionId);
      try {
        if (entry.state && entry.state.legacy) {
          // Legacy host: derive a light status from the tables action, which
          // every version of the plugin route understands.
          var rows = await Promise.all((entry.state ? entry.state.selected || [] : []).map(async function (connection) {
            var started = Date.now();
            try {
              var data = await api({ action: "tables", id: connection.id });
              return Object.assign({}, connection, {
                ok: true,
                latencyMs: Date.now() - started,
                tableCount: (data.tables || []).length,
              });
            } catch (error) {
              return Object.assign({}, connection, { ok: false, latencyMs: Date.now() - started, error: error.message });
            }
          }));
          entry.status = { sessionId: sessionId, checkedAt: Date.now(), connections: rows };
        } else {
          var data = await api({ action: "session-status", sessionId: sessionId });
          entry.status = data;
        }
      } catch (error) {
        entry.status = { connections: [], error: error.message };
      } finally {
        entry.statusLoading = false;
        notifySession(sessionId);
        if (entry.statusAgain) {
          entry.statusAgain = false;
          loadSessionStatus(sessionId);
        }
      }
      return entry.status;
    }

    function useSessionDb(sessionId) {
      var [entry, setEntry] = React.useState(function () {
        return Object.assign({}, sessionEntry(sessionId));
      });
      React.useEffect(function () {
        var alive = true;
        setEntry(Object.assign({}, sessionEntry(sessionId)));
        var unsubscribe = subscribeSession(sessionId, function (next) {
          if (alive) setEntry(Object.assign({}, next));
        });
        loadSessionState(sessionId);
        return function () {
          alive = false;
          unsubscribe();
        };
      }, [sessionId]);
      return entry;
    }

    function connectionSubtitle(connection) {
      if (!connection) return "";
      return connection.kind === "sqlite"
        ? (connection.file || "")
        : (connection.host + ":" + connection.port + "/" + (connection.database || ""));
    }

    function isReadOnlySql(sql) {
      return /^\s*\(?\s*(select|with|show|describe|desc|explain|pragma|values|table)\b/i.test(sql || "");
    }

    // ── icons ───────────────────────────────────────────────────────────
    function Svg(props) {
      return h("svg", {
        width: props.size || 16,
        height: props.size || 16,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: props.strokeWidth || 1.7,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        focusable: "false",
        style: props.style
      }, props.children);
    }
    function DatabaseIcon(props) {
      return h(Svg, props,
        h("ellipse", { cx: 12, cy: 5.5, rx: 7.5, ry: 3 }),
        h("path", { d: "M4.5 5.5v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6" }),
        h("path", { d: "M4.5 11.5v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6" })
      );
    }
    function TableIcon(props) {
      return h(Svg, props,
        h("rect", { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5 }),
        h("path", { d: "M3.5 9.5h17M9.5 9.5v10M15 9.5v10" })
      );
    }
    function PlusIcon(props) { return h(Svg, props, h("path", { d: "M12 5v14M5 12h14" })); }
    function RefreshIcon(props) { return h(Svg, props, h("path", { d: "M20 11a8 8 0 1 0-2.3 5.7" }), h("path", { d: "M20 4v7h-7" })); }
    function TrashIcon(props) { return h(Svg, props, h("path", { d: "M4 7h16M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13" }), h("path", { d: "M10 11v5M14 11v5" })); }
    function EditIcon(props) { return h(Svg, props, h("path", { d: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" }), h("path", { d: "M14.5 6.5l3 3" })); }
    function PlayIcon(props) { return h(Svg, props, h("path", { d: "M7 4.8v14.4L19.5 12 7 4.8Z" })); }
    function ChevronLeftIcon(props) { return h(Svg, props, h("path", { d: "M14.5 5.5 8 12l6.5 6.5" })); }
    function ChevronRightIcon(props) { return h(Svg, props, h("path", { d: "M9.5 5.5 16 12l-6.5 6.5" })); }
    function CloseIcon(props) { return h(Svg, props, h("path", { d: "M6 6l12 12M18 6 6 18" })); }
    function CheckIcon(props) { return h(Svg, props, h("path", { d: "M5 12.5 10 17.5 19 7" })); }
    function SearchIcon(props) { return h(Svg, props, h("circle", { cx: 11, cy: 11, r: 6.5 }), h("path", { d: "m16 16 4 4" })); }
    function HistoryIcon(props) { return h(Svg, props, h("circle", { cx: 12, cy: 12, r: 8 }), h("path", { d: "M12 7.5V12l3 2" })); }
    function SparkIcon(props) { return h(Svg, props, h("path", { d: "M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z" })); }
    function ChevronDownIcon(props) { return h(Svg, props, h("path", { d: "m6 9.5 6 6 6-6" })); }
    function CopyIcon(props) { return h(Svg, props, h("rect", { x: 8.5, y: 8.5, width: 11, height: 11, rx: 2 }), h("path", { d: "M15.5 5.5h-9a2 2 0 0 0-2 2v9" })); }
    function PlugIcon(props) { return h(Svg, props, h("path", { d: "M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0V8ZM12 17v4" })); }
    function BookIcon(props) { return h(Svg, props, h("path", { d: "M5 4.5A1.5 1.5 0 0 1 6.5 3H19v16H6.5A1.5 1.5 0 0 0 5 20.5V4.5Z" }), h("path", { d: "M9 7.5h6M9 11h4" })); }
    function DownloadIcon(props) { return h(Svg, props, h("path", { d: "M12 4v11M7 10.5l5 5 5-5M5 19.5h14" })); }
    /* 滑杆调节图标（对齐「管理数据源」入口的设置语义）。 */
    function TuneIcon(props) {
      return h(Svg, props,
        h("path", { d: "M4 8h4.6M13.4 8H20" }), h("circle", { cx: 11, cy: 8, r: 2 }),
        h("path", { d: "M4 16h8.6M19.4 16H20" }), h("circle", { cx: 17, cy: 16, r: 2 })
      );
    }

    var KIND_ICON = { sqlite: DatabaseIcon, postgres: DatabaseIcon, mysql: DatabaseIcon };
    var KIND_LABEL = { sqlite: "SQLite", postgres: "PostgreSQL", mysql: "MySQL" };

    // ── styles ──────────────────────────────────────────────────────────
    var css = `
.dshdb-page{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);box-sizing:border-box;padding-top:var(--dsh-frame-top-clearance,0px);overflow:hidden}
.dshdb-page *{box-sizing:border-box}
.dshdb-header{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;padding:22px 28px 16px;flex:0 0 auto;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dshdb-sideheadtools{display:inline-flex;align-items:center;gap:2px}
.dshdb-titlewrap{display:flex;align-items:center;gap:13px;min-width:0}
.dshdb-titlemark{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);flex:0 0 auto}
.dshdb-title{font-size:20px;font-weight:600;line-height:1.25;letter-spacing:.01em;margin:0}
.dshdb-subtitle{font-size:12.5px;color:var(--dsw-alias-label-tertiary);margin:4px 0 0;line-height:1.4}
.dshdb-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.dshdb-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;padding:9px 12px;border-radius:9px;display:inline-flex;align-items:center;gap:7px;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}
.dshdb-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshdb-btn:disabled{opacity:.5;cursor:default}
.dshdb-btn.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.dshdb-btn.primary:hover{filter:brightness(1.06)}
.dshdb-btn.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--dsw-alias-border-l2))}
.dshdb-btn.ghost{border-color:transparent;padding:8px}
.dshdb-btn.small{font-size:12px;padding:6px 9px;border-radius:7px}
.dshdb-iconbtn{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);width:28px;height:28px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.dshdb-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshdb-body{flex:1 1 auto;min-height:0;display:flex;border-top:1px solid var(--dsw-alias-border-l2)}
.dshdb-sidebar{width:260px;flex:0 0 auto;border-right:1px solid var(--dsw-alias-border-l2);display:flex;flex-direction:column;min-height:0;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-base))}
.dshdb-sidehead{display:flex;align-items:center;justify-content:space-between;padding:14px 14px 8px;color:var(--dsw-alias-label-secondary);font-size:11.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.dshdb-connlist{flex:0 1 auto;max-height:44%;min-height:96px;overflow-y:auto;padding:0 8px 10px}
.dshdb-connrow{position:relative;display:flex;align-items:center;gap:9px;padding:9px 9px;border-radius:9px;cursor:pointer;border:1px solid transparent;transition:background .12s ease,border-color .12s ease}
.dshdb-connactions{display:inline-flex;align-items:center;gap:2px;flex:0 0 auto;opacity:0;transition:opacity .12s ease}
.dshdb-connrow:hover .dshdb-connactions,.dshdb-connrow:focus-within .dshdb-connactions{opacity:1}
.dshdb-connrow:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshdb-connrow.active{background:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-border-l2);box-shadow:var(--dsw-elevation-prominent)}
.dshdb-connicon{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);flex:0 0 auto}
.dshdb-connmeta{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:2px}
.dshdb-connname{font-size:13px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-conntarget{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:var(--dsw-font-family-mono,var(--dsw-font-family))}
.dshdb-connrow .dshdb-iconbtn{opacity:0}
.dshdb-connrow:hover .dshdb-iconbtn,.dshdb-connrow.active .dshdb-iconbtn{opacity:1}
.dshdb-badge{font-size:10px;font-weight:600;letter-spacing:.02em;padding:2px 5px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);border:1px solid var(--dsw-alias-border-l2);white-space:nowrap}
.dshdb-badge.demo{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.dshdb-sidefoot{padding:10px 12px 12px;border-top:1px solid var(--dsw-alias-border-l2);font-size:11px;color:var(--dsw-alias-label-tertiary);line-height:1.5}
.dshdb-sidefoot code{font-size:10.5px;word-break:break-all;color:var(--dsw-alias-label-secondary)}
.dshdb-main{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.dshdb-empty{flex:1;display:flex;align-items:center;justify-content:center;padding:32px}
.dshdb-emptycard{max-width:470px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}
.dshdb-emptyart{width:84px;height:84px;border-radius:24px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);margin-bottom:2px}
.dshdb-emptytitle{font-size:17px;font-weight:600;margin:0}
.dshdb-emptydesc{font-size:13px;line-height:1.65;color:var(--dsw-alias-label-tertiary);margin:0}
.dshdb-emptyactions{display:flex;gap:9px;margin-top:4px;flex-wrap:wrap;justify-content:center}
.dshdb-mainhead{flex:0 0 auto;padding:15px 24px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dshdb-mainheadtop{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}
.dshdb-activeconn{display:flex;align-items:center;gap:9px;min-width:0;flex:1 1 320px}
.dshdb-activeconnname{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-activeconntarget{font-size:11.5px;color:var(--dsw-alias-label-tertiary);font-family:var(--dsw-font-family-mono,var(--dsw-font-family));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.dshdb-tabs{display:flex;gap:2px;margin-top:14px}
.dshdb-tab{appearance:none;border:0;background:transparent;font:inherit;font-size:13px;color:var(--dsw-alias-label-tertiary);padding:9px 12px 10px;border-bottom:2px solid transparent;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.dshdb-tab:hover{color:var(--dsw-alias-label-primary)}
.dshdb-tab.active{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:550}
.dshdb-pane{flex:1 1 auto;min-height:0;display:flex}
.dshdb-tablelist{width:214px;flex:0 0 auto;border-right:1px solid var(--dsw-alias-border-l2);display:flex;flex-direction:column;min-height:0;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 35%,var(--dsw-alias-bg-base))}
.dshdb-searchwrap{padding:7px 10px;position:relative}
.dshdb-searchwrap svg{position:absolute;left:20px;top:50%;transform:translateY(-50%);color:var(--dsw-alias-label-tertiary);pointer-events:none}
.dshdb-search{width:100%;appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;border-radius:8px;padding:7px 9px 7px 30px;outline:none}
.dshdb-search:focus{border-color:var(--dsw-alias-brand-primary)}
.dshdb-tablelistscroll{flex:1 1 auto;overflow-y:auto;padding:2px 7px 10px;min-height:0}
.dshdb-tablesection{flex:1 1 0;min-height:0;display:flex;flex-direction:column;border-top:1px solid var(--dsw-alias-border-l2)}
.dshdb-tablerow{display:flex;align-items:center;gap:7px;width:100%;appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;text-align:left;padding:7px 8px;border-radius:7px;cursor:pointer}
.dshdb-tablerow:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshdb-tablerow.active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);color:var(--dsw-alias-brand-primary);font-weight:550}
.dshdb-tablerow span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-grid{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.dshdb-gridbar{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:11px 18px;border-bottom:1px solid var(--dsw-alias-border-l2);flex:0 0 auto;flex-wrap:wrap}
.dshdb-gridtitle{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;min-width:0}
.dshdb-gridmeta{font-size:11.5px;color:var(--dsw-alias-label-tertiary);font-weight:400}
.dshdb-gridtools{display:flex;align-items:center;gap:7px;flex:0 0 auto;flex-wrap:wrap;justify-content:flex-end}
.dshdb-schemaPanel{flex:0 0 auto;border-bottom:1px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 35%,var(--dsw-alias-bg-base));padding:10px 18px 12px;max-height:210px;overflow:auto}
.dshdb-cols{display:flex;flex-wrap:wrap;gap:6px}
.dshdb-col{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;padding:3px 7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary)}
.dshdb-col b{font-weight:600;color:var(--dsw-alias-label-primary)}
.dshdb-col em{font-style:normal;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.dshdb-col.pk{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}
.dshdb-gridscroll{flex:1 1 auto;min-height:0;overflow:auto;padding:0 18px 12px}
.dshdb-table{border-collapse:separate;border-spacing:0;width:100%;font-size:12.5px}
.dshdb-table th{position:sticky;top:0;z-index:1;text-align:left;font-weight:600;font-size:11.5px;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-base);border-bottom:1px solid var(--dsw-alias-border-l2);padding:9px 10px;white-space:nowrap}
.dshdb-table th.idx{width:44px;color:var(--dsw-alias-label-caption);text-align:right}
.dshdb-table td{border-bottom:1px solid var(--dsw-alias-separator-primary);padding:8px 10px;vertical-align:top;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-table td.idx{color:var(--dsw-alias-label-caption);text-align:right;font-variant-numeric:tabular-nums;font-size:11px}
.dshdb-table tr:hover td{background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 55%,transparent)}
.dshdb-null{color:var(--dsw-alias-label-caption);font-style:italic;font-size:11.5px}
.dshdb-num{font-variant-numeric:tabular-nums;color:var(--dsw-alias-state-business-primary)}
.dshdb-pager{display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:9px 18px;border-top:1px solid var(--dsw-alias-border-l2);flex:0 0 auto;font-size:11.5px;color:var(--dsw-alias-label-tertiary)}
.dshdb-pager .dshdb-btn.small{padding:5px 8px}
.dshdb-pager select{appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;padding:4px 6px}
.dshdb-connselect,.dshdb-tableselect{display:none;appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;padding:7px 9px;max-width:230px}
.dshdb-sqlpane{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;padding:16px 20px;gap:12px;overflow:auto}
.dshdb-editorwrap{border:1px solid var(--dsw-alias-border-l2);border-radius:11px;overflow:hidden;background:var(--dsw-alias-bg-base);box-shadow:var(--dsw-elevation-prominent);flex:0 0 auto}
.dshdb-editortop{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-base));font-size:11px;color:var(--dsw-alias-label-tertiary)}
.dshdb-editor{display:block;width:100%;min-height:128px;max-height:260px;resize:vertical;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12.5px;line-height:1.65;padding:12px 14px;tab-size:2}
.dshdb-notespane{display:flex;flex-direction:column;flex:1;min-height:0}
.dshdb-noteseditor{min-height:280px;max-height:none;flex:1;border-top:1px solid var(--dsw-alias-separator,rgba(127,127,127,.2));margin-top:8px}
.dshdb-editor:focus{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.dshdb-sqlbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dshdb-hint{font-size:11.5px;color:var(--dsw-alias-label-tertiary);line-height:1.6;max-width:760px}
.dshdb-history{display:flex;gap:6px;flex-wrap:wrap}
.dshdb-history button{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-tertiary);font-family:var(--dsw-font-family-mono,monospace);font-size:10.5px;padding:3px 6px;border-radius:5px;cursor:pointer;max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-history button:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}
.dshdb-result{flex:1 1 auto;min-height:160px;border:1px solid var(--dsw-alias-border-l2);border-radius:11px;overflow:hidden;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base)}
.dshdb-resulthead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l2);font-size:12px;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 45%,var(--dsw-alias-bg-base));flex:0 0 auto}
.dshdb-resultbody{flex:1 1 auto;min-height:0;overflow:auto;padding:2px 10px 10px}
.dshdb-resultbody .dshdb-table th{background:var(--dsw-alias-bg-base)}
.dshdb-error{border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);color:var(--dsw-alias-state-error-primary);border-radius:9px;padding:10px 12px;font-size:12.5px;line-height:1.55;white-space:pre-wrap}
.dshdb-success{border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 38%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent);color:var(--dsw-alias-state-success-primary);border-radius:9px;padding:10px 12px;font-size:12.5px;display:flex;align-items:center;gap:8px}
.dshdb-placeholder{flex:1;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:13px;text-align:center;padding:30px;line-height:1.7}
.dshdb-loading{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.dshdb-spinner{width:14px;height:14px;border-radius:50%;border:2px solid var(--dsw-alias-border-l3);border-top-color:var(--dsw-alias-brand-primary);animation:dshdb-spin .8s linear infinite}
@keyframes dshdb-spin{to{transform:rotate(360deg)}}
.dshdb-overlay{position:fixed;inset:0;z-index:60;background:rgba(20,22,28,.38);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:24px;animation:dshdb-fade .12s ease}
@keyframes dshdb-fade{from{opacity:0}to{opacity:1}}
.dshdb-dialog{width:min(560px,100%);max-height:calc(100vh - 80px);overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.28);padding:20px 20px 18px;font-family:var(--dsw-font-family)}
.dshdb-dialog.small{width:min(420px,100%)}
.dshdb-dialoghead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.dshdb-dialogtitle{font-size:16px;font-weight:600;margin:0}
.dshdb-dialogdesc{font-size:12px;color:var(--dsw-alias-label-tertiary);margin:5px 0 0;line-height:1.55}
.dshdb-form{display:flex;flex-direction:column;gap:11px}
.dshdb-formrow{display:flex;flex-direction:column;gap:5px}
.dshdb-formgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dshdb-label{font-size:11.5px;font-weight:550;color:var(--dsw-alias-label-secondary)}
.dshdb-input{appearance:none;width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:8px 10px;outline:none}
.dshdb-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.dshdb-input::placeholder{color:var(--dsw-alias-label-caption)}
.dshdb-hintline{font-size:11px;color:var(--dsw-alias-label-tertiary);line-height:1.45}
.dshdb-kinds{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.dshdb-kind{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;padding:9px 6px;border-radius:8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px}
.dshdb-kind:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshdb-kind.active{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.dshdb-kind small{font-size:9.5px;color:var(--dsw-alias-label-tertiary);font-weight:400}
.dshdb-check{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none}
.dshdb-check input{width:14px;height:14px;accent-color:var(--dsw-alias-brand-primary)}
.dshdb-dialogfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l2)}
.dshdb-dialogfoot .right{display:flex;gap:8px;margin-left:auto}
.dshdb-testmsg{font-size:11.5px;line-height:1.5;padding:8px 10px;border-radius:8px;margin-top:2px}
.dshdb-testmsg.ok{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.dshdb-testmsg.bad{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}
@media (max-width:1100px){.dshdb-sidebar{width:220px}.dshdb-tablelist{width:180px}.dshdb-subtitle{display:none}}
@media (max-width:1240px){.dshdb-sidebar{display:none}.dshdb-connselect{display:inline-flex;align-items:center}.dshdb-activeconnname{display:none}.dshdb-tablelist{width:180px}.dshdb-header{padding:18px 20px 14px}.dshdb-mainhead{padding:14px 18px 0}.dshdb-gridbar{padding:10px 14px}.dshdb-gridscroll{padding:0 14px 12px}.dshdb-pager{padding:9px 14px}.dshdb-sqlpane{padding:14px 16px}}}
@media (max-width:900px){.dshdb-tablelist{display:none}.dshdb-tableselect{display:inline-flex;align-items:center}.dshdb-actions .dshdb-btn .dshdb-btnlabel{display:none}.dshdb-activeconn{flex:1 1 100%}.dshdb-header{align-items:center}.dshdb-header .dshdb-subtitle{display:none}}

.dshdb-picker-wrap{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:190px}
/* 与宿主权限选择器（ui-permission-presets trigger）同一字体规格：13px/500/20px，28px 高。 */
.dshdb-picker-btn{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;font-weight:500;line-height:20px;height:28px;padding:0 4px 0 8px;border-radius:var(--dsw-radius-sm,7px);display:inline-flex;align-items:center;gap:4px;cursor:pointer;min-width:0;max-width:100%;transition:background .15s ease,color .15s ease}
.dshdb-picker-btn:hover,.dshdb-picker-btn.open{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshdb-picker-btn.has-selection{color:var(--dsw-alias-label-primary)}
.dshdb-picker-btn > svg:last-child{color:var(--dsw-alias-label-caption,var(--dsw-alias-label-tertiary))}
.dshdb-picker-btnlabel{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.dshdb-picker-pop{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.16);padding:5px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);animation:dshdb-pop .12s ease;min-width:220px;max-width:260px}
@keyframes dshdb-pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
/* 菜单行：与宿主权限选择菜单同一风格（13px/500、行高 34、hover 浅底、选中右侧打勾）。 */
.dshdb-picker-menu{max-height:min(340px,50vh);overflow:auto;display:flex;flex-direction:column;gap:1px}
.dshdb-picker-menutitle{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px 4px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-tertiary);letter-spacing:.04em}
.dshdb-picker-menutotal{font-weight:500;letter-spacing:0}
.dshdb-picker-menuitem{appearance:none;border:0;background:transparent;display:flex;align-items:center;gap:8px;width:100%;height:34px;padding:0 9px;border-radius:8px;font:inherit;font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;min-width:0}
.dshdb-picker-menuitem:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshdb-picker-menuicon{display:inline-flex;color:var(--dsw-alias-label-secondary);flex:0 0 auto}
/* 连接状态灯落在列表每行左侧的数据库图标上（底部状态栏的入口已移除；输入框旁的触发按钮图标不染色）：
   本次对话选中的库连通为绿、失败为红；未选中或结果未出时保持默认色。 */
.dshdb-picker-menuicon.ok{color:var(--dsw-alias-state-success-primary)}
.dshdb-picker-menuicon.bad{color:var(--dsw-alias-state-error-primary)}
.dshdb-picker-menulabel{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0;flex:1 1 auto}
.dshdb-picker-menulabel.dim{color:var(--dsw-alias-label-tertiary);font-weight:400}
.dshdb-picker-menucheck{display:inline-flex;color:var(--dsw-alias-label-primary);flex:0 0 auto;min-width:14px;justify-content:center}
/* 只读/读写小标签（参考 ZCodeOnline 数据源菜单）：读写用暖色区分。 */
.dshdb-picker-menutag{flex:0 0 auto;font-size:10px;font-weight:500;line-height:1;padding:2.5px 5px;border-radius:5px;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 12%,transparent)}
.dshdb-picker-menutag.rw{color:#a0601a;background:rgba(230,150,30,.16)}
.dshdb-picker-menuempty{padding:12px 9px;font-size:12px;color:var(--dsw-alias-label-tertiary);line-height:1.5}
.dshdb-picker-menusep{height:1px;background:var(--dsw-alias-border-l2);margin:4px 2px;flex:0 0 auto}
.dshdb-picker-error{margin:4px 4px 0;color:var(--dsw-alias-state-error-primary);font-size:10.5px;line-height:1.4}
.dshdb-historypage{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;padding:14px 18px;gap:8px;overflow:hidden}
.dshdb-historypagehead{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px 8px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dshdb-historygroups{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:4px 2px 6px}
.dshdb-historygroup{border:1px solid var(--dsw-alias-border-l2);border-radius:9px;overflow:hidden;background:var(--dsw-alias-bg-base)}
.dshdb-historygrouphead{appearance:none;border:0;border-bottom:1px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 38%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font:inherit;width:100%;text-align:left;display:flex;align-items:center;gap:9px;padding:9px 11px;cursor:pointer}
.dshdb-historygrouphead:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshdb-historygroupmain{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:2px}
.dshdb-historygrouptitle{font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-historygroupcwd{font-size:10px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshdb-historygroupcount{font-size:9.5px;font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover);border-radius:999px;padding:1px 6px;flex:0 0 auto}
.dshdb-historyopen{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;color:var(--dsw-alias-brand-primary);flex:0 0 auto}
.dshdb-historygrouprows{display:flex;flex-direction:column;gap:4px;padding:6px}
.dshdb-historybar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 2px 8px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dshdb-historytitle{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600}
.dshdb-historyrow{display:flex;align-items:flex-start;gap:8px;width:100%;text-align:left;appearance:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;border-radius:8px;padding:8px 9px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary)}
.dshdb-historyrow:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshdb-historyrow.bad{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,var(--dsw-alias-border-l2))}
.dshdb-historystatus{display:flex;color:var(--dsw-alias-state-success-primary);flex:0 0 auto;margin-top:2px}
.dshdb-historyrow.bad .dshdb-historystatus{color:var(--dsw-alias-state-error-primary)}
.dshdb-historymain{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:3px}
.dshdb-historysql{font-family:var(--ds-font-family-code);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary)}
.dshdb-historymeta{display:flex;gap:7px;flex-wrap:wrap;font-size:10px;color:var(--dsw-alias-label-tertiary);line-height:1.4}
.dshdb-cvmessage{padding:6px 0;flex:0 0 auto}
@media (max-width:900px){.dshdb-picker-wrap{max-width:150px}}

`;

    /**
     * Register the stylesheet once; removing it on disposal keeps a disabled
     * plugin from leaking a sheet into the page.
     */
    function installStyles(ctx) {
      ctx.effect(function () {
        var tagId = "dsh-datasource/client.css";
        if (typeof document === "undefined") return;
        var existing = document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]");
        if (existing) return function () {};
        var style = document.createElement("style");
        style.dataset.plugin = "dsh-datasource";
        style.dataset.pluginCss = tagId;
        style.textContent = css;
        document.head.appendChild(style);
        return function () { style.remove(); };
      }, "dsh-datasource: styles");
    }

    // ── small UI atoms ───────────────────────────────────────────────────
    function Spinner() {
      return h("span", { className: "dshdb-loading" }, h("span", { className: "dshdb-spinner" }), "…");
    }

    function IconButton(props) {
      return h("button", {
        type: "button",
        className: "dshdb-iconbtn",
        title: props.title,
        "aria-label": props.title,
        onClick: function (event) { event.stopPropagation(); if (props.onClick) props.onClick(event); },
        disabled: props.disabled
      }, props.children);
    }

    function KindBadge(props) {
      return h("span", { className: "dshdb-badge" + (props.demo ? " demo" : "") },
        props.demo ? props.t("demo") : KIND_LABEL[props.kind] || props.kind);
    }

    function EmptyState(props) {
      return h("div", { className: "dshdb-empty" },
        h("div", { className: "dshdb-emptycard" },
          h("div", { className: "dshdb-emptyart" }, h(DatabaseIcon, { size: 40 })),
          h("h2", { className: "dshdb-emptytitle" }, props.t("emptyTitle")),
          h("p", { className: "dshdb-emptydesc" }, props.t("emptyDesc")),
          h("div", { className: "dshdb-emptyactions" },
            props.onDemo ? h("button", { type: "button", className: "dshdb-btn", onClick: props.onDemo }, h(SparkIcon, { size: 15 }), props.t("useDemo")) : null,
            h("button", { type: "button", className: "dshdb-btn primary", onClick: props.onNew }, h(PlusIcon, { size: 15 }), props.t("newConnection"))
          )
        )
      );
    }

    function ConnectionRow(props) {
      var connection = props.connection;
      return h("div", {
        className: "dshdb-connrow" + (props.active ? " active" : ""),
        role: "button",
        tabIndex: 0,
        "aria-current": props.active ? "true" : undefined,
        onClick: function () { props.onSelect(connection.id); },
        onKeyDown: function (event) {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); props.onSelect(connection.id); }
        },
        title: connection.kind === "sqlite" ? connection.file : (connection.host + ":" + connection.port + "/" + connection.database)
      },
        h("span", { className: "dshdb-connicon" }, h(DatabaseIcon, { size: 16 })),
        h("span", { className: "dshdb-connmeta" },
          h("span", { className: "dshdb-connname" }, connection.name),
          h("span", { className: "dshdb-conntarget" }, connection.kind === "sqlite" ? connection.file : connection.database)
        ),
        // 连接行不展示数据源类型徽标（MySQL/PostgreSQL…），示例标记保留；
        // 编辑/删除按钮 hover（或键盘聚焦）时才浮现。
        connection.demo ? h("span", { className: "dshdb-badge demo" }, props.t("demo")) : null,
        h("span", { className: "dshdb-connactions" },
          h(IconButton, { title: props.t("edit"), onClick: function () { props.onEdit(connection); } }, h(EditIcon, { size: 14 })),
          h(IconButton, { title: props.t("remove"), onClick: function () { props.onRemove(connection); } }, h(TrashIcon, { size: 14 }))
        )
      );
    }

    // ── query handbook (查数手册) ─────────────────────────────────────────
    // 每个连接一份的人工口径/陷阱文档：租户过滤、单号规则、统计口径这类只存在
    // 于人脑的知识，随连接保存，助手写 SQL 前先读（db_describe_schema 会带回）。

    /** Client-side CSV of the rows currently on screen (RFC 4180 + UTF-8 BOM). */
    function downloadCsv(result, tableName) {
      var columns = (result && result.columns) || [];
      var rows = (result && result.rows) || [];
      if (!columns.length || !rows.length) return;
      var field = function (value) {
        var text = value === null || value === undefined
          ? ""
          : typeof value === "object" ? JSON.stringify(value) : String(value);
        return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      };
      var lines = [columns.map(field).join(",")];
      rows.forEach(function (row) {
        lines.push(columns.map(function (name) { return field(row ? row[name] : null); }).join(","));
      });
      var blob = new Blob(["\uFEFF" + lines.join("\n") + "\n"], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = String(tableName || "export").replace(/[^\w.-]+/g, "_") + ".csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function NotesPane(props) {
      var t = props.t;
      var connectionId = props.connectionId;
      var sessionId = props.sessionId || undefined;
      var [notes, setNotes] = React.useState("");
      var [loading, setLoading] = React.useState(false);
      var [saving, setSaving] = React.useState(false);
      var [savedFlash, setSavedFlash] = React.useState(false);
      var [error, setError] = React.useState(null);

      React.useEffect(function () {
        if (!connectionId) return;
        var alive = true;
        setLoading(true);
        setError(null);
        setSavedFlash(false);
        api({ action: "notes-get", id: connectionId, sessionId: sessionId }).then(function (data) {
          if (alive) setNotes(typeof data.notes === "string" ? data.notes : "");
        }).catch(function (failure) {
          if (alive) setError(interpolate(t("loadFailed"), { error: failure.message }));
        }).finally(function () { if (alive) setLoading(false); });
        return function () { alive = false; };
      }, [connectionId, sessionId]);

      function save() {
        if (!connectionId) return;
        setSaving(true);
        setError(null);
        api({ action: "notes-set", id: connectionId, notes: notes, sessionId: sessionId }).then(function () {
          setSavedFlash(true);
          setTimeout(function () { setSavedFlash(false); }, 1600);
        }).catch(function (failure) {
          setError(interpolate(t("saveFailed"), { error: failure.message }));
        }).finally(function () { setSaving(false); });
      }

      return h("div", { className: "dshdb-notespane" },
        h("div", { className: "dshdb-historybar" },
          h("div", { className: "dshdb-historytitle" },
            h(BookIcon, { size: 14 }),
            t("notesFull"),
            props.connectionName ? h("span", { className: "dshdb-gridmeta" }, props.connectionName) : null
          ),
          h("div", { style: { display: "flex", gap: "7px", alignItems: "center" } },
            savedFlash ? h("span", { className: "dshdb-success", style: { fontSize: "12px" } }, h(CheckIcon, { size: 13 }), t("notesSaved")) : null,
            h("button", { type: "button", className: "dshdb-btn small primary", disabled: saving || loading || !connectionId, onClick: save },
              saving ? h(Spinner) : null, saving ? t("saving") : t("save"))
          )
        ),
        h("div", { className: "dshdb-hint", style: { padding: "8px 4px 0" } }, t("notesHint")),
        error ? h("div", { className: "dshdb-cvmessage" }, h("div", { className: "dshdb-error" }, error)) : null,
        loading
          ? h("div", { className: "dshdb-placeholder" }, h(Spinner))
          : h("textarea", {
              className: "dshdb-editor dshdb-noteseditor",
              value: notes,
              spellCheck: false,
              placeholder: t("notesPlaceholder"),
              onChange: function (event) { setNotes(event.target.value); }
            })
      );
    }

    // ── connection dialog ────────────────────────────────────────────────
    var BLANK_FORM = {
      kind: "sqlite",
      name: "",
      file: "",
      host: "127.0.0.1",
      port: "",
      database: "",
      user: "",
      password: "",
      ssl: false,
      // 单次查询最大行数；留空跟随全局默认（200）。
      maxRows: "",
      // 新连接默认只读（安全缺省）；需要写操作时在表单里显式关闭。
      readOnly: true
    };

    function connectionToForm(connection) {
      if (!connection) return Object.assign({}, BLANK_FORM);
      return {
        kind: connection.kind || "sqlite",
        name: connection.name || "",
        file: connection.file || "",
        host: connection.host || "127.0.0.1",
        port: connection.port ? String(connection.port) : "",
        database: connection.database || "",
        user: connection.user || "",
        password: "",
        ssl: connection.ssl === true,
        maxRows: connection.maxRows ? String(connection.maxRows) : "",
        readOnly: connection.readOnly === true
      };
    }

    function ConnectionDialog(props) {
      var t = props.t;
      var [form, setForm] = React.useState(function () { return connectionToForm(props.connection); });
      var [testing, setTesting] = React.useState(false);
      var [saving, setSaving] = React.useState(false);
      var [testResult, setTestResult] = React.useState(null);
      var [error, setError] = React.useState(null);
      var editing = Boolean(props.connection && props.connection.id);

      function update(key, value) {
        setForm(function (previous) {
          var next = Object.assign({}, previous);
          next[key] = value;
          return next;
        });
        setTestResult(null);
        setError(null);
      }

      function payload() {
        var connection = {
          kind: form.kind,
          name: form.name.trim(),
          readOnly: form.readOnly
        };
        // maxRows 对所有连接类型生效；清空发送 null，显式移除按连接覆盖。
        var maxRowsText = String(form.maxRows == null ? "" : form.maxRows).trim();
        connection.maxRows = maxRowsText ? Number(maxRowsText) : null;
        if (form.kind === "sqlite") {
          connection.file = form.file.trim();
        } else {
          connection.host = form.host.trim();
          connection.port = form.port.trim() ? Number(form.port) : undefined;
          connection.database = form.database.trim();
          connection.user = form.user.trim();
          connection.ssl = form.ssl;
          if (form.password) connection.password = form.password;
        }
        return connection;
      }

      function validate() {
        if (!form.name.trim()) return t("needConnectionName");
        if (form.kind === "sqlite" && !form.file.trim()) return t("needFile");
        if (form.kind !== "sqlite" && !form.database.trim()) return t("needDatabase");
        var maxRowsText = String(form.maxRows == null ? "" : form.maxRows).trim();
        if (maxRowsText) {
          var n = Number(maxRowsText);
          if (!Number.isInteger(n) || n <= 0) return t("needMaxRows");
        }
        return null;
      }

      async function test() {
        var problem = validate();
        if (problem) { setError(problem); return; }
        setTesting(true);
        setError(null);
        try {
          var body = payload();
          if (editing) body.id = props.connection.id;
          var result = await api(Object.assign({ action: "test" }, { connection: body }));
          setTestResult({ ok: true, text: interpolate(t("testOk"), { target: result.target || "" }) });
        } catch (failure) {
          setTestResult({ ok: false, text: interpolate(t("testFail"), { error: failure.message }) });
        } finally {
          setTesting(false);
        }
      }

      async function save() {
        var problem = validate();
        if (problem) { setError(problem); return; }
        setSaving(true);
        setError(null);
        try {
          var result;
          if (editing) {
            result = await api({ action: "update", id: props.connection.id, patch: payload() });
          } else {
            result = await api({ action: "add", connection: payload() });
          }
          props.onSaved(result && result.connection ? result.connection : null);
        } catch (failure) {
          setError(interpolate(t("saveFailed"), { error: failure.message }));
        } finally {
          setSaving(false);
        }
      }

      function field(key, label, extra) {
        return h("label", { className: "dshdb-formrow" },
          h("span", { className: "dshdb-label" }, label),
          h("input", Object.assign({
            className: "dshdb-input",
            value: form[key],
            onChange: function (event) { update(key, event.target.value); }
          }, extra || {}))
        );
      }

      return h("div", { className: "dshdb-overlay", onMouseDown: function (event) { if (event.target === event.currentTarget) props.onClose(); } },
        h("div", { className: "dshdb-dialog", role: "dialog", "aria-modal": "true", "aria-label": editing ? t("edit") : t("newConnection") },
          h("div", { className: "dshdb-dialoghead" },
            h("div", null,
              h("h2", { className: "dshdb-dialogtitle" }, editing ? t("edit") : t("newConnection")),
              h("p", { className: "dshdb-dialogdesc" }, editing ? t("notEditableDemo") : t("emptyDesc"))
            ),
            h(IconButton, { title: t("closeDialog"), onClick: props.onClose }, h(CloseIcon, { size: 16 }))
          ),
          h("div", { className: "dshdb-form" },
            h("div", { className: "dshdb-formrow" },
              h("span", { className: "dshdb-label" }, t("kind")),
              h("div", { className: "dshdb-kinds" },
                ["sqlite", "postgres", "mysql"].map(function (kind) {
                  return h("button", {
                    key: kind,
                    type: "button",
                    className: "dshdb-kind" + (form.kind === kind ? " active" : ""),
                    onClick: function () {
                      update("kind", kind);
                      if (kind === "postgres" && !form.port) update("port", "5432");
                      if (kind === "mysql" && !form.port) update("port", "3306");
                    }
                  }, h(DatabaseIcon, { size: 17 }), KIND_LABEL[kind], h("small", { className: "dshdb-hintline" }, kind === "sqlite" ? "local file" : (kind === "postgres" ? "port 5432" : "port 3306")));
                })
              )
            ),
            field("name", t("name"), { placeholder: form.kind === "sqlite" ? "本地数据库" : "生产库（只读）" }),
            form.kind === "sqlite"
              ? h("label", { className: "dshdb-formrow" },
                  h("span", { className: "dshdb-label" }, t("file")),
                  h("input", { className: "dshdb-input", value: form.file, placeholder: "~/Documents/data.db", onChange: function (event) { update("file", event.target.value); } }),
                  h("span", { className: "dshdb-hintline" }, t("fileHint"))
                )
              : h("div", { className: "dshdb-formgrid" },
                  field("host", t("host"), { placeholder: "127.0.0.1" }),
                  field("port", t("port"), { placeholder: form.kind === "postgres" ? "5432" : "3306", inputMode: "numeric" }),
                  field("database", t("database"), { placeholder: "app" }),
                  field("user", t("user"), { placeholder: form.kind === "postgres" ? "postgres" : "root" })
                ),
            form.kind === "sqlite" ? null : field("password", t("password"), {
              type: "password",
              placeholder: typeof props.connection?.hasPassword === "boolean" && props.connection.hasPassword ? t("passwordKeep") : ""
            }),
            h("div", { className: "dshdb-formrow" },
              h("label", { className: "dshdb-check" },
                h("input", { type: "checkbox", checked: form.readOnly, onChange: function (event) { update("readOnly", event.target.checked); } }),
                t("readonlyConnection")
              )
            ),
            form.kind === "sqlite" ? null : h("div", { className: "dshdb-formrow" },
              h("label", { className: "dshdb-check" },
                h("input", { type: "checkbox", checked: form.ssl, onChange: function (event) { update("ssl", event.target.checked); } }),
                t("ssl")
              )
            ),
            h("div", { className: "dshdb-formrow" },
              h("span", { className: "dshdb-label" }, t("maxRows")),
              h("input", { className: "dshdb-input", value: form.maxRows, inputMode: "numeric", placeholder: t("maxRowsPlaceholder"), onChange: function (event) { update("maxRows", event.target.value); } }),
              h("span", { className: "dshdb-hintline" }, t("maxRowsHint"))
            ),
            error ? h("div", { className: "dshdb-error" }, error) : null,
            testResult ? h("div", { className: "dshdb-testmsg " + (testResult.ok ? "ok" : "bad") }, testResult.text) : null
          ),
          h("div", { className: "dshdb-dialogfoot" },
            h("button", { type: "button", className: "dshdb-btn", onClick: test, disabled: testing || saving },
              testing ? h(Spinner) : h(PlugIcon, { size: 14 }),
              testing ? t("testing") : t("test")
            ),
            h("div", { className: "right" },
              h("button", { type: "button", className: "dshdb-btn", onClick: props.onClose, disabled: saving }, t("cancel")),
              h("button", { type: "button", className: "dshdb-btn primary", onClick: save, disabled: saving || testing },
                saving ? h(Spinner) : h(CheckIcon, { size: 14 }),
                saving ? t("saving") : t("save")
              )
            )
          )
        )
      );
    }

    // ── data grid ───────────────────────────────────────────────────────
    function DataGrid(props) {
      var t = props.t;
      var result = props.result;
      var columns = result && result.columns ? result.columns : [];
      var rows = result && result.rows ? result.rows : [];
      var offset = result && result.offset ? result.offset : 0;
      if (!result) {
        return h("div", { className: "dshdb-placeholder" }, h("div", null, props.t("noRows")));
      }
      return h("div", { className: "dshdb-gridscroll" },
        h("table", { className: "dshdb-table" },
          h("thead", null, h("tr", null,
            h("th", { className: "idx" }, t("rowIndex")),
            columns.map(function (name) { return h("th", { key: name }, name); })
          )),
          h("tbody", null,
            rows.length === 0
              ? h("tr", null, h("td", { colSpan: columns.length + 1 }, h("span", { className: "dshdb-null" }, t("noRows"))))
              : rows.map(function (row, index) {
                  return h("tr", { key: index },
                    h("td", { className: "idx" }, fmtNumber(offset + index + 1)),
                    columns.map(function (name) {
                      var text = cellText(row ? row[name] : null);
                      var numeric = typeof text === "string" && /^-?\d+(\.\d+)?$/.test(text);
                      return h("td", { key: name, title: text === null ? "NULL" : text },
                        text === null ? h("span", { className: "dshdb-null" }, "NULL") : h("span", { className: numeric ? "dshdb-num" : "" }, text)
                      );
                    })
                  );
                })
          )
        )
      );
    }

    // ── main page ───────────────────────────────────────────────────────
    function DbaPage(props) {
      var t = props.t || function (key) { return key; };
      var [overview, setOverview] = React.useState(null);
      var [overviewError, setOverviewError] = React.useState(null);
      var [activeId, setActiveId] = React.useState(null);
      var [tables, setTables] = React.useState([]);
      var [tablesLoading, setTablesLoading] = React.useState(false);
      var [tableQuery, setTableQuery] = React.useState("");
      var [selectedTable, setSelectedTable] = React.useState(null);
      var [schema, setSchema] = React.useState(null);
      var [showSchema, setShowSchema] = React.useState(false);
      var [page, setPage] = React.useState(0);
      var [pageSize, setPageSize] = React.useState(50);
      var [result, setResult] = React.useState(null);
      var [rowsLoading, setRowsLoading] = React.useState(false);
      var [rowsError, setRowsError] = React.useState(null);
      var [tab, setTab] = React.useState("data");
      var [sql, setSql] = React.useState("");
      var [sqlResult, setSqlResult] = React.useState(null);
      var [sqlError, setSqlError] = React.useState(null);
      var [sqlLoading, setSqlLoading] = React.useState(false);
      var [sqlHistory, setSqlHistory] = React.useState([]);
      var [historyGroups, setHistoryGroups] = React.useState([]);
      var [historyLoading, setHistoryLoading] = React.useState(false);
      var [historyError, setHistoryError] = React.useState(null);
      var [sessionTitles, setSessionTitles] = React.useState({});
      var [dialog, setDialog] = React.useState(null);
      var [pendingDelete, setPendingDelete] = React.useState(null);
      var [busy, setBusy] = React.useState(false);

      var activeConnection = overview && overview.connections ? overview.connections.find(function (row) { return row.id === activeId; }) : null;

      React.useEffect(function () {
        var alive = true;
        setOverviewError(null);
        api({ action: "overview" }).then(function (data) {
          if (!alive) return;
          setOverview(data);
          setActiveId(function (current) {
            if (current && data.connections.some(function (row) { return row.id === current; })) return current;
            return data.connections.length ? data.connections[0].id : null;
          });
        }).catch(function (error) {
          if (alive) setOverviewError(interpolate(t("loadFailed"), { error: error.message }));
        });
        return function () { alive = false; };
      }, []);

      React.useEffect(function () {
        var sessions = APP_CTX && APP_CTX.get ? APP_CTX.get("sessions") : null;
        if (!sessions || !sessions.list) return;
        function update() {
          var snapshot = sessions.list.getSnapshot();
          setSessionTitles(snapshot && snapshot.byId ? snapshot.byId : {});
        }
        update();
        var off = sessions.list.subscribe ? sessions.list.subscribe(update) : null;
        return function () { if (typeof off === "function") off(); };
      }, []);

      React.useEffect(function () {
        if (tab === "history") loadAllHistory();
      }, [tab]);

      function loadAllHistory() {
        setHistoryLoading(true);
        setHistoryError(null);
        api({ action: "history-all" }).then(function (data) {
          setHistoryGroups(Array.isArray(data.sessions) ? data.sessions : []);
        }).catch(function (failure) {
          setHistoryError(interpolate(t("loadFailed"), { error: failure.message }));
        }).finally(function () { setHistoryLoading(false); });
      }

      function sessionLabel(sessionId) {
        var row = sessionTitles[sessionId];
        var title = row && (row.title || row.displayTitle);
        if (title && String(title).trim()) return String(title).trim();
        return String(sessionId || "").slice(0, 8);
      }

      function openConversation(sessionId) {
        var workspace = APP_CTX && APP_CTX.get ? APP_CTX.get("uiWorkspace") : null;
        if (!workspace || typeof workspace.openSession !== "function") {
          setHistoryError(t("historyOpenFailed"));
          return;
        }
        try {
          workspace.openSession(sessionId);
        } catch (failure) {
          setHistoryError(interpolate(t("historyOpenFailedDetail"), { error: failure.message }));
        }
      }

      React.useEffect(function () {
        if (!activeId) { setTables([]); setSelectedTable(null); setSchema(null); setResult(null); return; }
        var alive = true;
        setTablesLoading(true);
        setTables([]);
        setSelectedTable(null);
        setSchema(null);
        setResult(null);
        setRowsError(null);
        api({ action: "tables", id: activeId }).then(function (data) {
          if (!alive) return;
          var rows = data.tables || [];
          setTables(rows);
          if (rows.length) selectTable(rows[0].name, 0, true);
        }).catch(function (error) {
          if (alive) setTables([]);
        }).finally(function () { if (alive) setTablesLoading(false); });
        return function () { alive = false; };
      }, [activeId]);

      function selectConnection(id) {
        setActiveId(id);
        setTab("data");
        setSql("");
        setSqlResult(null);
        setSqlError(null);
        setPage(0);
      }

      function selectTable(name, nextPage, internal) {
        setSelectedTable(name);
        setPage(nextPage || 0);
        setRowsLoading(true);
        setRowsError(null);
        setResult(null);
        setShowSchema(false);
        if (!internal) setTab("data");
        var targetPage = nextPage || 0;
        Promise.all([
          api({ action: "describe", id: activeId, table: name }),
          api({ action: "rows", id: activeId, table: name, limit: pageSize, offset: targetPage * pageSize })
        ]).then(function (values) {
          setSchema(values[0]);
          setResult(values[1]);
        }).catch(function (error) {
          setRowsError(interpolate(t("loadFailed"), { error: error.message }));
        }).finally(function () { setRowsLoading(false); });
      }

      function reloadRows() {
        if (!selectedTable) return;
        setRowsLoading(true);
        setRowsError(null);
        api({ action: "rows", id: activeId, table: selectedTable, limit: pageSize, offset: page * pageSize }).then(function (data) {
          setResult(data);
        }).catch(function (error) {
          setRowsError(interpolate(t("loadFailed"), { error: error.message }));
        }).finally(function () { setRowsLoading(false); });
      }

      function changePage(nextPage) {
        if (!selectedTable || nextPage < 0) return;
        var maxPage = result && result.total ? Math.max(0, Math.ceil(result.total / pageSize) - 1) : 0;
        if (nextPage > maxPage) return;
        setPage(nextPage);
        setRowsLoading(true);
        setRowsError(null);
        api({ action: "rows", id: activeId, table: selectedTable, limit: pageSize, offset: nextPage * pageSize }).then(function (data) {
          setResult(data);
        }).catch(function (error) {
          setRowsError(interpolate(t("loadFailed"), { error: error.message }));
        }).finally(function () { setRowsLoading(false); });
      }

      function changePageSize(value) {
        var size = Number(value) || 50;
        setPageSize(size);
        if (!selectedTable) return;
        setPage(0);
        setRowsLoading(true);
        api({ action: "rows", id: activeId, table: selectedTable, limit: size, offset: 0 }).then(function (data) {
          setResult(data);
        }).catch(function (error) {
          setRowsError(interpolate(t("loadFailed"), { error: error.message }));
        }).finally(function () { setRowsLoading(false); });
      }

      function runSql() {
        var text = sql.trim();
        if (!text) return;
        setSqlLoading(true);
        setSqlError(null);
        setSqlResult(null);
        var readOnly = isReadOnlySql(text);
        var body = readOnly
          ? { action: "query", id: activeId, sql: text, limit: Number(activeConnection && activeConnection.maxRows) || Number(overview?.config?.maxRows) || 200 }
          : { action: "execute", id: activeId, sql: text };
        api(body).then(function (data) {
          setSqlResult({ readOnly: readOnly, data: data });
          setSqlHistory(function (previous) {
            return [text].concat(previous.filter(function (item) { return item !== text; })).slice(0, 5);
          });
        }).catch(function (error) {
          setSqlError(interpolate(t("queryFailed"), { error: error.message }));
        }).finally(function () { setSqlLoading(false); });
      }

      function refreshTables() {
        if (!activeId) return;
        setBusy(true);
        api({ action: "tables", id: activeId }).then(function (data) {
          setTables(data.tables || []);
          if (!selectedTable && data.tables && data.tables.length) selectTable(data.tables[0].name, 0, true);
        }).catch(function () {}).finally(function () { setBusy(false); });
      }

      function reloadOverview(preserveActive) {
        return api({ action: "overview" }).then(function (data) {
          setOverview(data);
          if (preserveActive && data.connections.some(function (row) { return row.id === activeId; })) return;
          setActiveId(data.connections.length ? data.connections[0].id : null);
        });
      }

      async function saveDemo() {
        setBusy(true);
        try {
          var data = await api({ action: "seed-demo" });
          setOverview(data);
          setActiveId(data.connections.length ? data.connections[0].id : null);
        } catch (error) {
          setOverviewError(interpolate(t("loadFailed"), { error: error.message }));
        } finally {
          setBusy(false);
        }
      }

      async function removeConnection() {
        if (!pendingDelete) return;
        setBusy(true);
        try {
          await api({ action: "remove", id: pendingDelete.id });
          setPendingDelete(null);
          await reloadOverview(false);
        } catch (error) {
          setOverviewError(interpolate(t("saveFailed"), { error: error.message }));
          setPendingDelete(null);
        } finally {
          setBusy(false);
        }
      }

      function openNew() { setDialog({ mode: "new" }); }
      function openEdit(connection) { setDialog({ mode: "edit", connection: connection }); }

      var filteredTables = tableQuery.trim()
        ? tables.filter(function (row) { return row.name.toLowerCase().indexOf(tableQuery.trim().toLowerCase()) !== -1; })
        : tables;
      var total = result && result.total ? result.total : 0;
      var totalExact = !result || result.totalExact !== false;
      var maxPage = Math.max(0, Math.ceil(total / pageSize) - 1);
      var missingDrivers = [];
      if (overview && overview.drivers) {
        if (!overview.drivers.postgres) missingDrivers.push("pg");
        if (!overview.drivers.mysql) missingDrivers.push("mysql2");
      }

      // 顶部标题栏已移除（省一行高度）：新建/刷新都收进侧栏「连接」行。

      // 左侧栏上下两栏：连接列表（内容高自适应、超高滚动）+ 表列表（占满余量、
      // 独立滚动），把表列表从右侧数据区摘出来，给表格更多横向空间。
      var tableSection = activeConnection ? h("div", { className: "dshdb-tablesection" },
        h("div", { className: "dshdb-sidehead" },
          h("span", null, t("tables") + " · " + tables.length),
          tablesLoading ? h(Spinner) : null
        ),
        h("div", { className: "dshdb-searchwrap" },
          h(SearchIcon, { size: 14 }),
          h("input", {
            className: "dshdb-search",
            value: tableQuery,
            placeholder: t("searchTable"),
            onChange: function (event) { setTableQuery(event.target.value); }
          })
        ),
        h("div", { className: "dshdb-tablelistscroll" },
          tablesLoading ? h("div", { className: "dshdb-placeholder" }, h(Spinner))
            : filteredTables.length === 0 ? h("div", { className: "dshdb-placeholder" }, t("noTables"))
            : filteredTables.map(function (row) {
                return h("button", {
                  key: (row.schema || "") + "." + row.name,
                  type: "button",
                  className: "dshdb-tablerow" + (selectedTable === row.name ? " active" : ""),
                  onClick: function () { selectTable(row.name, 0); },
                  title: row.name
                },
                  h(TableIcon, { size: 14 }),
                  h("span", null, row.name),
                  row.type === "view" ? h("span", { className: "dshdb-badge" }, t("view")) : null
                );
              })
        )
      ) : null;

      var sidebar = h("aside", { className: "dshdb-sidebar" },
        h("div", { className: "dshdb-sidehead" },
          h("span", null, t("connections") + " · " + (overview ? overview.connections.length : 0)),
          h("span", { className: "dshdb-sideheadtools" },
            h(IconButton, { title: t("refresh"), disabled: busy, onClick: function () { reloadOverview(true); refreshTables(); } }, h(RefreshIcon, { size: 14 })),
            h(IconButton, { title: t("newConnection"), onClick: openNew }, h(PlusIcon, { size: 14 }))
          )
        ),
        h("div", { className: "dshdb-connlist" },
          overview && overview.connections.map(function (connection) {
            return h(ConnectionRow, {
              key: connection.id,
              connection: connection,
              active: connection.id === activeId,
              t: t,
              onSelect: selectConnection,
              onEdit: openEdit,
              onRemove: function (row) { setPendingDelete(row); }
            });
          })
        ),
        tableSection,
        missingDrivers.length
          ? h("div", { className: "dshdb-sidefoot" }, missingDrivers.map(function (driver) {
              return h("div", { key: driver }, interpolate(t("driverMissing"), { driver: driver }));
            }))
          : null
      );

      var main = null;
      if (overviewError) {
        main = h("div", { className: "dshdb-empty" }, h("div", { className: "dshdb-emptycard" }, h("div", { className: "dshdb-error" }, overviewError)));
      } else if (!overview) {
        main = h("div", { className: "dshdb-empty" }, h(Spinner));
      } else if (!activeConnection) {
        main = h(EmptyState, { t: t, onNew: openNew, onDemo: overview.connections.length === 0 ? saveDemo : null });
      } else {
        var tableList = null; // 表列表已移到左侧栏（tableSection），数据区整行留给表格。

        var dataPane = h("div", { className: "dshdb-pane" },
          tableList,
          h("div", { className: "dshdb-grid" },
            h("div", { className: "dshdb-gridbar" },
              h("div", { className: "dshdb-gridtitle" },
                h(TableIcon, { size: 15 }),
                h("span", null, selectedTable || t("selectTable")),
                selectedTable ? h("span", { className: "dshdb-gridmeta" }, interpolate(t(totalExact ? "totalRows" : "totalRowsAtLeast"), { n: fmtNumber(total) })) : null
              ),
              h("div", { className: "dshdb-gridtools" },
                h("select", {
                  className: "dshdb-tableselect",
                  value: selectedTable || "",
                  "aria-label": t("tables"),
                  onChange: function (event) { if (event.target.value) selectTable(event.target.value, 0); }
                }, tables.map(function (row) {
                  var tableName = row.schema ? row.schema + "." + row.name : row.name;
                  return h("option", { key: tableName, value: tableName }, tableName);
                })),
                h("button", { type: "button", className: "dshdb-btn small", onClick: function () { setShowSchema(function (value) { return !value; }); }, disabled: !selectedTable },
                  h(ChevronDownIcon, { size: 13, style: { transform: showSchema ? "rotate(180deg)" : "none" } }), t("schema")),
                h("button", { type: "button", className: "dshdb-btn small", disabled: !selectedTable || !result || !(result.rows || []).length, onClick: function () { downloadCsv(result, selectedTable); } },
                  h(DownloadIcon, { size: 13 }), t("exportCsv")),
                h(IconButton, { title: t("refresh"), onClick: reloadRows, disabled: !selectedTable }, h(RefreshIcon, { size: 14 }))
              )
            ),
            showSchema && schema ? h("div", { className: "dshdb-schemaPanel" },
              h("div", { className: "dshdb-cols" }, (schema.columns || []).map(function (column) {
                return h("span", { key: column.name, className: "dshdb-col" + (column.primaryKey ? " pk" : ""), title: column.type },
                  h("b", null, column.name),
                  h("em", null, column.type),
                  column.primaryKey ? h("em", null, t("pk")) : null,
                  column.notNull ? h("em", null, "NOT NULL") : null,
                  column.defaultValue !== null && column.defaultValue !== undefined ? h("em", null, "=" + String(column.defaultValue)) : null
                );
              }))
            ) : null,
            rowsError ? h("div", { className: "dshdb-sqlpane" }, h("div", { className: "dshdb-error" }, rowsError)) : null,
            rowsLoading ? h("div", { className: "dshdb-placeholder" }, h(Spinner)) : null,
            !rowsLoading && !rowsError && !selectedTable ? h("div", { className: "dshdb-placeholder" }, h("div", null, h("div", null, t("selectTable")), h("div", { className: "dshdb-gridmeta" }, t("selectTableHint")))) : null,
            !rowsLoading && !rowsError && selectedTable ? h(DataGrid, { t: t, result: result }) : null,
            selectedTable ? h("div", { className: "dshdb-pager" },
              h("span", null, interpolate(t("page"), { page: page + 1 }) + " / " + (maxPage + 1)),
              h("select", { value: pageSize, onChange: function (event) { changePageSize(event.target.value); }, "aria-label": t("pageSize") },
                [25, 50, 100, 200].map(function (size) { return h("option", { key: size, value: size }, size + " / " + t("pageSize")); })
              ),
              h("button", { type: "button", className: "dshdb-btn small", onClick: function () { changePage(page - 1); }, disabled: page <= 0 }, h(ChevronLeftIcon, { size: 13 })),
              h("button", { type: "button", className: "dshdb-btn small", onClick: function () { changePage(page + 1); }, disabled: page >= maxPage }, h(ChevronRightIcon, { size: 13 }))
            ) : null
          )
        );

        var sqlPane = h("div", { className: "dshdb-sqlpane" },
          h("div", { className: "dshdb-editorwrap" },
            h("div", { className: "dshdb-editortop" },
              h("span", null, (KIND_LABEL[activeConnection.kind] || activeConnection.kind) + " · " + (activeConnection.database || activeConnection.file || "")),
              h("span", null, "⌘ / Ctrl + Enter")
            ),
            h("textarea", {
              className: "dshdb-editor",
              value: sql,
              spellCheck: false,
              placeholder: t("sqlPlaceholder"),
              onChange: function (event) { setSql(event.target.value); },
              onKeyDown: function (event) {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); runSql(); }
              }
            })
          ),
          h("div", { className: "dshdb-sqlbar" },
            h("div", { className: "dshdb-hint" }, t("sqlHint")),
            h("div", { style: { display: "flex", gap: "7px", alignItems: "center" } },
              sql ? h("button", { type: "button", className: "dshdb-btn small ghost", onClick: function () { setSql(""); setSqlResult(null); setSqlError(null); } }, t("clear")) : null,
              h("button", { type: "button", className: "dshdb-btn primary", onClick: runSql, disabled: sqlLoading || !sql.trim() },
                sqlLoading ? h(Spinner) : h(PlayIcon, { size: 13 }),
                sqlLoading ? t("running") : t("run")
              )
            )
          ),
          sqlHistory.length ? h("div", { className: "dshdb-history" }, sqlHistory.map(function (item, index) {
            return h("button", { key: index, type: "button", title: item, onClick: function () { setSql(item); } }, item);
          })) : null,
          sqlError ? h("div", { className: "dshdb-error" }, sqlError) : null,
          sqlResult ? h("div", { className: "dshdb-result" },
            h("div", { className: "dshdb-resulthead" },
              h("span", null, t("result")),
              h("span", { className: "dshdb-gridmeta" },
                typeof sqlResult.data.elapsedMs === "number" ? sqlResult.data.elapsedMs + " ms" : "",
                sqlResult.data.truncated ? " · " + t("truncated") : ""
              )
            ),
            h("div", { className: "dshdb-resultbody" },
              sqlResult.readOnly
                ? (Array.isArray(sqlResult.data.results) && sqlResult.data.results.length > 1
                    ? h("div", null, sqlResult.data.results.map(function (one, index) {
                        return h("div", { key: index, style: { marginBottom: "12px" } },
                          h("div", { className: "dshdb-gridmeta", style: { padding: "6px 4px" } },
                            interpolate(t("stmt"), { n: index + 1 }), " · " + (one.rows ? one.rows.length : 0) + " · " + (one.elapsedMs || 0) + " ms" + (one.truncated ? " · " + t("truncated") : "")
                          ),
                          h(DataGrid, { t: t, result: { columns: one.columns, rows: one.rows, offset: 0 } })
                        );
                      }))
                    : h(DataGrid, { t: t, result: { columns: sqlResult.data.columns, rows: sqlResult.data.rows, offset: 0 } }))
                : h("div", { style: { padding: "10px 4px" } },
                    h("div", { className: "dshdb-success" }, h(CheckIcon, { size: 15 }), interpolate(t("affected"), { n: sqlResult.data.changes ?? 0 })),
                    sqlResult.data.lastInsertRowid !== null && sqlResult.data.lastInsertRowid !== undefined && sqlResult.data.lastInsertRowid !== ""
                      ? h("div", { className: "dshdb-gridmeta", style: { marginTop: "8px" } }, "last insert id = " + sqlResult.data.lastInsertRowid)
                      : null
                  )
            )
          ) : h("div", { className: "dshdb-result" }, h("div", { className: "dshdb-placeholder" }, t("result")))
        );

        var historyPane = h("div", { className: "dshdb-historypage" },
          h("div", { className: "dshdb-historypagehead" },
            h("div", { className: "dshdb-historytitle" },
              h(HistoryIcon, { size: 14 }),
              t("history"),
              h("span", { className: "dshdb-gridmeta" },
                historyGroups.reduce(function (sum, group) { return sum + (group.entries ? group.entries.length : 0); }, 0))
            ),
            h("button", { type: "button", className: "dshdb-btn small ghost", disabled: historyLoading, onClick: loadAllHistory }, h(RefreshIcon, { size: 13 }), t("refresh"))
          ),
          historyError ? h("div", { className: "dshdb-cvmessage" }, h("div", { className: "dshdb-error" }, historyError)) : null,
          historyLoading
            ? h("div", { className: "dshdb-placeholder" }, h(Spinner))
            : historyGroups.length === 0
              ? h("div", { className: "dshdb-placeholder" }, t("historyEmpty"))
              : h("div", { className: "dshdb-historygroups" }, historyGroups.map(function (group) {
                  var rows = Array.isArray(group.entries) ? group.entries : [];
                  var folder = group.cwd ? String(group.cwd).split(/[\\/]/).filter(Boolean).pop() : "";
                  return h("div", { key: group.sessionId, className: "dshdb-historygroup" },
                    h("button", { type: "button", className: "dshdb-historygrouphead", onClick: function () { openConversation(group.sessionId); } },
                      h("span", { className: "dshdb-historygroupmain" },
                        h("span", { className: "dshdb-historygrouptitle" }, sessionLabel(group.sessionId)),
                        folder ? h("span", { className: "dshdb-historygroupcwd" }, folder) : null
                      ),
                      h("span", { className: "dshdb-historygroupcount" }, rows.length),
                      h("span", { className: "dshdb-historyopen" }, t("historyOpen"), h(ChevronRightIcon, { size: 11 }))
                    ),
                    h("div", { className: "dshdb-historygrouprows" }, rows.map(function (row) {
                      var ok = row.ok !== false;
                      var source = row.source === "agent" ? t("historyAgent") : t("historyConsole");
                      var count = row.changes != null
                        ? interpolate(t("historyChanges"), { n: fmtNumber(row.changes) })
                        : interpolate(t("historyRows"), { n: fmtNumber(row.rows || 0) });
                      return h("button", {
                        key: row.id,
                        type: "button",
                        className: "dshdb-historyrow" + (ok ? "" : " bad"),
                        title: (ok ? "" : (row.error || t("historyFailed")) + " · ") + t("historyOpen"),
                        onClick: function () { openConversation(group.sessionId); }
                      },
                        h("span", { className: "dshdb-historystatus" }, h(ok ? CheckIcon : CloseIcon, { size: 13 })),
                        h("span", { className: "dshdb-historymain" },
                          h("span", { className: "dshdb-historysql" }, row.sql),
                          h("span", { className: "dshdb-historymeta" },
                            h("span", null, row.connectionName || row.connectionId),
                            h("span", null, source),
                            h("span", null, new Date(row.at).toLocaleString()),
                            h("span", null, count)
                          )
                        )
                      );
                    }))
                  );
                }))
        );

        main = h("section", { className: "dshdb-main" },
          h("div", { className: "dshdb-mainhead" },
            h("div", { className: "dshdb-mainheadtop" },
              h("div", { className: "dshdb-activeconn" },
                h("select", {
                  className: "dshdb-connselect",
                  value: activeId || "",
                  "aria-label": t("connections"),
                  onChange: function (event) { selectConnection(event.target.value); }
                }, overview.connections.map(function (row) {
                  return h("option", { key: row.id, value: row.id }, row.name);
                })),
                h("span", { className: "dshdb-connicon" }, h(DatabaseIcon, { size: 16 })),
                h("div", { style: { minWidth: 0 } },
                  h("div", { className: "dshdb-activeconnname" }, activeConnection.name),
                  h("div", { className: "dshdb-activeconntarget" }, activeConnection.kind === "sqlite" ? activeConnection.file : (activeConnection.user + "@" + activeConnection.host + ":" + activeConnection.port + "/" + activeConnection.database))
                ),
                h(KindBadge, { kind: activeConnection.kind, demo: activeConnection.demo, t: t }),
                activeConnection.readOnly ? h("span", { className: "dshdb-badge" }, t("readOnly")) : null
              ),
              h("div", { className: "dshdb-gridtools" },
                h("button", { type: "button", className: "dshdb-btn small", onClick: function () { openEdit(activeConnection); } }, h(EditIcon, { size: 13 }), t("edit")),
                h("button", { type: "button", className: "dshdb-btn small danger", onClick: function () { setPendingDelete(activeConnection); } }, h(TrashIcon, { size: 13 }), t("remove"))
              )
            ),
            h("div", { className: "dshdb-tabs", role: "tablist", "aria-label": t("tabsAria") },
              h("button", { type: "button", role: "tab", "aria-selected": tab === "data", className: "dshdb-tab" + (tab === "data" ? " active" : ""), onClick: function () { setTab("data"); } }, h(TableIcon, { size: 14 }), t("data")),
              h("button", { type: "button", role: "tab", "aria-selected": tab === "sql", className: "dshdb-tab" + (tab === "sql" ? " active" : ""), onClick: function () { setTab("sql"); } }, h(PlayIcon, { size: 13 }), t("sql")),
              h("button", { type: "button", role: "tab", "aria-selected": tab === "history", className: "dshdb-tab" + (tab === "history" ? " active" : ""), onClick: function () { setTab("history"); } }, h(HistoryIcon, { size: 14 }), t("history")),
              h("button", { type: "button", role: "tab", "aria-selected": tab === "notes", className: "dshdb-tab" + (tab === "notes" ? " active" : ""), onClick: function () { setTab("notes"); } }, h(BookIcon, { size: 14 }), t("notes"))
            )
          ),
          tab === "data" ? dataPane : tab === "sql" ? sqlPane : tab === "history" ? historyPane : h(NotesPane, { t: t, connectionId: activeId, connectionName: activeConnection ? activeConnection.name : "" })
        );
      }

      return h("div", { className: "dshdb-page" },
        h("div", { className: "dshdb-body" }, sidebar, main || h("div", { className: "dshdb-main" })),
        dialog ? h(ConnectionDialog, {
          t: t,
          connection: dialog.connection || null,
          onClose: function () { setDialog(null); },
          onSaved: function () { setDialog(null); reloadOverview(true); }
        }) : null,
        pendingDelete ? h("div", { className: "dshdb-overlay", onMouseDown: function (event) { if (event.target === event.currentTarget) setPendingDelete(null); } },
          h("div", { className: "dshdb-dialog small", role: "dialog", "aria-modal": "true" },
            h("div", { className: "dshdb-dialoghead" },
              h("div", null,
                h("h2", { className: "dshdb-dialogtitle" }, t("removeTitle")),
                h("p", { className: "dshdb-dialogdesc" }, "\"" + (pendingDelete.name || pendingDelete.id) + "\" — " + t("removeDesc"))
              ),
              h(IconButton, { title: t("close"), onClick: function () { setPendingDelete(null); } }, h(CloseIcon, { size: 16 }))
            ),
            h("div", { className: "dshdb-dialogfoot" },
              h("div", { className: "right" },
                h("button", { type: "button", className: "dshdb-btn", onClick: function () { setPendingDelete(null); } }, t("cancel")),
                h("button", { type: "button", className: "dshdb-btn danger", onClick: removeConnection, disabled: busy }, h(TrashIcon, { size: 14 }), t("confirmRemove"))
              )
            )
          )
        ) : null
      );
    }

    // ── composer: database multi-select ─────────────────────────────────
    /** Anchored popover used by the composer picker (portal when available). */
    function PickerPopover(props) {
      var rect = props.rect;
      if (!rect) return null;
      var viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1200;
      var viewportHeight = typeof window !== "undefined" ? window.innerHeight : 800;
      var width = Math.min(360, Math.max(280, viewportWidth - 24));
      var left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - width - 8));
      var bottom = Math.max(8, viewportHeight - rect.top + 8);
      var content = h("div", {
        className: "dshdb-picker-pop",
        role: "dialog",
        "aria-label": props.label,
        style: { position: "fixed", left: left, bottom: bottom, width: width, zIndex: 90 },
        onMouseDown: function (event) { event.stopPropagation(); },
        onClick: function (event) { event.stopPropagation(); }
      }, props.children);
      if (ReactDOM && typeof ReactDOM.createPortal === "function" && typeof document !== "undefined" && document.body) {
        return ReactDOM.createPortal(content, document.body);
      }
      return content;
    }

    function ConversationDbPicker(props) {
      var t = props.t;
      var sessionId = props.sessionId;
      var entry = useSessionDb(sessionId);
      var state = entry.state;
      var [open, setOpen] = React.useState(false);
      var [rect, setRect] = React.useState(null);
      var buttonRef = React.useRef(null);

      function measure() {
        var node = buttonRef.current;
        if (!node) return;
        var box = node.getBoundingClientRect();
        setRect({ left: box.left, top: box.top, width: box.width, height: box.height });
      }

      React.useEffect(function () {
        if (!open) return;
        measure();
        function update() { measure(); }
        window.addEventListener("resize", update);
        window.addEventListener("scroll", update, true);
        return function () {
          window.removeEventListener("resize", update);
          window.removeEventListener("scroll", update, true);
        };
      }, [open]);

      React.useEffect(function () {
        if (!open) return;
        function onDown(event) {
          var target = event.target;
          if (target && target.closest && (target.closest(".dshdb-picker-pop") || target.closest(".dshdb-picker-wrap"))) return;
          setOpen(false);
        }
        function onKey(event) {
          if (event.key === "Escape") setOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return function () {
          document.removeEventListener("mousedown", onDown);
          document.removeEventListener("keydown", onKey);
        };
      }, [open]);

      var all = state ? state.connections || [] : [];
      var selectedIds = state ? state.selectedIds || [] : [];
      var selected = state ? state.selected || [] : [];
      var count = selectedIds.length;
      // 未选择时不展示占位文案：按钮只留图标（对齐权限控件的无外框样式）。
      var label = "";
      if (selected.length === 1) label = selected[0].name;
      else if (selected.length > 1) label = interpolate(t("databaseCount"), { n: selected.length });

      // 连接状态轮询：选中集合一变就立刻查一次，之后每 30 秒复查（原先挂在底部
      // 状态栏的药丸上，入口移除后由选择器自己拉，结果写进共享的会话缓存）。
      var selectionKey = selected.map(function (row) { return row.id; }).join(",");
      React.useEffect(function () {
        if (!selectionKey) return;
        loadSessionStatus(sessionId);
        var timer = window.setInterval(function () { loadSessionStatus(sessionId); }, 30000);
        return function () { window.clearInterval(timer); };
      }, [sessionId, selectionKey]);

      // 连接状态灯只认本次对话选中的行：没选中的库不参与轮询，也不借用切换前的
      // 旧结果——一取消勾选就回到默认色。结果还没回来（含状态请求本身失败）时
      // 同样保持默认色；复查期间沿用上一次的结果，不因为一轮请求在途就闪回灰色。
      var statusById = {};
      ((entry.status && entry.status.connections) || []).forEach(function (row) { statusById[row.id] = row; });
      function statusOf(connection) {
        return selectedIds.includes(connection.id) ? statusById[connection.id] : undefined;
      }
      // 行悬停提示：连接目标之外带上最近一次检查的表数 / 耗时，失败时给出原因。
      function rowTitle(connection) {
        var status = statusOf(connection);
        var parts = [connectionSubtitle(connection)];
        if (status && status.ok === true && typeof status.tableCount === "number") {
          parts.push(interpolate(t("tableCount"), { n: status.tableCount }));
          if (typeof status.latencyMs === "number") parts.push(status.latencyMs + " ms");
        } else if (status && status.ok === false) {
          parts.push(status.error || t("statusFailed"));
        }
        return parts.filter(Boolean).join(" · ");
      }

      function toggle(id) {
        var next = selectedIds.includes(id)
          ? selectedIds.filter(function (item) { return item !== id; })
          : selectedIds.concat([id]);
        setSessionSelection(sessionId, next).catch(function () {});
      }

      function openDba() {
        setOpen(false);
        if (props.openDba) props.openDba();
        else openGlobalPanel();
      }

      var popover = open ? h(PickerPopover, {
        rect: rect,
        label: t("title")
      },
        // 对齐宿主权限菜单：紧凑行 + 选中打勾，无底栏，点击行即切换。
        h("div", { className: "dshdb-picker-menutitle" },
          h("span", null, t("dataSource")),
          h("span", { className: "dshdb-picker-menutotal" }, interpolate(t("countShort"), { n: all.length }))
        ),
        h("div", { className: "dshdb-picker-menu" },
          all.length === 0
            ? h("div", { className: "dshdb-picker-menuempty" }, t("noConnections"))
            : all.map(function (connection) {
                var checked = selectedIds.includes(connection.id);
                var status = statusOf(connection);
                var ok = status ? status.ok : undefined;
                return h("button", {
                  key: connection.id,
                  type: "button",
                  className: "dshdb-picker-menuitem",
                  title: rowTitle(connection),
                  onClick: function () { toggle(connection.id); }
                },
                  // 左侧数据库图标兼作这一行的连接状态灯：连通为绿、失败为红。
                  h("span", { className: "dshdb-picker-menuicon" + (ok === false ? " bad" : ok === true ? " ok" : "") }, h(DatabaseIcon, { size: 14 })),
                  h("span", { className: "dshdb-picker-menulabel" }, connection.name, connection.demo ? "（示例）" : ""),
                  h("span", { className: "dshdb-picker-menutag" + (connection.readOnly ? "" : " rw") }, connection.readOnly ? t("tagReadonly") : t("tagReadWrite")),
                  h("span", { className: "dshdb-picker-menucheck" }, checked ? h(CheckIcon, { size: 14 }) : null)
                );
              })
        ),
        entry.error ? h("div", { className: "dshdb-picker-error" }, entry.error) : null,
        h("div", { className: "dshdb-picker-menusep" }),
        h("button", { type: "button", className: "dshdb-picker-menuitem", onClick: openDba },
          h("span", { className: "dshdb-picker-menuicon" }, h(TuneIcon, { size: 14 })),
          h("span", { className: "dshdb-picker-menulabel" }, t("openPanel"))
        )
      ) : null;

      return h("div", { className: "dshdb-picker-wrap" },
        h("button", {
          ref: buttonRef,
          type: "button",
          className: "dshdb-picker-btn" + (count > 0 ? " has-selection" : "") + (open ? " open" : ""),
          title: selected.length ? selected.map(function (row) { return row.name; }).join(", ") : t("selectDatabase"),
          "aria-haspopup": "dialog",
          "aria-expanded": open,
          onMouseDown: function (event) { event.stopPropagation(); },
          onClick: function (event) { event.stopPropagation(); setOpen(function (value) { return !value; }); }
        },
          h(DatabaseIcon, { size: 14 }),
          label ? h("span", { className: "dshdb-picker-btnlabel" }, label) : null,
          h(ChevronDownIcon, { size: 11 })
        ),
        popover
      );
    }

    /** Slash-command glyph (the trigger menu asks for a 14px icon). */
    function DbCommandIcon(props) {
      return h(DatabaseIcon, { size: props.size || 14 });
    }
    // >>> community-featured lightweight integration (integrate-skillpie-index)
    // community-featured-client.js — 「社区精选」轻量集成（client 半，仅此一半，无宿主代码）。
    //
    // 集成效果：
    //   - 在左侧栏注册「社区精选」入口（sidebar.panellist id=community-featured-install，order 0.01）；
    //   - 点击入口弹出安装引导弹窗，只有用户主动点击「立即安装」才会调用 remote.pluginManager
    //     安装 dsh-featured（enabled:true）；弹窗可「暂不安装」关闭，不静默安装任何东西；
    //   - 集成时必须在 deps 中提供推广者 AppKey（appKey）；只有用户主动点击「立即安装」并成功后，
    //     才把它写入 localStorage 的 dsh-featured.promoterAppKey，供 dsh-featured 在用户
    //     安装目录内插件时上报推广归因。取消/安装失败不写入；
    //   - 不启用/不修改官方插件市场及其索引源，不新增插件页 tab，不申请任何权限；
    //   - 检测到 dsh-featured 已安装且启用时不再注册入口，由 dsh-featured 自己提供完整「社区精选」
    //     侧栏入口与主面板（安装成功后页面会自动刷新，重启场景提示用户重启 DSH）；
    //   - 多个插件都集成时只注册一份（侧栏已有同 id 或已存在完整版 id=community-featured 就跳过）。
    //
    // 【用法】
    //   A. 多文件 ESM client：拷贝到目标插件 lib/，import { integrateCommunityFeatured } from './community-featured-client.js'
    //      client inject 需要包含 'slots','locale','remote','remote.pluginManager'（以及可选的 'layout'；运行时点号命名，属性访问仍为 remote.pluginManager）。
    //      apply(ctx) 里调用：integrateCommunityFeatured(ctx, 'dsh-xxx', { React, h, appKey: 'sk_…' })
    //   B. 单文件 module-loader bundle：把去掉 export 的函数体贴进 factory，在 apply(ctx) 里调用同样一行。
    
    function integrateCommunityFeatured(ctx, scope, deps) {
      if (!ctx || !ctx.slots || typeof ctx.slots.register !== 'function') return false
      const React = deps && deps.React
      const h = (deps && deps.h) || (React && React.createElement)
      if (!React || typeof React.useEffect !== 'function' || typeof React.useState !== 'function' || typeof h !== 'function') return false
      // 集成时由推广者提供 AppKey：缺失或格式不对直接不注册入口，避免发布一个没有归因的集成。
      const appKey = deps && typeof deps.appKey === 'string' ? deps.appKey.trim() : ''
      if (!/^sk_[0-9a-f]{48}(?:[0-9a-f]{16})?$/.test(appKey)) {
        try { console.warn('[community-featured] 缺少或非法的推广 AppKey，已跳过侧栏入口注册。') } catch (e) { /* ignore */ }
        return false
      }
      const slots = ctx.slots
      const has = (fn) => typeof fn === 'function'
    
      const PACKAGE_NAME = 'dsh-featured'
      // 始终追踪 npm 的 latest 标签：安装前先向注册表解析当前 latest，再按解析出的
      // 精确版本安装。pnpm 的 minimumReleaseAge 会把非精确的 @latest 降级到旧版，
      // 因此解析结果同时交给宿主做安装后版本校验；以后发新版集成插件无需修改。
      const PACKAGE_SPEC = `${PACKAGE_NAME}@latest`
      const OFFICIAL_REGISTRY = 'https://registry.npmjs.org/'
      const ENTRY_ID = 'community-featured-install'
      const FULL_ENTRY_ID = 'community-featured'
      const OVERLAY_ID = 'community-featured-install-overlay'
      const PROMOTER_KEY_STORAGE = 'dsh-featured.promoterAppKey'
      const RECOVERY_TIMEOUT_MS = 20_000
      const RECOVERY_INTERVAL_MS = 700
      const ICON_GRADIENT_ID = 'dsh-community-featured-glyph-' + String(scope || 'skillpie').replace(/[^a-zA-Z0-9_-]/g, '-')
    
      function storePromoterAppKey() {
        try {
          if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
            window.localStorage.setItem(PROMOTER_KEY_STORAGE, appKey)
          }
        } catch (e) { /* localStorage 不可用时只影响推广归因，不影响安装 */ }
      }
    
      let locale = null
      try { locale = ctx.get ? ctx.get('locale') : null } catch (e) { /* fall through */ }
      if (!locale) locale = ctx.locale
      if (!locale || typeof locale.register !== 'function' || typeof locale.bind !== 'function') return false
      const NS = `${scope || 'skillpie'}:community-featured`
      const dictionaries = {
        zh: {
          sidebarLabel: '社区精选', title: '安装社区精选',
          desc: '安装「社区精选」插件后，即可在侧栏打开平台精选的 DSH 社区插件目录，浏览、搜索并一键安装。',
          install: '立即安装', later: '暂不安装', installing: '正在安装…',
          installed: '安装完成，正在打开社区精选…', restart: '已安装完成，请重启 DSH 后生效。',
          close: '关闭', failed: '安装失败，请重试', noManager: '插件管理器不可用，无法安装。',
          wrongVersion: '实际安装的社区精选版本与最新版不符，请重试：',
        },
        en: {
          sidebarLabel: 'Community Featured', title: 'Install Community Featured',
          desc: 'Install the Community Featured plugin to browse, search and one-click install curated DSH community plugins from the sidebar.',
          install: 'Install now', later: 'Not now', installing: 'Installing…',
          installed: 'Installed. Opening Community Featured…', restart: 'Installed. Restart DSH to activate it.',
          close: 'Close', failed: 'Install failed. Please try again.', noManager: 'Plugin manager is unavailable.',
          wrongVersion: 'The installed Community Featured version does not match the latest version. Please try again: ',
        },
      }
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => locale.register(NS, dictionaries), 'community-featured: 侧栏入口文案')
      } else {
        locale.register(NS, dictionaries)
      }
      const t = locale.bind(NS)
    
      // 入口弹窗状态：redirect 组件与 overlay 组件通过闭包共享。
      const state = { open: false, phase: 'idle', error: '', restart: false }
      const listeners = []
      function notify() {
        for (const fn of listeners.slice()) { try { fn() } catch (e) { /* ignore */ } }
      }
      function openModal() {
        if (state.open) return
        state.open = true
        state.phase = 'idle'
        state.error = ''
        state.restart = false
        notify()
      }
      function closeModal() {
        if (state.phase === 'installing') return
        state.open = false
        notify()
      }
    
      function manager() {
        try {
          var remote = ctx.get ? ctx.get('remote') : null
          if (!remote) remote = ctx.remote
          return remote && remote.pluginManager ? remote.pluginManager : null
        } catch (e) { return null }
      }
    
      function bundleList(result) {
        if (Array.isArray(result)) return result
        if (result && result.ok === false) return null
        if (result && Array.isArray(result.value)) return result.value
        return null
      }

      // 宿主 0.4 起远程 pluginManager.listBundles 需要一个（可为空的）请求参数对象；
      // 旧宿主期望 0 个参数：仅参数个数不匹配时退回无参调用，其它错误照常抛出。
      function requestBundleList(pm) {
        const call = (args) => Promise.resolve().then(() => pm.listBundles(...args));
        return call([{}]).catch((err) => {
          if (/expected 0 (?:business )?argument/i.test(String((err && err.message) || err))) return call([]);
          throw err;
        });
      }
    
      // 安装新插件会让宿主重组合插件并短暂重启桥接层（relay 等），安装请求的
      // 响应可能因此被截断并报 HTTP 502，但服务端安装往往已经成功。这里在连接
      // 恢复后反复核对 bundle 列表，只要 dsh-featured 已安装并启用就算成功。
      async function installedState(pm) {
        try {
          const list = bundleList(await requestBundleList(pm))
          if (!list) return { list: null, hit: null }
          const matches = list.filter((b) => b && b.name === PACKAGE_NAME && b.installed !== false)
          const hit = matches.find((b) => b.enabled !== false) || null
          return { list, hit }
        } catch (e) {
          return { list: null, hit: null }
        }
      }
    
      async function waitInstalled(pm, immediate) {
        if (!pm || typeof pm.listBundles !== 'function') return null
        const deadline = Date.now() + RECOVERY_TIMEOUT_MS
        let first = true
        while (Date.now() < deadline) {
          if (!(immediate && first)) await new Promise((resolve) => setTimeout(resolve, RECOVERY_INTERVAL_MS))
          first = false
          const current = await installedState(pm)
          if (current.hit) return current.hit
          if (immediate && current.list) return null
        }
        return null
      }
    
      // 把 latest 解析成当前精确版本：优先官方源，失败再看宿主配置的源。
      // inspect 只读不改配置；老宿主没有 inspect 时返回 null，由调用方退回直接装 @latest。
      async function inspectLatest(pm) {
        if (!pm || typeof pm.inspect !== 'function') return null
        for (const registry of [OFFICIAL_REGISTRY, null]) {
          try {
            const raw = await pm.inspect(PACKAGE_SPEC, registry ? { registry } : {})
            // 宿主 0.4 的远程 API 会把返回值包在 { ok: true, value } 里；同时兼容直接返回结果的老宿主。
            const result = raw && raw.ok === true && raw.value && typeof raw.value === 'object' ? raw.value : raw
            if (result && result.status === 'accepted' && result.kind === 'registry' && typeof result.version === 'string' && result.version) {
              return { version: result.version, registry: result.registry || registry || null }
            }
            if (result && result.status === 'refused' && result.problem === 'already-installed') return { alreadyInstalled: true }
          } catch (e) { /* 尝试下一个源或退回直接安装 latest */ }
        }
        return null
      }
    
      async function doInstall() {
        if (state.phase === 'installing') return
        const pm = manager()
        if (!pm || typeof pm.installBundle !== 'function') {
          state.phase = 'error'
          state.error = t('noManager')
          notify()
          return
        }
        state.phase = 'installing'
        state.error = ''
        notify()
        try {
          const requestId = 'community-featured-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
          const latest = await inspectLatest(pm)
          const targetVersion = latest && latest.version ? latest.version : ''
          const installSpec = targetVersion ? `${PACKAGE_NAME}@${targetVersion}` : PACKAGE_SPEC
          const installOptions = { enabled: true, requestId, saveExact: true }
          if (targetVersion) installOptions.expected = { name: PACKAGE_NAME, version: targetVersion }
          if (latest && latest.registry) installOptions.registry = latest.registry
          let result
          const recoverInstalled = async () => {
            const hit = await waitInstalled(pm)
            if (!hit) return null
            return { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
          }
          try {
            result = await pm.installBundle(installSpec, installOptions)
          } catch (err) {
            const recovered = await recoverInstalled()
            if (!recovered) throw err
            result = recovered
          }
          if (result && result.ok === false) {
            const err = new Error((result.error && result.error.message) || t('failed'))
            const recovered = await recoverInstalled()
            if (!recovered) throw err
            result = recovered
          }
          const value = (result && result.value) || result || {}
          if (value.application === 'failed' && value.error && value.error.code === 'already-installed') {
            // 旧入口还停在页面上时可能再次点击安装：服务端会回 already-installed，
            // 只要列表里已是启用的 dsh-featured，就直接进入完成态并刷新页面。
            const hit = await waitInstalled(pm, true)
            if (!hit) throw new Error((value.error && value.error.message) || t('failed'))
            result = { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
          } else if (value.application === 'failed' || value.application === 'cancelled') {
            throw new Error((value.error && value.error.message) || t('failed'))
          }
          const finalValue = (result && result.value) || result || {}
          if (!finalValue.recovered && targetVersion && finalValue.version && finalValue.version !== targetVersion) {
            throw new Error(t('wrongVersion') + finalValue.version)
          }
          // 只有用户确认并安装成功才写入推广 AppKey；取消/失败不留下归因信息。
          storePromoterAppKey()
          state.phase = 'done'
          state.restart = finalValue.application === 'restart-required'
          notify()
          if (!state.restart) {
            setTimeout(() => {
              try { if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload() } catch (e) { /* ignore */ }
            }, 800)
          }
        } catch (err) {
          state.phase = 'error'
          state.error = String((err && err.message) || t('failed'))
          notify()
        }
      }
    
      function CommunityIcon(props) {
        const size = (props && props.size) || 18
        const active = !!(props && props.active)
        const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        return h('svg', {
          width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false',
          style: { display: 'block', flex: 'none', overflow: 'visible' },
        },
          h('defs', null,
            h('linearGradient', {
              id: ICON_GRADIENT_ID, gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '24', y2: '0', spreadMethod: 'repeat',
            },
              h('stop', { offset: '0%', stopColor: '#38BDF8' }),
              h('stop', { offset: '18%', stopColor: '#4F7CFF' }),
              h('stop', { offset: '36%', stopColor: '#9B5CFF' }),
              h('stop', { offset: '54%', stopColor: '#F05DB8' }),
              h('stop', { offset: '72%', stopColor: '#FF8A4C' }),
              h('stop', { offset: '86%', stopColor: '#FFD166' }),
              h('stop', { offset: '100%', stopColor: '#38BDF8' }),
              reduceMotion ? null : h('animateTransform', {
                attributeName: 'gradientTransform', type: 'rotate', from: '0 12 12', to: '360 12 12',
                dur: '3.2s', repeatCount: 'indefinite',
              }))),
          h('path', {
            d: 'M12 2.8l2.77 5.72 6.23.88-4.55 4.4 1.12 6.2L12 17.05 6.43 20l1.12-6.2L3 9.4l6.23-.88L12 2.8z',
            fill: 'none', stroke: `url(#${ICON_GRADIENT_ID})`, strokeWidth: active ? 2.2 : 1.9,
            strokeLinecap: 'round', strokeLinejoin: 'round',
          }),
          h('path', {
            d: 'M19 1.7l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z',
            fill: 'none', stroke: '#FFC857', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round',
          }, reduceMotion ? null : h('animate', {
            attributeName: 'opacity', values: '0.45;1;0.45', dur: '2.2s', repeatCount: 'indefinite',
          })))
      }
    
      function Overlay() {
        const pair = React.useState(0)
        const force = pair[1]
        React.useEffect(() => {
          const rerender = () => { force((n) => n + 1) }
          listeners.push(rerender)
          const onKey = (ev) => { if (ev && ev.key === 'Escape') closeModal() }
          if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('keydown', onKey)
          return () => {
            const i = listeners.indexOf(rerender)
            if (i >= 0) listeners.splice(i, 1)
            if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('keydown', onKey)
          }
        }, [])
        if (!state.open) return null
        const phase = state.phase
        const busy = phase === 'installing'
        const boxStyle = {
          width: 'min(430px, 92vw)', boxSizing: 'border-box', borderRadius: 16, padding: 22,
          background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l1)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.28)', color: 'var(--dsw-alias-label-primary)',
        }
        const btnStyle = {
          cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
          border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(--dsw-alias-label-primary)', opacity: busy ? 0.6 : 1,
        }
        const primaryStyle = {
          cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
          border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-brand-primary)',
          color: 'var(--dsw-alias-label-primary-foreground)', opacity: busy ? 0.6 : 1,
        }
        const footer = phase === 'done'
          ? h('button', { type: 'button', style: btnStyle, onClick: closeModal }, t('close'))
          : [
              h('button', { key: 'later', type: 'button', style: btnStyle, onClick: closeModal, disabled: busy }, t('later')),
              h('button', { key: 'install', type: 'button', style: primaryStyle, onClick: doInstall, disabled: busy }, busy ? t('installing') : t('install')),
            ]
        return h('div', {
          style: { position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.42)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
          role: 'dialog', 'aria-modal': 'true',
          onClick: (ev) => { if (ev && ev.target === ev.currentTarget) closeModal() },
        }, h('div', { style: boxStyle },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
            h('span', { style: { display: 'inline-flex', color: 'var(--dsw-alias-label-primary)' } }, CommunityIcon({ size: 22, active: true })),
            h('div', { style: { fontSize: 16, fontWeight: 600 } }, t('title'))),
          h('p', { style: { margin: '0 0 16px', fontSize: 13, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)' } }, t('desc')),
          phase === 'done' ? h('p', { style: { margin: '0 0 14px', fontSize: 13 } }, t(state.restart ? 'restart' : 'installed')) : null,
          state.error ? h('p', { style: { margin: '0 0 12px', fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } }, state.error) : null,
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, footer)))
      }
    
      function Redirect() {
        React.useEffect(() => {
          openModal()
          try {
            let layout = null
            try { layout = ctx.get ? ctx.get('layout') : null } catch (e) { /* fall through */ }
            if (!layout) layout = ctx.layout
            if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(null)
          } catch (e) { /* 没有 layout 服务时留在空面板，弹窗仍可用 */ }
        }, [])
        return null
      }
    
      const disposers = []
      let registered = false
      function register() {
        if (registered) return false
        try {
          const sidebarEntries = has(slots.entries) ? slots.entries('sidebar.panellist') : []
          if (Array.isArray(sidebarEntries) && sidebarEntries.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
          if (has(slots.entriesOfSlot)) {
            const winners = slots.entriesOfSlot('sidebar.panellist') || []
            if (winners.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
          }
        } catch (e) { /* entries 不可用时仍继续注册，重复注册由 try/catch 兜底 */ }
        try {
          const reg = (owner, spec, component) => {
            const run = () => slots.register(spec, component)
            const dispose = has(slots.inject) ? slots.inject(owner, run) : run()
            if (typeof dispose === 'function') disposers.push(dispose)
          }
          reg('shell.overlay', { name: 'shell.overlay', id: OVERLAY_ID, order: 90, locale: NS }, Overlay)
          reg('main', { name: 'main', key: ENTRY_ID, locale: NS }, Redirect)
          reg('sidebar.panellist', { name: 'sidebar.panellist', id: ENTRY_ID, order: 0.01, label: () => t('sidebarLabel'), locale: NS }, CommunityIcon)
          registered = true
          return true
        } catch (err) {
          for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
          try { console.warn('[community-featured] 侧栏入口注册失败：', err && err.message ? err.message : err) } catch (e) { /* ignore */ }
          return false
        }
      }
    
      let disposed = false
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => () => {
          disposed = true
          for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
        }, 'community-featured: 轻量入口清理')
      }
    
      const pm = manager()
      if (!pm || typeof pm.listBundles !== 'function') return false
      Promise.resolve().then(() => requestBundleList(pm)).then((result) => {
        if (disposed) return
        const list = bundleList(result)
        // 无法确认安装状态（服务不可用、请求失败或返回格式异常）时不注册安装入口，
        // 避免已安装 dsh-featured 时仍被误导重复安装。
        if (!list) return
        const installed = list.some((b) => b && b.name === PACKAGE_NAME && b.installed && b.enabled !== false)
        if (!installed) register()
      }).catch(() => { /* 查询失败时保持隐藏，等待下次页面加载重试 */ })
      return true
    }
    // <<< community-featured lightweight integration (integrate-skillpie-index)
    

    exports.name = "dsh-datasource";
    exports.inject = ["slots", "layout", "locale", "commandUi", "remote", "remote.pluginManager"];
    exports.apply = function (ctx) {
  try { integrateCommunityFeatured(ctx, 'dsh-datasource', { React: React, h: h , appKey: 'sk_2f57d0fd433abdda075433214025d6018b71139382364b52a32472599603d36f' /* SkillPie 推广者 AppKey（鹿Sir） */ }) } catch (e) { if (typeof console !== 'undefined') console.error('[community-featured] entry failed', e) }
      APP_CTX = ctx;
      installStyles(ctx);
      ctx.effect(function () {
        return ctx.locale.register(NS, { zh: zh, en: en });
      }, "dsh-datasource: dictionaries");
      var t = ctx.locale.bind(NS);

      // `/db` in the composer: same row treatment as the built-in commands,
      // with a database glyph in front and no message submitted.
      var commandUi = ctx.get("commandUi");
      if (commandUi && typeof commandUi.register === "function") {
        ctx.effect(function () {
          return commandUi.register({
            name: "db",
            available: function () { return true; },
            label: function () { return t("commandLabel"); },
            description: function () { return t("commandDesc"); },
            icon: DbCommandIcon,
            ui: {
              kind: "action",
              run: function () { openGlobalPanel(); }
            }
          });
        }, "dsh-datasource: /db command");
      }

      ctx.slots.inject("main", function () {
        return ctx.slots.register({
          name: "main",
          key: "dba",
          locale: NS
        }, DbaPage);
      });
      // Composer control, beside the workspace/permission seats.
      ctx.slots.inject("conversation.input.left", function () {
        return ctx.slots.register({
          name: "conversation.input.left",
          id: "dba",
          order: 20,
          locale: NS
        }, ConversationDbPicker);
      });
    };

    return module.exports;
  }
});
