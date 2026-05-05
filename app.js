(function () {
  "use strict";

  const LS_BASE = "drwell_api_base";
  const LS_TOKEN = "drwell_api_token";
  const LS_LOGIN_EMAIL = "drwell_login_email";
  const LS_LOGIN_PASS = "drwell_login_pass";
  const LS_TRACE_API = "drwell_trace_api_url";
  const LS_SAVE_TRACE = "drwell_save_trace";
  const LS_MASK = "drwell_mask_trace";
  let selectedTraceId = null;

  /**
   * Catálogo: { group, needAuth, items: [{ m, p, body?, label? }] }
   * p = path a partir do host (ex. /api/admin/users)
   */
  const CATALOG = [
    {
      group: "Público",
      needAuth: false,
      items: [
        { m: "POST", p: "/api/login", label: "login", body: '{\n  "email": "admin@mtechsp.com.br",\n  "password": "asdfasdf"\n}' },
        { m: "POST", p: "/api/forgot-password", label: "forgot-password", body: '{\n  "email": "admin@mtechsp.com.br"\n}' },
        { m: "GET", p: "/api/cities", label: "cidades (público)" },
        { m: "GET", p: "/api/cities/1", label: "cidade id 1 (público)" },
        { m: "POST", p: "/api/company-requests", label: "solicitação empresa (público)", body: "{}" },
      ],
    },
    {
      group: "Sessão (token)",
      needAuth: true,
      items: [
        { m: "POST", p: "/api/me", label: "me (POST)" },
        { m: "POST", p: "/api/logout", label: "logout" },
        { m: "GET", p: "/api/term", label: "term" },
      ],
    },
    {
      group: "Paciente — leitura rápida (GET)",
      needAuth: true,
      items: [
        {
          m: "GET",
          p: "/api/patient/employees",
          label: "perfil colaborador/empresa (ajuste dados se não for paciente type 3)",
        },
        ...readOnlyPaths("collaborators", "/api/patient/collaborators"),
        ...readOnlyPaths("doctors", "/api/patient/doctors"),
        ...readOnlyPaths("health-situations", "/api/patient/health-situations"),
        ...readOnlyPaths("allergy-medications", "/api/patient/allergy-medications"),
        ...readOnlyPaths("allergies", "/api/patient/allergies"),
        ...readOnlyPaths("illnesses", "/api/patient/illnesses"),
        ...readOnlyPaths("measurements", "/api/patient/measurements"),
        ...readOnlyPaths("certificates", "/api/patient/certificates"),
        ...readOnlyPaths("tasks", "/api/patient/tasks"),
        ...readOnlyPaths("appointments", "/api/patient/appointments"),
        ...readOnlyPaths("responses", "/api/patient/responses"),
        ...readOnlyPaths("question-responses", "/api/patient/question-responses"),
        ...readOnlyPaths("prescription-medication-logs", "/api/patient/prescription-medication-logs"),
        ...readOnlyPaths("frequency-registers", "/api/patient/frequency-registers"),
        ...readOnlyPaths("frequency-locations", "/api/patient/frequency-locations"),
        ...readOnlyPaths("attachments", "/api/patient/collaborator-attachments"),
        ...readOnlyPaths("attachment-views", "/api/patient/collaborator-attachment-views"),
        ...readOnlyPaths("appointment-procedures", "/api/patient/appointments-procedures"),
        ...readOnlyPaths("prescription-medications", "/api/patient/prescription-medications"),
        ...readOnlyPaths("appointments-prescriptions", "/api/patient/appointments-prescriptions"),
        ...readOnlyPaths("appointments-attachments", "/api/patient/appointments-attachments"),
        ...readOnlyPaths("appointments-exams", "/api/patient/appointments-exams"),
        ...readOnlyPaths("device-keys", "/api/patient/user-device-keys"),
        { m: "GET", p: "/api/patient/attach-indicators", label: "indicadores anexos" },
      ],
    },
    {
      group: "Paciente — empresa (PUT perfil)",
      needAuth: true,
      items: [
        {
          m: "PUT",
          p: "/api/patient/employees",
          label: "atualizar dados (substitua o JSON)",
          body: "{}",
        },
      ],
    },
    {
      group: "Paciente — colaboradores CRUD",
      needAuth: true,
      items: crud("collaborators", "/api/patient/collaborators", "/api/patient/collaborators/1", () => "{}"),
    },
    {
      group: "Paciente — vínculos (anexos, ASO)",
      needAuth: true,
      items: [
        ...crud("collaborator-attachments", "/api/patient/collaborator-attachments", "/api/patient/collaborator-attachments/1", () => "{}"),
        { m: "GET", p: "/api/patient/collaborator-attachments/1/download", label: "download anexo id 1" },
        ...crud(
          "collaborator-attachment-views",
          "/api/patient/collaborator-attachment-views",
          "/api/patient/collaborator-attachment-views/1",
          () => "{}"
        ),
      ],
    },
    {
      group: "Paciente — clinicos (medicamentos, saúde, medidas)",
      needAuth: true,
      items: [
        ...crud("health-situations", "/api/patient/health-situations", "/api/patient/health-situations/1", () => "{}"),
        ...crud("allergy-medications", "/api/patient/allergy-medications", "/api/patient/allergy-medications/1", () => "{}"),
        ...crud("allergies", "/api/patient/allergies", "/api/patient/allergies/1", () => "{}"),
        ...crud("illnesses", "/api/patient/illnesses", "/api/patient/illnesses/1", () => "{}"),
        ...crud("measurements", "/api/patient/measurements", "/api/patient/measurements/1", () => "{}"),
      ],
    },
    {
      group: "Paciente — atendimentos e chat",
      needAuth: true,
      items: [
        ...crud("appointments", "/api/patient/appointments", "/api/patient/appointments/1", () => "{}"),
        { m: "PUT", p: "/api/patient/appointments/1/close", label: "fechar appointment 1", body: "{}" },
        {
          m: "GET",
          p: "/api/patient/appointments/token-exemplo-chat/messages",
          label: "mensagens chat (troque token-exemplo-chat pelo token real)",
        },
        { m: "POST", p: "/api/patient/appointments/token-exemplo-chat/messages", label: "enviar mensagem (troque token + JSON)", body: "{}" },
        ...crud("appointment-procedures", "/api/patient/appointments-procedures", "/api/patient/appointments-procedures/1", () => "{}"),
        ...crud(
          "appointments-exams",
          "/api/patient/appointments-exams",
          "/api/patient/appointments-exams/1",
          () => "{}"
        ),
      ],
    },
    {
      group: "Paciente — presc., anexos exame e tarefas",
      needAuth: true,
      items: [
        ...readOnlyPaths("prescription-medications", "/api/patient/prescription-medications"),
        ...readOnlyPaths("appointments-prescriptions", "/api/patient/appointments-prescriptions"),
        ...readOnlyPaths("appointments-attachments", "/api/patient/appointments-attachments"),
        { m: "POST", p: "/api/patient/prescription-medications/1/tasks", label: "gerar tasks prescrição 1", body: "{}" },
        { m: "PUT", p: "/api/patient/tasks/1/read", label: "marcar task lida", body: "{}" },
        ...readOnlyPaths("prescription-medication-logs", "/api/patient/prescription-medication-logs"),
        {
          m: "PUT",
          p: "/api/patient/prescription-medication-logs/1",
          label: "prescription-medication-logs · atualizar :id",
          body: "{}",
        },
        { m: "DELETE", p: "/api/patient/prescription-medication-logs/1", label: "prescription-medication-logs · apagar :id" },
      ],
    },
    {
      group: "Paciente — respostas e questionários",
      needAuth: true,
      items: [
        ...crud("responses", "/api/patient/responses", "/api/patient/responses/1", () => "{}"),
        ...crud("question-responses", "/api/patient/question-responses", "/api/patient/question-responses/1", () => "{}"),
      ],
    },
    {
      group: "Paciente — ponto e localização",
      needAuth: true,
      items: [
        ...crud("frequency-registers", "/api/patient/frequency-registers", "/api/patient/frequency-registers/1", () => "{}"),
        ...crud(
          "frequency-locations",
          "/api/patient/frequency-locations",
          "/api/patient/frequency-locations/1",
          () => "{}"
        ),
      ],
    },
    {
      group: "Paciente — dashboard e exports",
      needAuth: true,
      items: [
        { m: "GET", p: "/api/patient/dashboard/indicators", label: "indicadores" },
        { m: "GET", p: "/api/patient/dashboard/certificates", label: "certificados por período" },
        { m: "GET", p: "/api/patient/appointments/export/pdf", label: "export PDF atendimentos" },
        { m: "GET", p: "/api/patient/appointments-exams/export/pdf", label: "export PDF exames" },
        { m: "GET", p: "/api/patient/appointments-procedures/export/pdf", label: "export PDF procedimentos" },
        { m: "GET", p: "/api/patient/appointments-prescriptions/export/pdf", label: "export PDF presc." },
        { m: "GET", p: "/api/patient/measurements/export/pdf", label: "export PDF medições" },
        { m: "GET", p: "/api/patient/prescription-medications/1/export/pdf", label: "export PDF presc. med id 1" },
        { m: "GET", p: "/api/patient/certificates/export/pdf", label: "export PDF certificados" },
        { m: "GET", p: "/api/patient/appointments-exams/1/download", label: "download exame id 1" },
        { m: "GET", p: "/api/patient/appointments-attachments/1/download", label: "download anexo consulta id 1" },
      ],
    },
    {
      group: "Paciente — device keys",
      needAuth: true,
      items: crud(
        "user-device-keys",
        "/api/patient/user-device-keys",
        "/api/patient/user-device-keys/1",
        () => "{}"
      ),
    },
    {
      group: "Admin — usuários",
      needAuth: true,
      items: crud("users", "/api/admin/users", null, (id) => defaultUserPost()),
    },
    {
      group: "Admin — cidades",
      needAuth: true,
      items: crud("cities", "/api/admin/cities", null, (id) => defaultCityPost()),
    },
    {
      group: "Admin — categorias",
      needAuth: true,
      items: crud("categories", "/api/admin/categories?search", "/api/admin/categories/1", (id) => defaultCategoryPost()),
    },
    {
      group: "Admin — atividades",
      needAuth: true,
      items: crud("activities", "/api/admin/activities", "/api/admin/activities/1", (id) => defaultActivityPost()),
    },
    {
      group: "Admin — informativos",
      needAuth: true,
      items: crud("informatives", "/api/admin/informatives", "/api/admin/informatives/1", (id) => "{}" ),
    },
    {
      group: "Admin — planos",
      needAuth: true,
      items: crud("plans", "/api/admin/plans", "/api/admin/plans/1", (id) => "{}" ),
    },
    {
      group: "Admin — empresas",
      needAuth: true,
      items: crud("companies", "/api/admin/companies", "/api/admin/companies/1", (id) => "{}" ),
    },
    {
      group: "Admin — unidades",
      needAuth: true,
      items: crud("company-units", "/api/admin/company-units", "/api/admin/company-units/1", (id) => "{}" ),
    },
    {
      group: "Admin — solicitações",
      needAuth: true,
      items: crud("company-requests", "/api/admin/company-requests", "/api/admin/company-requests/1", (id) => "{}" ),
    },
    {
      group: "Admin — colaboradores",
      needAuth: true,
      items: crud("collaborators", "/api/admin/collaborators?cpf=", "/api/admin/collaborators/1", (id) => "{}" ),
    },
    {
      group: "Admin — anexos colaborador",
      needAuth: true,
      items: crud("collaborator-attachments", "/api/admin/collaborator-attachments", "/api/admin/collaborator-attachments/1", (id) => "{}" ),
    },
    {
      group: "Admin — médicos",
      needAuth: true,
      items: crud("doctors", "/api/admin/doctors", "/api/admin/doctors/1", (id) => defaultDoctorPost()),
    },
    {
      group: "Admin — médicos de empresa",
      needAuth: true,
      items: crud("company-doctors", "/api/admin/company-doctors", "/api/admin/company-doctors/1", (id) => "{}" ),
    },
    {
      group: "Admin — funcionários",
      needAuth: true,
      items: crud("company-employees", "/api/admin/company-employees", "/api/admin/company-employees/1", (id) => "{}" ),
    },
    {
      group: "Admin — faturas",
      needAuth: true,
      items: crud("invoices", "/api/admin/invoices", "/api/admin/invoices/1", (id) => "{}" ),
    },
    {
      group: "Admin — termos",
      needAuth: true,
      items: crud("terms", "/api/admin/terms", "/api/admin/terms/1", (id) => "{}" ),
    },
    {
      group: "Admin — jobs médico (agenda)",
      needAuth: true,
      items: crud("doctor-jobs", "/api/admin/doctor-jobs", "/api/admin/doctor-jobs/1", (id) => "{}" ),
    },
    {
      group: "Admin — ponto / localização",
      needAuth: true,
      items: [
        { m: "GET", p: "/api/admin/frequency-registers", label: "registros ponto listar" },
        { m: "GET", p: "/api/admin/frequency-registers/1", label: "registros ponto id 1" },
        { m: "GET", p: "/api/admin/frequency-locations", label: "localizações listar" },
        { m: "GET", p: "/api/admin/frequency-locations/1", label: "localização id 1" },
      ],
    },
    {
      group: "Admin — dashboard",
      needAuth: true,
      items: [
        { m: "GET", p: "/api/admin/dashboard/indicators", label: "indicadores" },
        { m: "GET", p: "/api/admin/dashboard/doctors-appointments?limit=15", label: "médicos x consultas" },
        { m: "GET", p: "/api/admin/dashboard/companies-employees?limit=4", label: "empresas x colaboradores" },
      ],
    },
    {
      group: "Admin — exports (GET)",
      needAuth: true,
      items: [
        { m: "GET", p: "/api/admin/companies/export", label: "empresas export" },
        { m: "GET", p: "/api/admin/doctors/export", label: "médicos export" },
        { m: "GET", p: "/api/admin/appointments/export/pdf", label: "agendamentos PDF" },
        { m: "GET", p: "/api/admin/invoices/export?expiration=06/2022", label: "faturas export" },
      ],
    },
  ];

  /** GET list + GET :id (seguro para smoke test; ajuste ids na UI). */
  function readOnlyPaths(labelPrefix, base) {
    const baseClean = base.replace(/\/?$/, "");
    return [
      { m: "GET", p: baseClean, label: labelPrefix + " · listar" },
      { m: "GET", p: baseClean + "/1", label: labelPrefix + " · obter :id" },
    ];
  }

  function crud(_name, listPath, getOneTemplate, postBodyFactory) {
    const base = listPath.split("?")[0];
    const getOne = typeof getOneTemplate === "string" ? getOneTemplate : `${base}/1`;
    const list = listPath.includes("?") ? listPath : base;
    return [
      { m: "GET", p: list, label: "listar" },
      { m: "GET", p: getOne, label: "obter :id" },
      { m: "POST", p: base, label: "criar", body: postBodyFactory("post") },
      { m: "PUT", p: getOne, label: "atualizar :id", body: postBodyFactory("put") },
      { m: "DELETE", p: getOne, label: "apagar :id" },
    ];
  }

  function defaultUserPost() {
    const ts = Date.now();
    return (
      "{\n" +
      '  "first_name": "Test",\n' +
      '  "last_name": "API",\n' +
      `  "email": "api-tester-${ts}@exemplo.com",\n` +
      '  "phone": "8599' + String(ts).slice(-8) + '",\n' +
      '  "type": "16",\n' +
      "  \"active\": true,\n" +
      '  "password": "asdfasdf",\n' +
      '  "password_confirmation": "asdfasdf"\n' +
      "}"
    );
  }

  function defaultCityPost() {
    return '{\n  "name": "Cidade teste ' + Date.now() + '",\n  "state": "CE"\n}';
  }
  function defaultCategoryPost() {
    return '{\n  "name": "Categoria ' + Date.now() + '",\n  "active": true\n}';
  }
  function defaultActivityPost() {
    return '{\n  "name": "Atividade ' + Date.now() + '",\n  "active": true\n}';
  }
  function defaultDoctorPost() {
    const n = Date.now();
    return (
      "{\n" +
      '  "first_name": "Med",\n' +
      `  "last_name": "Test${n}",\n` +
      `  "email": "med${n}@exemplo.com",\n` +
      '  "password": "asdfasdf",\n' +
      '  "password_confirmation": "asdfasdf",\n' +
      `  "phone": "11999${String(n).slice(-8)}",\n` +
      "  \"active\": true\n" +
      "}"
    );
  }

  const el = {
    base: document.getElementById("baseUrl"),
    token: document.getElementById("token"),
    useAuth: document.getElementById("useAuth"),
    email: document.getElementById("loginEmail"),
    pass: document.getElementById("loginPass"),
    traceApiUrl: document.getElementById("traceApiUrl"),
    saveTrace: document.getElementById("saveTrace"),
    maskSensitive: document.getElementById("maskSensitive"),
    testTraceHealth: document.getElementById("testTraceHealth"),
    method: document.getElementById("method"),
    path: document.getElementById("path"),
    body: document.getElementById("body"),
    send: document.getElementById("send"),
    doLogin: document.getElementById("doLogin"),
    saveCfg: document.getElementById("saveCfg"),
    clearOut: document.getElementById("clearOut"),
    outMeta: document.getElementById("outMeta"),
    outBody: document.getElementById("outBody"),
    q: document.getElementById("catalogQ"),
    catalogScroll: document.getElementById("catalogItems"),
    refreshHistory: document.getElementById("refreshHistory"),
    clearAllHistory: document.getElementById("clearAllHistory"),
    historyTbody: document.getElementById("historyTbody"),
    historyHint: document.getElementById("historyHint"),
    historySearch: document.getElementById("historySearch"),
    historySearchBtn: document.getElementById("historySearchBtn"),
    historyLoadMore: document.getElementById("historyLoadMore"),
    traceModal: document.getElementById("traceModal"),
    traceModalBackdrop: document.getElementById("traceModalBackdrop"),
    traceModalClose: document.getElementById("traceModalClose"),
    traceModalDelete: document.getElementById("traceModalDelete"),
    traceModalTitle: document.getElementById("traceModalTitle"),
    traceModalMeta: document.getElementById("traceModalMeta"),
    traceModalReq: document.getElementById("traceModalReq"),
    traceModalRes: document.getElementById("traceModalRes"),
  };

  const HISTORY_PAGE = 60;
  let historyNextOffset = 0;
  let historySearchTimer = null;

  let activeItemKey = null;

  function keyForItem(m, p) {
    return m + " " + p;
  }

  function normalizeBase() {
    let u = (el.base.value || "").trim();
    u = u.replace(/\/$/, "");
    return u;
  }

  function fullUrl(path) {
    const b = normalizeBase();
    const p = path.startsWith("http") ? path : b + (path.startsWith("/") ? path : "/" + path);
    return p;
  }

  function traceBase() {
    return (el.traceApiUrl && el.traceApiUrl.value || "").trim().replace(/\/$/, "");
  }

  function maskBody(s) {
    if (!s || !el.maskSensitive || !el.maskSensitive.checked) return s;
    return s
      .replace(/"password"\s*:\s*"[^"]*"/gi, '"password":"***"')
      .replace(/"password_confirmation"\s*:\s*"[^"]*"/gi, '"password_confirmation":"***"')
      .replace(/"current_password"\s*:\s*"[^"]*"/gi, '"current_password":"***"');
  }

  function capBody(s) {
    if (s == null) return null;
    const max = 400000;
    const t = String(s);
    return t.length > max ? t.slice(0, max) + "\n... [truncado no cliente]" : t;
  }

  function pushTrace(row) {
    if (!el.saveTrace || !el.saveTrace.checked) return Promise.resolve();
    const base = traceBase();
    if (!base) return Promise.resolve();
    const p = {
      method: row.method,
      path: row.path,
      full_url: row.full_url,
      request_body: row.request_body,
      had_auth: row.had_auth,
      response_status: row.response_status,
      response_time_ms: row.response_time_ms,
      response_body: row.response_body,
      error_message: row.error_message,
    };
    return fetch(base + "/api/traces", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(p),
      mode: "cors",
    })
      .then(function () {
        setTimeout(function () {
          loadHistory(false);
        }, 0);
      })
      .catch(function () {
        setTimeout(function () {
          loadHistory(false);
        }, 0);
      });
  }

  function fmtWhen(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (_e) {
      return String(iso);
    }
  }

  function stClass(st) {
    if (st == null) return "err";
    if (st < 300) return "ok";
    if (st < 500) return "warn";
    return "err";
  }

  function historyQuery() {
    return (el.historySearch && el.historySearch.value) || "";
  }

  function prettyBody(s) {
    if (s == null || s === "") return "(vazio)";
    try {
      return JSON.stringify(JSON.parse(String(s)), null, 2);
    } catch (_e) {
      return String(s);
    }
  }

  function appendHistoryRow(row) {
    const tr = document.createElement("tr");
    tr.dataset.id = String(row.id);
    if (selectedTraceId === row.id) tr.classList.add("is-active");
    tr.innerHTML =
      '<td class="history__id">' +
      esc(String(row.id)) +
      "</td><td>" +
      esc(fmtWhen(row.created_at)) +
      '</td><td class="m">' +
      esc(row.method) +
      '</td><td class="history__path">' +
      esc(row.path) +
      '</td><td class="history__st ' +
      stClass(row.response_status) +
      '">' +
      (row.response_status != null ? esc(String(row.response_status)) : "—") +
      '</td><td class="history__id">' +
      (row.response_time_ms != null ? esc(String(row.response_time_ms)) : "—") +
      "</td>";
    tr.addEventListener("click", function (e) {
      e.preventDefault();
      openTraceDetail(row.id);
    });
    el.historyTbody.appendChild(tr);
  }

  function openTraceModal() {
    if (!el.traceModal) return;
    el.traceModal.hidden = false;
    el.traceModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeTraceModal() {
    if (!el.traceModal) return;
    el.traceModal.hidden = true;
    el.traceModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  /**
   * @param {boolean} append — true = paginação (carregar mais)
   */
  function loadHistory(append) {
    const base = traceBase();
    if (!el.historyTbody) return Promise.resolve();
    if (!base) {
      el.historyTbody.textContent = "";
      historyNextOffset = 0;
      if (el.historyLoadMore) el.historyLoadMore.hidden = true;
      if (el.historyHint) el.historyHint.textContent = "Indique a URL do Trace API (servidor Node+Postgres) para ver o histórico.";
      return Promise.resolve();
    }
    const q = historyQuery().trim();
    const off = append ? historyNextOffset : 0;
    if (!append) {
      historyNextOffset = 0;
    }
    if (el.historyHint) el.historyHint.textContent = append ? "A carregar mais…" : "A atualizar histórico…";
    const qs =
      "?limit=" +
      HISTORY_PAGE +
      "&offset=" +
      off +
      (q ? "&q=" + encodeURIComponent(q) : "");
    return fetch(base + "/api/traces" + qs, { mode: "cors" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (j) {
        const rows = j.data || [];
        historyNextOffset = off + rows.length;
        const qNote = q ? ' · filtro "' + q + '"' : "";
        if (!append) {
          el.historyTbody.textContent = "";
        }
        rows.forEach(appendHistoryRow);
        const totalVis = el.historyTbody.querySelectorAll("tr").length;
        if (el.historyHint) {
          if (!append && rows.length === 0) {
            el.historyHint.textContent = "Nenhum registo" + qNote + ".";
          } else {
            el.historyHint.textContent =
              (append ? totalVis + " linhas na lista. " : "") +
              "Lote: +" +
              rows.length +
              qNote +
              " — clique numa linha para o modal (scroll em Pedido / Resposta).";
          }
        }
        if (el.historyLoadMore) el.historyLoadMore.hidden = rows.length < HISTORY_PAGE;
      })
      .catch(function (e) {
        if (!append) el.historyTbody.textContent = "";
        historyNextOffset = 0;
        if (el.historyLoadMore) el.historyLoadMore.hidden = true;
        if (el.historyHint) el.historyHint.textContent = "Falha ao listar: " + (e && e.message ? e.message : e);
      });
  }

  function openTraceDetail(id) {
    const base = traceBase();
    if (!base || !el.traceModalReq || !el.traceModalRes) return;
    selectedTraceId = id;
    if (el.traceModalTitle) el.traceModalTitle.textContent = "Trace #" + id;
    if (el.traceModalMeta) el.traceModalMeta.textContent = "A carregar…";
    el.traceModalReq.textContent = "";
    el.traceModalRes.textContent = "";
    openTraceModal();
    [].forEach.call(el.historyTbody.querySelectorAll("tr"), function (tr) {
      tr.classList.toggle("is-active", tr.dataset.id === String(id));
    });
    return fetch(base + "/api/traces/" + id, { mode: "cors" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (j) {
        const d = j.data;
        if (el.traceModalMeta) {
          el.traceModalMeta.textContent =
            "id " +
            d.id +
            " · " +
            fmtWhen(d.created_at) +
            " · HTTP " +
            (d.response_status != null ? d.response_status : "—") +
            " · " +
            (d.response_time_ms != null ? d.response_time_ms + " ms" : "—") +
            " · Bearer: " +
            (d.had_auth ? "sim" : "não") +
            (d.error_message ? " · erro: " + d.error_message : "");
        }
        el.traceModalReq.textContent =
          d.method +
          " " +
          d.full_url +
          "\n\n" +
          prettyBody(d.request_body);
        let resText = "";
        if (d.error_message) resText += "Erro (rede / cliente): " + d.error_message + "\n\n";
        resText += prettyBody(d.response_body);
        el.traceModalRes.textContent = resText;
      })
      .catch(function (e) {
        if (el.traceModalMeta) el.traceModalMeta.textContent = "Erro ao obter trace.";
        el.traceModalRes.textContent = e && e.message ? e.message : String(e);
      });
  }

  function closeTraceDetail() {
    selectedTraceId = null;
    closeTraceModal();
    if (el.historyTbody) {
      [].forEach.call(el.historyTbody.querySelectorAll("tr.is-active"), function (tr) {
        tr.classList.remove("is-active");
      });
    }
  }

  function deleteSelectedTrace() {
    if (selectedTraceId == null) return;
    const base = traceBase();
    if (!base) return;
    fetch(base + "/api/traces/" + selectedTraceId, { method: "DELETE", mode: "cors" })
      .then(function () {
        closeTraceDetail();
        return loadHistory(false);
      })
      .catch(function () {
        loadHistory(false);
      });
  }

  function clearAllTraces() {
    if (!confirm("Apagar TODO o histórico na tabela (TRUNCATE)?")) return;
    const base = traceBase();
    if (!base) return;
    fetch(base + "/api/traces", { method: "DELETE", mode: "cors" })
      .then(function () {
        closeTraceDetail();
        return loadHistory(false);
      })
      .catch(function () {
        loadHistory(false);
      });
  }

  function testHealth() {
    const base = traceBase();
    if (!base) {
      setMeta("Indique a URL do Trace API.", "status-4xx");
      return;
    }
    setMeta("A testar " + base + "/health…", "");
    return fetch(base + "/health", { mode: "cors" })
      .then(function (r) {
        return r.text().then(function (t) {
          return { r: r, t: t };
        });
      })
      .then(function (o) {
        if (o.r.ok) {
          setMeta("Trace API OK: " + base + " · " + o.t.slice(0, 120), "status-2xx");
          el.outBody.textContent = o.t;
        } else {
          setMeta("Trace API HTTP " + o.r.status, "status-4xx");
          el.outBody.textContent = o.t;
        }
        return loadHistory(false);
      })
      .catch(function (e) {
        setMeta("Trace API inacessível: " + (e && e.message), "status-5xx");
        el.outBody.textContent = String(e);
      });
  }

  function loadCfg() {
    el.base.value = localStorage.getItem(LS_BASE) || "http://127.0.0.1:8000";
    el.token.value = localStorage.getItem(LS_TOKEN) || "";
    el.email.value = localStorage.getItem(LS_LOGIN_EMAIL) || "admin@mtechsp.com.br";
    el.pass.value = localStorage.getItem(LS_LOGIN_PASS) || "asdfasdf";
    el.traceApiUrl.value = localStorage.getItem(LS_TRACE_API) || "http://127.0.0.1:3751";
    if (localStorage.getItem(LS_SAVE_TRACE) === "0") el.saveTrace.checked = false;
    if (localStorage.getItem(LS_MASK) === "0") el.maskSensitive.checked = false;
  }

  function saveCfg() {
    localStorage.setItem(LS_BASE, normalizeBase());
    localStorage.setItem(LS_TOKEN, el.token.value.trim());
    localStorage.setItem(LS_LOGIN_EMAIL, el.email.value);
    localStorage.setItem(LS_LOGIN_PASS, el.pass.value);
    localStorage.setItem(LS_TRACE_API, traceBase() || "http://127.0.0.1:3751");
    localStorage.setItem(LS_SAVE_TRACE, el.saveTrace.checked ? "1" : "0");
    localStorage.setItem(LS_MASK, el.maskSensitive.checked ? "1" : "0");
    setMeta("config salva no armazenamento local deste browser.", "");
  }

  function setMeta(text, className) {
    el.outMeta.textContent = text;
    el.outMeta.className = "res__meta" + (className ? " " + className : "");
  }

  function renderCatalog(filter) {
    const q = (filter || "").trim().toLowerCase();
    const frag = document.createDocumentFragment();
    CATALOG.forEach((section) => {
      if (q) {
        const hit =
          section.group.toLowerCase().includes(q) ||
          section.items.some(
            (it) =>
              (it.p || "").toLowerCase().includes(q) || (it.label || "").toLowerCase().includes(q) || (it.m || "").toLowerCase().includes(q)
          );
        if (!hit) return;
      }
      const title = document.createElement("div");
      title.className = "group__title";
      title.textContent = section.group;
      const wrap = document.createElement("div");
      wrap.className = "group";
      wrap.appendChild(title);
      const items = document.createElement("div");
      items.className = "group__items";
      section.items.forEach((it) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "item" + (section.needAuth ? "" : " dim");
        const key = keyForItem(it.m, it.p);
        if (key === activeItemKey) b.classList.add("is-active");
        b.innerHTML = '<span class="m">' + esc(it.m) + "</span><span class=\"p\">" + esc(it.p) + "</span>";
        if (it.label) b.title = it.label;
        b.addEventListener("click", function () {
          activeItemKey = key;
          el.method.value = it.m;
          el.path.value = it.p;
          el.body.value = it.body != null ? it.body : "";
          el.useAuth.checked = !!section.needAuth;
          renderCatalog(el.q.value);
        });
        items.appendChild(b);
      });
      wrap.appendChild(items);
      frag.appendChild(wrap);
    });
    el.catalogScroll.textContent = "";
    el.catalogScroll.appendChild(frag);
    if (!el.catalogScroll.children.length) {
      const d = document.createElement("p");
      d.className = "empty-catalog";
      d.textContent = "Nada encontrado. Limpe a busca.";
      el.catalogScroll.appendChild(d);
    }
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function send() {
    const pathOnly = (el.path.value.trim() || "/").replace(/^\//, ""); 
    const pathForTrace = "/" + pathOnly;
    const url = fullUrl(pathForTrace);
    const m = (el.method.value || "GET").toUpperCase();
    const useAuth = el.useAuth.checked;
    const headers = { Accept: "application/json" };
    let bodyU = (el.body.value || "").trim();
    if (m !== "GET" && m !== "HEAD" && bodyU) {
      headers["Content-Type"] = "application/json";
    }
    if (useAuth) {
      const t = el.token.value.trim();
      if (t) headers["Authorization"] = "Bearer " + t;
    }
    const t0 = performance.now();
    setMeta("A enviar…", "");
    el.outBody.textContent = "";
    const opt = { method: m, headers, mode: "cors" };
    if (m !== "GET" && m !== "HEAD" && bodyU) {
      opt.body = bodyU;
    }
    const reqForTrace = bodyU ? maskBody(bodyU) : null;
    const hadT = useAuth && !!el.token.value.trim();
    try {
      const r = await fetch(url, opt);
      const ms = Math.round(performance.now() - t0);
      const text = await r.text();
      let display = text;
      try {
        display = JSON.stringify(JSON.parse(text), null, 2);
      } catch (_e) {
        /* not JSON */
      }
      const stClass1 = r.status < 300 ? "status-2xx" : r.status < 500 ? "status-4xx" : "status-5xx";
      setMeta(
        "HTTP " + r.status + " " + r.statusText + " · " + ms + " ms · " + text.length + " B · " + url,
        stClass1
      );
      el.outBody.textContent = display;
      await pushTrace({
        method: m,
        path: pathForTrace,
        full_url: url,
        request_body: reqForTrace,
        had_auth: hadT,
        response_status: r.status,
        response_time_ms: ms,
        response_body: capBody(maskBody(text)),
        error_message: null,
      });
    } catch (e) {
      setMeta("Falha de rede ou CORS: " + (e && e.message ? e.message : e), "status-5xx");
      el.outBody.textContent = String(e);
      await pushTrace({
        method: m,
        path: pathForTrace,
        full_url: url,
        request_body: reqForTrace,
        had_auth: hadT,
        response_status: null,
        response_time_ms: Math.round(performance.now() - t0),
        response_body: null,
        error_message: String(e && e.message ? e.message : e),
      });
    }
  }

  async function login() {
    const pathTr = "/api/login";
    const url = fullUrl(pathTr);
    const t0 = performance.now();
    setMeta("Login…", "");
    const body = JSON.stringify({
      email: el.email.value.trim(),
      password: el.pass.value,
    });
    const bodyTrace = maskBody(body);
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body,
        mode: "cors",
      });
      const text = await r.text();
      const ms = Math.round(performance.now() - t0);
      let j;
      try {
        j = JSON.parse(text);
      } catch (_e) {
        el.outBody.textContent = text;
        setMeta("HTTP " + r.status + " (resposta não-JSON). Verifique a URL base.", "status-4xx");
        await pushTrace({
          method: "POST",
          path: pathTr,
          full_url: url,
          request_body: bodyTrace,
          had_auth: false,
          response_status: r.status,
          response_time_ms: ms,
          response_body: capBody(maskBody(text)),
          error_message: null,
        });
        return;
      }
      if (j.token) {
        el.token.value = j.token;
        el.useAuth.checked = true;
        saveCfg();
        setMeta("Token gravado. HTTP " + r.status + " · " + ms + " ms", "status-2xx");
        const out = JSON.parse(JSON.stringify(j));
        if (out.token) out.token = out.token.slice(0, 12) + "…";
        el.outBody.textContent = JSON.stringify(j, null, 2);
        await pushTrace({
          method: "POST",
          path: pathTr,
          full_url: url,
          request_body: bodyTrace,
          had_auth: false,
          response_status: r.status,
          response_time_ms: ms,
          response_body: capBody(JSON.stringify(out)),
          error_message: null,
        });
      } else {
        setMeta("HTTP " + r.status + " — sem `token` no JSON.", "status-4xx");
        el.outBody.textContent = JSON.stringify(j, null, 2);
        await pushTrace({
          method: "POST",
          path: pathTr,
          full_url: url,
          request_body: bodyTrace,
          had_auth: false,
          response_status: r.status,
          response_time_ms: ms,
          response_body: capBody(maskBody(text)),
          error_message: null,
        });
      }
    } catch (e) {
      setMeta("Falha: " + (e && e.message), "status-5xx");
      el.outBody.textContent = String(e);
      await pushTrace({
        method: "POST",
        path: pathTr,
        full_url: url,
        request_body: bodyTrace,
        had_auth: false,
        response_status: null,
        response_time_ms: Math.round(performance.now() - t0),
        response_body: null,
        error_message: String(e && e.message ? e.message : e),
      });
    }
  }

  el.send.addEventListener("click", send);
  el.doLogin.addEventListener("click", login);
  el.saveCfg.addEventListener("click", saveCfg);
  el.clearOut.addEventListener("click", function () {
    el.outBody.textContent = "";
    setMeta("—", "");
  });
  if (el.refreshHistory) el.refreshHistory.addEventListener("click", function () { loadHistory(false); });
  if (el.clearAllHistory) el.clearAllHistory.addEventListener("click", clearAllTraces);
  if (el.historySearchBtn) el.historySearchBtn.addEventListener("click", function () { loadHistory(false); });
  if (el.historyLoadMore) el.historyLoadMore.addEventListener("click", function () { loadHistory(true); });
  if (el.historySearch) {
    el.historySearch.addEventListener("input", function () {
      clearTimeout(historySearchTimer);
      historySearchTimer = setTimeout(function () {
        loadHistory(false);
      }, 400);
    });
  }
  if (el.traceModalClose) el.traceModalClose.addEventListener("click", closeTraceDetail);
  if (el.traceModalBackdrop) el.traceModalBackdrop.addEventListener("click", closeTraceDetail);
  if (el.traceModalDelete) el.traceModalDelete.addEventListener("click", deleteSelectedTrace);
  if (el.testTraceHealth) el.testTraceHealth.addEventListener("click", testHealth);
  el.q.addEventListener("input", function () {
    renderCatalog(el.q.value);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && el.traceModal && !el.traceModal.hidden) {
      e.preventDefault();
      closeTraceDetail();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      send();
    }
  });

  loadCfg();
  renderCatalog("");
  loadHistory(false);
})();
