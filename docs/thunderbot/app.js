/*!
 * ThunderBot page (triveer.ai/thunderbot): chat, languages and Thunder's moods.
 * No framework, no trackers.
 */
(function () {
  'use strict';

  // Never inside another site's frame (a frame can trick a tap): leave it, or stay hidden.
  if (window.top !== window.self) {
    try { window.top.location.replace(window.location.href); } catch (e) { /* blocked */ }
    document.documentElement.style.display = 'none';
    return;
  }

  // ── Settings ────────────────────────────────────────────────────────────
  // A test copy of the page can bring its own settings (window.ThunderBotDev); the site never does.
  var DEV = window.ThunderBotDev || null;
  var API = (DEV && DEV.api) || 'https://gha-app-879893788948.us-central1.run.app';
  // Public by design: it only works on this site.
  var TURNSTILE_SITE_KEY = '0x4AAAAAAGaBYe8KNCr-KNOz';
  var SITE_KEY = (DEV && DEV.siteKey) || TURNSTILE_SITE_KEY;
  var PAGE_URL = 'https://triveer.ai/thunderbot/';
  var OFFICE_PHONE = '623-465-4776';
  var MAX_LEN = 1000;
  // The version of the privacy notice (../privacy.html, section 8) this page
  // was published with: the same number as that section's data-notice.
  //   1  only a question rated 👎 is kept (today's notice).
  //   2  would also cover two things that are built but switched off: keeping
  //      a question Thunder couldn't answer, and a random number in this
  //      browser for counting visitors (visitorId below).
  // The page tells the server this number, and neither happens under 1. To
  // switch them on, the privacy page has to say so first, in all three languages.
  var NOTICE = 1;
  var KEEP = 40;                    // messages remembered on this device
  var SCHOOL_HOST = 'anthem.greatheartsamerica.org';   // "Related pages" from here show no site name
  var POP_EVERY = 3;                // Thunder pops out at most once every 3 answers (answers 1, 4, 7…)...
  var POP_MS = 3500;                // ...for about 3 seconds, then flies back into the logo
  // The "I'm a…" choices, drawn as icons (the same on every phone, unlike emoji):
  // a graduation cap with a lightning-bolt tassel, a grown-up and a child with a
  // heart, a board with a check. Lines take the text color; the accent is bolt
  // yellow on the visitor's face, plain elsewhere (--persona-accent).
  var SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var PERSONA = {
    student: SVG_OPEN + '<path d="M12 4.2 22 8.8l-10 4.6L2 8.8Z" fill="currentColor" fill-opacity=".2"/>' +
      '<path d="M6.3 11.1v4c0 1.7 2.6 3.1 5.7 3.1s5.7-1.4 5.7-3.1v-4"/>' +
      '<path class="acc" stroke="none" d="M21.3 9.6 18.5 14.4h2.1l-1.5 4.9 3.9-6.2h-2.2l1.6-3.5Z"/></svg>',
    parent: SVG_OPEN + '<circle cx="8.5" cy="7.4" r="2.7"/><path d="M3.8 20.2v-3a4.7 4.7 0 0 1 9.4 0v3"/>' +
      '<circle cx="17.2" cy="11.6" r="2.1"/><path d="M13.8 20.2v-1.4a3.4 3.4 0 0 1 6.8 0v1.4"/>' +
      '<path class="acc" stroke="none" d="M17.2 7.6c-1.8-1.1-2.7-2.1-2.7-3.1a1.35 1.35 0 0 1 2.7-.7 1.35 1.35 0 0 1 2.7.7c0 1-.9 2-2.7 3.1Z"/></svg>',
    teacher: SVG_OPEN + '<rect x="2.8" y="3.4" width="18.4" height="12.4" rx="1.7" fill="currentColor" fill-opacity=".2"/>' +
      '<path d="M8.8 21.2l1.7-5.4M15.2 21.2l-1.7-5.4"/><path class="acc-line" stroke-width="2.3" d="M7.6 9.9l2.8 2.7 6-6"/></svg>'
  };

  // ── Words, in three languages ───────────────────────────────────────────
  var I18N = {
    en: {
      code: 'EN', name: 'English', htmlLang: 'en',
      tagline: 'Great Hearts Anthem helper', taglineShort: 'Great Hearts Anthem',
      greet: { morning: 'Hey there, good morning! ☀️', afternoon: 'Hey there! ⚡', evening: 'Hey there, good evening! 🌙', night: 'Hey there, night owl! 🦉' },
      intro: "I'm Thunder ⚡, a Great Hearts Anthem helper. Ask me anything: carline, the calendar, dress code, lunch, volunteering and more, day or night.",
      // The small line under the intro: where the answers come from, so nobody expects what isn't there.
      introNote: "P.S. I only know the school's public info 😉",
      iAm: "I'm a", aud: { student: 'Student', parent: 'Parent', teacher: 'Teacher' },
      chips: {
        parent: ['How do I report an absence?', 'How does carline work?', "What's the dress code?", 'When is the next break?', 'How do I order lunch?', 'How do I contact the headmaster?'],
        student: ['When is the next day off?', "What's the dress code?", 'What clubs can I join?', 'How do I get college credit?', 'How do AP and CLEP exams work?', 'When are finals?'],
        teacher: ['When is the next early release?', 'What are the school hours?', "What's the discipline policy?", 'Where is the family handbook?', 'When is the next day off?', 'What are the office hours?']
      },
      question: 'Your question', placeholder: 'Ask Thunder anything…', send: 'Send',
      // While Thunder works on an answer, one at a time in a random order (see addTyping).
      thinking: ['Charging up ⚡', 'Flipping through the handbook 📖', 'Checking the calendar 📅', 'Putting on my thinking cap 🎓',
        'Sharpening my pencil ✏️', 'Digging through my backpack 🎒', 'Reading the bulletin board 📌',
        'Flapping through the folders 🗂️', 'Walking (not running) to the library 📚', 'Doing the math 🧮',
        'Highlighting the good parts 🖍️', 'Checking my notes 📝', 'Raising my wing 🙋', 'Double-checking my homework ✅',
        'Soaring through the school pages 🦅', 'Writing it down neatly ✍️'],
      almost: 'Almost there…',
      nextLabel: 'Suggested questions',
      rate: 'Whoa, speedrun! ⚡ Give me a few seconds, then try again.',
      network: "I couldn't reach my brain just now. Check your connection and try again.",
      busy: 'Lots of questions right now! ⚡ Try again in a moment.',
      glitch: 'Oops, something went wrong on my side. Please try again.',
      errorCode: 'Code',
      verifyFail: "I couldn't confirm you're a person. Refresh the page and try again.",
      tickBox: 'One quick check: please tick the box next to the message box.',
      teamOn: 'Team mode is on: this browser is left out of the visitor counts.',
      teamOff: 'Team mode is off: this browser counts as a visitor again.',
      notReady: 'ThunderBot is still getting set up. Please check back soon.',
      recharging: '⚡ ThunderBot is recharging and will be back tomorrow. For anything urgent, call the front office at ' + OFFICE_PHONE + '.',
      dayLimit: "⚡ That's a lot of questions from this network today! I'll be back tomorrow. For anything urgent, call the front office at " + OFFICE_PHONE + '.',
      retry: 'Try again', newSession: "New session: I don't remember earlier messages.",
      related: 'Related pages', callOffice: 'Call the front office', helpful: 'Helpful', notHelpful: 'Not helpful',
      fire: 'Love it', hundred: 'Spot on', copy: 'Copy', copied: 'Copied', share: 'Share', thanksFeedback: 'Thanks for telling me!', thanksDown: "Thanks! We'll read this question and answer to fix it.",
      menu: 'Menu', newChat: '✨ New chat', language: 'Language', theme: 'Theme',
      themes: { auto: 'Match my device', light: '☀️ Light', dark: '🌙 Dark' },
      shareApp: '📤 Share ThunderBot', shareText: 'Ask ThunderBot anything about Great Hearts Anthem:',
      install: '📲 Add to home screen', installNote: 'Add ThunderBot to your home screen:',
      installHow: {
        iosSafari: ['Tap the Share button (the square with an arrow pointing up) in the toolbar.', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”.'],
        iosChrome: ['Tap the Share button (the square with an arrow pointing up) in the address bar at the top. Or tap ••• and then Share.', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”.'],
        iosOther: ['Tap your browser’s Share button, then “Add to Home Screen”.', 'Don’t see it? Open this page in Safari and add it from there.'],
        inApp: ['This app’s built-in browser can’t add pages to your home screen.', 'Open the page in Safari or Chrome (look for “Open in browser” in the ••• menu), then add it from there.'],
        android: ['Open the browser menu (⋮) at the top right.', 'Tap “Add to Home screen” or “Install app”.']
      },
      about: 'About ThunderBot',
      aboutText: "ThunderBot is powered by TriVeer.ai, It answers from Great Hearts Anthem's data, day or night, in English, Spanish and Chinese. It's an independent helper, not an official Great Hearts channel, so please confirm anything important with the front office. Use it at your own risk: answers are generated using school data and can be wrong.",
      privacy: 'Privacy', close: 'Close', langNow: 'Language: English',
      powered: ['Powered by ', ''], noPersonal: "Please don't share personal info",
      brandLabel: 'ThunderBot: start a new chat', newChatDone: 'New chat started.', undo: 'Undo',
      thunderLabel: 'Thunder, the ThunderBot eagle'
    },
    es: {
      code: 'ES', name: 'Español', htmlLang: 'es',
      tagline: 'Ayudante de Great Hearts Anthem', taglineShort: 'Great Hearts Anthem',
      greet: { morning: '¡Hola, buenos días! ☀️', afternoon: '¡Hola, qué tal! ⚡', evening: '¡Hola, buenas noches! 🌙', night: '¡Hola! ¿Aún sin dormir? 🦉' },
      intro: 'Soy Thunder ⚡, un ayudante de Great Hearts Anthem. Pregúntame lo que quieras: fila de autos, calendario, uniforme, almuerzo, voluntariado y más, de día o de noche.',
      introNote: 'P. D.: Solo conozco la información pública de la escuela 😉',
      iAm: 'Soy', aud: { student: 'Estudiante', parent: 'Padre o madre', teacher: 'Maestro/a' },
      chips: {
        parent: ['¿Cómo reporto una ausencia?', '¿Cómo funciona la fila de autos?', '¿Cuál es el código de vestimenta?', '¿Cuándo son las próximas vacaciones?', '¿Cómo pido el almuerzo?', '¿Cómo contacto al director?'],
        student: ['¿Cuándo es el próximo día libre?', '¿Cuál es el código de vestimenta?', '¿A qué clubes me puedo unir?', '¿Cómo obtengo créditos universitarios?', '¿Cómo funcionan los exámenes AP y CLEP?', '¿Cuándo son los exámenes finales?'],
        teacher: ['¿Cuándo es la próxima salida temprano?', '¿Cuál es el horario escolar?', '¿Cuál es la política de disciplina?', '¿Dónde está el manual para familias?', '¿Cuándo es el próximo día libre?', '¿Cuál es el horario de la oficina?']
      },
      question: 'Tu pregunta', placeholder: 'Pregúntale a Thunder…', send: 'Enviar',
      thinking: ['Cargando energía ⚡', 'Revisando el manual 📖', 'Mirando el calendario 📅', 'Encendiendo las neuronas 🧠',
        'Sacándole punta al lápiz ✏️', 'Buscando en mi mochila 🎒', 'Leyendo el tablero de anuncios 📌',
        'Aleteando entre carpetas 🗂️', 'Caminando (sin correr) a la biblioteca 📚', 'Haciendo cuentas 🧮',
        'Subrayando lo importante 🖍️', 'Repasando mis apuntes 📝', 'Levantando el ala 🙋', 'Revisando la tarea dos veces ✅',
        'Volando por las páginas de la escuela 🦅', 'Escribiéndolo con buena letra ✍️'],
      almost: 'Ya casi…',
      nextLabel: 'Preguntas sugeridas',
      rate: '¡Uy, qué rápido! ⚡ Espera unos segundos e inténtalo de nuevo.',
      network: 'No pude conectarme. Revisa tu conexión e inténtalo de nuevo.',
      busy: '¡Muchas preguntas ahora mismo! ⚡ Inténtalo de nuevo en un momento.',
      glitch: 'Uy, algo salió mal de mi lado. Inténtalo de nuevo.',
      errorCode: 'Código',
      verifyFail: 'No pude confirmar que eres una persona. Recarga la página e inténtalo de nuevo.',
      tickBox: 'Una comprobación rápida: marca la casilla que aparece junto al cuadro de mensaje.',
      teamOn: 'Modo equipo activado: este navegador no cuenta en las visitas.',
      teamOff: 'Modo equipo desactivado: este navegador vuelve a contar como visitante.',
      notReady: 'ThunderBot se está preparando. Vuelve pronto.',
      recharging: '⚡ ThunderBot se está recargando y vuelve mañana. Si es urgente, llama a la oficina al ' + OFFICE_PHONE + '.',
      dayLimit: '⚡ ¡Muchas preguntas desde esta red hoy! Vuelvo mañana. Si es urgente, llama a la oficina al ' + OFFICE_PHONE + '.',
      retry: 'Intentar de nuevo', newSession: 'Nueva sesión: no recuerdo los mensajes anteriores.',
      related: 'Páginas relacionadas', callOffice: 'Llamar a la oficina', helpful: 'Útil', notHelpful: 'No fue útil',
      fire: 'Me encanta', hundred: 'Perfecto', copy: 'Copiar', copied: 'Copiado', share: 'Compartir', thanksFeedback: '¡Gracias por decírmelo!', thanksDown: '¡Gracias! Leeremos esta pregunta y la respuesta para corregirla.',
      menu: 'Menú', newChat: '✨ Nuevo chat', language: 'Idioma', theme: 'Tema',
      themes: { auto: 'Igual que mi dispositivo', light: '☀️ Claro', dark: '🌙 Oscuro' },
      shareApp: '📤 Compartir ThunderBot', shareText: 'Pregúntale a ThunderBot sobre Great Hearts Anthem:',
      install: '📲 Agregar a la pantalla de inicio', installNote: 'Agrega ThunderBot a tu pantalla de inicio:',
      installHow: {
        iosSafari: ['Toca el botón Compartir (el cuadrado con una flecha hacia arriba) en la barra de herramientas.', 'Desliza hacia abajo y toca “Agregar a inicio”.', 'Toca “Agregar”.'],
        iosChrome: ['Toca el botón Compartir (el cuadrado con una flecha hacia arriba) en la barra de direcciones, arriba. O toca ••• y luego Compartir.', 'Desliza hacia abajo y toca “Agregar a inicio”.', 'Toca “Agregar”.'],
        iosOther: ['Toca el botón Compartir de tu navegador y luego “Agregar a inicio”.', '¿No lo ves? Abre esta página en Safari y agrégala desde ahí.'],
        inApp: ['El navegador integrado de esta app no puede agregar páginas a tu pantalla de inicio.', 'Abre la página en Safari o Chrome (busca “Abrir en el navegador” en el menú •••) y agrégala desde ahí.'],
        android: ['Abre el menú del navegador (⋮) arriba a la derecha.', 'Toca “Agregar a la pantalla principal” o “Instalar aplicación”.']
      },
      about: 'Acerca de ThunderBot',
      aboutText: 'ThunderBot funciona con la tecnología de TriVeer.AI. Responde con la información pública del sitio web de Great Hearts Anthem, de día o de noche, en inglés, español y chino. Es un ayudante independiente, no un canal oficial de Great Hearts, así que confirma lo importante con la oficina. Úsalo bajo tu propio riesgo: las respuestas se generan automáticamente y pueden ser incorrectas.',
      privacy: 'Privacidad', close: 'Cerrar', langNow: 'Idioma: español',
      powered: ['Con la tecnología de ', ''], noPersonal: 'No compartas información personal',
      brandLabel: 'ThunderBot: empezar un chat nuevo', newChatDone: 'Nuevo chat.', undo: 'Deshacer',
      thunderLabel: 'Thunder, el águila de ThunderBot'
    },
    zh: {
      code: '中文', name: '简体中文', htmlLang: 'zh-Hans',
      tagline: 'Great Hearts Anthem 小助手', taglineShort: 'Great Hearts Anthem',
      greet: { morning: '嗨，早上好！☀️', afternoon: '嗨，你好！⚡', evening: '嗨，晚上好！🌙', night: '嗨，夜猫子！🦉' },
      intro: '我是 Thunder ⚡，Great Hearts Anthem 的小助手。有问题尽管问：接送车道、校历、着装要求、午餐、志愿服务等等，白天晚上都在。',
      introNote: '附注：我只知道学校公开的信息 😉',
      iAm: '我是', aud: { student: '学生', parent: '家长', teacher: '老师' },
      chips: {
        parent: ['怎么请假（报告缺勤）？', '接送车道是怎么安排的？', '着装要求是什么？', '下一个假期是什么时候？', '怎么订午餐？', '怎么联系校长？'],
        student: ['下一个休息日是哪天？', '着装要求是什么？', '我可以参加哪些社团？', '怎么获得大学学分？', '怎么参加 AP 和 CLEP 考试？', '期末考试是什么时候？'],
        teacher: ['下一次提前放学是什么时候？', '学校的上课时间是几点到几点？', '学校的纪律规定是什么？', '家庭手册在哪里？', '下一个休息日是哪天？', '办公室几点开门？']
      },
      question: '你的问题', placeholder: '有什么想问 Thunder 的？', send: '发送',
      thinking: ['正在充电 ⚡', '正在翻阅手册 📖', '正在查看校历 📅', '戴上思考帽 🎓',
        '正在削铅笔 ✏️', '翻翻我的书包 🎒', '看看公告栏 📌',
        '扑腾着翅膀翻文件夹 🗂️', '走去图书馆（走廊不许跑）📚', '算一算 🧮',
        '正在划重点 🖍️', '翻翻笔记 📝', '举起翅膀抢答 🙋', '再检查一遍作业 ✅',
        '在学校网页上空盘旋 🦅', '工工整整写下来 ✍️'],
      almost: '马上就好…',
      nextLabel: '推荐的问题',
      rate: '哇，太快啦！⚡ 请稍等几秒再试。',
      network: '暂时连接不上。请检查网络后再试。',
      busy: '现在提问的人太多啦！⚡ 请稍后再试。',
      glitch: '哎呀，我这边出了点问题，请再试一次。',
      errorCode: '代码',
      verifyFail: '无法确认你是真人。请刷新页面后再试。',
      tickBox: '需要快速验证一下：请勾选输入框旁边的方框。',
      teamOn: '团队模式已开启：此浏览器不计入访客统计。',
      teamOff: '团队模式已关闭：此浏览器重新计入访客统计。',
      notReady: 'ThunderBot 正在准备中，请稍后再来。',
      recharging: '⚡ ThunderBot 正在充电，明天回来。如有急事，请致电学校前台：' + OFFICE_PHONE + '。',
      dayLimit: '⚡ 今天这个网络的提问太多啦！我明天回来。如有急事，请致电学校前台：' + OFFICE_PHONE + '。',
      retry: '重试', newSession: '新的会话：我不记得之前的消息了。',
      related: '相关页面', callOffice: '致电学校前台', helpful: '有帮助', notHelpful: '没帮助',
      fire: '太棒了', hundred: '完全正确', copy: '复制', copied: '已复制', share: '分享', thanksFeedback: '谢谢你的反馈！', thanksDown: '谢谢！我们会查看这个问题和回答，并加以改正。',
      menu: '菜单', newChat: '✨ 新对话', language: '语言', theme: '主题',
      themes: { auto: '跟随设备', light: '☀️ 浅色', dark: '🌙 深色' },
      shareApp: '📤 分享 ThunderBot', shareText: '关于 Great Hearts Anthem 的问题，都可以问 ThunderBot：',
      install: '📲 添加到主屏幕', installNote: '把 ThunderBot 添加到主屏幕：',
      installHow: {
        iosSafari: ['点击工具栏中的“分享”按钮（带向上箭头的方框）。', '向下滑动，点击“添加到主屏幕”。', '点击“添加”。'],
        iosChrome: ['点击顶部地址栏中的“分享”按钮（带向上箭头的方框），或点击 ••• 再选“分享”。', '向下滑动，点击“添加到主屏幕”。', '点击“添加”。'],
        iosOther: ['点击浏览器的“分享”按钮，然后选择“添加到主屏幕”。', '找不到？请用 Safari 打开本页再添加。'],
        inApp: ['这个应用的内置浏览器无法把网页添加到主屏幕。', '请在 Safari 或 Chrome 中打开本页（在 ••• 菜单中找“在浏览器中打开”），再从那里添加。'],
        android: ['打开浏览器右上角的菜单（⋮）。', '点击“添加到主屏幕”或“安装应用”。']
      },
      about: '关于 ThunderBot',
      aboutText: 'ThunderBot 由 TriVeer.AI 提供技术支持，回答内容来自 Great Hearts Anthem 的公开网站，全天候支持英文、西班牙文和中文。它是独立的小助手，不是 Great Hearts 的官方渠道，重要事项请向学校前台确认。使用风险自负：回答由系统自动生成，可能有误。',
      privacy: '隐私', close: '关闭', langNow: '语言：简体中文',
      powered: ['由 ', ' 提供技术支持'], noPersonal: '请勿分享个人信息',
      brandLabel: 'ThunderBot：开始新对话', newChatDone: '已开始新对话。', undo: '撤销',
      thunderLabel: 'ThunderBot 的老鹰 Thunder'
    }
  };
  var LANGS = ['en', 'es', 'zh'];

  // ── Small helpers ───────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function t(key) { return I18N[state.lang][key]; }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Storage can be missing or blocked (private mode, school-managed browsers),
  // so every read and write is wrapped and the page works without it.
  var store = {
    get: function (k, fallback) {
      try { var v = localStorage.getItem('tb.' + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (k, v) { try { localStorage.setItem('tb.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del: function (k) { try { localStorage.removeItem('tb.' + k); } catch (e) { /* ignore */ } }
  };

  // Our own phones and laptops: open the page once as …/thunderbot/?team=on and
  // this browser is left out of the visitor counts from then on (?team=off puts
  // it back). It changes nothing else, and anyone may use it.
  var teamSwitch = (/[?&]team=(on|off)(?:&|$)/.exec(window.location.search) || [])[1] || null;
  if (teamSwitch === 'on') store.set('team', true);
  if (teamSwitch === 'off') store.del('team');
  var TEAM = store.get('team') === true;
  if (teamSwitch && window.history && window.history.replaceState) {
    // Out of the address bar, so a copied or shared link doesn't carry it.
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  // A visitor id for counting, new every day: 22 random characters that say
  // nothing about who or where this browser is. Without one the server can
  // only count addresses, and a whole school shares a single address. The
  // server keeps a daily scramble of it, never the id itself. When storage is
  // off (private mode, some school browsers) there is no id: a new one on
  // every visit would count one person many times, so the server counts the
  // address instead, as it always did.
  // SWITCHED OFF under privacy notice 1 (see NOTICE): nothing is made, stored
  // or sent, and the server counts addresses.
  function visitorId() {
    if (NOTICE < 2) return null;
    var today = new Date().toDateString();
    var v = store.get('visitor');
    if (!v || v.d !== today || typeof v.id !== 'string') {
      var bytes = new Uint8Array(22), id = '';
      var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
      try { window.crypto.getRandomValues(bytes); } catch (e) { return null; }
      for (var i = 0; i < bytes.length; i++) id += abc.charAt(bytes[i] & 63);
      store.set('visitor', { d: today, id: id });
      v = store.get('visitor');                   // null when storage is off
    }
    return v && typeof v.id === 'string' ? v.id : null;
  }

  function pickLang() {
    var prefs = (navigator.languages || [navigator.language || 'en']).map(function (l) { return String(l).toLowerCase(); });
    for (var i = 0; i < prefs.length; i++) {
      if (prefs[i].indexOf('es') === 0) return 'es';
      if (prefs[i].indexOf('zh') === 0) return 'zh';
      if (prefs[i].indexOf('en') === 0) return 'en';
    }
    return 'en';
  }

  var state = {
    lang: LANGS.indexOf(store.get('lang')) >= 0 ? store.get('lang') : pickLang(),
    audience: ['student', 'parent', 'teacher'].indexOf(store.get('audience')) >= 0 ? store.get('audience') : 'parent',
    theme: ['auto', 'light', 'dark'].indexOf(store.get('theme')) >= 0 ? store.get('theme') : 'auto',
    history: Array.isArray(store.get('history')) ? store.get('history') : [],
    pass: readPass(),
    sending: false,
    tsReady: false,
    widgetId: null,
    waiters: []
  };

  // ── Thunder ─────────────────────────────────────────────────────────────
  var hero = window.ThunderMascot ? ThunderMascot.create($('hero'), { size: 'hero', followPointer: true, label: t('thunderLabel') }) : null;
  var head = window.ThunderMascot ? ThunderMascot.create($('barAvatar'), { size: 'header', decorative: true, tapToPlay: false }) : null;
  var AVATAR = window.ThunderMascot ? ThunderMascot.avatar() : '';
  function thunders() { return [hero, head].filter(Boolean); }
  function mood(m) { thunders().forEach(function (x) { x.setMood(m); }); }
  function act(a) { thunders().forEach(function (x) { x.poke(); x.play(a); }); }
  function poke() { thunders().forEach(function (x) { x.poke(); }); }
  function talkFor(ms) { thunders().forEach(function (x) { x.talk(ms); }); }

  // ── Thunder reacts to answers ───────────────────────────────────────────
  // After an answer (at most once every POP_EVERY answers; the others get the
  // reaction in the logo) Thunder pops out of the logo at the top, bigger, shows how
  // it went (a happy move picked by the answer's topic, or an apologetic shrug
  // when the school's pages didn't have it) for about POP_MS, then flies back.
  // He lands in empty space beside or below the answer; a phone rarely has
  // any, so there he stands on the right end of the top bar instead. Never
  // over the answer, never while a phone's keyboard is up (send() puts it
  // away), never with reduced motion (he reacts in the logo instead), and
  // never for a worried visitor (wellbeing: calm).
  var REACTIONS = {
    events: 'celebrate', athletics: 'celebrate', lunch: 'yum', dress_code: 'proud',
    academics: 'aha', ap_clep: 'aha', enrollment: 'welcome', clubs: 'dance'
  };
  var THEN = {
    celebrate: 'happy', shrug: 'tilt', yum: 'happy', proud: 'wink', aha: 'nod', welcome: 'wave',
    dance: 'spin', happy: 'wave'
  };     // a second move, to fill the ~4 seconds
  var sincePop = POP_EVERY;                         // answers since the last pop-out (the first answer may pop)
  var endPop = null;                                // sends a pop-out home early

  function reactionFor(d) {
    if (d.topic === 'wellbeing') return 'caring';
    if (d.answered === false) return 'shrug';
    return REACTIONS[d.topic] || 'happy';
  }

  // A phone's keyboard is up: there's little room, and the person is typing.
  function keyboardOpen() {
    if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return false;
    var vv = window.visualViewport;
    return document.activeElement === q || !!(vv && vv.height < window.innerHeight * 0.75);
  }

  // Where Thunder lands without covering the newest answer: beside the
  // conversation on wide screens, else in empty space below the answer (and
  // below its suggested questions), above the composer. A phone's screen is
  // usually full, so there he stands on the right end of the top bar, over
  // the language and menu buttons (they still work through him: the pop-out
  // ignores taps), reaching a little way down into the chat.
  function popSpot(row) {
    var bar = document.querySelector('.bar').getBoundingClientRect();
    var comp = document.querySelector('.composer').getBoundingClientRect();
    var col = msgs.getBoundingClientRect();
    var r = row.getBoundingClientRect();
    var w = window.innerWidth >= 900 ? 150 : 124, h = w * 400 / 360;
    var y = Math.min(Math.max(r.top, bar.bottom + 8), comp.top - h - 8);
    if (window.innerWidth - col.right >= w + 32) return { x: col.right + 16, y: y, w: w, h: h };
    if (col.left >= w + 32) return { x: col.left - w - 16, y: y, w: w, h: h };
    var after = row.nextElementSibling;
    var bottom = after && after.classList.contains('next') ? after.getBoundingClientRect().bottom : r.bottom;
    var room = comp.top - bottom - 12;
    if (room >= h) return { x: col.right - w, y: bottom + 6 + (room - h) / 2, w: w, h: h };
    var pw = 104, ph = pw * 400 / 360;
    return { x: bar.right - pw - 6, y: bar.top + 8, w: pw, h: ph };   // + 8: a little room above his crest
  }

  function popOut(name, row) {
    var spot = popSpot(row);
    var face = $('barAvatar');
    if (!spot || !window.ThunderMascot) return false;
    var box = el('div', 'pop');
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'left:' + spot.x + 'px;top:' + spot.y + 'px;width:' + spot.w + 'px;height:' + spot.h + 'px';
    // Thunder goes in a child: create() makes its element position: relative,
    // which on the box itself would undo the box's position: fixed.
    var stage = el('div');
    box.appendChild(stage);
    document.body.appendChild(box);
    var bird = ThunderMascot.create(stage, { size: 'hero', decorative: true, idleActions: false, tapToPlay: false, sleepAfter: 0 });
    // Out of the header face and back into it: only transform and opacity move.
    var f = face.getBoundingClientRect();
    var away = 'translate(' + Math.round(f.left + f.width / 2 - (spot.x + spot.w / 2)) + 'px,' +
      Math.round(f.top + f.height / 2 - (spot.y + spot.h * 0.3)) + 'px) scale(' + (f.width * 1.6 / spot.w).toFixed(3) + ')';
    face.classList.add('away');
    var grow = box.animate([{ transform: away, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 520, easing: 'cubic-bezier(.3,1.45,.5,1)' });
    // The person scrolls, taps or types: Thunder heads home (the spot could
    // cover text after a scroll). The page's own scrolling doesn't count.
    var USER = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    var done = false, timer;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      endPop = null;
      USER.forEach(function (type) { window.removeEventListener(type, finish, true); });
      var back = box.animate([{ transform: 'none', opacity: 1 }, { transform: away, opacity: 0 }],
        { duration: 420, easing: 'cubic-bezier(.5,0,.75,.2)', fill: 'forwards' });
      var cleanup = function () { bird.destroy(); box.remove(); face.classList.remove('away'); };
      back.finished.then(cleanup, cleanup);
    }
    USER.forEach(function (type) { window.addEventListener(type, finish, { capture: true, passive: true }); });
    endPop = finish;
    grow.finished.then(function () {
      if (!done) bird.play(name).then(function () { if (!done && THEN[name]) bird.play(THEN[name]); });
    }, function () { /* cancelled */ });
    timer = setTimeout(finish, POP_MS);
    return true;
  }

  function react(d, row) {
    var name = reactionFor(d);
    // POP_EVERY 3: a pop-out, two answers without, then the third may pop again (answers 1, 4, 7…).
    var mayPop = name !== 'caring' && sincePop >= POP_EVERY - 1 && !reduceMotion && !document.hidden && !keyboardOpen() && !endPop;
    if (!mayPop) {
      sincePop++;
      if (head) head.play(name);
      return;
    }
    // Let the answer settle on screen first (it scrolls into view).
    setTimeout(function () {
      if (popOut(name, row)) sincePop = 0;
      else { sincePop++; if (head) head.play(name); }
    }, 650);
  }

  // ── Theme and language ──────────────────────────────────────────────────
  function applyTheme() {
    if (state.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', state.theme);
  }

  function greeting() {
    var h = new Date().getHours();
    var g = t('greet');
    return h < 5 ? g.night : h < 12 ? g.morning : h < 17 ? g.afternoon : h < 22 ? g.evening : g.night;
  }

  // The line under "ThunderBot" at the top: the whole tagline when it fits,
  // else just the school's name ("helper" is what ThunderBot already says).
  // Measured, not guessed from the screen width: the Spanish tagline needs a
  // wider screen than the English one. If even the name doesn't fit (a very
  // narrow screen, or big text), it wraps to a second line instead of being
  // cut off with "…".
  function fitTagline() {
    var line = $('tagline'), L = I18N[state.lang];
    line.classList.remove('wrap');
    line.textContent = L.tagline;
    if (line.scrollWidth <= line.clientWidth + 1) return;
    line.textContent = L.taglineShort;
    if (line.scrollWidth > line.clientWidth + 1) line.classList.add('wrap');
  }
  var taglineQueued = false;
  window.addEventListener('resize', function () {
    if (taglineQueued) return;
    taglineQueued = true;
    requestAnimationFrame(function () { taglineQueued = false; fitTagline(); });
  });
  // The page's fonts can arrive after the first measurement, a little wider or narrower.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitTagline(); });

  function applyTexts() {
    var L = I18N[state.lang];
    document.documentElement.lang = L.htmlLang;
    fitTagline();
    $('langBtn').textContent = L.code;
    $('langBtn').setAttribute('aria-label', L.code + ', ' + L.language + ': ' + L.name);
    $('menuBtn').setAttribute('aria-label', L.menu);
    $('greet').textContent = greeting();
    $('intro').textContent = L.intro;
    if ($('introNote')) $('introNote').textContent = L.introNote;
    $('whoLabel').textContent = L.iAm;
    $('qLabel').textContent = L.question;
    $('q').placeholder = L.placeholder;
    $('send').setAttribute('aria-label', L.send);
    var fine = $('fine');
    fine.textContent = L.powered[0];
    var home = el('a', null, 'triveer.ai');
    home.href = '../';
    home.target = '_blank';
    home.rel = 'noopener';
    fine.appendChild(home);
    fine.appendChild(document.createTextNode(L.powered[1] + ' · ' + L.noPersonal + ' · '));
    var a = el('a', null, L.privacy);
    a.href = '../privacy.html#thunderbot';
    fine.appendChild(a);
    $('brand').setAttribute('aria-label', L.brandLabel);
    $('menuTitle').textContent = L.menu;
    $('newChat').textContent = L.newChat;
    $('langTitle').textContent = L.language;
    $('themeTitle').textContent = L.theme;
    $('shareApp').textContent = L.shareApp;
    $('install').textContent = L.install;
    if (!$('installHint').hidden) renderInstallSteps();
    $('aboutTitle').textContent = L.about;
    $('aboutText').textContent = L.aboutText;
    $('privacyLink').textContent = L.privacy;
    $('closeMenu').textContent = L.close;
    renderAudience();
    renderChips();
    renderMenuChoices();
  }

  function setLang(code) {
    if (LANGS.indexOf(code) < 0) return;
    state.lang = code;
    store.set('lang', code);
    applyTexts();
  }

  // ── Welcome: "I'm a…" and the starter questions ─────────────────────────
  function renderAudience() {
    var box = $('audience');
    box.textContent = '';
    ['student', 'parent', 'teacher'].forEach(function (a) {
      var b = el('button');
      b.innerHTML = PERSONA[a];                     // the icon (our own drawing)
      b.appendChild(el('span', null, t('aud')[a]));
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(state.audience === a));
      b.addEventListener('click', function () {
        state.audience = a;
        store.set('audience', a);
        renderAudience();
        renderChips();
        act('nod');
      });
      box.appendChild(b);
    });
  }

  // Three of each list's six starter questions, picked at random once per
  // visit for each "I'm a…" choice, so a returning visitor sees others. The
  // pick is kept when the language changes: the lists are translations of
  // each other, in the same order.
  var SHOW_CHIPS = 3;
  var chipPick = {};
  function renderChips() {
    var box = $('chips');
    box.textContent = '';
    var list = t('chips')[state.audience];
    if (!chipPick[state.audience]) {
      chipPick[state.audience] = shuffled(list.map(function (q, i) { return i; }))
        .slice(0, SHOW_CHIPS).sort(function (a, b) { return a - b; });
    }
    chipPick[state.audience].forEach(function (i) {
      var q = list[i];
      if (!q) return;
      var b = el('button', 'chip', q);
      b.type = 'button';
      b.addEventListener('click', function () { send(q); });
      box.appendChild(b);
    });
  }

  function collapseWelcome() {
    var w = $('welcome');
    if (!w.hidden) {
      w.hidden = true;
      if (head) head.play('nod');
    }
  }

  // ── Turning the bot's reply into safe HTML ──────────────────────────────
  // Everything is escaped first; then we add back just paragraphs, bullet
  // lists, **bold** and http(s) links. Nothing else from the reply can become HTML.
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function links(html) {
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    // A link is made of the characters URLs use (ASCII only): in a Chinese answer the
    // text right after a link has no space before it ("…/enroll/，您可以…").
    return html.replace(/(^|[^"(>])(https?:\/\/[A-Za-z0-9\-._~:\/?#\[\]@!$&'()*+,;=%]+)/g, function (m, pre, url) {
      var trail = '';
      while (/[.,!?;:)\]]$/.test(url)) { trail = url.slice(-1) + trail; url = url.slice(0, -1); }
      return pre + '<a href="' + url + '" target="_blank" rel="noopener">' + url + '</a>' + trail;
    });
  }
  function bold(s) { return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>'); }
  // Phone numbers and email addresses become tap-to-call and tap-to-email links.
  // Each link is built only from what its pattern allows (digits; the characters
  // of an address), so nothing else in a reply can become a link this way. A
  // number never breaks across lines; an address breaks only after its "@".
  var PHONE = /(^|[^\w(])(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4})(?!\w)/g;
  var EMAIL = /([A-Za-z0-9._%+-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
  function outsideLinks(html, fn) {
    return html.split(/(<a\b[^>]*>[\s\S]*?<\/a>)/).map(function (part, i) { return i % 2 ? part : fn(part); }).join('');
  }
  function contacts(html) {
    html = outsideLinks(html, function (s) {
      return s.replace(PHONE, function (m, pre, num) {
        return pre + '<a class="tel" href="tel:+1' + num.replace(/\D/g, '') + '">' + num + '</a>';
      });
    });
    return outsideLinks(html, function (s) {
      return s.replace(EMAIL, function (m, user, domain) {
        return '<a class="mail" href="mailto:' + user + '@' + domain + '">' + user + '@<wbr>' + domain + '</a>';
      });
    });
  }
  function markdown(text) {
    var BULLET = /^\s*[-*•]\s+/;
    var out = [];
    esc(text).split(/\n{2,}/).forEach(function (block) {
      var para = [], items = [];
      function flushPara() { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } }
      function flushList() { if (items.length) { out.push('<ul>' + items.join('') + '</ul>'); items = []; } }
      block.split('\n').forEach(function (line) {
        if (!line.trim()) return;
        if (BULLET.test(line)) { flushPara(); items.push('<li>' + contacts(links(bold(line.replace(BULLET, '')))) + '</li>'); }
        else { flushList(); para.push(contacts(links(bold(line)))); }
      });
      flushPara();
      flushList();
    });
    return out.join('');
  }

  // ── Messages ────────────────────────────────────────────────────────────
  var msgs = $('msgs');
  var log = $('log');

  function scrollDown(smooth) {
    requestAnimationFrame(function () {
      log.scrollTo({ top: log.scrollHeight, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
    });
  }

  function remember(entry) {
    state.history.push(entry);
    state.history = state.history.slice(-KEEP);
    store.set('history', state.history);
  }

  // The visitor's messages, on the right, with the face of the "I'm a…" choice
  // they asked as: Thunder's answers have his face on the left, so who said
  // what is clear at a glance. Saved with each message, so it stays right
  // after a change of choice or a reload.
  function addUser(text, persona) {
    var row = el('div', 'msg user');
    row.appendChild(el('div', 'bubble', text));
    var face = el('div', 'avatar me');
    face.innerHTML = PERSONA[persona] || PERSONA[state.audience] || PERSONA.parent;   // our own drawing, never visitor text
    face.setAttribute('aria-hidden', 'true');
    row.appendChild(face);
    msgs.appendChild(row);
    scrollDown(true);
  }

  function botRow() {
    var row = el('div', 'msg bot');
    var av = el('div', 'avatar');
    av.innerHTML = AVATAR;
    av.setAttribute('aria-hidden', 'true');
    var stack = el('div', 'stack');
    row.appendChild(av);
    row.appendChild(stack);
    return { row: row, stack: stack };
  }

  // A "Related pages" chip: the page's name (or its address), and its site
  // only when that isn't the school's own. Names wrap instead of being cut off.
  function sourceLink(url, title) {
    var u;
    try { u = new URL(url); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    var host = u.hostname.replace(/^www\./, '');
    var name = String(title || '').trim();
    if (!name) {
      name = u.pathname.split('/').filter(Boolean).pop() || '';
      try { name = decodeURIComponent(name); } catch (e) { /* keep as is */ }
      name = name.replace(/\.(pdf|html?)$/i, '').replace(/[-_]+/g, ' ').trim();
      if (/^urn:|[0-9a-f]{8}-[0-9a-f]{4}/i.test(name)) name = '';   // a viewer's document id isn't a name
    }
    var a = el('a', 'src');
    a.href = u.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.appendChild(el('span', 'src-ic', '📎'));
    var label = el('span', 'src-text');
    label.appendChild(el('b', null, name || host));
    if (name && host !== SCHOOL_HOST) label.appendChild(el('small', null, host));
    a.appendChild(label);
    return a;
  }

  function actionButton(label, content, onClick) {
    var b = el('button', 'act');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    if (typeof content === 'string') b.textContent = content; else b.appendChild(content);
    b.addEventListener('click', function () { onClick(b); });
    return b;
  }

  // 🔥 and 💯 are just for fun: they stay on this device (nothing is sent) and
  // a second tap takes one back. The button stays lit, also after a reload. A
  // tap bursts the emoji right where the finger is, and Thunder reacts in the
  // header (Thunder alone was too far away, and too small, to notice).
  function reaction(entry, key, emoji, move) {
    var b = actionButton(t(key), emoji, function (btn) {
      entry[key] = !entry[key];
      store.set('history', state.history);
      btn.setAttribute('aria-pressed', entry[key] ? 'true' : 'false');
      if (!entry[key]) return;
      burst(btn, emoji);
      act(move);
    });
    b.setAttribute('aria-pressed', entry[key] ? 'true' : 'false');
    return b;
  }

  // The button pops and a few copies of its emoji float up and fade. Only
  // transform and opacity move; with reduced motion, the lit button is enough.
  function burst(btn, emoji) {
    if (reduceMotion || typeof btn.animate !== 'function') return;
    btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.35 }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    var r = btn.getBoundingClientRect();
    for (var i = 0; i < 5; i++) {
      var s = el('span', 'burst', emoji);
      s.setAttribute('aria-hidden', 'true');
      s.style.left = Math.round(r.left + r.width / 2 - 12) + 'px';
      s.style.top = Math.round(r.top + r.height / 2 - 12) + 'px';
      document.body.appendChild(s);
      var dx = (i - 2) * 16 + Math.round(Math.random() * 10 - 5);
      var dy = -48 - Math.round(Math.random() * 36);
      var a = s.animate([
        { transform: 'translate(0, 0) scale(.5)', opacity: 0 },
        { transform: 'translate(' + Math.round(dx * 0.4) + 'px, ' + Math.round(dy * 0.4) + 'px) scale(1.1)', opacity: 1, offset: 0.3 },
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.9)', opacity: 0 }
      ], { duration: 760 + i * 70, delay: i * 35, easing: 'cubic-bezier(.2,.6,.35,1)', fill: 'backwards' });
      a.onfinish = a.oncancel = s.remove.bind(s);
    }
  }

  function icon(path) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', path);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p);
    return s;
  }
  var ICON_COPY = 'M8 8h11v11H8zM5 16V5h11';
  var ICON_SHARE = 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6';

  function addBot(entry, reveal) {
    var parts = botRow();
    var bubble = el('div', 'bubble md');
    bubble.innerHTML = markdown(entry.t);
    parts.stack.appendChild(bubble);

    if (reveal && !reduceMotion) {
      Array.prototype.forEach.call(bubble.children, function (child, i) {
        child.classList.add('reveal');
        child.style.animationDelay = (i * 110) + 'ms';
      });
    }

    if (entry.a === false) {
      var call = el('a', 'call', '📞 ' + t('callOffice') + ' · ' + OFFICE_PHONE);
      call.href = 'tel:+1' + OFFICE_PHONE.replace(/\D/g, '');
      parts.stack.appendChild(call);
    }

    var related = (entry.s || []).map(function (u, i) { return sourceLink(u, (entry.n || [])[i]); }).filter(Boolean);
    if (related.length) {
      var src = el('div', 'sources');
      src.appendChild(el('span', null, t('related')));
      related.forEach(function (a) { src.appendChild(a); });
      parts.stack.appendChild(src);
    }

    var actions = el('div', 'actions');
    var up = actionButton(t('helpful'), '👍', function (b) { rate(entry, 'up', b, down); });
    var down = actionButton(t('notHelpful'), '👎', function (b) { rate(entry, 'down', b, up); });
    if (entry.rated === 'up') up.setAttribute('aria-pressed', 'true');
    if (entry.rated === 'down') down.setAttribute('aria-pressed', 'true');
    actions.appendChild(up);
    actions.appendChild(down);
    actions.appendChild(reaction(entry, 'fire', '🔥', 'celebrate'));
    actions.appendChild(reaction(entry, 'hundred', '💯', 'spin'));
    actions.appendChild(actionButton(t('copy'), icon(ICON_COPY), function () { copyText(entry.t); }));
    actions.appendChild(actionButton(t('share'), icon(ICON_SHARE), function () { shareAnswer(entry.t); }));
    parts.stack.appendChild(actions);

    msgs.appendChild(parts.row);
    scrollDown(true);
    if (reveal) talkFor(Math.min(4500, 700 + bubble.children.length * 320 + entry.t.length * 6));
    return parts.row;
  }

  // Up to two next questions under the newest answer; tapping one asks it. They're the visitor's
  // possible next thoughts, so they sit on the visitor's side as dashed thought
  // clouds with a little trail of thought dots: as plain chips under the answer
  // they read as if they had been asked already. (Screen readers hear them as a
  // group named "Suggested questions".) They go when the next question is sent,
  // so only the newest answer ever has them.
  function addFollowups(row, list) {
    var box = el('div', 'next');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t('nextLabel'));
    var shown = row.querySelector('.bubble').children.length;   // after the answer's paragraphs have appeared
    if (!reduceMotion) box.style.animationDelay = (shown * 110 + 350) + 'ms';
    list.slice(0, 2).forEach(function (q) {
      var b = el('button', 'next-chip', q);
      b.type = 'button';
      b.addEventListener('click', function () { send(q); });
      box.appendChild(b);
    });
    row.parentNode.insertBefore(box, row.nextSibling);   // a row of its own, right after the answer
    scrollDown(true);
  }

  function addNotice(text, retryText, thunderAction, code) {
    var parts = botRow();
    parts.row.classList.add('notice');
    var bubble = el('div', 'bubble', text);
    parts.stack.appendChild(bubble);
    if (code) bubble.appendChild(el('small', 'code', t('errorCode') + ' ' + code));
    if (retryText) {
      var b = el('button', 'icon-btn retry', t('retry'));
      b.type = 'button';
      b.addEventListener('click', function () {
        parts.row.remove();
        send(retryText, true);
      });
      bubble.appendChild(document.createElement('br'));
      bubble.appendChild(b);
    }
    msgs.appendChild(parts.row);
    scrollDown(true);
    if (thunderAction === 'sleepy') {                  // "recharging": a short nap
      mood('sleepy');
      setTimeout(function () { mood('idle'); }, 4000);
    } else if (thunderAction) {
      act(thunderAction);
    }
  }

  // Only when there are earlier messages on screen. If the visitor's newest
  // question is still waiting, the line goes above it.
  function addDivider() {
    if (!state.history.some(function (e) { return e.r === 'b'; })) return;
    var last = state.history[state.history.length - 1];
    if (last && last.r === 'd') return;
    var line = el('div', 'divider', t('newSession'));
    if (last && last.r === 'u' && state.sending) {
      state.history.splice(state.history.length - 1, 0, { r: 'd' });
      var users = msgs.querySelectorAll('.msg.user');
      msgs.insertBefore(line, users[users.length - 1] || null);
    } else {
      state.history.push({ r: 'd' });
      msgs.appendChild(line);
    }
    store.set('history', state.history.slice(-KEEP));
  }

  function shuffled(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  // Thunder's "working on it" line changes every 1.7 s, in a random order.
  // After about 8 s, "Almost there…".
  function addTyping() {
    var parts = botRow();
    parts.row.classList.add('typing');
    var bubble = el('div', 'bubble');
    var dots = el('span', 'dots');
    dots.innerHTML = '<i></i><i></i><i></i>';
    var lines = shuffled(t('thinking'));
    var label = el('span', null, lines[0]);
    bubble.appendChild(dots);
    bubble.appendChild(label);
    parts.stack.appendChild(bubble);
    msgs.appendChild(parts.row);
    scrollDown(true);
    var i = 0, ticks = 0;
    var timer = setInterval(function () {
      ticks++;
      if (ticks === 5) { label.textContent = t('almost'); return; }
      i = (i + 1) % lines.length;
      label.textContent = lines[i];
    }, 1700);
    return { remove: function () { clearInterval(timer); parts.row.remove(); } };
  }

  function restoreHistory() {
    if (!state.history.length) return;
    $('welcome').hidden = true;
    state.history.forEach(function (e) {
      if (e.r === 'u') addUser(e.t, e.p);
      else if (e.r === 'b') addBot(e, false);
      else if (e.r === 'd') msgs.appendChild(el('div', 'divider', t('newSession')));
    });
    scrollDown(false);
  }

  // ── Toast, copy, share ──────────────────────────────────────────────────
  var toastTimer;
  function toast(text, ms, action) {
    var n = $('toast');
    n.textContent = text;
    n.classList.toggle('actionable', !!action);
    if (action) {                                    // e.g. "Undo"
      var b = el('button', 'toast-btn', action.label);
      b.type = 'button';
      b.addEventListener('click', action.run);
      n.appendChild(b);
    }
    n.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms || 1800);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    $('toast').classList.remove('show', 'actionable');
  }

  function copyText(text) {
    var done = function () { toast(t('copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }
  function fallbackCopy(text) {
    var ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function shareAnswer(text) {
    var body = text.slice(0, 600) + '\n\n' + t('shareText') + ' ' + PAGE_URL;
    if (navigator.share) {
      navigator.share({ title: 'ThunderBot', text: body }).catch(function () { /* cancelled */ });
    } else {
      copyText(body);
    }
  }

  // ── Talking to the server ───────────────────────────────────────────────
  function readPass() {
    try {
      var p = JSON.parse(sessionStorage.getItem('tb.pass') || 'null');
      return p && p.exp > Date.now() + 60000 ? p : null;
    } catch (e) { return null; }
  }
  function savePass(p) {
    state.pass = p;
    try { sessionStorage.setItem('tb.pass', JSON.stringify(p)); } catch (e) { /* ignore */ }
  }
  function clearPass() {
    state.pass = null;
    try { sessionStorage.removeItem('tb.pass'); } catch (e) { /* ignore */ }
  }

  // Failures the server never saw: a question that got no answer at all (no
  // connection, our 50-second wait, the person check) left nothing in its logs.
  // We keep the short code the visitor was shown (never any text), and send the
  // codes with the next question that gets through, so the usage report can
  // count them. Kept for this tab only, at most 10.
  var fails = (function () {
    try {
      var f = JSON.parse(sessionStorage.getItem('tb.fails') || '[]');
      return Array.isArray(f) ? f.slice(-10) : [];
    } catch (e) { return []; }
  })();
  function saveFails() {
    try { sessionStorage.setItem('tb.fails', JSON.stringify(fails)); } catch (e) { /* ignore */ }
  }
  function noteFailure(code) {
    fails.push(code);
    if (fails.length > 10) fails.shift();
    saveFails();
  }

  // A request that gets no answer at all (the phone dropped it: a connection
  // the network had quietly closed, a switch between Wi-Fi and cellular, the
  // phone waking up) is tried once more, a moment later, on a fresh connection.
  // Phones don't retry a POST by themselves, and the server never even saw
  // these, so without the retry the visitor got "couldn't reach my brain"
  // although everything was up. So is a request still unanswered after 25
  // seconds (TRY_MS): answers take 2 to 4 seconds (the slowest in a day of
  // use: 13), and a request lost in a switch from Wi-Fi to cellular can hang
  // until we give up. Two of those reached the server only when the
  // visitor asked again, after 50 seconds each (December 2026). Both tries
  // together stay within our 50 seconds; now and then the server was only slow
  // and answers both, and the page shows the second answer. A failure that
  // remains is labelled 'network' or 'timeout', so the message (and its code)
  // says what happened.
  var TRY_MS = 25000;
  function post(path, body, token, isRetry) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timedOut = false;
    var timer = setTimeout(function () { timedOut = true; if (ctrl) ctrl.abort(); }, ctrl ? TRY_MS : 50000);
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(API + path, {
      method: 'POST', headers: headers, body: JSON.stringify(body),
      credentials: 'omit', signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      // The retry saved a dropped request: worth counting (D1 = getting a pass, D2 = a question).
      if (isRetry) noteFailure(path === '/chat' ? 'D2' : 'D1');
      return res.json().catch(function () { return {}; }).then(function (data) {
        clearTimeout(timer);
        return { status: res.status, data: data || {}, retryAfter: parseInt(res.headers.get('Retry-After'), 10) || 0 };
      });
    }, function () {
      clearTimeout(timer);
      if (!isRetry) {      // dropped: a moment later; unanswered for 25 seconds: right away
        return new Promise(function (r) { setTimeout(r, timedOut ? 0 : 700); }).then(function () { return post(path, body, token, true); });
      }
      var e = new Error(timedOut ? 'timeout' : 'network');
      e.path = path;
      throw e;
    });
  }

  // Get a pass for this visit.
  function exchange(token) {
    var body = { lang: state.lang, audience: state.audience, notice: NOTICE };
    var visitor = visitorId();
    if (visitor) body.visitor = visitor;
    if (TEAM) body.team = true;
    if (token) body.turnstile_token = token;
    return post('/chat/session', body).then(function (r) {
      if (r.status !== 200 || !r.data.token) {
        var e = new Error(r.status === 403 ? 'verify' : 'session');
        if (r.status === 403) e.code = CHECK_FAILED.refused;   // the server said no to the person check's result
        throw e;
      }
      // A new conversation: say so if there are earlier messages on screen.
      if (state.history.length) addDivider();
      savePass({ token: r.data.token, exp: Date.now() + (r.data.expires_in || 3600) * 1000 });
      return r.data.token;
    });
  }

  // ── The person check (Cloudflare Turnstile) ─────────────────────────────
  // A pass needs a token from the person check, and the check can let us
  // down in four ways. Each has its own code, so "it said V3" tells us which:
  //   V1  the check reported an error;
  //   V2  it showed the visitor a box to tick, and it wasn't ticked in time;
  //   V3  it gave no result at all;
  //   V4  our server refused its result.
  // One code for all four couldn't tell us why a visitor at the school was
  // told "I couldn't confirm you're a person" after their tab had been open
  // for over an hour (December 2026); "Try again" then worked at once. So for
  // V1, V3 and V4 we now try again ourselves first, once, with a brand-new
  // check, which is all that refreshing the page would do. A first failure
  // that the second try saved is noted as C1, C3 or C4: not a failure for
  // the visitor, who only waited a little longer.
  var CHECK_MS = 25000;          // one try: this long for a result...
  var CHECK_SHOWN_MS = 120000;   // ...or this long once the check shows a box to tick (that wait is the visitor's)
  var CHECK_FAILED = { error: 'V1', shown: 'V2', silent: 'V3', refused: 'V4' };
  var CHECK_SAVED = { error: 'C1', silent: 'C3', refused: 'C4' };
  var check = null;              // the try in progress: { n: 1 or 2, first: how try 1 failed, timer }
  var checkGen = 0;              // goes up with every brand-new check; an older check's answers don't count

  function settle(err, token) {
    var waiting = state.waiters;
    state.waiters = [];
    if (check) clearTimeout(check.timer);
    check = null;
    checkHint(false);
    waiting.forEach(function (w) { if (err) w.reject(err); else w.resolve(token); });
  }

  // The line above the check's box that says what to do with it. (Not a toast:
  // that sits right where the box appears, and covered it.)
  function checkHint(show) {
    var n = $('tsHint');
    if (!n) return;
    n.textContent = show ? t('tickBox') : '';
    n.hidden = !show;
  }

  // The try in progress has failed if it isn't done in `ms` (how: a key of CHECK_FAILED).
  function watchCheck(ms, how) {
    if (!check) return;
    clearTimeout(check.timer);
    check.timer = setTimeout(function () { checkFailed(how); }, ms);
  }

  function startCheck(n, first) {
    if (check) clearTimeout(check.timer);
    checkHint(false);
    check = { n: n, first: first || null, timer: null };
    watchCheck(CHECK_MS, 'silent');
    requestToken(n > 1);
  }

  function checkFailed(how) {
    if (!check) return;                              // nobody is waiting any more
    // Once more, with a brand-new check. (Not while the check's own script
    // hasn't loaded: there is nothing to make anew, only more waiting.)
    if (check.n === 1 && CHECK_SAVED[how] && state.tsReady === true) {
      startCheck(2, how);
      return;
    }
    var e = new Error('verify');
    e.code = CHECK_FAILED[how];
    settle(e);
  }

  function onToken(token) {
    // A token nobody is waiting for: the check finished after we had given
    // up (a box ticked late, a slow connection). Without a valid pass we swap
    // it for one anyway, so "Try again" works at once. With a valid pass it's
    // dropped: left to itself, the check used to renew its token every five
    // minutes, and each one became a new pass: a new conversation every
    // five minutes (Thunder forgot the earlier messages), and on a school's
    // one Wi-Fi address, a request per open tab every five minutes (one tab
    // left open overnight made 88).
    if (!state.waiters.length && state.pass && state.pass.exp > Date.now() + 60000) return;
    var mine = check;
    if (mine) clearTimeout(mine.timer);              // the check has done its part; the request has its own waits
    exchange(token).then(function (pass) {
      if (mine && mine === check && mine.first) noteFailure(CHECK_SAVED[mine.first]);   // the second try saved it
      settle(null, pass);
    }, function (e) {
      if (mine !== check) return;                    // given up, or started over, meanwhile
      if (e.message === 'verify' && mine) checkFailed('refused');
      else settle(e);
    });
  }

  // What we ask of one rendering of the check. `gen` is that rendering's
  // number: once a newer one exists, this one's answers are ignored.
  function checkOptions(gen) {
    function live(fn) { return function (arg) { if (gen === checkGen) fn(arg); }; }
    return {
      sitekey: SITE_KEY,
      action: 'thunderbot-session',
      appearance: 'interaction-only',
      // A token is asked for when a pass is needed (requestToken), never renewed on its own (see onToken).
      'refresh-expired': 'never',
      // After an error the check does nothing more by itself: the second try is ours (checkFailed).
      retry: 'never',
      language: state.lang === 'zh' ? 'zh-cn' : state.lang,
      callback: live(onToken),
      'error-callback': live(function () { checkFailed('error'); }),
      'unsupported-callback': live(function () { checkFailed('error'); }),
      'timeout-callback': live(function () { checkFailed('shown'); }),
      // The check wants the visitor to tick a box: say so, and give them time to.
      'before-interactive-callback': live(function () {
        checkHint(true);
        watchCheck(CHECK_SHOWN_MS, 'shown');
      }),
      // Ticked: the result follows in a moment.
      'after-interactive-callback': live(function () {
        checkHint(false);
        watchCheck(CHECK_MS, 'silent');
      })
    };
  }

  // Ask the check for a token: the one on the page again, or (fresh) a brand-new one.
  function requestToken(fresh) {
    if (!state.tsReady || !window.turnstile) return;          // onTurnstileLoad starts it
    if (fresh) checkGen++;
    var gen = checkGen;
    function go() {
      if (gen !== checkGen || !check) return;                 // given up, or replaced, meanwhile
      try {
        if (fresh && state.widgetId != null) {                // throw the old check away
          window.turnstile.remove(state.widgetId);
          state.widgetId = null;
        }
        if (state.widgetId == null) state.widgetId = window.turnstile.render('#tsBox', checkOptions(gen));
        else window.turnstile.reset(state.widgetId);
      } catch (e) {
        checkFailed('error');
      }
    }
    // A brand-new check is made a moment later: this may be running inside the old check's own error report.
    if (fresh) setTimeout(go, 0); else go();
  }

  // Resolve with a valid pass, getting a new one if needed.
  function ensurePass(forceNew) {
    if (!forceNew && state.pass && state.pass.exp > Date.now() + 60000) return Promise.resolve(state.pass.token);
    clearPass();
    if (!SITE_KEY) return Promise.reject(new Error('not-ready'));
    // A test copy whose person check couldn't load carries on without it.
    if (DEV && state.tsReady === 'failed') return exchange(null);
    return new Promise(function (resolve, reject) {
      state.waiters.push({ resolve: resolve, reject: reject });
      if (!check) startCheck(1);                              // everyone waiting shares the one check
    });
  }

  window.onTurnstileLoad = function () {
    state.tsReady = true;
    if (check) requestToken(false);                           // someone was already waiting for the check to load
    else if (!state.pass) ensurePass().catch(function () { /* the first question will try again */ });
  };

  // If the conversation was reset, say "New session" instead of carrying on
  // as if Thunder still remembered.
  function checkMemory(m) {
    if (typeof m !== 'number' || !state.pass) return;
    if (typeof state.pass.memory === 'number' && m < state.pass.memory) addDivider();
    state.pass.memory = m;
    savePass(state.pass);
  }

  function chat(text, token) {
    var body = { message: text, lang: state.lang, audience: state.audience };
    var sent = fails.length;
    if (sent) body.client_errors = fails.slice();
    return post('/chat', body, token).then(function (r) {
      // The server reads the codes once it has let the request in: anything but a
      // refused pass (401), a wrong origin (403), a rate limit (429) or a bad request.
      if (sent && (r.status < 400 || r.status >= 500)) {
        fails.splice(0, sent);
        saveFails();
      }
      return r;
    });
  }

  function reactTo(text) {
    var q = text.toLowerCase();
    if (/^(thanks|thank you|thx|ty|gracias|muchas gracias)\b|谢谢/.test(q)) act('love');
    else if (/^(hi|hey|hello|hola|buenas)\b|你好|您好/.test(q)) act('wink');
  }

  function send(text, isRetry) {
    text = String(text || '').trim().slice(0, MAX_LEN);
    if (!text || state.sending) return;
    if (endPop) endPop();                     // a new question: Thunder flies home
    Array.prototype.forEach.call(msgs.querySelectorAll('.next'), function (n) { n.remove(); });
    var ready = pendingNew ? pendingNew.commit() : Promise.resolve();
    state.sending = true;
    updateSend();
    collapseWelcome();
    if (!isRetry) {
      addUser(text, state.audience);
      remember({ r: 'u', t: text, p: state.audience });
      $('q').value = '';
      autosize();
      updateSend();
      // On a phone, put the keyboard away: the answer gets the whole screen,
      // and Thunder room to pop out and react. Tapping the box brings it back.
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) $('q').blur();
    }
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* ignore */ } }
    var typing = addTyping();
    mood('thinking');

    ready.then(function () { return ensurePass(); })
      .then(function (tok) { return chat(text, tok); })
      .then(function (r) {
        if (r.status === 401) return ensurePass(true).then(function (tok) { return chat(text, tok); });
        return r;
      })
      .then(function (r) {
        typing.remove();
        mood('idle');
        var d = r.data;
        if (r.status === 200 && d.reply) {
          checkMemory(d.memory);
          var entry = {
            r: 'b', t: d.reply, s: d.sources || [], n: d.source_titles || [], id: d.message_id || null,
            a: d.answered !== false
          };
          remember(entry);
          var row = addBot(entry, true);
          if (d.followups && d.followups.length) addFollowups(row, d.followups);
          reactTo(text);
          if (d.message_id) react(d, row);
        } else if (r.status === 429 && r.retryAfter > 600) {
          addNotice(t('dayLimit'), null, 'sleepy');
        } else if (r.status === 429) {
          addNotice(t('rate'), text, 'surprise');
        } else if (r.status === 503) {
          addNotice(d.reply || t('recharging'), null, 'sleepy');
        } else if (r.status === 400 && d.reply) {
          addNotice(d.reply, null, 'oops');
        } else if (r.status === 403 || r.status === 401) {
          addNotice(t('verifyFail'), text, 'oops');
        } else {
          addNotice(t('busy'), text, 'oops');
        }
      })
      .catch(function (e) {
        typing.remove();
        mood('idle');
        // Each kind of failure gets its own message and a short code, so a
        // report like "it said N2" tells us where it broke: N = no answer from
        // the server (1 = getting a pass, 2 = the question), T = no answer within
        // 50 seconds, V1 to V4 = the person check (see CHECK_FAILED), S = the
        // server refused a pass, P = a mistake on this page.
        var m = (e && e.message) || '';
        var step = e && e.path === '/chat' ? '2' : '1';
        var code;
        if (m === 'not-ready') { addNotice(t('notReady'), null, 'oops'); code = 'R'; }
        // V2: the check's box wasn't ticked, so say where it is. For the others we have
        // already tried a brand-new check ourselves; refreshing the page is what's left.
        else if (m === 'verify') addNotice(t(e.code === CHECK_FAILED.shown ? 'tickBox' : 'verifyFail'), text, 'oops', code = e.code || CHECK_FAILED.error);
        else if (m === 'network') addNotice(t('network'), text, 'oops', code = 'N' + step);
        else if (m === 'timeout') addNotice(t('network'), text, 'oops', code = 'T' + step);
        else if (m === 'session') addNotice(t('busy'), text, 'oops', code = 'S');
        else {
          if (window.console && console.error) console.error(e);
          addNotice(t('glitch'), text, 'oops', code = 'P');
        }
        noteFailure(code);    // sent with the next question that gets through (see chat())
      })
      .then(function () {
        state.sending = false;
        updateSend();
      });
  }

  function rate(entry, rating, btn, other) {
    if (entry.rated) return;
    entry.rated = rating;
    store.set('history', state.history);
    btn.setAttribute('aria-pressed', 'true');
    other.disabled = true;
    // The 👎 thanks is longer (it says the question will be read), so it stays up longer.
    if (rating === 'down') toast(t('thanksDown'), 3500); else toast(t('thanksFeedback'));
    act(rating === 'up' ? 'love' : 'tilt');
    if (entry.id && state.pass) {
      post('/chat/feedback', { message_id: entry.id, rating: rating }, state.pass.token).catch(function () { /* best effort */ });
    }
  }

  // Back to the start screen (the conversation stays saved until forgotten).
  function showStart() {
    if (endPop) endPop();
    msgs.textContent = '';
    $('welcome').hidden = false;
    $('greet').textContent = greeting();
    log.scrollTop = 0;
    if (hero) hero.play('wave');
  }
  // Forget the conversation. Resolves once done, so a question asked right
  // after can't be wiped with it.
  function forgetConversation() {
    state.history = [];
    store.del('history');
    sincePop = POP_EVERY;
    if (!state.pass) return Promise.resolve();
    state.pass.memory = null;
    savePass(state.pass);
    return post('/chat/clear', {}, state.pass.token).catch(function () { /* best effort */ });
  }

  function newChat() {
    if (pendingNew) pendingNew.cancelUndo();
    showStart();
    forgetConversation();
    closeMenu();
  }

  // Tapping ThunderBot at the top starts a new chat, like an app's logo. A tap
  // can be an accident, so for a few seconds "Undo" brings the conversation back.
  var pendingNew = null;
  function brandHome() {
    if (!state.history.length || pendingNew) {      // already at the start
      if (hero) hero.play('wave');
      return;
    }
    var saved = state.history.slice();
    showStart();
    var timer = setTimeout(function () { pendingNew.commit(); }, 6000);
    pendingNew = {
      commit: function () {                         // the undo time is over (or a new question came)
        clearTimeout(timer);
        pendingNew = null;
        hideToast();
        return forgetConversation();
      },
      cancelUndo: function () {                     // "New chat" from the menu: forget now, no undo
        clearTimeout(timer);
        pendingNew = null;
        hideToast();
      }
    };
    toast(t('newChatDone'), 6000, {
      label: t('undo'), run: function () {
        clearTimeout(timer);
        pendingNew = null;
        hideToast();
        state.history = saved;
        msgs.textContent = '';
        restoreHistory();
      }
    });
  }
  $('brand').addEventListener('click', brandHome);

  // ── Composer ────────────────────────────────────────────────────────────
  var q = $('q');
  function autosize() {
    q.style.height = 'auto';
    q.style.height = Math.min(q.scrollHeight, 140) + 'px';
  }
  function updateSend() {
    $('send').disabled = state.sending || !q.value.trim();
  }
  var lastPoke = 0;
  q.addEventListener('input', function () {
    autosize();
    updateSend();
    if (Date.now() - lastPoke > 2000) { lastPoke = Date.now(); poke(); }
  });
  q.addEventListener('focus', function () { poke(); if (!state.sending) mood('listening'); });
  q.addEventListener('blur', function () { if (!state.sending) mood('idle'); });
  q.addEventListener('keydown', function (e) {
    // Enter sends; Shift+Enter makes a new line. Never send while an input
    // method (Chinese pinyin, for example) is still composing a word.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      send(q.value);
    }
  });
  $('ask').addEventListener('submit', function (e) {
    e.preventDefault();
    send(q.value);
  });

  // ── Menu ────────────────────────────────────────────────────────────────
  var menu = $('menu');
  function openMenu() {
    if (typeof menu.showModal === 'function') menu.showModal(); else menu.setAttribute('open', '');
  }
  function closeMenu() {
    if (typeof menu.close === 'function' && menu.open) menu.close(); else menu.removeAttribute('open');
  }
  function choice(label, checked, onPick) {
    var b = el('button', 'chip', label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(checked));
    b.addEventListener('click', onPick);
    return b;
  }
  function renderMenuChoices() {
    var lr = $('langRow');
    lr.textContent = '';
    LANGS.forEach(function (code) {
      lr.appendChild(choice(I18N[code].name, state.lang === code, function () { setLang(code); }));
    });
    var tr = $('themeRow');
    tr.textContent = '';
    ['auto', 'light', 'dark'].forEach(function (th) {
      tr.appendChild(choice(t('themes')[th], state.theme === th, function () {
        state.theme = th;
        store.set('theme', th);
        applyTheme();
        renderMenuChoices();
      }));
    });
  }
  $('menuBtn').addEventListener('click', openMenu);
  $('closeMenu').addEventListener('click', closeMenu);
  $('newChat').addEventListener('click', newChat);
  menu.addEventListener('click', function (e) { if (e.target === menu) closeMenu(); });
  $('langBtn').addEventListener('click', function () {
    setLang(LANGS[(LANGS.indexOf(state.lang) + 1) % LANGS.length]);
    toast(t('langNow'));
    act('wink');
  });
  $('shareApp').addEventListener('click', function () {
    if (navigator.share) navigator.share({ title: 'ThunderBot', text: t('shareText'), url: PAGE_URL }).catch(function () { });
    else copyText(t('shareText') + ' ' + PAGE_URL);
  });

  // ── "Add to home screen" ──────────────────────────────────────────────
  // Chrome on Android (and on computers) offers its own install prompt
  // (beforeinstallprompt). An iPhone never does, in any browser: there it's the
  // browser's Share menu. So on a phone the button always does something: the
  // prompt when there is one, else the steps for this phone and browser. It's
  // hidden once ThunderBot runs from the home screen, and on a computer that
  // offers no prompt.
  var UA = navigator.userAgent;
  var IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);   // iPadOS says "Macintosh"
  var ANDROID = /Android/.test(UA);
  var IN_APP = /FBAN|FBAV|Instagram|Snapchat|TikTok|Line\//.test(UA);         // in-app browsers can't add to the home screen
  var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var installEvent = null;
  function installHow() {
    if (IN_APP) return 'inApp';
    if (!IOS) return 'android';
    if (/CriOS/.test(UA)) return 'iosChrome';
    return /FxiOS|EdgiOS|OPiOS|DuckDuckGo|YaBrowser/.test(UA) ? 'iosOther' : 'iosSafari';
  }
  function showInstall() {
    $('install').hidden = installed || !(installEvent || IOS || ANDROID);
  }
  function renderInstallSteps() {
    var box = $('installHint');
    box.textContent = '';
    box.appendChild(el('p', null, t('installNote')));
    var list = el('ol');
    t('installHow')[installHow()].forEach(function (step) { list.appendChild(el('li', null, step)); });
    box.appendChild(list);
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvent = e;
    showInstall();
  });
  window.addEventListener('appinstalled', function () {
    installed = true;
    installEvent = null;
    $('installHint').hidden = true;
    showInstall();
  });
  $('install').addEventListener('click', function () {
    if (installEvent) {
      var prompt = installEvent;
      installEvent = null;
      prompt.prompt();
      Promise.resolve(prompt.userChoice).then(function (choice) {
        if (choice && choice.outcome === 'accepted') installed = true;
        showInstall();
      }, showInstall);
      return;
    }
    var box = $('installHint');
    if (box.hidden) renderInstallSteps();
    box.hidden = !box.hidden;
    if (!box.hidden) act('nod');
  });
  showInstall();

  // ── Keep the composer above the phone keyboard ──────────────────────────
  // When the keyboard opens, an iPhone doesn't make the page shorter: it
  // scrolls the view down instead (visualViewport.offsetTop), and it fires
  // "scroll" for that, not only "resize". So on both, the app takes the height
  // you can still see and moves to where the view is now. Without the move,
  // the box you type in sat above the visible part until a few letters in.
  var app = $('app');
  var vv = window.visualViewport;
  var fitQueued = false;
  function fit() {
    fitQueued = false;
    if (!vv) return;
    if (vv.scale > 1.01) return;   // zoomed in with two fingers: leave the layout alone
    app.style.setProperty('--app-h', Math.round(vv.height) + 'px');
    app.style.setProperty('--app-top', Math.max(0, Math.round(vv.offsetTop)) + 'px');
    if (document.activeElement === q) scrollDown(false);
  }
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(fit);
  }
  if (vv) {
    vv.addEventListener('resize', queueFit);
    vv.addEventListener('scroll', queueFit);
    fit();
  }
  // The keyboard slides in over about a third of a second, and some phones
  // report the final size late: look again while it settles.
  function refitWhileKeyboardMoves() { [0, 120, 300, 600].forEach(function (ms) { setTimeout(queueFit, ms); }); }
  q.addEventListener('focus', refitWhileKeyboardMoves);
  q.addEventListener('blur', refitWhileKeyboardMoves);

  // ── Start ───────────────────────────────────────────────────────────────
  applyTheme();
  applyTexts();
  restoreHistory();
  updateSend();
  if (hero && !state.history.length) setTimeout(function () { hero.play('wave'); }, 700);
  // ?team=on or ?team=off was in the address: say what this browser is now.
  if (teamSwitch) toast(t(TEAM ? 'teamOn' : 'teamOff'), 6000);
  // A test copy: if the person check hasn't loaded in 4 seconds, carry on without it.
  if (DEV) {
    setTimeout(function () {
      if (state.tsReady) return;
      state.tsReady = 'failed';
      if (!state.waiters.length) return;
      exchange(null).then(function (pass) { settle(null, pass); }, function (e) { settle(e); });
    }, 4000);
  }
})();
