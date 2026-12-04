(function () {
  "use strict";

  const Elements = {
    httpTab: document.getElementById("http-tab-button"),
    portTab: document.getElementById("port-tab-button"),
    httpPanel: document.getElementById("http-tab-panel"),
    portPanel: document.getElementById("port-tab-panel"),
    httpTabCount: document.getElementById("http-tab-count"),
    portTabCount: document.getElementById("port-tab-count"),
    search: document.getElementById("http-global-search"),
    searchClear: document.getElementById("http-search-clear"),
    categoryFilters: document.querySelectorAll("[data-http-category]"),
    httpResultCount: document.getElementById("http-result-count"),
    httpGrid: document.getElementById("http-status-grid"),
    httpEmpty: document.getElementById("http-empty"),
    httpEmptyHint: document.getElementById("http-empty-hint"),
    portResultCount: document.getElementById("port-result-count"),
    portTableBody: document.getElementById("port-table-body"),
    portEmpty: document.getElementById("port-empty"),
    portEmptyHint: document.getElementById("port-empty-hint"),
  };

  const State = {
    activeTab: "http",
    category: "all",
    query: "",
  };

  const CATEGORY_META = {
    "1xx": { label: "信息", color: "slate" },
    "2xx": { label: "成功", color: "green" },
    "3xx": { label: "重定向", color: "blue" },
    "4xx": { label: "客户端错误", color: "amber" },
    "5xx": { label: "服务端错误", color: "rose" },
  };

  const HTTP_STATUSES = [
    {
      code: 100,
      name: "Continue",
      zh: "继续",
      summary: "服务器已收到请求头，客户端可以继续发送请求体。",
      causes: ["Expect: 100-continue 协商流程", "大请求体上传前的握手阶段"],
      tips: ["确认代理服务器是否透传 Expect 头", "若超时，检查代理和网关对 100 响应的支持"],
    },
    {
      code: 101,
      name: "Switching Protocols",
      zh: "切换协议",
      summary: "服务器接受客户端协议切换请求。",
      causes: ["WebSocket 握手升级", "HTTP/2 或其他协议升级"],
      tips: ["检查 Upgrade 与 Connection 请求头", "确认代理支持 WebSocket 长连接"],
    },
    {
      code: 200,
      name: "OK",
      zh: "请求成功",
      summary: "请求已被成功处理，响应体包含业务结果。",
      causes: ["正常返回", "查询或更新操作成功"],
      tips: ["HTTP 成功不代表业务成功，应同时检查业务 code", "核对响应体与请求 ID"],
    },
    {
      code: 201,
      name: "Created",
      zh: "已创建",
      summary: "请求成功并创建了新资源。",
      causes: ["POST 创建资源成功", "数据库插入或文件上传完成"],
      tips: ["检查 Location 响应头是否指向新资源", "重复提交时确认业务是否做了幂等处理"],
    },
    {
      code: 202,
      name: "Accepted",
      zh: "已接受",
      summary: "请求已接受但尚未完成处理，通常用于异步任务。",
      causes: ["任务进入队列", "后台批处理或消息异步消费"],
      tips: ["查询任务状态接口或消息队列", "检查异步任务是否真正开始执行"],
    },
    {
      code: 204,
      name: "No Content",
      zh: "无内容",
      summary: "请求成功，但响应不包含实体内容。",
      causes: ["DELETE 成功", "PUT/PATCH 成功但无需返回内容"],
      tips: ["204 不应返回响应体", "前端不要继续尝试解析 JSON"],
    },
    {
      code: 206,
      name: "Partial Content",
      zh: "部分内容",
      summary: "服务器返回了资源的一部分。",
      causes: ["Range 分段请求", "音视频拖拽播放", "断点续传"],
      tips: ["检查 Range 与 Content-Range 响应头", "确认文件大小与分段范围是否一致"],
    },
    {
      code: 301,
      name: "Moved Permanently",
      zh: "永久移动",
      summary: "资源已永久迁移，客户端应使用新地址。",
      causes: ["域名或路径永久迁移", "HTTPS 强制跳转"],
      tips: ["检查 Location 响应头", "确认缓存清除后仍跳转到正确地址"],
    },
    {
      code: 302,
      name: "Found",
      zh: "临时移动",
      summary: "资源临时位于其他地址。",
      causes: ["登录后临时跳转", "网关临时重定向"],
      tips: ["检查 Location 和重定向循环", "跨域重定向时确认 CORS 配置"],
    },
    {
      code: 304,
      name: "Not Modified",
      zh: "未修改",
      summary: "缓存资源仍然有效，服务器无需返回完整内容。",
      causes: ["If-None-Match 与 ETag 匹配", "If-Modified-Since 未发生变化"],
      tips: ["确认浏览器缓存策略", "检查 ETag/Last-Modified 是否被代理错误修改"],
    },
    {
      code: 307,
      name: "Temporary Redirect",
      zh: "临时重定向",
      summary: "请求方法与请求体应保持不变并重定向到新地址。",
      causes: ["API 临时迁移", "负载均衡重定向"],
      tips: ["检查 Location 地址", "确认客户端支持保持原方法和请求体"],
    },
    {
      code: 308,
      name: "Permanent Redirect",
      zh: "永久重定向",
      summary: "资源永久迁移且请求方法必须保持不变。",
      causes: ["API 版本迁移", "域名永久替换"],
      tips: ["更新客户端与服务配置", "检查 Location 是否包含正确协议和域名"],
    },
    {
      code: 400,
      name: "Bad Request",
      zh: "错误请求",
      summary: "服务器无法理解或接受客户端请求。",
      causes: ["请求体 JSON 语法错误", "缺少必填参数", "URL 或请求头格式不合法"],
      tips: ["查看响应体中的错误详情", "检查 Content-Type 与请求体格式"],
    },
    {
      code: 401,
      name: "Unauthorized",
      zh: "未认证",
      summary: "请求缺少有效身份认证信息。",
      causes: ["未携带 Token 或 Cookie", "Token 过期或签名无效"],
      tips: ["检查 Authorization 请求头", "确认 Token 有效期、签发方和时钟偏差"],
    },
    {
      code: 403,
      name: "Forbidden",
      zh: "禁止访问",
      summary: "身份已识别，但没有访问资源的权限。",
      causes: ["用户权限不足", "IP 或来源被限制", "跨域 CORS 预检被拒绝"],
      tips: ["检查角色与资源权限", "核对 CORS 来源、方法和预检响应", "检查 WAF/Nginx allow-deny 规则"],
    },
    {
      code: 404,
      name: "Not Found",
      zh: "未找到",
      summary: "服务器找不到请求的资源或路由。",
      causes: ["URL 路径拼写错误", "静态文件不存在", "后端路由未注册"],
      tips: ["核对请求路径与 HTTP 方法", "检查反向代理是否改了路径", "查看应用路由表和部署版本"],
    },
    {
      code: 405,
      name: "Method Not Allowed",
      zh: "方法不允许",
      summary: "目标资源不支持当前 HTTP 方法。",
      causes: ["用 GET 请求 POST 接口", "CORS 预检请求未允许该方法"],
      tips: ["检查路由允许的方法", "查看 Allow 响应头", "确认代理没有把方法改写"],
    },
    {
      code: 408,
      name: "Request Timeout",
      zh: "请求超时",
      summary: "客户端未在服务器允许时间内完成请求。",
      causes: ["网络连接不稳定", "请求体上传过慢", "网关超时配置过短"],
      tips: ["检查客户端网络与上传耗时", "查看网关 timeout 配置", "重试前排查连接池和 DNS"],
    },
    {
      code: 409,
      name: "Conflict",
      zh: "资源冲突",
      summary: "请求与资源当前状态发生冲突。",
      causes: ["重复创建唯一资源", "乐观锁版本冲突", "并发修改同一数据"],
      tips: ["检查唯一索引与幂等键", "返回当前版本信息供客户端重试", "检查并发事务处理"],
    },
    {
      code: 413,
      name: "Content Too Large",
      zh: "请求体过大",
      summary: "请求体超过服务器或代理允许的大小。",
      causes: ["上传文件超过限制", "Nginx client_max_body_size 过小", "应用层 body 限制"],
      tips: ["检查 Nginx/网关请求体配置", "确认框架上传大小限制", "改用分片上传或对象存储直传"],
    },
    {
      code: 415,
      name: "Unsupported Media Type",
      zh: "媒体类型不支持",
      summary: "服务器不支持请求体使用的媒体类型。",
      causes: ["Content-Type 缺失或错误", "上传格式不在白名单"],
      tips: ["确认 Content-Type，例如 application/json", "检查框架解析器和文件类型校验"],
    },
    {
      code: 422,
      name: "Unprocessable Content",
      zh: "请求语义错误",
      summary: "请求格式正确，但字段内容或结构无法通过业务校验。",
      causes: ["FastAPI/Pydantic 参数校验失败", "字段类型或必填项不符合定义", "嵌套对象结构错误"],
      tips: ["查看响应中的 loc、msg、type 字段", "核对前后端请求模型", "检查字段类型、枚举和嵌套关系"],
    },
    {
      code: 429,
      name: "Too Many Requests",
      zh: "请求过多",
      summary: "客户端在给定时间内发送了过多请求。",
      causes: ["触发 API 限流", "同一 IP 或账号频控", "爬虫或循环重试"],
      tips: ["读取 Retry-After 响应头", "加入指数退避与随机抖动", "检查共享 IP、账号维度和限流阈值"],
    },
    {
      code: 500,
      name: "Internal Server Error",
      zh: "服务器内部错误",
      summary: "服务器处理请求时发生未预期异常。",
      causes: ["代码抛出未捕获异常", "数据库连接或查询失败", "环境变量或依赖缺失"],
      tips: ["通过请求 ID 查看后端堆栈", "检查数据库、缓存和外部依赖", "确认部署版本与环境变量"],
    },
    {
      code: 501,
      name: "Not Implemented",
      zh: "未实现",
      summary: "服务器不支持完成请求所需的功能。",
      causes: ["方法或能力尚未实现", "网关不支持该请求特性"],
      tips: ["检查服务版本和功能开关", "确认代理是否支持该 HTTP 能力"],
    },
    {
      code: 502,
      name: "Bad Gateway",
      zh: "网关错误",
      summary: "网关或代理从上游服务收到了无效响应。",
      causes: ["Nginx 后端服务未启动", "上游端口配置错误", "后端进程崩溃或协议不匹配"],
      tips: ["检查 Nginx upstream 与端口", "确认后端进程和健康检查", "查看代理与后端错误日志"],
    },
    {
      code: 503,
      name: "Service Unavailable",
      zh: "服务不可用",
      summary: "服务器暂时无法处理请求，通常可稍后重试。",
      causes: ["服务过载或维护", "健康检查失败", "线程池或连接池耗尽"],
      tips: ["检查实例健康状态与扩容", "查看 CPU、内存和连接池指标", "确认 Retry-After 与降级策略"],
    },
    {
      code: 504,
      name: "Gateway Timeout",
      zh: "网关超时",
      summary: "网关等待上游服务响应超时。",
      causes: ["Nginx proxy_read_timeout 过短", "后端接口执行过慢", "上游服务网络不可达"],
      tips: ["检查代理 timeout 配置", "定位慢查询和慢依赖", "确认后端仍在处理或已超时中断"],
    },
  ].map((item) => ({
    ...item,
    category: `${Math.floor(item.code / 100)}xx`,
  }));

  const PORTS = [
    { port: 22, service: "SSH", protocol: "TCP", purpose: "安全远程登录、Git over SSH 和服务器文件传输。" },
    { port: 53, service: "DNS", protocol: "TCP / UDP", purpose: "域名解析与 DNS 查询服务。" },
    { port: 80, service: "HTTP", protocol: "TCP", purpose: "标准 HTTP Web 服务与反向代理入口。" },
    { port: 443, service: "HTTPS", protocol: "TCP", purpose: "TLS 加密的 HTTPS Web 服务入口。" },
    { port: 1433, service: "Microsoft SQL Server", protocol: "TCP", purpose: "SQL Server 默认数据库连接端口。" },
    { port: 1521, service: "Oracle Database", protocol: "TCP", purpose: "Oracle 监听器默认数据库连接端口。" },
    { port: 3000, service: "Node.js / React Dev", protocol: "TCP", purpose: "Node 服务和前端开发服务器常用端口。" },
    { port: 3306, service: "MySQL", protocol: "TCP", purpose: "MySQL 与 MariaDB 默认数据库连接端口。" },
    { port: 5000, service: "Flask", protocol: "TCP", purpose: "Flask 开发服务器的常见默认端口。" },
    { port: 5173, service: "Vite", protocol: "TCP", purpose: "Vite 前端开发服务器默认端口。" },
    { port: 5432, service: "PostgreSQL", protocol: "TCP", purpose: "PostgreSQL 默认数据库连接端口。" },
    { port: 5672, service: "RabbitMQ AMQP", protocol: "TCP", purpose: "RabbitMQ 消息收发与 AMQP 协议端口。" },
    { port: 6379, service: "Redis", protocol: "TCP", purpose: "Redis 缓存、消息与数据结构服务端口。" },
    { port: 8000, service: "FastAPI / Django", protocol: "TCP", purpose: "常见 Python Web 开发服务器端口。" },
    { port: 8080, service: "Tomcat / HTTP Proxy", protocol: "TCP", purpose: "Java Web 容器、代理或其他备选 HTTP 端口。" },
    { port: 9000, service: "PHP-FPM / MinIO", protocol: "TCP", purpose: "PHP FastCGI 服务或 MinIO API 控制端口。" },
    { port: 9092, service: "Apache Kafka", protocol: "TCP", purpose: "Kafka Broker 客户端连接默认端口。" },
    { port: 9200, service: "Elasticsearch", protocol: "TCP", purpose: "Elasticsearch HTTP REST API 端口。" },
    { port: 15672, service: "RabbitMQ Management", protocol: "TCP", purpose: "RabbitMQ 管理后台与 HTTP API 端口。" },
    { port: 27017, service: "MongoDB", protocol: "TCP", purpose: "MongoDB 数据库默认连接端口。" },
  ];

  function normalize(value) {
    return String(value).toLocaleLowerCase("zh-CN");
  }

  function httpSearchText(item) {
    return normalize([
      item.code,
      item.name,
      item.zh,
      item.summary,
      CATEGORY_META[item.category].label,
      ...item.causes,
      ...item.tips,
    ].join(" "));
  }

  function portSearchText(item) {
    return normalize([
      item.port,
      item.service,
      item.protocol,
      item.purpose,
    ].join(" "));
  }

  HTTP_STATUSES.forEach((item) => {
    item.searchText = httpSearchText(item);
  });
  PORTS.forEach((item) => {
    item.searchText = portSearchText(item);
  });

  function getHttpMatches({ includeCategory = true } = {}) {
    return HTTP_STATUSES.filter((item) => {
      const categoryMatches = !includeCategory || State.category === "all" || item.category === State.category;
      const queryMatches = !State.query || item.searchText.includes(State.query);
      return categoryMatches && queryMatches;
    });
  }

  function getPortMatches() {
    return PORTS.filter((item) => !State.query || item.searchText.includes(State.query));
  }

  function createList(title, items) {
    const block = document.createElement("div");
    block.className = "http-detail-block";
    const heading = document.createElement("p");
    heading.className = "http-detail-title";
    heading.textContent = title;
    const list = document.createElement("ul");
    list.className = "http-detail-list";
    items.forEach((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      list.appendChild(item);
    });
    block.append(heading, list);
    return block;
  }

  function renderHttpStatuses() {
    const matches = getHttpMatches();
    Elements.httpGrid.replaceChildren();
    Elements.httpResultCount.textContent = `${matches.length} 个状态码`;
    Elements.httpEmpty.classList.toggle("hidden", matches.length > 0);
    Elements.httpGrid.classList.toggle("hidden", matches.length === 0);

    if (matches.length === 0) {
      const otherCount = getPortMatches().length;
      Elements.httpEmptyHint.textContent = otherCount > 0 && State.query
        ? `网络端口中有 ${otherCount} 个匹配，切换到“常用网络端口”查看`
        : "尝试修改关键词或分类";
      return;
    }

    const fragment = document.createDocumentFragment();
    matches.forEach((item) => {
      const card = document.createElement("article");
      card.className = `http-status-card is-${item.category}`;

      const head = document.createElement("div");
      head.className = "http-status-head";
      const badge = document.createElement("span");
      badge.className = "http-code-badge";
      badge.textContent = String(item.code);
      const category = document.createElement("span");
      category.className = "http-status-name";
      category.textContent = CATEGORY_META[item.category].label;
      head.append(badge, category);

      const title = document.createElement("h3");
      title.className = "http-status-title";
      title.textContent = `${item.zh} · ${item.name}`;
      const summary = document.createElement("p");
      summary.className = "http-status-summary";
      summary.textContent = item.summary;

      card.append(
        head,
        title,
        summary,
        createList("常见触发原因", item.causes),
        createList("开发排查思路", item.tips)
      );
      fragment.appendChild(card);
    });
    Elements.httpGrid.appendChild(fragment);
  }

  function renderPorts() {
    const matches = getPortMatches();
    Elements.portTableBody.replaceChildren();
    Elements.portResultCount.textContent = `${matches.length} 个端口`;
    Elements.portEmpty.classList.toggle("hidden", matches.length > 0);

    if (matches.length === 0) {
      const otherCount = getHttpMatches({ includeCategory: false }).length;
      Elements.portEmptyHint.textContent = otherCount > 0 && State.query
        ? `HTTP 状态码中有 ${otherCount} 个匹配，切换到“HTTP 状态码”查看`
        : "尝试输入端口号或服务名称";
      return;
    }

    const fragment = document.createDocumentFragment();
    matches.forEach((item) => {
      const row = document.createElement("tr");
      const portCell = document.createElement("td");
      const serviceCell = document.createElement("td");
      const protocolCell = document.createElement("td");
      const purposeCell = document.createElement("td");
      const actionCell = document.createElement("td");
      const copyButton = document.createElement("button");
      const portBadge = document.createElement("span");
      const protocolBadge = document.createElement("span");

      portBadge.className = "port-number";
      portBadge.textContent = String(item.port);
      serviceCell.className = "port-service";
      serviceCell.textContent = item.service;
      protocolBadge.className = "port-protocol";
      protocolBadge.textContent = item.protocol;
      purposeCell.className = "port-purpose";
      purposeCell.textContent = item.purpose;

      copyButton.type = "button";
      copyButton.className = "port-copy";
      copyButton.textContent = "复制端口";
      copyButton.addEventListener("click", async () => {
        const copied = await window.DevToolBox.copyText(String(item.port));
        if (!copied) {
          window.DevToolBox.showToast("复制失败", "error");
          return;
        }
        copyButton.classList.add("is-copied");
        copyButton.textContent = "已复制";
        window.DevToolBox.showToast(`端口 ${item.port} 已复制`);
        window.setTimeout(() => {
          copyButton.classList.remove("is-copied");
          copyButton.textContent = "复制端口";
        }, 1400);
      });

      portCell.appendChild(portBadge);
      protocolCell.appendChild(protocolBadge);
      actionCell.className = "text-right";
      actionCell.appendChild(copyButton);
      row.append(portCell, serviceCell, protocolCell, purposeCell, actionCell);
      fragment.appendChild(row);
    });
    Elements.portTableBody.appendChild(fragment);
  }

  function updateCounts() {
    const httpMatches = getHttpMatches({ includeCategory: false });
    const portMatches = getPortMatches();
    Elements.httpTabCount.textContent = String(httpMatches.length);
    Elements.portTabCount.textContent = String(portMatches.length);

    Elements.categoryFilters.forEach((button) => {
      const category = button.dataset.httpCategory;
      const count = category === "all"
        ? httpMatches.length
        : httpMatches.filter((item) => item.category === category).length;
      const countElement = button.querySelector("span");
      if (countElement) countElement.textContent = String(count);
    });
  }

  function renderActiveTab() {
    updateCounts();
    if (State.activeTab === "http") {
      renderHttpStatuses();
    } else {
      renderPorts();
    }
  }

  function switchTab(tab) {
    State.activeTab = tab;
    const isHttp = tab === "http";
    Elements.httpTab.classList.toggle("is-active", isHttp);
    Elements.portTab.classList.toggle("is-active", !isHttp);
    Elements.httpTab.setAttribute("aria-selected", String(isHttp));
    Elements.portTab.setAttribute("aria-selected", String(!isHttp));
    Elements.httpPanel.classList.toggle("hidden", !isHttp);
    Elements.portPanel.classList.toggle("hidden", isHttp);
    renderActiveTab();
  }

  function setQuery(value) {
    State.query = normalize(value.trim());
    Elements.searchClear.classList.toggle("hidden", !Elements.search.value);
    renderActiveTab();
  }

  Elements.httpTab.addEventListener("click", () => switchTab("http"));
  Elements.portTab.addEventListener("click", () => switchTab("port"));

  Elements.search.addEventListener("input", (event) => {
    setQuery(event.target.value);
  });

  Elements.searchClear.addEventListener("click", () => {
    Elements.search.value = "";
    State.query = "";
    Elements.searchClear.classList.add("hidden");
    State.category = "all";
    Elements.categoryFilters.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.httpCategory === "all");
    });
    renderActiveTab();
    Elements.search.focus();
  });

  Elements.categoryFilters.forEach((button) => {
    button.addEventListener("click", () => {
      State.category = button.dataset.httpCategory;
      Elements.categoryFilters.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      renderActiveTab();
    });
  });

  document.addEventListener("keydown", (event) => {
    const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if (event.key === "/" && !isTyping) {
      event.preventDefault();
      Elements.search.focus();
    }
    if (event.key === "Escape" && document.activeElement === Elements.search) {
      Elements.search.value = "";
      setQuery("");
      Elements.search.blur();
    }
  });

  renderActiveTab();
})();

