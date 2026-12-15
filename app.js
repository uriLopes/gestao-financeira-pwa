// app.js - Capri Engine
// Minimalist PWA Personal Finance (Samsung Notes OLED style)

(function () {
  'use strict';

  // --- Constantes e Configurações ---
  const STORAGE_KEY = 'financas_notes_v1';
  const ACTIVE_NOTE_KEY = 'financas_active_note_id';
  const THEME_STORAGE_KEY = 'capri_theme_v1';
  const NOTE_BG_STORAGE_KEY = 'capri_note_bg_v1';
  const NOTE_ORDER_KEY = 'capri_note_order_v1';
  const DESKTOP_COLS_STORAGE_KEY = 'capri_desktop_cols_v1';

  // Template inicial vazio caso o usuário abra pela primeira vez
  const DEFAULT_INITIAL_NOTE = {
    id: 'note_' + Date.now(),
    title: 'Nov. 2026',
    content: '',
    updatedAt: Date.now()
  };

  // --- Estado da Aplicação ---
  let notes = [];
  let currentNoteId = null;
  let isUpdatingFromParser = false; // Evita loop de eventos no input
  let currentView = 'editor'; // 'editor' | 'cards'
  let currentDashboardTab = 'balance'; // 'balance' | 'chart'
  let currentChartMetric = 'balance'; // 'balance' | 'income' | 'expense' | 'invested'
  let chartSelectedNoteId = null;
  let noteSearchQuery = '';
  let suppressNoteClickUntil = 0;

  // --- Elementos do DOM ---
  const appContainer = document.getElementById('app');
  const editorWrapper = document.getElementById('editorWrapper');
  const noteTitleInput = document.getElementById('noteTitleInput');
  const editor = document.getElementById('editor');

  function isDesktopWorkspace() {
    return window.innerWidth >= 1024;
  }

  // Visões
  const editorView = document.getElementById('editorView');
  const cardsView = document.getElementById('cardsView');
  const btnToggleView = document.getElementById('btnToggleView');
  const toggleViewSaldoMode = document.getElementById('toggleViewSaldoMode');
  const toggleViewEditMode = document.getElementById('toggleViewEditMode');

  // Cards Dashboard
  const heroBalanceValue = document.getElementById('heroBalanceValue');
  const heroIncome = document.getElementById('heroIncome');
  const heroExpense = document.getElementById('heroExpense');
  const heroInvested = document.getElementById('heroInvested');
  const heroRatioWrap = document.getElementById('heroRatioWrap');
  const heroRatioFill = document.getElementById('heroRatioFill');
  const heroRatioInvestFill = document.getElementById('heroRatioInvestFill');
  const heroRatioSpentText = document.getElementById('heroRatioSpentText');
  const heroRatioInvestText = document.getElementById('heroRatioInvestText');
  const heroRatioFreeText = document.getElementById('heroRatioFreeText');
  const cardsList = document.getElementById('cardsList');
  const collapsedCardSections = new Set();

  // Gráfico Mensal (Estilo Nubank)
  const dashboardTabButtons = document.querySelectorAll('[data-dashboard-tab]');
  const dashboardTabBalance = document.getElementById('dashboardTabBalance');
  const dashboardTabChart = document.getElementById('dashboardTabChart');
  const chartSelectedMonthTitle = document.getElementById('chartSelectedMonthTitle');
  const btnChartOpenNote = document.getElementById('btnChartOpenNote');
  const chartSelectedBalanceValue = document.getElementById('chartSelectedBalanceValue');
  const chartSelectedIncome = document.getElementById('chartSelectedIncome');
  const chartSelectedExpense = document.getElementById('chartSelectedExpense');
  const chartSelectedInvested = document.getElementById('chartSelectedInvested');
  const chartTrendPill = document.getElementById('chartTrendPill');
  const chartMetricButtons = document.querySelectorAll('[data-chart-metric]');
  const monthlyChartSvg = document.getElementById('monthlyChartSvg');
  const chartMonthsCount = document.getElementById('chartMonthsCount');
  const chartMonthsList = document.getElementById('chartMonthsList');
  const editorQuickBar = document.getElementById('editorQuickBar');
  const btnQuickSection = document.getElementById('btnQuickSection');
  const btnQuickBullet = document.getElementById('btnQuickBullet');
  const btnToggleGreen = document.getElementById('btnToggleGreen');
  const btnToggleGreenLabel = document.getElementById('btnToggleGreenLabel');

  // Drawer
  const btnMenu = document.getElementById('btnMenu');
  const drawer = document.getElementById('drawer');
  const drawerOverlay = document.getElementById('drawerOverlay');
  const btnCloseDrawer = document.getElementById('btnCloseDrawer');
  const noteSearchInput = document.getElementById('noteSearchInput');
  const btnClearNoteSearch = document.getElementById('btnClearNoteSearch');
  const notesList = document.getElementById('notesList');
  const btnNewNoteDrawer = document.getElementById('btnNewNoteDrawer');
  const fileInputBackup = document.getElementById('fileInputBackup');
  const fileInputMarkdown = document.getElementById('fileInputMarkdown');

  // Top quick dropdown & ações do header
  const editorSummaryPillValue = document.getElementById('editorSummaryPillValue');
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const btnUndoMobile = document.getElementById('btnUndoMobile');
  const btnRedoMobile = document.getElementById('btnRedoMobile');
  const btnToggleViewMobile = document.getElementById('btnToggleViewMobile');
  const mobileDockBalancoMode = document.getElementById('mobileDockBalancoMode');
  const mobileDockSaldoValue = document.getElementById('mobileDockSaldoValue');
  const mobileDockEditMode = document.getElementById('mobileDockEditMode');
  const headerFolderLabel = document.getElementById('headerFolderLabel');
  const btnMore = document.getElementById('btnMore');
  const quickMenuDropdown = document.getElementById('quickMenuDropdown');
  const qmenuNewNote = document.getElementById('qmenuNewNote');
  const qmenuDuplicate = document.getElementById('qmenuDuplicate');
  const qmenuCopy = document.getElementById('qmenuCopy');
  const qmenuExportMd = document.getElementById('qmenuExportMd');
  const qmenuImportMd = document.getElementById('qmenuImportMd');
  const qmenuExport = document.getElementById('qmenuExport');
  const qmenuImport = document.getElementById('qmenuImport');

  // Modais
  const modalNewNote = document.getElementById('modalNewNote');
  const inputNewNoteTitle = document.getElementById('inputNewNoteTitle');
  const btnCancelNewNote = document.getElementById('btnCancelNewNote');
  const btnConfirmNewNote = document.getElementById('btnConfirmNewNote');

  const modalDuplicate = document.getElementById('modalDuplicate');
  const inputDupTitle = document.getElementById('inputDupTitle');
  const btnCancelDup = document.getElementById('btnCancelDup');
  const btnConfirmDup = document.getElementById('btnConfirmDup');

  // Perfil Local & Pasta Local (.md)
  const btnOpenUserProfile = document.getElementById('btnOpenUserProfile');
  const drawerUserAvatar = document.getElementById('drawerUserAvatar');
  const drawerUserName = document.getElementById('drawerUserName');

  // Armazenamento Local (.md dentro de Configurações)
  const folderStatusTitle = document.getElementById('folderStatusTitle');
  const folderStatusSub = document.getElementById('folderStatusSub');
  const folderStatusBadge = document.getElementById('folderStatusBadge');
  const folderStateUnlinked = document.getElementById('folderStateUnlinked');
  const folderStateNeedsPermission = document.getElementById('folderStateNeedsPermission');
  const folderStateConnected = document.getElementById('folderStateConnected');
  const folderStateFallback = document.getElementById('folderStateFallback');
  const btnPickLocalFolder = document.getElementById('btnPickLocalFolder');
  const btnReconnectLocalFolder = document.getElementById('btnReconnectLocalFolder');
  const btnChangeFolderFromPrompt = document.getElementById('btnChangeFolderFromPrompt');
  const btnUnlinkFolderFromPrompt = document.getElementById('btnUnlinkFolderFromPrompt');
  const btnSyncLocalFolder = document.getElementById('btnSyncLocalFolder');
  const btnChangeLocalFolder = document.getElementById('btnChangeLocalFolder');
  const btnUnlinkLocalFolder = document.getElementById('btnUnlinkLocalFolder');
  const btnFallbackImportMd = document.getElementById('btnFallbackImportMd');
  const btnFallbackExportMd = document.getElementById('btnFallbackExportMd');

  // Modal Perfil Local
  const modalUserProfile = document.getElementById('modalUserProfile');
  const profileCurrentAvatar = document.getElementById('profileCurrentAvatar');
  const inputProfileUsername = document.getElementById('inputProfileUsername');
  const profileAvatarPresets = document.getElementById('profileAvatarPresets');
  const profileMsgError = document.getElementById('profileMsgError');
  const btnSaveProfile = document.getElementById('btnSaveProfile');
  const btnCloseProfileModal = document.getElementById('btnCloseProfileModal');

  // Configurações, Tema & Manual
  const btnOpenSettings = document.getElementById('btnOpenSettings');
  const modalSettings = document.getElementById('modalSettings');
  const btnCloseSettingsModal = document.getElementById('btnCloseSettingsModal');
  const settingsTabButtons = document.querySelectorAll('[data-settings-tab]');
  const settingsTabAppearance = document.getElementById('settingsTabAppearance');
  const settingsTabManual = document.getElementById('settingsTabManual');
  const themeButtons = document.querySelectorAll('[data-theme-choice]');
  const noteBgButtons = document.querySelectorAll('[data-note-bg-choice]');
  const samsungDarkHint = document.getElementById('samsungDarkHint');

  // Toast
  const toast = document.getElementById('toast');

  // --- Funções Utilitárias ---

  function formatBRL(val) {
    const num = isNaN(val) ? 0 : val;
    return num.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function capitalizeWords(str) {
    if (!str) return '';
    return str
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2400);
  }

  // --- Parser de Números e Linhas + Marcação Verde (/v/ texto /v/) ---
  const GREEN_SYNTAX_RE = /\/v\/[ \t]?([^\n]+?)[ \t]?\/v\//g;

  function stripGreenMarkers(str) {
    return String(str || '')
      .replace(GREEN_SYNTAX_RE, '$1')
      .replace(/\/v\/[ \t]?/gi, '')
      .replace(/[ \t]+\/v\//gi, '');
  }

  const EDITOR_SYNTAX_RE = /(?:\/v\/[ \t]?([^\n]+?)[ \t]?\/v\/)|(?:^(\/\/[^\n]*)$)|(?:^(-> [^\n]*)$)/gm;

  function normalizeSectionKey(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function isIncomeSectionName(name) {
    const norm = normalizeSectionKey(name);
    return norm === 'recebido' || norm === 'receita' || norm === 'receitas' || norm === 'entradas';
  }

  function isInvestedSectionName(name) {
    const norm = normalizeSectionKey(name);
    return (
      norm === 'investido' ||
      norm === 'investidos' ||
      norm === 'investimento' ||
      norm === 'investimentos' ||
      norm === 'aporte' ||
      norm === 'aportes' ||
      norm === 'reserva' ||
      norm === 'reservas' ||
      norm === 'poupanca'
    );
  }

  function getSectionKindByName(name) {
    if (isIncomeSectionName(name)) return 'income';
    if (isInvestedSectionName(name)) return 'invested';
    return 'expense';
  }

  function getSectionKindFromLine(lineText) {
    const m = String(lineText || '').match(/^->\s*([^(]+?)(?:\s*\(.*)?$/);
    if (!m) return 'expense';
    return getSectionKindByName(stripGreenMarkers(m[1]));
  }

  function hasUnconvertedGreenSyntax(root, rawText = '') {
    if (!root) return false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parentEl = node.parentElement;
      if (parentEl && parentEl.closest('.capri-green')) continue;
      GREEN_SYNTAX_RE.lastIndex = 0;
      if (GREEN_SYNTAX_RE.test(node.nodeValue || '')) return true;
    }

    // Verifica destaques sutis de //comando e -> Seção sem re-renderizar a cada tecla
    for (const el of root.querySelectorAll('.capri-slash-hint')) {
      if (!(el.textContent || '').startsWith('//')) return true;
    }
    for (const el of root.querySelectorAll('.capri-sec-header')) {
      const txt = el.textContent || '';
      if (!txt.startsWith('-> ')) return true;
      const expectedKind = getSectionKindFromLine(txt);
      if (!el.classList.contains(expectedKind)) return true;
    }

    const lines = String(rawText || '').split('\n');
    const slashCount = lines.filter((l) => l.startsWith('//')).length;
    const secCount = lines.filter((l) => l.startsWith('-> ')).length;
    if (root.querySelectorAll('.capri-slash-hint').length !== slashCount) return true;
    if (root.querySelectorAll('.capri-sec-header').length !== secCount) return true;

    return false;
  }

  function hasStrayBlockTags(root) {
    if (!root) return false;
    for (const child of root.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.nodeName;
        if (tag === 'DIV' || tag === 'P') return true;
        if (tag === 'BR' && !child.hasAttribute('data-capri-sentinel')) return true;
      }
    }
    return false;
  }

  function getEditorState() {
    if (!editor) return { text: '', selStart: 0, selEnd: 0 };

    // Limpa <br> órfão deixado pelo navegador ao apagar tudo (Ctrl+A + Backspace)
    if (
      editor.childNodes.length === 1 &&
      editor.firstChild.nodeType === Node.ELEMENT_NODE &&
      editor.firstChild.nodeName === 'BR'
    ) {
      return { text: '', selStart: 0, selEnd: 0 };
    }

    const sel = window.getSelection();
    const anchorNode = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).startContainer : null;
    const anchorOffset = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).startOffset : 0;
    const focusNode = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).endContainer : null;
    const focusOffset = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).endOffset : 0;

    let buf = '';
    let selStart = null;
    let selEnd = null;

    function recordBoundary(domNode, childIdx, textOffset) {
      if (domNode === anchorNode && (childIdx !== null ? anchorOffset === childIdx : true)) {
        if (selStart === null) selStart = buf.length + (textOffset || 0);
      }
      if (domNode === focusNode && (childIdx !== null ? focusOffset === childIdx : true)) {
        if (selEnd === null) selEnd = buf.length + (textOffset || 0);
      }
    }

    function walk(parent, insideGreen = false) {
      const children = parent.childNodes;
      for (let i = 0; i < children.length; i++) {
        recordBoundary(parent, i, 0);
        const child = children[i];

        if (child.nodeType === Node.TEXT_NODE) {
          const val = child.nodeValue || '';
          if (child === anchorNode && selStart === null) {
            selStart = buf.length + Math.min(anchorOffset, val.length);
          }
          if (child === focusNode && selEnd === null) {
            selEnd = buf.length + Math.min(focusOffset, val.length);
          }
          buf += val;
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const tag = child.nodeName;
          if (tag === 'BR') {
            if (!child.hasAttribute('data-capri-sentinel')) {
              buf += '\n';
            }
          } else if (child.classList.contains('capri-green') && !insideGreen) {
            const innerText = child.textContent || '';
            if (innerText.length > 0) {
              buf += '/v/ ';
              walk(child, true);
              buf += ' /v/';
            } else {
              recordBoundary(child, 0, 0);
            }
          } else if (tag === 'DIV' || tag === 'P') {
            if (buf.length > 0 && !buf.endsWith('\n')) {
              buf += '\n';
            }
            walk(child, insideGreen);
          } else {
            walk(child, insideGreen);
          }
        }
      }
      recordBoundary(parent, children.length, 0);
    }

    walk(editor, false);

    if (selStart === null) selStart = buf.length;
    if (selEnd === null) selEnd = selStart;
    return { text: buf, selStart, selEnd };
  }

  function getEditorText() {
    return getEditorState().text;
  }

  function updateEditorEmptyClass(textVal) {
    if (!editor) return;
    editor.classList.toggle('is-empty', !textVal || textVal.length === 0);
  }

  function setEditorState(plainText, selStart = null, selEnd = null, restoreSelection = true) {
    if (!editor) return;
    const text = String(plainText || '');
    const frag = document.createDocumentFragment();
    const targetStart = selStart !== null ? Math.max(0, Math.min(text.length, selStart)) : null;
    const targetEnd = selEnd !== null ? Math.max(0, Math.min(text.length, selEnd)) : targetStart;

    let startLoc = null;
    let endLoc = null;

    function checkTargets(node, srcStart, srcEnd, isSpanInner = false, matchStart = 0, matchEnd = 0) {
      if (!restoreSelection) return;
      if (targetStart !== null && startLoc === null) {
        if (!isSpanInner && targetStart >= srcStart && targetStart <= srcEnd) {
          startLoc = { node, offset: targetStart - srcStart };
        } else if (isSpanInner && targetStart >= matchStart && targetStart < matchEnd) {
          const innerOff = Math.max(0, Math.min(srcEnd - srcStart, targetStart - srcStart));
          startLoc = { node, offset: innerOff };
        }
      }
      if (targetEnd !== null && endLoc === null) {
        if (!isSpanInner && targetEnd >= srcStart && targetEnd <= srcEnd) {
          endLoc = { node, offset: targetEnd - srcStart };
        } else if (isSpanInner && targetEnd >= matchStart && targetEnd < matchEnd) {
          const innerOff = Math.max(0, Math.min(srcEnd - srcStart, targetEnd - srcStart));
          endLoc = { node, offset: innerOff };
        }
      }
    }

    let lastIndex = 0;
    EDITOR_SYNTAX_RE.lastIndex = 0;
    let m;
    while ((m = EDITOR_SYNTAX_RE.exec(text)) !== null) {
      if (m.index > lastIndex) {
        const plainChunk = text.slice(lastIndex, m.index);
        const tn = document.createTextNode(plainChunk);
        frag.appendChild(tn);
        checkTargets(tn, lastIndex, m.index, false);
      }

      if (m[1] !== undefined) {
        // /v/ texto /v/ (oculta marcadores /v/ e colore em verde)
        const fullMatch = m[0];
        const inner = m[1];
        const innerOffsetInMatch = fullMatch.indexOf(inner);
        const innerAbsStart = m.index + innerOffsetInMatch;
        const innerAbsEnd = innerAbsStart + inner.length;

        const span = document.createElement('span');
        span.className = 'capri-green';
        const innerTn = document.createTextNode(inner);
        span.appendChild(innerTn);
        frag.appendChild(span);

        checkTargets(innerTn, innerAbsStart, innerAbsEnd, true, m.index, m.index + fullMatch.length);
      } else {
        // //comando ou -> Seção (preserva texto exato, aplicando classe sutil por semântica)
        const span = document.createElement('span');
        if (m[2] !== undefined) {
          span.className = 'capri-slash-hint';
        } else {
          span.className = `capri-sec-header ${getSectionKindFromLine(m[0])}`;
        }
        const innerTn = document.createTextNode(m[0]);
        span.appendChild(innerTn);
        frag.appendChild(span);
        checkTargets(innerTn, m.index, m.index + m[0].length, false);
      }

      lastIndex = m.index + m[0].length;
    }

    if (lastIndex < text.length || text.length === 0) {
      const tail = text.slice(lastIndex);
      if (tail.length > 0) {
        const tn = document.createTextNode(tail);
        frag.appendChild(tn);
        checkTargets(tn, lastIndex, text.length, false);
      }
    } else if (lastIndex === text.length && text.length > 0) {
      // Nó de texto vazio após span verde para permitir digitação normal branca após /v/ ... /v/
      const afterTn = document.createTextNode('');
      frag.appendChild(afterTn);
      checkTargets(afterTn, text.length, text.length, false);
    }

    if (text.endsWith('\n')) {
      const caretNode = document.createTextNode('');
      frag.appendChild(caretNode);
      if (restoreSelection && targetStart === text.length && startLoc === null) {
        startLoc = { node: caretNode, offset: 0 };
      }
      if (restoreSelection && targetEnd === text.length && endLoc === null) {
        endLoc = { node: caretNode, offset: 0 };
      }
      const sentinelBr = document.createElement('br');
      sentinelBr.setAttribute('data-capri-sentinel', '1');
      frag.appendChild(sentinelBr);
    }

    const prevScrollTop = editorWrapper ? editorWrapper.scrollTop : 0;
    editor.replaceChildren(frag);
    updateEditorEmptyClass(text);

    if (restoreSelection && targetStart !== null && document.activeElement === editor) {
      const sel = window.getSelection();
      if (sel) {
        try {
          const range = document.createRange();
          if (startLoc) {
            range.setStart(startLoc.node, startLoc.offset);
          } else {
            range.selectNodeContents(editor);
            range.collapse(false);
          }
          if (endLoc) {
            range.setEnd(endLoc.node, endLoc.offset);
          } else {
            range.collapse(true);
          }
          sel.removeAllRanges();
          sel.addRange(range);
        } catch (err) {}
      }
    }
    if (editorWrapper) {
      editorWrapper.scrollTop = prevScrollTop;
    }
    updateEditorQuickBar();
  }

  function parseNumberFromLine(line) {
    const trimmed = stripGreenMarkers(line).trim();
    if (trimmed.startsWith('->') || trimmed.startsWith('//')) return null;

    // Busca número no fim da linha: com ou sem :, R$, negativos (-15,00)
    const match =
      trimmed.match(/[:\s]\s*(-?\s*(?:R\$\s*)?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:[.,]\d{1,2})?)\s*$/i) ||
      trimmed.match(/^(-?\s*(?:R\$\s*)?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:[.,]\d{1,2})?)\s*$/i);

    if (!match) return null;

    let s = match[1].replace(/R\$/gi, '').replace(/\s+/g, '');
    if (s.includes('.') && s.includes(',')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (s.includes(',')) {
      s = s.replace(',', '.');
    }

    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  // --- Motor de Cálculo e Atualização em Tempo Real ---

  function processDocument(rawText, selStart, selEnd) {
    const lines = rawText.split('\n');
    const sections = [];
    let currentSec = null;

    // 1º Passo: Mapear seções e somar itens
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const headerMatch = line.match(/^->\s*([^(]+?)(?:\s*\(.*)?$/);

      if (headerMatch) {
        const cleanSecName = capitalizeWords(stripGreenMarkers(headerMatch[1]).trim());
        currentSec = {
          lineIndex: i,
          rawName: headerMatch[1].trim(),
          cleanName: cleanSecName,
          total: 0,
          items: []
        };
        sections.push(currentSec);
      } else if (currentSec) {
        const val = parseNumberFromLine(line);
        if (val !== null) {
          currentSec.total += val;
          const isPaid = /\/v\//i.test(line);
          const bodyClean = stripGreenMarkers(line.replace(/^\s*•\s*/, ''));
          const cleanDesc = bodyClean.replace(/[:\s][^:]*$/, '').trim();
          currentSec.items.push({
            desc: cleanDesc || 'Item',
            isPaid,
            val: val,
            line: line
          });
        }
      }
    }

    // 2º Passo: Reconstruir linhas garantindo cabeçalhos atualizados e preservando cursor
    let newLines = [...lines];
    let cursorDeltaStart = 0;
    let cursorDeltaEnd = 0;
    let charPos = 0;

    for (let i = 0; i < lines.length; i++) {
      const oldLine = lines[i];
      const lineStart = charPos;
      const lineEnd = lineStart + oldLine.length;

      const sec = sections.find((s) => s.lineIndex === i);
      if (sec) {
        const formattedTotal = formatBRL(sec.total);
        const newLine = `-> ${sec.cleanName} (R$: ${formattedTotal})`;
        newLines[i] = newLine;
        const diff = newLine.length - oldLine.length;

        // Ajusta cursor se a seleção estiver após esta linha alterada
        if (selStart >= lineEnd) {
          cursorDeltaStart += diff;
        }
        if (selEnd >= lineEnd) {
          cursorDeltaEnd += diff;
        }
      }

      charPos += oldLine.length + 1; // +1 pela quebra de linha \n
    }

    const processedText = newLines.join('\n');
    const newSelStart = Math.min(processedText.length, Math.max(0, selStart + cursorDeltaStart));
    const newSelEnd = Math.min(processedText.length, Math.max(0, selEnd + cursorDeltaEnd));

    // Cálculos globais
    let totalRecebido = 0;
    let hasRecebido = false;
    let totalInvestido = 0;
    let hasInvestido = false;
    let totalDespesas = 0;
    let totalGeral = 0;

    for (const s of sections) {
      totalGeral += s.total;
      const kind = getSectionKindByName(s.cleanName);
      if (kind === 'income') {
        hasRecebido = true;
        totalRecebido += s.total;
      } else if (kind === 'invested') {
        hasInvestido = true;
        totalInvestido += s.total;
      } else {
        totalDespesas += s.total;
      }
    }

    const saldoLiquido = totalRecebido - totalDespesas - totalInvestido;

    return {
      text: processedText,
      selStart: newSelStart,
      selEnd: newSelEnd,
      sections,
      summary: {
        totalGeral,
        hasRecebido,
        totalRecebido,
        hasInvestido,
        totalInvestido,
        totalDespesas,
        saldoLiquido
      }
    };
  }

  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // --- Atualização da Interface e Sumário ---

  function updateUI(parsedData) {
    // Atualiza os botões de Saldo (PC no cabeçalho e Mobile no dock inferior)
    if (parsedData && parsedData.summary) {
      const sum = parsedData.summary;
      const displayVal = sum.hasRecebido ? sum.saldoLiquido : sum.totalGeral;
      const formattedVal = `R$ ${formatBRL(displayVal)}`;
      [editorSummaryPillValue, mobileDockSaldoValue].forEach((el) => {
        if (!el) return;
        el.textContent = formattedVal;
        el.classList.toggle('positive', displayVal > 0);
        el.classList.toggle('negative', displayVal < 0);
        el.classList.toggle('neutral', displayVal === 0);
      });
    }

    // Atualiza Dashboard em Cards e Gráfico Mensal
    updateCardsView(parsedData);
    if (currentDashboardTab === 'chart') {
      renderMonthlyChart();
    }
  }

  function formatBRLPartsHTML(val, forcePlus = false) {
    const num = isNaN(val) ? 0 : Number(val);
    const sign = num < 0 ? '-' : (forcePlus && num > 0 ? '+' : '');
    const formatted = formatBRL(Math.abs(num));
    const commaIdx = formatted.lastIndexOf(',');
    const intPart = commaIdx >= 0 ? formatted.slice(0, commaIdx) : formatted;
    const decPart = commaIdx >= 0 ? formatted.slice(commaIdx) : ',00';
    return `${sign}<span class="val-prefix">R$ </span><span class="val-int">${intPart}</span><span class="val-dec">${decPart}</span>`;
  }

  function updateCardsView(parsedData) {
    const sum = parsedData.summary;
    const activeNote = getActiveNote();

    if (sum.hasRecebido && sum.totalRecebido > 0) {
      const pctSpent = (sum.totalDespesas / sum.totalRecebido) * 100;
      const pctInvest = (sum.totalInvestido / sum.totalRecebido) * 100;
      const pctFree = 100 - pctSpent - pctInvest;
      const spentBarW = Math.min(100, Math.max(0, pctSpent));
      const investBarW = Math.min(100 - spentBarW, Math.max(0, pctInvest));

      if (heroRatioWrap && heroRatioFill && heroRatioSpentText && heroRatioFreeText) {
        heroRatioWrap.classList.remove('hidden');
        heroRatioFill.style.width = `${spentBarW.toFixed(1)}%`;
        if (heroRatioInvestFill) {
          heroRatioInvestFill.style.width = `${investBarW.toFixed(1)}%`;
        }
        heroRatioSpentText.textContent = `${pctSpent.toFixed(1).replace('.', ',')}% gasto`;
        if (heroRatioInvestText) {
          heroRatioInvestText.classList.toggle('hidden', sum.totalInvestido <= 0);
          heroRatioInvestText.textContent = `${pctInvest.toFixed(1).replace('.', ',')}% investido`;
        }
        heroRatioFreeText.textContent = pctFree >= 0
          ? `${pctFree.toFixed(1).replace('.', ',')}% livre`
          : `Excedido em ${Math.abs(pctFree).toFixed(1).replace('.', ',')}%`;
        heroRatioFreeText.classList.toggle('exceeded', pctFree < 0);
      }
    } else {
      if (heroRatioWrap) heroRatioWrap.classList.add('hidden');
    }

    if (sum.hasRecebido) {
      heroBalanceValue.innerHTML = formatBRLPartsHTML(sum.saldoLiquido);
      heroBalanceValue.className = `hero-value ${sum.saldoLiquido >= 0 ? 'positive' : 'negative'}`;
      heroIncome.innerHTML = formatBRLPartsHTML(sum.totalRecebido, true);
      heroExpense.innerHTML = sum.totalDespesas > 0
        ? formatBRLPartsHTML(-Math.abs(sum.totalDespesas))
        : formatBRLPartsHTML(0);
    } else {
      heroBalanceValue.innerHTML = formatBRLPartsHTML(sum.totalGeral);
      heroBalanceValue.className = 'hero-value';
      heroIncome.innerHTML = formatBRLPartsHTML(0);
      heroExpense.innerHTML = sum.totalDespesas > 0
        ? formatBRLPartsHTML(-Math.abs(sum.totalDespesas))
        : formatBRLPartsHTML(0);
    }
    if (heroInvested) {
      heroInvested.innerHTML = formatBRLPartsHTML(sum.totalInvestido || 0);
    }

    // Renderiza cada seção como um Card acordeão
    if (!parsedData.sections.length) {
      cardsList.innerHTML = `
        <div class="category-card" style="text-align: center; color: var(--text-dim); padding: 24px;">
          Nenhuma seção criada ainda.
        </div>
      `;
      return;
    }

    const totalDespesas = sum.totalDespesas > 0 ? sum.totalDespesas : 1;
    const totalInvestido = sum.totalInvestido > 0 ? sum.totalInvestido : 1;
    const noteKeyPrefix = activeNote ? activeNote.id : 'note';

    const cardsHTML = parsedData.sections.map((sec, idx) => {
      const norm = normalizeSectionKey(sec.cleanName);
      const kindClass = getSectionKindByName(sec.cleanName);
      const isIncome = kindClass === 'income';
      const isInvested = kindClass === 'invested';
      const pct = isIncome
        ? 100
        : isInvested
          ? Math.min(100, Math.round((sec.total / totalInvestido) * 100))
          : Math.min(100, Math.round((sec.total / totalDespesas) * 100));
      const secKey = `${noteKeyPrefix}::${idx}::${norm}`;
      const isCollapsed = collapsedCardSections.has(secKey);

      const itemsRows = sec.items.map((it) => `
        <div class="category-item-row">
          <div class="category-item-desc-wrap">
            <span class="category-item-desc">${escapeHTML(it.desc)}</span>
            ${it.isPaid ? '<span class="item-paid-check" title="Item marcado com /v/">✓</span>' : ''}
          </div>
          <span class="category-item-val">${formatBRLPartsHTML(it.val)}</span>
        </div>
      `).join('');

      const cardTotalHTML = isIncome
        ? formatBRLPartsHTML(sec.total, true)
        : isInvested
          ? formatBRLPartsHTML(sec.total)
          : (sec.total > 0 ? formatBRLPartsHTML(-Math.abs(sec.total)) : formatBRLPartsHTML(sec.total));

      const paidTotal = sec.items.reduce((acc, it) => acc + (it.isPaid ? it.val : 0), 0);
      const paidCount = sec.items.filter((it) => it.isPaid).length;
      const remainingTotal = Math.max(0, sec.total - paidTotal);
      const showPaidSummary = !isIncome && paidCount > 0 && sec.total > 0;
      const paidLabel = isInvested ? 'Aplicado' : 'Pago';
      const completeLabel = isInvested ? 'Meta concluída ✓' : 'Tudo pago ✓';
      const paidMetaHTML = showPaidSummary
        ? `
          <div class="category-paid-meta">
            <span class="category-paid-done">${paidLabel}: R$ ${formatBRL(paidTotal)}</span>
            <span class="category-paid-left${remainingTotal === 0 ? ' is-complete' : ''}">${
              remainingTotal === 0 ? completeLabel : `Falta: R$ ${formatBRL(remainingTotal)}`
            }</span>
          </div>
        `
        : '';

      return `
        <div class="category-card${isCollapsed ? ' collapsed' : ''}" data-sec-key="${escapeHTML(secKey)}">
          <button type="button" class="category-card-header" data-sec-key="${escapeHTML(secKey)}" aria-expanded="${!isCollapsed}">
            <span class="category-title ${kindClass}">${escapeHTML(sec.cleanName)}</span>
            <span class="category-header-right">
              <span class="category-total ${kindClass}">${cardTotalHTML}</span>
              <svg class="category-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </span>
          </button>
          <div class="category-progress-bar">
            <div class="category-progress-fill ${kindClass}" style="width: ${pct}%;"></div>
          </div>
          ${paidMetaHTML}
          <div class="category-items-list">
            ${itemsRows || '<div style="font-size: 12px; color: var(--text-dim); padding: 4px 0;">Sem lançamentos</div>'}
          </div>
        </div>
      `;
    }).join('');

    cardsList.innerHTML = cardsHTML;
  }

  // --- Gráfico de Evolução Mensal (Estilo Nubank) ---

  const MONTH_LOOKUP = {
    jan: 1, janeiro: 1,
    fev: 2, fevereiro: 2,
    mar: 3, marco: 3,
    abr: 4, abril: 4,
    mai: 5, maio: 5,
    jun: 6, junho: 6,
    jul: 7, julho: 7,
    ago: 8, agosto: 8,
    set: 9, setembro: 9,
    out: 10, outubro: 10,
    nov: 11, novembro: 11,
    dez: 12, dezembro: 12
  };
  const MONTH_SHORT_PT = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  function parseNoteMonthInfo(title) {
    const clean = String(title || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!clean) return null;

    // Formato numérico: MM/YYYY ou YYYY-MM
    let m = clean.match(/\b(0?[1-9]|1[0-2])\s*[\/-]\s*(20\d{2}|\d{2})\b/);
    if (m) {
      const month = Number(m[1]);
      const yr = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
      return {
        month,
        year: yr,
        sortKey: yr * 12 + month,
        shortLabel: `${MONTH_SHORT_PT[month]}/${String(yr).slice(-2)}`
      };
    }

    m = clean.match(/\b(20\d{2})\s*[\/-]\s*(0?[1-9]|1[0-2])\b/);
    if (m) {
      const yr = Number(m[1]);
      const month = Number(m[2]);
      return {
        month,
        year: yr,
        sortKey: yr * 12 + month,
        shortLabel: `${MONTH_SHORT_PT[month]}/${String(yr).slice(-2)}`
      };
    }

    // Formato textual: Nov. 2026, Dezembro de 2026, Jan/27
    const tokens = clean.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    let month = 0;
    for (const tk of tokens) {
      if (MONTH_LOOKUP[tk]) {
        month = MONTH_LOOKUP[tk];
        break;
      }
    }
    if (!month) return null;

    let yr = new Date().getFullYear();
    const yrMatch = clean.match(/\b(20\d{2})\b/);
    if (yrMatch) {
      yr = Number(yrMatch[1]);
    } else {
      const shortYr = clean.match(/(?:^|\s|\/)(\d{2})(?:\s|$)/);
      if (shortYr) yr = 2000 + Number(shortYr[1]);
    }

    return {
      month,
      year: yr,
      sortKey: yr * 12 + month,
      shortLabel: `${MONTH_SHORT_PT[month]}/${String(yr).slice(-2)}`
    };
  }

  function buildMonthlyChartSeries() {
    const activeRaw = currentView === 'editor' && editor ? getEditorText() : null;
    const entries = notes.map((note) => {
      const content = note.id === currentNoteId && activeRaw !== null ? activeRaw : (note.content || '');
      const parsed = processDocument(content, 0, 0);
      const sum = parsed.summary;
      const hasData = sum.hasRecebido || sum.hasInvestido || sum.totalGeral > 0 || parsed.sections.length > 0;
      const income = sum.hasRecebido ? sum.totalRecebido : 0;
      const invested = sum.totalInvestido || 0;
      const expense = sum.totalDespesas;
      const balance = sum.hasRecebido ? sum.saldoLiquido : (sum.totalGeral > 0 ? -sum.totalGeral : 0);
      const monthInfo = parseNoteMonthInfo(note.title);
      return {
        noteId: note.id,
        title: note.title,
        updatedAt: note.updatedAt || 0,
        monthInfo,
        hasData,
        income,
        invested,
        expense,
        balance
      };
    });

    const dated = entries
      .filter((e) => e.monthInfo !== null)
      .sort((a, b) => (a.monthInfo.sortKey - b.monthInfo.sortKey) || (a.updatedAt - b.updatedAt));

    const series = dated.length > 0
      ? dated
      : entries
          .filter((e) => e.hasData || e.noteId === currentNoteId)
          .sort((a, b) => a.updatedAt - b.updatedAt);

    return series.map((item, idx) => {
      const prev = idx > 0 ? series[idx - 1] : null;
      const delta = prev ? item.balance - prev.balance : null;
      const fallbackLabel = item.title.length > 7 ? `${item.title.slice(0, 6)}.` : item.title;
      return {
        ...item,
        shortLabel: item.monthInfo ? item.monthInfo.shortLabel : fallbackLabel,
        delta
      };
    });
  }

  function buildSmoothChartPath(coords) {
    if (!coords.length) return '';
    if (coords.length === 1) return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
    let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
    for (let i = 1; i < coords.length; i++) {
      const p0 = coords[i - 1];
      const p1 = coords[i];
      const midX = ((p0.x + p1.x) / 2).toFixed(2);
      d += ` C ${midX} ${p0.y.toFixed(2)}, ${midX} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    }
    return d;
  }

  function renderMonthlyChart() {
    if (!monthlyChartSvg || !chartMonthsList) return;
    const series = buildMonthlyChartSeries();

    if (!series.length) {
      chartSelectedNoteId = null;
      if (chartSelectedMonthTitle) chartSelectedMonthTitle.textContent = 'Sem meses';
      if (chartSelectedBalanceValue) {
        chartSelectedBalanceValue.innerHTML = formatBRLPartsHTML(0);
        chartSelectedBalanceValue.className = 'hero-value';
      }
      if (chartSelectedIncome) chartSelectedIncome.innerHTML = formatBRLPartsHTML(0);
      if (chartSelectedExpense) chartSelectedExpense.innerHTML = formatBRLPartsHTML(0);
      if (chartSelectedInvested) chartSelectedInvested.innerHTML = formatBRLPartsHTML(0);
      if (btnChartOpenNote) btnChartOpenNote.classList.add('hidden');
      if (chartTrendPill) {
        chartTrendPill.textContent = '0 meses';
        chartTrendPill.className = 'chart-trend-pill';
      }
      if (chartMonthsCount) chartMonthsCount.textContent = '0';
      monthlyChartSvg.innerHTML = '';
      chartMonthsList.innerHTML = '';
      return;
    }

    if (!chartSelectedNoteId || !series.some((s) => s.noteId === chartSelectedNoteId)) {
      const currentInSeries = series.find((s) => s.noteId === currentNoteId);
      chartSelectedNoteId = currentInSeries ? currentInSeries.noteId : series[series.length - 1].noteId;
    }

    const selectedIdx = Math.max(0, series.findIndex((s) => s.noteId === chartSelectedNoteId));
    const selected = series[selectedIdx];

    if (chartSelectedMonthTitle) chartSelectedMonthTitle.textContent = selected.title;
    if (chartSelectedBalanceValue) {
      chartSelectedBalanceValue.innerHTML = formatBRLPartsHTML(selected.balance);
      chartSelectedBalanceValue.className = `hero-value ${selected.balance < 0 ? 'negative' : 'positive'}`;
    }
    if (chartSelectedIncome) chartSelectedIncome.innerHTML = formatBRLPartsHTML(selected.income, true);
    if (chartSelectedExpense) {
      chartSelectedExpense.innerHTML = selected.expense > 0
        ? formatBRLPartsHTML(-Math.abs(selected.expense))
        : formatBRLPartsHTML(0);
    }
    if (chartSelectedInvested) {
      chartSelectedInvested.innerHTML = formatBRLPartsHTML(selected.invested || 0);
    }
    if (btnChartOpenNote) {
      btnChartOpenNote.classList.toggle('hidden', selected.noteId === currentNoteId);
    }

    const metricVal = (item) => {
      if (currentChartMetric === 'income') return item.income;
      if (currentChartMetric === 'expense') return item.expense;
      if (currentChartMetric === 'invested') return item.invested || 0;
      return item.balance;
    };

    const metricDelta = (idx) => {
      if (idx <= 0) return null;
      return metricVal(series[idx]) - metricVal(series[idx - 1]);
    };

    const selectedDelta = metricDelta(selectedIdx);

    if (chartTrendPill) {
      if (selectedDelta !== null) {
        const deltaPrefix = selectedDelta > 0 ? '+' : (selectedDelta < 0 ? '-' : '');
        const deltaClass = currentChartMetric === 'expense'
          ? (selectedDelta < 0 ? 'positive' : (selectedDelta > 0 ? 'negative' : ''))
          : currentChartMetric === 'invested'
            ? 'invested'
            : (selectedDelta > 0 ? 'positive' : (selectedDelta < 0 ? 'negative' : ''));
        chartTrendPill.textContent = `${deltaPrefix}R$ ${formatBRL(Math.abs(selectedDelta))} vs ant.`;
        chartTrendPill.className = `chart-trend-pill ${deltaClass}`;
      } else {
        chartTrendPill.textContent = `${series.length} ${series.length === 1 ? 'mês' : 'meses'}`;
        chartTrendPill.className = 'chart-trend-pill';
      }
    }

    // Geometria do gráfico estilo Nubank
    const W = 360;
    const H = 188;
    const padL = 22;
    const padR = 22;
    const padT = 22;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = series.map(metricVal);
    let minV = Math.min(0, ...vals);
    let maxV = Math.max(0, ...vals);
    if (minV === maxV) {
      minV = currentChartMetric === 'balance' ? -100 : 0;
      maxV = 100;
    } else {
      const span = maxV - minV;
      if (maxV > 0) maxV += span * 0.12;
      if (minV < 0) minV -= span * 0.12;
    }

    const toY = (v) => padT + ((maxV - v) / (maxV - minV)) * plotH;
    const yZero = toY(0);
    const zeroPct = Math.max(0, Math.min(100, ((yZero - padT) / plotH) * 100)).toFixed(2);

    const coords = series.map((s, i) => {
      const x = series.length === 1
        ? padL + plotW / 2
        : padL + (i / (series.length - 1)) * plotW;
      const val = metricVal(s);
      return {
        ...s,
        metricValue: val,
        x,
        y: toY(val)
      };
    });

    const linePath = buildSmoothChartPath(coords);
    const first = coords[0];
    const last = coords[coords.length - 1];
    const areaPath = coords.length > 1
      ? `${linePath} L ${last.x.toFixed(2)} ${yZero.toFixed(2)} L ${first.x.toFixed(2)} ${yZero.toFixed(2)} Z`
      : '';

    const hitW = coords.length > 1 ? plotW / coords.length : plotW;
    const selectedPt = coords[selectedIdx];
    const showZeroLabel = minV < 0 || maxV > 0;
    const labelStep = coords.length > 6 ? Math.ceil(coords.length / 5) : 1;

    const getPointColor = (val) => {
      if (currentChartMetric === 'income') return 'var(--accent-emerald)';
      if (currentChartMetric === 'expense') return 'var(--accent-rose)';
      if (currentChartMetric === 'invested') return 'var(--accent-invest)';
      return val < 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)';
    };

    const pointsMarkup = coords.map((pt, idx) => {
      const isSel = idx === selectedIdx;
      const ptColor = getPointColor(pt.metricValue);
      const showLbl = isSel || idx === 0 || idx === coords.length - 1 || idx % labelStep === 0;
      const hitX = Math.max(0, pt.x - hitW / 2).toFixed(2);
      return `
        ${isSel ? `<circle cx="${pt.x.toFixed(2)}" cy="${pt.y.toFixed(2)}" r="10" fill="${ptColor}" fill-opacity="0.18"/>` : ''}
        <circle cx="${pt.x.toFixed(2)}" cy="${pt.y.toFixed(2)}" r="${isSel ? 5.5 : 4}" fill="${ptColor}" stroke="var(--bg-surface)" stroke-width="2"/>
        ${showLbl ? `<text x="${pt.x.toFixed(2)}" y="${H - 8}" text-anchor="middle" class="chart-axis-label${isSel ? ' is-selected' : ''}">${escapeHTML(pt.shortLabel)}</text>` : ''}
        <rect x="${hitX}" y="0" width="${hitW.toFixed(2)}" height="${H}" class="chart-point-hit" data-chart-note-id="${escapeHTML(pt.noteId)}"/>
      `;
    }).join('');

    const solidStrokeColor = currentChartMetric === 'expense'
      ? 'var(--accent-rose)'
      : currentChartMetric === 'invested'
        ? 'var(--accent-invest)'
        : 'var(--accent-emerald)';
    const strokeDef = currentChartMetric === 'balance'
      ? `
        <linearGradient id="capriChartStrokeGrad" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--accent-emerald)"/>
          <stop offset="${zeroPct}%" stop-color="var(--accent-emerald)"/>
          <stop offset="${zeroPct}%" stop-color="var(--accent-rose)"/>
          <stop offset="100%" stop-color="var(--accent-rose)"/>
        </linearGradient>
        <linearGradient id="capriChartFillGrad" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--accent-emerald)" stop-opacity="0.24"/>
          <stop offset="${zeroPct}%" stop-color="var(--accent-emerald)" stop-opacity="0.02"/>
          <stop offset="${zeroPct}%" stop-color="var(--accent-rose)" stop-opacity="0.02"/>
          <stop offset="100%" stop-color="var(--accent-rose)" stop-opacity="0.24"/>
        </linearGradient>
      `
      : `
        <linearGradient id="capriChartStrokeGrad" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${solidStrokeColor}"/>
          <stop offset="100%" stop-color="${solidStrokeColor}"/>
        </linearGradient>
        <linearGradient id="capriChartFillGrad" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${solidStrokeColor}" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="${solidStrokeColor}" stop-opacity="0.02"/>
        </linearGradient>
      `;

    monthlyChartSvg.innerHTML = `
      <defs>${strokeDef}</defs>
      <line x1="${padL}" y1="${yZero.toFixed(2)}" x2="${W - padR}" y2="${yZero.toFixed(2)}" class="chart-zero-line"/>
      ${showZeroLabel ? `<text x="${padL}" y="${(yZero - 5).toFixed(2)}" class="chart-zero-label">R$ 0</text>` : ''}
      <line x1="${selectedPt.x.toFixed(2)}" y1="${padT}" x2="${selectedPt.x.toFixed(2)}" y2="${H - padB}" class="chart-cursor-line"/>
      ${areaPath ? `<path d="${areaPath}" fill="url(#capriChartFillGrad)"/>` : ''}
      ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="url(#capriChartStrokeGrad)" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${pointsMarkup}
    `;

    if (chartMonthsCount) {
      chartMonthsCount.textContent = `${series.length} ${series.length === 1 ? 'mês' : 'meses'}`;
    }

    const listDesc = series.map((item, idx) => ({ item, idx, mVal: metricVal(item), mDelta: metricDelta(idx) })).reverse();
    chartMonthsList.innerHTML = listDesc.map(({ item, mVal, mDelta }) => {
      const isSel = item.noteId === selected.noteId;
      const tone = currentChartMetric === 'income'
        ? (mVal > 0 ? 'positive' : 'neutral')
        : currentChartMetric === 'expense'
          ? (mVal > 0 ? 'negative' : 'neutral')
          : currentChartMetric === 'invested'
            ? (mVal > 0 ? 'invested' : 'neutral')
            : (mVal > 0 ? 'positive' : (mVal < 0 ? 'negative' : 'neutral'));
      let deltaBadge = '';
      if (mDelta !== null && mDelta !== 0) {
        const dTone = currentChartMetric === 'expense'
          ? (mDelta < 0 ? 'positive' : 'negative')
          : (mDelta > 0 ? 'positive' : 'negative');
        const dSign = mDelta > 0 ? '+' : '-';
        deltaBadge = `<span class="chart-month-delta ${dTone}">${dSign}R$ ${formatBRL(Math.abs(mDelta))}</span>`;
      }
      const displayAmount = currentChartMetric === 'expense' && mVal > 0 ? -Math.abs(mVal) : mVal;
      return `
        <button type="button" class="chart-month-row${isSel ? ' is-selected' : ''}" data-chart-note-id="${escapeHTML(item.noteId)}">
          <span class="chart-month-left">
            <span class="chart-month-dot ${tone}" aria-hidden="true"></span>
            <span class="chart-month-name">${escapeHTML(item.title)}</span>
          </span>
          <span class="chart-month-right">
            ${deltaBadge}
            <span class="chart-month-val ${tone}">${formatBRLPartsHTML(displayAmount, currentChartMetric === 'income')}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  function switchDashboardTab(tabName) {
    const target = tabName === 'chart' ? 'chart' : 'balance';
    currentDashboardTab = target;
    dashboardTabButtons.forEach((btn) => {
      const active = btn.dataset.dashboardTab === target;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (dashboardTabBalance) dashboardTabBalance.classList.toggle('hidden', target !== 'balance');
    if (dashboardTabChart) dashboardTabChart.classList.toggle('hidden', target !== 'chart');
    if (target === 'chart') {
      renderMonthlyChart();
    }
  }

  // --- Histórico de Desfazer / Refazer por Nota ---
  const MAX_HISTORY_STEPS = 120;
  const noteHistoryMap = new Map();

  function getNoteHistory(noteId, fallbackText = '') {
    if (!noteId) return null;
    if (!noteHistoryMap.has(noteId)) {
      noteHistoryMap.set(noteId, {
        entries: [{ text: fallbackText, selStart: 0, selEnd: 0, ts: Date.now() }],
        index: 0,
        lastMode: null
      });
    }
    return noteHistoryMap.get(noteId);
  }

  function resetNoteHistory(noteId, text) {
    if (!noteId) return;
    noteHistoryMap.set(noteId, {
      entries: [{ text: text || '', selStart: 0, selEnd: 0, ts: Date.now() }],
      index: 0,
      lastMode: null
    });
    if (noteId === currentNoteId) {
      updateHistoryButtons();
    }
  }

  function updateHistoryButtons() {
    const isCards = currentView === 'cards';
    const hist = getNoteHistory(currentNoteId, editor ? getEditorText() : '');
    const canUndo = Boolean(hist && hist.index > 0);
    const canRedo = Boolean(hist && hist.index < hist.entries.length - 1);

    if (btnUndo) {
      btnUndo.disabled = !canUndo;
      btnUndo.classList.toggle('hidden', isCards);
    }
    if (btnRedo) {
      btnRedo.disabled = !canRedo;
      btnRedo.classList.toggle('hidden', isCards);
    }
    if (btnUndoMobile) {
      btnUndoMobile.disabled = !canUndo;
      btnUndoMobile.classList.toggle('hidden', isCards);
    }
    if (btnRedoMobile) {
      btnRedoMobile.disabled = !canRedo;
      btnRedoMobile.classList.toggle('hidden', isCards);
    }
  }

  function recordHistorySnapshot(text, selStart, selEnd, forceNew = false) {
    const hist = getNoteHistory(currentNoteId, text);
    if (!hist) return;

    const current = hist.entries[hist.index];
    if (current && current.text === text) {
      current.selStart = selStart;
      current.selEnd = selEnd;
      return;
    }

    const now = Date.now();
    const diffLen = current ? text.length - current.text.length : 0;
    const mode = diffLen < 0 ? 'delete' : 'insert';
    const isSmallContinuousBurst =
      !forceNew &&
      hist.index > 0 &&
      current &&
      now - current.ts < 600 &&
      hist.lastMode === mode &&
      Math.abs(diffLen) <= 2 &&
      !text.endsWith('\n') &&
      !(mode === 'insert' && diffLen > 0 && /\s/.test(text.charAt(Math.max(0, selStart - 1))));

    if (hist.index < hist.entries.length - 1) {
      hist.entries = hist.entries.slice(0, hist.index + 1);
    }

    if (isSmallContinuousBurst) {
      current.text = text;
      current.selStart = selStart;
      current.selEnd = selEnd;
      current.ts = now;
    } else {
      hist.entries.push({ text, selStart, selEnd, ts: now });
      if (hist.entries.length > MAX_HISTORY_STEPS) {
        hist.entries.shift();
      }
      hist.index = hist.entries.length - 1;
    }

    hist.lastMode = mode;
    updateHistoryButtons();
  }

  function applyHistoryEntry(entry) {
    if (!entry) return;
    const parsed = processDocument(entry.text, entry.selStart, entry.selEnd);

    isUpdatingFromParser = true;
    const clampedStart = Math.min(entry.selStart ?? parsed.text.length, parsed.text.length);
    const clampedEnd = Math.min(entry.selEnd ?? clampedStart, parsed.text.length);
    if (editor) editor.focus({ preventScroll: true });
    setEditorState(parsed.text, clampedStart, clampedEnd, true);
    isUpdatingFromParser = false;

    updateUI(parsed);
    const active = getActiveNote();
    if (active) {
      active.content = parsed.text;
      active.updatedAt = Date.now();
      active.syncedToDisk = false;
      saveNotesToStorage(active);
      renderDrawerNotesList();
    }
    updateHistoryButtons();
  }

  function undoEditorAction() {
    if (currentView !== 'editor' && !isDesktopWorkspace()) return;
    const hist = getNoteHistory(currentNoteId, getEditorText());
    if (!hist || hist.index <= 0) return;
    hist.index -= 1;
    hist.lastMode = null;
    applyHistoryEntry(hist.entries[hist.index]);
  }

  function redoEditorAction() {
    if (currentView !== 'editor' && !isDesktopWorkspace()) return;
    const hist = getNoteHistory(currentNoteId, getEditorText());
    if (!hist || hist.index >= hist.entries.length - 1) return;
    hist.index += 1;
    hist.lastMode = null;
    applyHistoryEntry(hist.entries[hist.index]);
  }

  // --- Manipulação do Editor (Teclado, Verde e Comandos) ---

  function getGreenSpansIntersectingSelection() {
    if (!editor || (currentView !== 'editor' && !isDesktopWorkspace()) || document.activeElement !== editor) return [];
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return [];
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return [];

    const matched = [];
    editor.querySelectorAll('.capri-green').forEach((span) => {
      if (!(span.textContent || '').trim()) return;
      try {
        if (range.collapsed) {
          if (span.contains(range.startContainer)) matched.push(span);
        } else if (range.intersectsNode(span)) {
          matched.push(span);
        }
      } catch (err) {}
    });
    return matched;
  }

  function updateEditorQuickBar() {
    if (!editorQuickBar) return;
    const isEditorFocused = Boolean(
      editor &&
      document.activeElement === editor &&
      (isDesktopWorkspace() || currentView === 'editor')
    );
    editorQuickBar.classList.toggle('hidden', !isEditorFocused);
    if (!isEditorFocused) return;

    const hasGreen = getGreenSpansIntersectingSelection().length > 0;
    if (btnToggleGreen) {
      btnToggleGreen.classList.toggle('is-green-active', hasGreen);
      if (hasGreen) {
        btnToggleGreen.disabled = false;
        if (btnToggleGreenLabel) btnToggleGreenLabel.textContent = 'Tirar marcador';
      } else {
        const { text, selStart, selEnd } = getEditorState();
        const hasSel = selStart !== selEnd && Boolean(text.slice(selStart, selEnd).trim());
        const lineStart = text.lastIndexOf('\n', selStart - 1) + 1;
        let lineEnd = text.indexOf('\n', selStart);
        if (lineEnd === -1) lineEnd = text.length;
        const curLine = text.slice(lineStart, lineEnd).trim();
        const isHeaderLine = curLine.startsWith('->') || curLine.startsWith('//');
        const canHighlight = hasSel || (Boolean(curLine) && curLine !== '•' && !isHeaderLine);
        btnToggleGreen.disabled = !canHighlight;
        if (btnToggleGreenLabel) btnToggleGreenLabel.textContent = 'Marcador';
      }
    }
  }

  function applyGreenAtSelection() {
    if (!editor || (currentView !== 'editor' && !isDesktopWorkspace())) return;
    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
    }
    const { text, selStart, selEnd } = getEditorState();
    let targetStart = selStart;
    let targetEnd = selEnd;

    if (targetStart === targetEnd) {
      const lineStart = text.lastIndexOf('\n', selStart - 1) + 1;
      let lineEnd = text.indexOf('\n', selStart);
      if (lineEnd === -1) lineEnd = text.length;
      const line = text.slice(lineStart, lineEnd);
      const trimmed = line.trim();
      if (!trimmed || trimmed === '•' || trimmed.startsWith('->') || trimmed.startsWith('//')) {
        return;
      }
      const leadingWs = line.length - line.trimStart().length;
      const trailingWs = line.length - line.trimEnd().length;
      targetStart = lineStart + leadingWs;
      targetEnd = lineEnd - trailingWs;
    }

    const chunk = stripGreenMarkers(text.slice(targetStart, targetEnd));
    if (!chunk.trim()) return;

    const wrapped = chunk
      .split('\n')
      .map((part) => (part.trim() ? `/v/ ${part.trim()} /v/` : part))
      .join('\n');

    const nextText = text.slice(0, targetStart) + wrapped + text.slice(targetEnd);
    const nextCursor = targetStart + wrapped.length;
    const parsed = processDocument(nextText, nextCursor, nextCursor);
    isUpdatingFromParser = true;
    setEditorState(parsed.text, parsed.selStart, parsed.selEnd, true);
    isUpdatingFromParser = false;

    recordHistorySnapshot(parsed.text, parsed.selStart, parsed.selEnd, true);
    updateUI(parsed);
    saveCurrentNoteDebounced();
    updateEditorQuickBar();
  }

  function insertQuickSyntax(kind) {
    if (!editor || (currentView !== 'editor' && !isDesktopWorkspace())) return;
    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
    }
    const { text, selStart, selEnd } = getEditorState();
    const lineStart = text.lastIndexOf('\n', selStart - 1) + 1;
    let lineEnd = text.indexOf('\n', selStart);
    if (lineEnd === -1) lineEnd = text.length;
    const curLine = text.slice(lineStart, lineEnd);

    let insertStr = '';
    if (kind === 'section') {
      if (curLine.trim().startsWith('//')) return;
      insertStr = curLine.trim() === '' ? '//' : '\n//';
    } else if (kind === 'bullet') {
      if (curLine.trim() === '') {
        insertStr = '• ';
      } else if (curLine.trim() === '•') {
        return;
      } else {
        insertStr = '\n• ';
      }
    }

    if (!insertStr) return;
    replaceTextRange(selStart, selEnd, insertStr, selStart + insertStr.length);
    handleEditorInput(true);
  }

  function removeGreenAtSelection() {
    if (!editor || (currentView !== 'editor' && !isDesktopWorkspace())) return;
    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
    }
    const { text, selStart, selEnd } = getEditorState();
    const isCollapsed = selStart === selEnd;

    GREEN_SYNTAX_RE.lastIndex = 0;
    let out = '';
    let lastIdx = 0;
    let newStart = selStart;
    let newEnd = selEnd;
    let deltaBeforeStart = 0;
    let deltaBeforeEnd = 0;
    let removedAny = false;
    let m;

    while ((m = GREEN_SYNTAX_RE.exec(text)) !== null) {
      const mStart = m.index;
      const fullMatch = m[0];
      const mEnd = mStart + fullMatch.length;
      const inner = m[1];
      const innerRelStart = fullMatch.indexOf(inner);
      const innerAbsStart = mStart + innerRelStart;
      const innerAbsEnd = innerAbsStart + inner.length;

      const overlaps = isCollapsed
        ? (selStart >= mStart && selStart < mEnd)
        : (mStart < selEnd && mEnd > selStart);

      if (overlaps) {
        out += text.slice(lastIdx, mStart) + inner;
        lastIdx = mEnd;
        removedAny = true;

        const prefixLen = innerAbsStart - mStart;
        const suffixLen = mEnd - innerAbsEnd;
        if (selStart >= mEnd) {
          deltaBeforeStart -= (prefixLen + suffixLen);
        } else if (selStart >= innerAbsEnd) {
          deltaBeforeStart -= prefixLen + (selStart - innerAbsEnd);
        } else if (selStart >= innerAbsStart) {
          deltaBeforeStart -= prefixLen;
        } else if (selStart > mStart) {
          deltaBeforeStart -= (selStart - mStart);
        }

        if (selEnd >= mEnd) {
          deltaBeforeEnd -= (prefixLen + suffixLen);
        } else if (selEnd >= innerAbsEnd) {
          deltaBeforeEnd -= prefixLen + (selEnd - innerAbsEnd);
        } else if (selEnd >= innerAbsStart) {
          deltaBeforeEnd -= prefixLen;
        } else if (selEnd > mStart) {
          deltaBeforeEnd -= (selEnd - mStart);
        }
      }
    }

    if (!removedAny) {
      updateEditorQuickBar();
      return;
    }

    out += text.slice(lastIdx);
    newStart = Math.max(0, Math.min(out.length, selStart + deltaBeforeStart));
    newEnd = Math.max(newStart, Math.min(out.length, selEnd + deltaBeforeEnd));

    const parsed = processDocument(out, newStart, newEnd);
    isUpdatingFromParser = true;
    setEditorState(parsed.text, parsed.selStart, parsed.selEnd, true);
    isUpdatingFromParser = false;

    recordHistorySnapshot(parsed.text, parsed.selStart, parsed.selEnd, true);
    updateUI(parsed);
    saveCurrentNoteDebounced();
    updateEditorQuickBar();
  }

  function sanitizeGreenSpansBeforeParse() {
    if (!editor) return false;
    let mutated = false;

    const greenSpans = Array.from(editor.querySelectorAll('.capri-green'));
    for (const span of greenSpans) {
      const txt = span.textContent || '';
      // Se o usuário digitou /v/ dentro de um trecho já verde, remove o destaque verde
      if (/\/v\//i.test(txt)) {
        const cleanText = txt.replace(/\/v\//gi, '');
        const tn = document.createTextNode(cleanText);
        const sel = window.getSelection();
        const hadCaret = sel && sel.rangeCount > 0 && span.contains(sel.anchorNode);
        span.replaceWith(tn);
        if (hadCaret && sel) {
          try {
            const r = document.createRange();
            r.setStart(tn, cleanText.length);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
          } catch (err) {}
        }
        mutated = true;
        continue;
      }

      // Se o teclado mobile quebrou linha dentro do span verde (<br>/<div>/<p>), move tudo após a quebra para fora do verde
      const breakEl = span.querySelector('br, div, p');
      if (breakEl && span.parentNode) {
        const afterFrag = document.createDocumentFragment();
        let moveRest = false;
        const children = Array.from(span.childNodes);
        for (const ch of children) {
          if (ch === breakEl || (ch.contains && ch.contains(breakEl))) {
            moveRest = true;
          }
          if (moveRest) {
            afterFrag.appendChild(ch);
          }
        }
        if (afterFrag.childNodes.length > 0) {
          span.parentNode.insertBefore(afterFrag, span.nextSibling);
          mutated = true;
        }
      }
    }

    if (mutated) {
      editor.normalize();
    }
    return mutated;
  }

  function handleEditorInput(forceHistoryStep = false) {
    if (isUpdatingFromParser) return;

    const sanitizedGreen = sanitizeGreenSpansBeforeParse();
    const state = getEditorState();
    const raw = state.text;
    const selStart = state.selStart;
    const selEnd = state.selEnd;

    updateEditorEmptyClass(raw);

    const parsed = processDocument(raw, selStart, selEnd);
    const needsDomSync =
      sanitizedGreen ||
      parsed.text !== raw ||
      hasUnconvertedGreenSyntax(editor, raw) ||
      hasStrayBlockTags(editor);

    if (needsDomSync) {
      isUpdatingFromParser = true;
      setEditorState(parsed.text, parsed.selStart, parsed.selEnd, true);
      isUpdatingFromParser = false;
    }

    const forceStep = forceHistoryStep === true || needsDomSync;
    recordHistorySnapshot(parsed.text, parsed.selStart, parsed.selEnd, forceStep);
    updateUI(parsed);
    saveCurrentNoteDebounced();
    updateEditorQuickBar();
  }

  function handleEnterShortcut() {
    const { text, selStart: start, selEnd: end } = getEditorState();

    // Se o cursor está em texto destacado em verde (/v/ ... /v/), nunca herda o verde na nova linha
    if (start === end) {
      GREEN_SYNTAX_RE.lastIndex = 0;
      let gm;
      while ((gm = GREEN_SYNTAX_RE.exec(text)) !== null) {
        const mStart = gm.index;
        const fullMatch = gm[0];
        const mEnd = mStart + fullMatch.length;
        const inner = gm[1];
        const innerStart = mStart + fullMatch.indexOf(inner);
        const innerEnd = innerStart + inner.length;

        if (start >= mStart && start <= mEnd) {
          const lineStartTmp = text.lastIndexOf('\n', start - 1) + 1;
          const lineEndTmp = text.indexOf('\n', start);
          const curLineRaw = text.slice(lineStartTmp, lineEndTmp === -1 ? text.length : lineEndTmp);
          const curPlain = stripGreenMarkers(curLineRaw).trimStart();
          const sep = (curPlain.startsWith('•') || curPlain.startsWith('->')) ? '\n• ' : '\n';

          if (start >= innerEnd) {
            replaceTextRange(mEnd, mEnd, sep, mEnd + sep.length);
            handleEditorInput(true);
            return true;
          }
          if (start > innerStart && start < innerEnd) {
            const tailText = text.slice(start, innerEnd).replace(/^\s+/, '');
            const replacement = ` /v/${sep}${tailText}`;
            replaceTextRange(start, mEnd, replacement, start + 4 + sep.length);
            handleEditorInput(true);
            return true;
          }
          break;
        }
      }
    }

    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = text.indexOf('\n', start);
    if (lineEnd === -1) lineEnd = text.length;
    const currentLine = text.substring(lineStart, lineEnd);

    const slashMatch = currentLine.match(/^\/\/\s*(.+)$/);
    if (slashMatch) {
      const secName = capitalizeWords(slashMatch[1]);
      const headerText = `-> ${secName} (R$: 0,00)`;
      const replacement = headerText + '\n• ';
      replaceTextRange(lineStart, lineEnd, replacement, lineStart + replacement.length);
      handleEditorInput(true);
      return true;
    }

    const trimmedLine = currentLine.trim();
    if (trimmedLine === '•') {
      replaceTextRange(lineStart, lineEnd, '\n', lineStart + 1);
      handleEditorInput(true);
      return true;
    }

    if (currentLine.startsWith('->') || currentLine.startsWith('•')) {
      const insertBullet = '\n• ';
      replaceTextRange(start, end, insertBullet, start + insertBullet.length);
      handleEditorInput(true);
      return true;
    }

    replaceTextRange(start, end, '\n', start + 1);
    handleEditorInput(true);
    return true;
  }

  function handleEditorBeforeInput(e) {
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
      e.preventDefault();
      handleEnterShortcut();
    }
  }

  function handleEditorPaste(e) {
    e.preventDefault();
    const pasted = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    const { selStart, selEnd } = getEditorState();
    replaceTextRange(selStart, selEnd, pasted, selStart + pasted.length);
    handleEditorInput(true);
  }

  function handleEditorKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoEditorAction();
        else undoEditorAction();
        return;
      }
      if (key === 'y' && !e.shiftKey) {
        e.preventDefault();
        redoEditorAction();
        return;
      }
    }

    const { text, selStart: start, selEnd: end } = getEditorState();

    // Encontra a linha atual
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = text.indexOf('\n', start);
    if (lineEnd === -1) lineEnd = text.length;
    const currentLine = text.substring(lineStart, lineEnd);

    // 1. Comando // seguido de nome ao pressionar ESPAÇO
    if (e.key === ' ') {
      const slashMatch = currentLine.match(/^\/\/\s*(.+)$/);
      if (slashMatch) {
        e.preventDefault();
        const secName = capitalizeWords(slashMatch[1]);
        const headerText = `-> ${secName} (R$: 0,00)`;
        replaceTextRange(lineStart, lineEnd, headerText, lineStart + headerText.length);
        handleEditorInput(true);
        return;
      }
    }

    // 2. Comportamento inteligente de ENTER (desktop)
    if (e.key === 'Enter') {
      e.preventDefault();
      handleEnterShortcut();
      return;
    }

    // 3. Comportamento inteligente de BACKSPACE em bullet vazio
    if (e.key === 'Backspace' && start === end) {
      if (currentLine === '• ' && start === lineStart + 2) {
        e.preventDefault();
        replaceTextRange(lineStart, lineEnd, '', lineStart);
        handleEditorInput(true);
        return;
      }
    }
  }

  function replaceTextRange(from, to, newText, newCursorPos) {
    const text = getEditorText();
    const before = text.substring(0, from);
    const after = text.substring(to);
    isUpdatingFromParser = true;
    setEditorState(before + newText + after, newCursorPos, newCursorPos, true);
    isUpdatingFromParser = false;
  }

  // --- Gerenciamento de Múltiplas Notas (Meses) ---

  function loadNotesFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        notes = JSON.parse(raw);
      }
    } catch (e) {
      console.error('Erro ao ler notas do localStorage:', e);
    }

    if (!Array.isArray(notes) || notes.length === 0) {
      notes = [DEFAULT_INITIAL_NOTE];
      saveNotesToStorage();
      saveNoteOrder();
    } else {
      applySavedNoteOrder();
      saveNotesToStorageLocalOnly();
    }

    const savedActiveId = localStorage.getItem(ACTIVE_NOTE_KEY);
    const found = notes.find((n) => n.id === savedActiveId);
    currentNoteId = found ? found.id : notes[0].id;
  }

  function saveNoteOrder() {
    try {
      const orderIds = notes.map((n) => n.id);
      localStorage.setItem(NOTE_ORDER_KEY, JSON.stringify(orderIds));
    } catch (e) {}
  }

  function applySavedNoteOrder({ fallbackSortByUpdatedAt = false } = {}) {
    let savedOrder = null;
    try {
      const raw = localStorage.getItem(NOTE_ORDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          savedOrder = parsed;
        }
      }
    } catch (e) {}

    if (savedOrder) {
      const rank = new Map(savedOrder.map((id, idx) => [id, idx]));
      const known = [];
      const unknown = [];
      notes.forEach((n) => {
        if (rank.has(n.id)) {
          known.push(n);
        } else {
          unknown.push(n);
        }
      });
      known.sort((a, b) => rank.get(a.id) - rank.get(b.id));
      if (fallbackSortByUpdatedAt) {
        unknown.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      }
      notes = [...unknown, ...known];
      return;
    }

    if (fallbackSortByUpdatedAt) {
      notes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
  }

  function saveNotesToStorageLocalOnly() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error('Erro ao salvar notas no localStorage:', e);
    }
  }

  function saveNotesToStorage(changedNote = null) {
    saveNotesToStorageLocalOnly();
    syncNoteToLocalFolderDebounced(changedNote || getActiveNote());
  }

  // --- Perfil Local (100% Offline, sem servidor) ---
  const PROFILE_STORAGE_KEY = 'capri_local_profile';
  let localProfile = {
    username: 'Cofre Local',
    avatar: 'assets/avatars/avatar-1.jpg'
  };
  let selectedProfileAvatar = 'assets/avatars/avatar-1.jpg';

  function loadLocalProfile() {
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          localProfile = {
            username: parsed.username || 'Cofre Local',
            avatar: parsed.avatar || 'assets/avatars/avatar-1.jpg'
          };
        }
      }
    } catch (e) {}
    updateProfileUI();
  }

  function saveLocalProfile(profile) {
    localProfile = profile;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {}
    updateProfileUI();
  }

  function renderAvatarElement(element, avatar) {
    if (!element) return;
    if (!avatar) {
      element.textContent = '👤';
      return;
    }
    if (avatar.startsWith('data:image/') || avatar.startsWith('assets/') || avatar.startsWith('http')) {
      element.innerHTML = `<img src="${escapeHTML(avatar)}" alt="Avatar">`;
    } else {
      element.textContent = avatar;
    }
  }

  function updateProfileUI() {
    if (drawerUserName) drawerUserName.textContent = localProfile.username || 'Cofre Local';
    renderAvatarElement(drawerUserAvatar, localProfile.avatar || 'assets/avatars/avatar-1.jpg');
  }

  function openUserProfileModal() {
    closeDrawer();
    if (!modalUserProfile) return;
    selectedProfileAvatar = localProfile.avatar || 'assets/avatars/avatar-1.jpg';
    if (inputProfileUsername) inputProfileUsername.value = localProfile.username || 'Cofre Local';
    renderAvatarElement(profileCurrentAvatar, selectedProfileAvatar);

    if (profileAvatarPresets) {
      profileAvatarPresets.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-avatar') === selectedProfileAvatar);
      });
    }

    if (profileMsgError) profileMsgError.classList.add('hidden');
    modalUserProfile.classList.remove('hidden');
    setTimeout(() => inputProfileUsername && inputProfileUsername.focus(), 80);
  }

  function closeUserProfileModal() {
    if (modalUserProfile) modalUserProfile.classList.add('hidden');
  }

  function handleSaveProfile() {
    const newUsername = inputProfileUsername ? inputProfileUsername.value.trim() : '';
    if (!newUsername) {
      if (profileMsgError) {
        profileMsgError.textContent = 'Informe um nome válido.';
        profileMsgError.classList.remove('hidden');
      }
      return;
    }
    saveLocalProfile({
      username: newUsername.slice(0, 30),
      avatar: selectedProfileAvatar || 'assets/avatars/avatar-1.jpg'
    });
    closeUserProfileModal();
    showToast('Perfil local salvo!');
  }

  function setupPresetGrid(container, onSelect) {
    if (!container) return;
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('.avatar-choice-btn');
      if (!btn) return;
      const avatar = btn.getAttribute('data-avatar');
      container.querySelectorAll('.avatar-choice-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(avatar);
    });
  }

  // --- Motor de Armazenamento em Pasta Local (.md Markdown, 100% Offline) ---
  const VAULT_DB_NAME = 'capri_local_vault_db';
  const VAULT_STORE_NAME = 'handles';
  const VAULT_DIR_KEY = 'directory';

  let localDirHandle = null;
  let folderState = 'unlinked'; // 'unlinked' | 'needs_permission' | 'connected' | 'unsupported'
  const diskSaveTimers = new Map();
  let isSyncingFolder = false;

  function hasFileSystemAccess() {
    return typeof window.showDirectoryPicker === 'function';
  }

  function openVaultDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      const req = indexedDB.open(VAULT_DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const database = e.target.result;
        if (!database.objectStoreNames.contains(VAULT_STORE_NAME)) {
          database.createObjectStore(VAULT_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveStoredDirHandle(handle) {
    try {
      const database = await openVaultDB();
      await new Promise((resolve, reject) => {
        const tx = database.transaction(VAULT_STORE_NAME, 'readwrite');
        tx.objectStore(VAULT_STORE_NAME).put(handle, VAULT_DIR_KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      database.close();
    } catch (e) {
      console.warn('Não foi possível salvar handle da pasta no IndexedDB:', e);
    }
  }

  async function getStoredDirHandle() {
    try {
      const database = await openVaultDB();
      const handle = await new Promise((resolve, reject) => {
        const tx = database.transaction(VAULT_STORE_NAME, 'readonly');
        const req = tx.objectStore(VAULT_STORE_NAME).get(VAULT_DIR_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      database.close();
      return handle;
    } catch (e) {
      return null;
    }
  }

  async function removeStoredDirHandle() {
    try {
      const database = await openVaultDB();
      await new Promise((resolve, reject) => {
        const tx = database.transaction(VAULT_STORE_NAME, 'readwrite');
        tx.objectStore(VAULT_STORE_NAME).delete(VAULT_DIR_KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      database.close();
    } catch (e) {}
  }

  function noteTitleToFileName(title, existingList = notes, ignoreId = null) {
    let base = String(title || 'Nota')
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\.+$/, '');
    if (!base) base = 'Nota';

    let candidate = `${base}.md`;
    let counter = 2;
    while (
      existingList.some(
        (n) => n.id !== ignoreId && n.fileName && n.fileName.toLowerCase() === candidate.toLowerCase()
      )
    ) {
      candidate = `${base} (${counter}).md`;
      counter++;
    }
    return candidate;
  }

  function serializeNoteToMarkdown(note) {
    const header = `# ${(note.title || 'Sem Título').trim()}`;
    const body = String(note.content || '').replace(/\r\n/g, '\n');
    return body ? `${header}\n\n${body}\n` : `${header}\n`;
  }

  function parseMarkdownToNote(rawText, fileName, lastModified, existingNote = null) {
    const normalized = String(rawText || '').replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    let title = fileName.replace(/\.md$/i, '');
    let content = normalized;

    if (lines.length > 0 && /^#\s+(.+)$/.test(lines[0])) {
      title = lines[0].replace(/^#\s+/, '').trim() || title;
      content = lines.slice(1).join('\n').replace(/^\n/, '');
    }

    content = content.replace(/\n$/, '');

    return {
      id: existingNote ? existingNote.id : `note_md_${fileName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      title,
      content,
      fileName,
      updatedAt: lastModified || Date.now(),
      syncedToDisk: true
    };
  }

  function updateFolderUI() {
    if (headerFolderLabel) {
      headerFolderLabel.textContent = (folderState === 'connected' || folderState === 'needs_permission') && localDirHandle
        ? localDirHandle.name
        : 'Cofre Local';
    }

    if (folderStateUnlinked) folderStateUnlinked.classList.toggle('hidden', folderState !== 'unlinked');
    if (folderStateNeedsPermission) folderStateNeedsPermission.classList.toggle('hidden', folderState !== 'needs_permission');
    if (folderStateConnected) folderStateConnected.classList.toggle('hidden', folderState !== 'connected');
    if (folderStateFallback) folderStateFallback.classList.toggle('hidden', folderState !== 'unsupported');

    if (folderStatusBadge) {
      folderStatusBadge.classList.remove('connected', 'pending');
    }

    if (folderState === 'connected' && localDirHandle) {
      if (folderStatusTitle) folderStatusTitle.textContent = localDirHandle.name;
      if (folderStatusSub) folderStatusSub.textContent = `${notes.length} arquivo(s) .md • Sincronizado`;
      if (folderStatusBadge) {
        folderStatusBadge.textContent = '.md Ativo';
        folderStatusBadge.classList.add('connected');
      }
    } else if (folderState === 'needs_permission' && localDirHandle) {
      if (folderStatusTitle) folderStatusTitle.textContent = localDirHandle.name;
      if (folderStatusSub) folderStatusSub.textContent = 'Toque abaixo para reativar acesso';
      if (folderStatusBadge) {
        folderStatusBadge.textContent = 'Reativar';
        folderStatusBadge.classList.add('pending');
      }
    } else if (folderState === 'unsupported') {
      if (folderStatusTitle) folderStatusTitle.textContent = 'Armazenamento Local';
      if (folderStatusSub) folderStatusSub.textContent = 'Importe ou exporte arquivos .md';
      if (folderStatusBadge) folderStatusBadge.textContent = 'Local';
    } else {
      if (folderStatusTitle) folderStatusTitle.textContent = 'Pasta Local (.md)';
      if (folderStatusSub) folderStatusSub.textContent = 'Nenhuma pasta vinculada';
      if (folderStatusBadge) folderStatusBadge.textContent = 'Local';
    }
  }

  async function checkDirPermission(handle, requestIfNeeded = false) {
    if (!handle) return false;
    try {
      const current = await handle.queryPermission({ mode: 'readwrite' });
      if (current === 'granted') return true;
      if (requestIfNeeded) {
        const requested = await handle.requestPermission({ mode: 'readwrite' });
        return requested === 'granted';
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  async function writeNoteFileToDisk(note) {
    if (!localDirHandle || folderState !== 'connected' || !note) return false;
    try {
      if (!note.fileName) {
        note.fileName = noteTitleToFileName(note.title, notes, note.id);
      }
      const fileHandle = await localDirHandle.getFileHandle(note.fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(serializeNoteToMarkdown(note));
      await writable.close();
      const fileObj = await fileHandle.getFile();
      note.updatedAt = fileObj.lastModified || Date.now();
      note.syncedToDisk = true;
      saveNotesToStorageLocalOnly();
      return true;
    } catch (err) {
      console.warn('Erro ao gravar arquivo .md:', err);
      note.syncedToDisk = false;
      const permissionOk = await checkDirPermission(localDirHandle, false);
      if (!permissionOk || (err && err.name === 'NotAllowedError')) {
        folderState = 'needs_permission';
        updateFolderUI();
        showToast('Permissão da pasta expirou. Reative em Configurações.');
      }
      return false;
    }
  }

  async function deleteNoteFileFromDisk(note) {
    if (!localDirHandle || folderState !== 'connected' || !note || !note.fileName) return;
    if (diskSaveTimers.has(note.id)) {
      clearTimeout(diskSaveTimers.get(note.id));
      diskSaveTimers.delete(note.id);
    }
    try {
      await localDirHandle.removeEntry(note.fileName);
    } catch (err) {
      // Arquivo já removido externamente ou inexistente
    }
  }

  function clearAllDiskTimers() {
    for (const timer of diskSaveTimers.values()) {
      clearTimeout(timer);
    }
    diskSaveTimers.clear();
  }

  function syncNoteToLocalFolderDebounced(note) {
    if (!localDirHandle || folderState !== 'connected' || !note) return;
    const prevTimer = diskSaveTimers.get(note.id);
    if (prevTimer) clearTimeout(prevTimer);

    const timer = setTimeout(async () => {
      diskSaveTimers.delete(note.id);
      await writeNoteFileToDisk(note);
      updateFolderUI();
    }, 350);
    diskSaveTimers.set(note.id, timer);
  }

  async function flushPendingSaves(syncDisk = true) {
    if (saveDebounceTimer) {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = null;
      const active = getActiveNote();
      if (active && editor) {
        active.content = getEditorText();
        active.updatedAt = Date.now();
        active.syncedToDisk = false;
        saveNotesToStorageLocalOnly();
      }
    }

    if (syncDisk && localDirHandle && folderState === 'connected' && diskSaveTimers.size > 0) {
      const pendingIds = Array.from(diskSaveTimers.keys());
      clearAllDiskTimers();
      for (const noteId of pendingIds) {
        const target = notes.find((n) => n.id === noteId);
        if (target) {
          await writeNoteFileToDisk(target);
        }
      }
      updateFolderUI();
    }
  }

  function applyNotesToUI() {
    if (!Array.isArray(notes) || notes.length === 0) return;
    const found = notes.find((n) => n.id === currentNoteId);
    currentNoteId = found ? found.id : notes[0].id;
    const active = getActiveNote();
    if (active) {
      if (noteTitleInput && document.activeElement !== noteTitleInput) {
        noteTitleInput.value = active.title;
      }
      if (getEditorText() !== active.content) {
        const { selStart, selEnd } = getEditorState();
        setEditorState(active.content, selStart, selEnd, document.activeElement === editor);
        resetNoteHistory(active.id, active.content);
      }
      const parsed = processDocument(active.content, 0, 0);
      updateUI(parsed);
    }
    renderDrawerNotesList();
    updateFolderUI();
  }

  function normalizeMarkdownForCompare(rawText) {
    return String(rawText || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
  }

  async function syncWithLocalFolder(options = {}) {
    const { interactive = false, initialLoad = false } = options;
    if (!localDirHandle || isSyncingFolder) return;
    if (interactive || initialLoad) {
      await flushPendingSaves(true);
    } else if (diskSaveTimers.size > 0 || saveDebounceTimer) {
      return;
    }

    isSyncingFolder = true;
    try {
      const granted = await checkDirPermission(localDirHandle, interactive);
      if (!granted) {
        folderState = 'needs_permission';
        updateFolderUI();
        return;
      }

      folderState = 'connected';
      const diskFiles = [];
      for await (const entry of localDirHandle.values()) {
        if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.md')) {
          const file = await entry.getFile();
          const text = await file.text();
          diskFiles.push({
            fileName: entry.name,
            text,
            lastModified: file.lastModified
          });
        }
      }

      if (diskFiles.length === 0) {
        for (const note of notes) {
          note.fileName = note.fileName || noteTitleToFileName(note.title, notes, note.id);
          await writeNoteFileToDisk(note);
        }
      } else {
        const localHasOnlyEmptyDefault = notes.length === 1 && (!notes[0].content || !notes[0].content.trim());
        if (initialLoad && localHasOnlyEmptyDefault) {
          notes = diskFiles
            .map((df) => parseMarkdownToNote(df.text, df.fileName, df.lastModified));
          applySavedNoteOrder({ fallbackSortByUpdatedAt: true });
          saveNotesToStorageLocalOnly();
          applyNotesToUI();
        } else {
          let changed = false;
          const diskByName = new Map(diskFiles.map((df) => [df.fileName.toLowerCase(), df]));

          // Sincroniza em duas vias entre notas do navegador e arquivos .md da pasta
          for (const df of diskFiles) {
            const localMatch = notes.find(
              (n) =>
                (n.fileName && n.fileName.toLowerCase() === df.fileName.toLowerCase()) ||
                noteTitleToFileName(n.title, [n], n.id).toLowerCase() === df.fileName.toLowerCase()
            );

            if (!localMatch) {
              notes.push(parseMarkdownToNote(df.text, df.fileName, df.lastModified));
              changed = true;
            } else if (df.lastModified > (localMatch.updatedAt || 0) + 500) {
              const updated = parseMarkdownToNote(df.text, df.fileName, df.lastModified, localMatch);
              localMatch.title = updated.title;
              localMatch.content = updated.content;
              localMatch.fileName = updated.fileName;
              localMatch.updatedAt = updated.updatedAt;
              localMatch.syncedToDisk = true;
              changed = true;
            } else if (
              ((localMatch.updatedAt || 0) > df.lastModified + 500 || localMatch.syncedToDisk === false) &&
              normalizeMarkdownForCompare(serializeNoteToMarkdown(localMatch)) !== normalizeMarkdownForCompare(df.text)
            ) {
              localMatch.fileName = df.fileName;
              await writeNoteFileToDisk(localMatch);
              changed = true;
            } else {
              localMatch.fileName = df.fileName;
              localMatch.syncedToDisk = true;
            }
          }

          // Grava notas locais ainda não presentes na pasta
          for (const ln of notes) {
            if (!ln.content && notes.length > 1 && ln.syncedToDisk !== false) continue;
            const targetName = (ln.fileName || noteTitleToFileName(ln.title, notes, ln.id)).toLowerCase();
            if (!diskByName.has(targetName) && !ln.syncedToDisk) {
              await writeNoteFileToDisk(ln);
              changed = true;
            }
          }

          applySavedNoteOrder({ fallbackSortByUpdatedAt: true });
          if (changed) {
            saveNotesToStorageLocalOnly();
            applyNotesToUI();
          }
        }
      }

      updateFolderUI();
    } catch (err) {
      console.warn('Erro ao sincronizar pasta local:', err);
      showToast('Não foi possível acessar a pasta local.');
    } finally {
      isSyncingFolder = false;
    }
  }

  async function pickLocalFolder() {
    if (!hasFileSystemAccess()) {
      folderState = 'unsupported';
      updateFolderUI();
      showToast('Seu navegador não suporta acesso direto a pastas. Use Importar/Exportar .md.');
      return;
    }

    try {
      const dirHandle = await window.showDirectoryPicker({
        id: 'capri-notas-markdown',
        mode: 'readwrite'
      });
      localDirHandle = dirHandle;
      notes.forEach((n) => { n.syncedToDisk = false; });
      await saveStoredDirHandle(dirHandle);
      await syncWithLocalFolder({ interactive: true, initialLoad: true });
      if (folderState === 'connected') {
        updateFolderUI();
        showToast(`Pasta "${dirHandle.name}" conectada em Markdown (.md)!`);
      }
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        console.warn('Erro ao selecionar pasta:', err);
        showToast('Erro ao abrir seletor de pastas.');
      }
    }
  }

  async function reconnectLocalFolder() {
    if (!localDirHandle) return pickLocalFolder();
    await syncWithLocalFolder({ interactive: true, initialLoad: true });
    if (folderState === 'connected') {
      updateFolderUI();
      showToast(`Pasta "${localDirHandle.name}" reativada!`);
    }
  }

  async function unlinkLocalFolder() {
    clearAllDiskTimers();
    localDirHandle = null;
    notes.forEach((n) => { delete n.syncedToDisk; });
    saveNotesToStorageLocalOnly();
    await removeStoredDirHandle();
    folderState = hasFileSystemAccess() ? 'unlinked' : 'unsupported';
    updateFolderUI();
    showToast('Pasta desvinculada. As notas permanecem salvas offline no navegador.');
  }

  async function initLocalVault() {
    loadLocalProfile();

    if (!hasFileSystemAccess()) {
      folderState = 'unsupported';
      updateFolderUI();
      return;
    }

    const storedHandle = await getStoredDirHandle();
    if (storedHandle) {
      localDirHandle = storedHandle;
      await syncWithLocalFolder({ interactive: false, initialLoad: true });
    } else {
      folderState = 'unlinked';
      updateFolderUI();
    }

    window.addEventListener('focus', () => {
      if (localDirHandle && folderState === 'connected') {
        syncWithLocalFolder({ interactive: false, initialLoad: false });
      }
    });
    window.addEventListener('pagehide', () => {
      flushPendingSaves(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        flushPendingSaves(true);
      } else if (localDirHandle && folderState === 'connected') {
        syncWithLocalFolder({ interactive: false, initialLoad: false });
      }
    });
  }

  let saveDebounceTimer = null;
  function saveCurrentNoteDebounced() {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveDebounceTimer = null;
      const active = getActiveNote();
      if (active) {
        active.content = getEditorText();
        active.updatedAt = Date.now();
        active.syncedToDisk = false;
        saveNotesToStorage(active);
        renderDrawerNotesList();
      }
    }, 250);
  }

  function getActiveNote() {
    return notes.find((n) => n.id === currentNoteId);
  }

  function switchNote(noteId) {
    if (currentNoteId && currentNoteId !== noteId) {
      flushPendingSaves(true);
    }
    currentNoteId = noteId;
    chartSelectedNoteId = noteId;
    localStorage.setItem(ACTIVE_NOTE_KEY, currentNoteId);
    const active = getActiveNote();
    if (!active) return;

    if (noteTitleInput && document.activeElement !== noteTitleInput) {
      noteTitleInput.value = active.title;
    } else if (noteTitleInput && noteTitleInput.value !== active.title) {
      noteTitleInput.value = active.title;
    }

    // Processa inicialmente e renderiza com suporte ao /v/ ... /v/ verde
    const parsed = processDocument(active.content, 0, 0);
    setEditorState(parsed.text, 0, 0, false);
    getNoteHistory(active.id, parsed.text);
    updateHistoryButtons();
    updateUI(parsed);

    renderDrawerNotesList();
    closeDrawer();
    closeQuickMenu();
  }

  function renderDrawerNotesList() {
    notesList.innerHTML = '';
    const normQuery = noteSearchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const filteredNotes = normQuery
      ? notes.filter((n) => {
          const t = String(n.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const c = String(n.content || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          return t.includes(normQuery) || c.includes(normQuery);
        })
      : notes;

    if (filteredNotes.length === 0) {
      notesList.innerHTML = '<div class="notes-empty-filter">Nenhuma nota encontrada.</div>';
      return;
    }

    const canShowGrip = !normQuery && notes.length > 1;
    const gripMarkup = canShowGrip
      ? `<span class="note-item-grip" aria-hidden="true"><svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor"><circle cx="2.5" cy="2.5" r="1.15"/><circle cx="7.5" cy="2.5" r="1.15"/><circle cx="2.5" cy="7" r="1.15"/><circle cx="7.5" cy="7" r="1.15"/><circle cx="2.5" cy="11.5" r="1.15"/><circle cx="7.5" cy="11.5" r="1.15"/></svg></span>`
      : '';

    filteredNotes.forEach((note) => {
      const item = document.createElement('div');
      item.className = `note-item ${note.id === currentNoteId ? 'active' : ''}`;
      item.dataset.noteId = note.id;

      // Extrai somatório rápido da nota com prefixo padronizado "Saldo:" e cor semântica
      const parsed = processDocument(note.content, 0, 0);
      const displayVal = parsed.summary.hasRecebido
        ? parsed.summary.saldoLiquido
        : parsed.summary.totalGeral;
      const sumValText = `R$ ${formatBRL(displayVal)}`;
      const subTone = displayVal > 0 ? 'positive' : (displayVal < 0 ? 'negative' : 'neutral');

      item.innerHTML = `
        ${gripMarkup}
        <div class="note-item-info">
          <span class="note-item-title">${escapeHTML(note.title)}</span>
          <span class="note-item-sub ${subTone}"><span class="note-sub-prefix">Saldo:</span> <span class="note-sub-val">${sumValText}</span></span>
        </div>
        ${
          notes.length > 1
            ? `<button class="note-item-del" title="Excluir Nota" data-id="${note.id}">&times;</button>`
            : ''
        }
      `;

      item.addEventListener('click', (e) => {
        if (Date.now() < suppressNoteClickUntil) return;
        if (e.target.classList.contains('note-item-del')) {
          e.stopPropagation();
          deleteNote(note.id);
          return;
        }
        switchNote(note.id);
      });

      notesList.appendChild(item);
    });
  }

  function setupDrawerNoteReordering() {
    if (!notesList) return;
    const scrollContainer = drawer ? drawer.querySelector('.drawer-content') : null;
    const HOLD_DELAY_TOUCH_MS = 300;
    const HOLD_DELAY_MOUSE_MS = 220;
    const MOVE_CANCEL_PX = 8;

    const drag = {
      holdTimer: null,
      holding: false,
      active: false,
      mode: null,
      sourceEl: null,
      cloneEl: null,
      startX: 0,
      startY: 0,
      lastClientY: 0,
      offsetY: 0,
      height: 0,
      lastTouchAt: 0,
      rafId: null
    };

    function clearHoldTimer() {
      if (drag.holdTimer) {
        clearTimeout(drag.holdTimer);
        drag.holdTimer = null;
      }
      drag.holding = false;
    }

    function stopAutoScroll() {
      if (drag.rafId) {
        cancelAnimationFrame(drag.rafId);
        drag.rafId = null;
      }
    }

    function reorderDomAtClientY(clientY) {
      if (!drag.active || !drag.cloneEl || !drag.sourceEl) return;
      const top = clientY - drag.offsetY;
      drag.cloneEl.style.top = `${top}px`;
      const dragCenterY = top + drag.height / 2;

      const siblings = Array.from(notesList.children);
      const sourceIndex = siblings.indexOf(drag.sourceEl);
      for (let i = 0; i < siblings.length; i++) {
        const sibling = siblings[i];
        if (sibling === drag.sourceEl) continue;
        const r = sibling.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        if (i < sourceIndex && dragCenterY < mid) {
          notesList.insertBefore(drag.sourceEl, sibling);
          break;
        }
        if (i > sourceIndex && dragCenterY > mid) {
          notesList.insertBefore(drag.sourceEl, sibling.nextSibling);
          break;
        }
      }
    }

    function runAutoScroll() {
      if (!drag.active) return;
      if (scrollContainer) {
        const box = scrollContainer.getBoundingClientRect();
        const edgeThreshold = 52;
        let delta = 0;
        if (drag.lastClientY < box.top + edgeThreshold) {
          delta = -Math.ceil(((box.top + edgeThreshold) - drag.lastClientY) * 0.22);
        } else if (drag.lastClientY > box.bottom - edgeThreshold) {
          delta = Math.ceil((drag.lastClientY - (box.bottom - edgeThreshold)) * 0.22);
        }
        if (delta !== 0) {
          const prevScroll = scrollContainer.scrollTop;
          scrollContainer.scrollTop += delta;
          if (scrollContainer.scrollTop !== prevScroll) {
            reorderDomAtClientY(drag.lastClientY);
          }
        }
      }
      drag.rafId = requestAnimationFrame(runAutoScroll);
    }

    function activateDrag() {
      if (!drag.holding || !drag.sourceEl) return;
      drag.holding = false;
      drag.active = true;
      suppressNoteClickUntil = Date.now() + 10000;

      if (navigator.vibrate) {
        try {
          navigator.vibrate(18);
        } catch (err) {}
      }

      const rect = drag.sourceEl.getBoundingClientRect();
      drag.height = rect.height;
      drag.offsetY = drag.lastClientY - rect.top;

      const clone = drag.sourceEl.cloneNode(true);
      clone.className = drag.sourceEl.className + ' is-drag-floating';
      clone.style.left = `${rect.left}px`;
      clone.style.top = `${rect.top}px`;
      clone.style.width = `${rect.width}px`;
      clone.style.height = `${rect.height}px`;
      document.body.appendChild(clone);
      drag.cloneEl = clone;

      drag.sourceEl.classList.add('is-drag-placeholder');
      notesList.classList.add('is-reordering');
      drag.rafId = requestAnimationFrame(runAutoScroll);
    }

    function finishDrag() {
      clearHoldTimer();
      stopAutoScroll();
      if (!drag.active) {
        drag.sourceEl = null;
        drag.mode = null;
        return;
      }

      drag.active = false;
      suppressNoteClickUntil = Date.now() + 280;

      if (drag.cloneEl) {
        drag.cloneEl.remove();
        drag.cloneEl = null;
      }
      if (drag.sourceEl) {
        drag.sourceEl.classList.remove('is-drag-placeholder');
        drag.sourceEl = null;
      }
      drag.mode = null;
      notesList.classList.remove('is-reordering');

      const orderedIds = Array.from(notesList.querySelectorAll('.note-item[data-note-id]'))
        .map((el) => el.dataset.noteId);
      if (orderedIds.length > 0) {
        const byId = new Map(notes.map((n) => [n.id, n]));
        const reordered = [];
        orderedIds.forEach((id) => {
          const item = byId.get(id);
          if (item) {
            reordered.push(item);
            byId.delete(id);
          }
        });
        byId.forEach((remaining) => reordered.push(remaining));
        notes = reordered;
        saveNoteOrder();
        saveNotesToStorageLocalOnly();
        renderDrawerNotesList();
      }
    }

    function cancelHold() {
      clearHoldTimer();
      if (!drag.active) {
        drag.sourceEl = null;
        drag.mode = null;
      }
    }

    notesList.addEventListener('touchstart', (e) => {
      drag.lastTouchAt = Date.now();
      if (e.touches.length !== 1 || notes.length <= 1 || noteSearchQuery.trim()) return;
      if (e.target.closest('.note-item-del')) return;
      const item = e.target.closest('.note-item');
      if (!item) return;

      const touch = e.touches[0];
      drag.mode = 'touch';
      drag.sourceEl = item;
      drag.holding = true;
      drag.startX = touch.clientX;
      drag.startY = touch.clientY;
      drag.lastClientY = touch.clientY;
      drag.holdTimer = setTimeout(activateDrag, HOLD_DELAY_TOUCH_MS);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (drag.mode !== 'touch' || (!drag.holding && !drag.active)) return;
      const touch = e.touches[0];
      if (!touch) return;
      drag.lastClientY = touch.clientY;

      if (drag.holding && !drag.active) {
        if (
          Math.abs(touch.clientX - drag.startX) > MOVE_CANCEL_PX ||
          Math.abs(touch.clientY - drag.startY) > MOVE_CANCEL_PX
        ) {
          cancelHold();
        }
        return;
      }

      if (drag.active) {
        e.preventDefault();
        reorderDomAtClientY(touch.clientY);
      }
    }, { passive: false });

    const onTouchEnd = () => {
      drag.lastTouchAt = Date.now();
      if (drag.mode !== 'touch') return;
      if (drag.active) {
        finishDrag();
      } else {
        cancelHold();
      }
    };
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);

    notesList.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || Date.now() - drag.lastTouchAt < 700 || notes.length <= 1 || noteSearchQuery.trim()) return;
      if (e.target.closest('.note-item-del')) return;
      const item = e.target.closest('.note-item');
      if (!item) return;

      drag.mode = 'mouse';
      drag.sourceEl = item;
      drag.holding = true;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.lastClientY = e.clientY;
      drag.holdTimer = setTimeout(activateDrag, HOLD_DELAY_MOUSE_MS);
    });

    window.addEventListener('mousemove', (e) => {
      if (drag.mode !== 'mouse' || (!drag.holding && !drag.active)) return;
      drag.lastClientY = e.clientY;

      if (drag.holding && !drag.active) {
        if (
          Math.abs(e.clientX - drag.startX) > MOVE_CANCEL_PX ||
          Math.abs(e.clientY - drag.startY) > MOVE_CANCEL_PX
        ) {
          cancelHold();
        }
        return;
      }

      if (drag.active) {
        e.preventDefault();
        reorderDomAtClientY(e.clientY);
      }
    });

    window.addEventListener('mouseup', () => {
      if (drag.mode !== 'mouse') return;
      if (drag.active) {
        finishDrag();
      } else {
        cancelHold();
      }
    });

    notesList.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.note-item')) {
        e.preventDefault();
      }
    });

    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', () => {
        if (drag.holding && !drag.active) {
          cancelHold();
        }
      }, { passive: true });
    }
  }

  async function renameActiveNote(rawTitle, { silent = false } = {}) {
    const active = getActiveNote();
    if (!active) return;

    const cleanTitle = String(rawTitle || '').replace(/\s+/g, ' ').trim() || 'Sem Título';
    if (noteTitleInput && noteTitleInput.value !== cleanTitle && document.activeElement !== noteTitleInput) {
      noteTitleInput.value = cleanTitle;
    }

    if (active.title === cleanTitle) return;

    const oldFileName = active.fileName;
    const nextFileName = noteTitleToFileName(cleanTitle, notes, active.id);
    active.title = cleanTitle;
    active.fileName = nextFileName;
    active.updatedAt = Date.now();
    active.syncedToDisk = false;

    saveNotesToStorageLocalOnly();
    renderDrawerNotesList();
    if (currentDashboardTab === 'chart') {
      renderMonthlyChart();
    }

    if (localDirHandle && folderState === 'connected') {
      const wrote = await writeNoteFileToDisk(active);
      if (wrote && oldFileName && oldFileName !== nextFileName) {
        try {
          await localDirHandle.removeEntry(oldFileName);
        } catch (err) {}
      }
      updateFolderUI();
    }

    if (!silent) {
      showToast(`Nota renomeada para "${cleanTitle}"`);
    }
  }

  function createNewNote(title) {
    const cleanTitle = title.trim() || 'Nova Nota';
    const newNote = {
      id: 'note_' + Date.now(),
      title: cleanTitle,
      content: '',
      fileName: noteTitleToFileName(cleanTitle),
      updatedAt: Date.now()
    };

    notes.unshift(newNote);
    saveNoteOrder();
    saveNotesToStorageLocalOnly();
    writeNoteFileToDisk(newNote).then(() => updateFolderUI());
    switchNote(newNote.id);
    editor.focus();
    showToast(`Nota "${cleanTitle}" criada!`);
  }

  function duplicateCurrentNote(newTitle, mode) {
    const current = getActiveNote();
    if (!current) return;

    let duplicatedContent = '';

    if (mode === 'exactClone') {
      duplicatedContent = current.content;
    } else if (mode === 'keepHeadersOnly') {
      // Mantém apenas linhas que começam com ->
      const lines = current.content.split('\n');
      const preserved = [];
      for (const l of lines) {
        if (l.startsWith('->')) {
          const match = l.match(/^->\s*([^(]+?)(?:\s*\(.*)?$/);
          if (match) {
            preserved.push(`-> ${match[1].trim()} (R$: 0,00)`);
            preserved.push('• ');
            preserved.push('');
          }
        }
      }
      duplicatedContent = preserved.join('\n');
    } else if (mode === 'keepItemsResetValues') {
      // Mantém cabeçalhos e descrições dos itens, zerando os números
      const lines = current.content.split('\n');
      const preserved = [];
      for (const l of lines) {
        if (l.startsWith('->')) {
          const match = l.match(/^->\s*([^(]+?)(?:\s*\(.*)?$/);
          preserved.push(`-> ${match ? match[1].trim() : 'Geral'} (R$: 0,00)`);
        } else if (l.trim().startsWith('•')) {
          const cleanDesc = l.replace(/^\s*•\s*/, '').replace(/[:\s][^:]*$/, '').trim();
          preserved.push(`• ${cleanDesc || 'Item'}: 0,00`);
        } else {
          preserved.push(l);
        }
      }
      duplicatedContent = preserved.join('\n');
    }

    const dupTitle = newTitle.trim() || 'Cópia ' + current.title;
    const newNote = {
      id: 'note_' + Date.now(),
      title: dupTitle,
      content: duplicatedContent || current.content,
      fileName: noteTitleToFileName(dupTitle),
      updatedAt: Date.now()
    };

    notes.unshift(newNote);
    saveNoteOrder();
    saveNotesToStorageLocalOnly();
    writeNoteFileToDisk(newNote).then(() => updateFolderUI());
    switchNote(newNote.id);
    showToast(`Mês duplicado como "${newNote.title}"!`);
  }

  let activeDialogResolver = null;

  function closeDialogModal(result = false) {
    const modal = document.getElementById('modalDialog');
    if (modal) modal.classList.add('hidden');
    if (activeDialogResolver) {
      const resolve = activeDialogResolver;
      activeDialogResolver = null;
      resolve(Boolean(result));
    }
  }

  function showDialogModal({
    title = 'Confirmar',
    message = '',
    confirmText = 'Confirmar',
    cancelText = 'Cancelar',
    danger = false,
    alertOnly = false
  } = {}) {
    const modal = document.getElementById('modalDialog');
    const titleEl = document.getElementById('dialogModalTitle');
    const msgEl = document.getElementById('dialogModalMessage');
    const btnCancel = document.getElementById('btnDialogCancel');
    const btnConfirm = document.getElementById('btnDialogConfirm');

    if (!modal || !titleEl || !msgEl || !btnConfirm) {
      return Promise.resolve(true);
    }

    if (activeDialogResolver) {
      closeDialogModal(false);
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    btnConfirm.textContent = confirmText;
    btnConfirm.className = `modal-btn ${danger ? 'danger' : 'primary'}`;
    if (btnCancel) {
      btnCancel.textContent = cancelText;
      btnCancel.classList.toggle('hidden', alertOnly);
    }

    modal.classList.remove('hidden');
    return new Promise((resolve) => {
      activeDialogResolver = resolve;
    });
  }

  async function deleteNote(noteId) {
    if (notes.length <= 1) {
      showToast('Não é possível excluir a única nota existente.');
      return;
    }
    const note = notes.find((n) => n.id === noteId);
    const confirmed = await showDialogModal({
      title: 'Excluir Nota',
      message: `Deseja realmente excluir "${note ? note.title : 'esta nota'}"? Essa ação remove a nota permanentemente.`,
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      danger: true
    });
    if (!confirmed) return;

    notes = notes.filter((n) => n.id !== noteId);
    saveNoteOrder();
    saveNotesToStorageLocalOnly();
    deleteNoteFileFromDisk(note).then(() => updateFolderUI());

    if (currentNoteId === noteId) {
      switchNote(notes[0].id);
    } else {
      renderDrawerNotesList();
    }
    showToast('Nota excluída.');
  }

  function copyCleanText() {
    const text = stripGreenMarkers(getEditorText());
    navigator.clipboard
      .writeText(text)
      .then(() => {
        showToast('Texto limpo copiado para a área de transferência!');
      })
      .catch(() => {
        showToast('Erro ao copiar texto.');
      });
  }

  // --- Exportação / Importação Markdown (.md) e Backup JSON ---

  function exportCurrentMarkdown() {
    const active = getActiveNote();
    if (!active) return;
    const mdText = serializeNoteToMarkdown(active);
    const fileName = active.fileName || noteTitleToFileName(active.title, notes, active.id);
    const blob = new Blob([mdText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.download = fileName;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    showToast(`Arquivo "${fileName}" exportado em Markdown!`);
  }

  async function importMarkdownFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    let importedCount = 0;
    let lastImportedId = null;

    for (const file of Array.from(fileList)) {
      try {
        const text = await file.text();
        const fileName = file.name.endsWith('.md') ? file.name : `${file.name.replace(/\.[^.]+$/, '')}.md`;
        const existing = notes.find(
          (n) => (n.fileName && n.fileName.toLowerCase() === fileName.toLowerCase()) ||
                 noteTitleToFileName(n.title, [n], n.id).toLowerCase() === fileName.toLowerCase()
        );
        const parsedNote = parseMarkdownToNote(text, fileName, file.lastModified || Date.now(), existing);

        if (existing) {
          existing.title = parsedNote.title;
          existing.content = parsedNote.content;
          existing.fileName = parsedNote.fileName;
          existing.updatedAt = parsedNote.updatedAt;
          await writeNoteFileToDisk(existing);
          lastImportedId = existing.id;
        } else {
          notes.unshift(parsedNote);
          await writeNoteFileToDisk(parsedNote);
          lastImportedId = parsedNote.id;
        }
        importedCount++;
      } catch (err) {
        console.warn('Erro ao importar arquivo Markdown:', file.name, err);
      }
    }

    if (importedCount > 0) {
      saveNoteOrder();
      saveNotesToStorageLocalOnly();
      if (lastImportedId) switchNote(lastImportedId);
      updateFolderUI();
      showToast(`${importedCount} arquivo(s) Markdown importado(s)!`);
    }
  }

  function exportBackupJSON() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(notes, null, 2));
    const now = new Date();
    const dateTag = now.toISOString().slice(0, 10);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `backup-financas-${dateTag}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Backup exportado com sucesso!');
  }

  function importBackupJSON(file) {
    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        const imported = JSON.parse(e.target.result);
        if (!Array.isArray(imported)) {
          throw new Error('Formato inválido.');
        }
        const confirmed = await showDialogModal({
          title: 'Restaurar Backup',
          message: `Importar ${imported.length} nota(s) do arquivo? Os dados atuais serão substituídos.`,
          confirmText: 'Importar',
          cancelText: 'Cancelar'
        });
        if (confirmed) {
          notes = imported.map((n) => ({
            ...n,
            fileName: n.fileName || noteTitleToFileName(n.title, imported, n.id)
          }));
          saveNoteOrder();
          saveNotesToStorageLocalOnly();
          for (const n of notes) {
            await writeNoteFileToDisk(n);
          }
          switchNote(notes[0].id);
          updateFolderUI();
          showToast('Backup restaurado com sucesso!');
        }
      } catch (err) {
        await showDialogModal({
          title: 'Arquivo Inválido',
          message: 'Não foi possível importar o arquivo JSON selecionado.',
          confirmText: 'Ok',
          alertOnly: true
        });
      }
    };
    reader.readAsText(file);
  }

  // --- Drawer e Menus ---

  function openDrawer() {
    renderDrawerNotesList();
    drawer.classList.add('active');
    drawerOverlay.classList.add('active');
  }

  function closeDrawer() {
    drawer.classList.remove('active');
    drawerOverlay.classList.remove('active');
  }

  function toggleQuickMenu() {
    quickMenuDropdown.classList.toggle('hidden');
  }

  function closeQuickMenu() {
    quickMenuDropdown.classList.add('hidden');
  }

  // --- Alternância de Visão (Editor vs Cards) ---

  // --- Redimensionamento de Colunas no Desktop (>= 1024px) ---
  const DESKTOP_COL_LIMITS = {
    defaultLeft: 296,
    defaultRight: 400,
    minLeft: 220,
    maxLeft: 460,
    minRight: 290,
    maxRight: 620,
    minCenter: 320
  };
  let desktopCols = {
    left: DESKTOP_COL_LIMITS.defaultLeft,
    right: DESKTOP_COL_LIMITS.defaultRight
  };

  function getActiveDesktopRightWidth() {
    if (appContainer && appContainer.classList.contains('desktop-balance-collapsed')) {
      return 0;
    }
    return desktopCols.right;
  }

  function clampDesktopColWidths(leftVal, rightVal, priority = 'both') {
    const L = DESKTOP_COL_LIMITS;
    let left = Math.max(L.minLeft, Math.min(L.maxLeft, Number(leftVal) || L.defaultLeft));
    let right = Math.max(L.minRight, Math.min(L.maxRight, Number(rightVal) || L.defaultRight));

    if (isDesktopWorkspace()) {
      const vw = window.innerWidth;
      const rightActive = !(appContainer && appContainer.classList.contains('desktop-balance-collapsed'));
      if (rightActive) {
        if (priority === 'left') {
          left = Math.min(left, Math.max(L.minLeft, vw - right - L.minCenter));
        } else if (priority === 'right') {
          right = Math.min(right, Math.max(L.minRight, vw - left - L.minCenter));
        } else {
          const maxCombined = Math.max(L.minLeft + L.minRight, vw - L.minCenter);
          if (left + right > maxCombined) {
            const overflow = (left + right) - maxCombined;
            const rightCut = Math.min(overflow, Math.max(0, right - L.minRight));
            right -= rightCut;
            const leftCut = Math.min(overflow - rightCut, Math.max(0, left - L.minLeft));
            left -= leftCut;
          }
        }
      } else {
        left = Math.min(left, Math.max(L.minLeft, vw - L.minCenter));
      }
    }

    return {
      left: Math.round(left),
      right: Math.round(right)
    };
  }

  function applyDesktopColWidths(leftVal, rightVal, { save = false, priority = 'both' } = {}) {
    const clamped = clampDesktopColWidths(leftVal, rightVal, priority);
    desktopCols = clamped;
    document.documentElement.style.setProperty('--desktop-left-width', `${clamped.left}px`);
    document.documentElement.style.setProperty('--desktop-right-width', `${clamped.right}px`);
    if (save) {
      try {
        localStorage.setItem(DESKTOP_COLS_STORAGE_KEY, JSON.stringify(clamped));
      } catch (e) {}
    }
  }

  function loadDesktopColWidths() {
    let saved = null;
    try {
      const raw = localStorage.getItem(DESKTOP_COLS_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (e) {}
    if (saved && typeof saved === 'object') {
      applyDesktopColWidths(saved.left, saved.right, { save: false });
    } else {
      applyDesktopColWidths(DESKTOP_COL_LIMITS.defaultLeft, DESKTOP_COL_LIMITS.defaultRight, { save: false });
    }
  }

  function setupDesktopColumnResizers() {
    const resizerLeft = document.getElementById('resizerLeft');
    const resizerRight = document.getElementById('resizerRight');
    const handles = [
      { el: resizerLeft, side: 'left' },
      { el: resizerRight, side: 'right' }
    ];

    let activeDrag = null;

    handles.forEach(({ el, side }) => {
      if (!el) return;

      el.addEventListener('pointerdown', (e) => {
        if (!isDesktopWorkspace() || e.button !== 0) return;
        e.preventDefault();
        activeDrag = {
          side,
          el,
          startX: e.clientX,
          startLeft: desktopCols.left,
          startRight: desktopCols.right
        };
        document.body.classList.add('is-col-resizing');
        el.classList.add('is-resizing');
        if (el.setPointerCapture) {
          try {
            el.setPointerCapture(e.pointerId);
          } catch (err) {}
        }
      });

      el.addEventListener('dblclick', () => {
        if (!isDesktopWorkspace()) return;
        if (side === 'left') {
          applyDesktopColWidths(DESKTOP_COL_LIMITS.defaultLeft, desktopCols.right, { save: true, priority: 'left' });
        } else {
          applyDesktopColWidths(desktopCols.left, DESKTOP_COL_LIMITS.defaultRight, { save: true, priority: 'right' });
        }
      });

      el.addEventListener('keydown', (e) => {
        if (!isDesktopWorkspace()) return;
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = e.key === 'ArrowRight' ? 16 : -16;
        if (side === 'left') {
          applyDesktopColWidths(desktopCols.left + step, desktopCols.right, { save: true, priority: 'left' });
        } else {
          applyDesktopColWidths(desktopCols.left, desktopCols.right - step, { save: true, priority: 'right' });
        }
      });
    });

    window.addEventListener('pointermove', (e) => {
      if (!activeDrag) return;
      const dx = e.clientX - activeDrag.startX;
      if (activeDrag.side === 'left') {
        const rightReserve = getActiveDesktopRightWidth();
        const nextLeft = Math.min(
          activeDrag.startLeft + dx,
          Math.max(DESKTOP_COL_LIMITS.minLeft, window.innerWidth - rightReserve - DESKTOP_COL_LIMITS.minCenter)
        );
        applyDesktopColWidths(nextLeft, desktopCols.right, { save: false, priority: 'left' });
      } else {
        const nextRight = Math.min(
          activeDrag.startRight - dx,
          Math.max(DESKTOP_COL_LIMITS.minRight, window.innerWidth - desktopCols.left - DESKTOP_COL_LIMITS.minCenter)
        );
        applyDesktopColWidths(desktopCols.left, nextRight, { save: false, priority: 'right' });
      }
    });

    const endResize = () => {
      if (!activeDrag) return;
      activeDrag.el.classList.remove('is-resizing');
      document.body.classList.remove('is-col-resizing');
      activeDrag = null;
      applyDesktopColWidths(desktopCols.left, desktopCols.right, { save: true });
    };

    window.addEventListener('pointerup', endResize);
    window.addEventListener('pointercancel', endResize);
  }

  function syncDesktopTopbarToggle() {
    if (!btnToggleView) return;
    if (isDesktopWorkspace()) {
      const panelOpen = !appContainer || !appContainer.classList.contains('desktop-balance-collapsed');
      if (toggleViewSaldoMode) toggleViewSaldoMode.classList.remove('hidden');
      if (toggleViewEditMode) toggleViewEditMode.classList.add('hidden');
      btnToggleView.classList.toggle('is-panel-active', panelOpen);
      btnToggleView.title = panelOpen ? 'Ocultar painel de Saldo' : 'Mostrar painel de Saldo';
    } else {
      btnToggleView.classList.remove('is-panel-active');
      const showingCards = currentView === 'cards';
      if (toggleViewSaldoMode) toggleViewSaldoMode.classList.toggle('hidden', showingCards);
      if (toggleViewEditMode) toggleViewEditMode.classList.toggle('hidden', !showingCards);
      btnToggleView.title = showingCards ? 'Voltar para o Editor' : 'Abrir Balanço do Mês';
    }
  }

  function toggleView() {
    if (isDesktopWorkspace() && appContainer) {
      const collapsed = appContainer.classList.toggle('desktop-balance-collapsed');
      if (!collapsed) {
        const parsed = processDocument(getEditorText(), 0, 0);
        updateCardsView(parsed);
        if (currentDashboardTab === 'chart') {
          renderMonthlyChart();
        }
      }
      syncDesktopTopbarToggle();
      updateEditorQuickBar();
      updateHistoryButtons();
      return;
    }

    if (currentView === 'editor') {
      currentView = 'cards';
      editorView.classList.remove('active');
      cardsView.classList.add('active');
      if (mobileDockBalancoMode) mobileDockBalancoMode.classList.add('hidden');
      if (mobileDockEditMode) mobileDockEditMode.classList.remove('hidden');
      // Processa e atualiza cards
      const parsed = processDocument(getEditorText(), 0, 0);
      updateCardsView(parsed);
      if (currentDashboardTab === 'chart') {
        renderMonthlyChart();
      }
    } else {
      currentView = 'editor';
      cardsView.classList.remove('active');
      editorView.classList.add('active');
      if (mobileDockEditMode) mobileDockEditMode.classList.add('hidden');
      if (mobileDockBalancoMode) mobileDockBalancoMode.classList.remove('hidden');
      editor.focus({ preventScroll: true });
    }
    syncDesktopTopbarToggle();
    updateEditorQuickBar();
    updateHistoryButtons();
  }

  function safeOn(el, event, handler) {
    if (el) {
      el.addEventListener(event, handler);
    }
  }

  // --- Registro de Eventos da Interface ---

  function setupEvents() {
    // Editor & Título editável no cabeçalho abaixo do nome da pasta
    let titleRenameTimer = null;
    safeOn(noteTitleInput, 'input', () => {
      clearTimeout(titleRenameTimer);
      titleRenameTimer = setTimeout(() => {
        renameActiveNote(noteTitleInput.value, { silent: true });
      }, 450);
    });
    safeOn(noteTitleInput, 'keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(titleRenameTimer);
        renameActiveNote(noteTitleInput.value, { silent: true });
        if (noteTitleInput) {
          noteTitleInput.value = (getActiveNote() || {}).title || '';
          noteTitleInput.blur();
        }
        if ((currentView === 'editor' || isDesktopWorkspace()) && editor) editor.focus({ preventScroll: true });
      }
    });
    safeOn(noteTitleInput, 'blur', () => {
      clearTimeout(titleRenameTimer);
      renameActiveNote(noteTitleInput.value, { silent: true });
      if (noteTitleInput) noteTitleInput.value = (getActiveNote() || {}).title || '';
    });

    setupDrawerNoteReordering();

    safeOn(editor, 'beforeinput', handleEditorBeforeInput);
    safeOn(editor, 'input', handleEditorInput);
    safeOn(editor, 'keydown', handleEditorKeyDown);
    safeOn(editor, 'paste', handleEditorPaste);
    safeOn(editor, 'focus', updateEditorQuickBar);
    safeOn(editor, 'blur', () => {
      setTimeout(updateEditorQuickBar, 80);
    });
    document.addEventListener('selectionchange', updateEditorQuickBar);

    function bindNoBlurTap(btn, action) {
      if (!btn) return;
      let lastTouchAt = 0;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
      }, { passive: false });
      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        lastTouchAt = Date.now();
        if (!btn.disabled) action();
      }, { passive: false });
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (Date.now() - lastTouchAt < 500 || btn.disabled) return;
        action();
      });
    }

    bindNoBlurTap(btnQuickSection, () => insertQuickSyntax('section'));
    bindNoBlurTap(btnQuickBullet, () => insertQuickSyntax('bullet'));
    bindNoBlurTap(btnToggleGreen, () => {
      if (getGreenSpansIntersectingSelection().length > 0) {
        removeGreenAtSelection();
      } else {
        applyGreenAtSelection();
      }
    });

    safeOn(noteSearchInput, 'input', () => {
      noteSearchQuery = noteSearchInput.value || '';
      if (btnClearNoteSearch) {
        btnClearNoteSearch.classList.toggle('hidden', !noteSearchQuery.trim());
      }
      renderDrawerNotesList();
    });
    safeOn(btnClearNoteSearch, 'click', () => {
      noteSearchQuery = '';
      if (noteSearchInput) {
        noteSearchInput.value = '';
        noteSearchInput.focus();
      }
      if (btnClearNoteSearch) btnClearNoteSearch.classList.add('hidden');
      renderDrawerNotesList();
    });

    chartMetricButtons.forEach((btn) => {
      safeOn(btn, 'click', () => {
        const nextMetric = btn.dataset.chartMetric;
        currentChartMetric = (nextMetric === 'income' || nextMetric === 'expense' || nextMetric === 'invested')
          ? nextMetric
          : 'balance';
        chartMetricButtons.forEach((b) => {
          const isAct = b === btn;
          b.classList.toggle('is-active', isAct);
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        renderMonthlyChart();
      });
    });

    const modalDialog = document.getElementById('modalDialog');
    const btnDialogCancel = document.getElementById('btnDialogCancel');
    const btnDialogConfirm = document.getElementById('btnDialogConfirm');
    safeOn(btnDialogCancel, 'click', () => closeDialogModal(false));
    safeOn(btnDialogConfirm, 'click', () => closeDialogModal(true));
    safeOn(modalDialog, 'click', (e) => {
      if (e.target === modalDialog) closeDialogModal(false);
    });

    safeOn(editorWrapper, 'click', (e) => {
      if (!editor) return;
      if (e.target === editorWrapper || e.target === editor.parentElement) {
        const prevTop = editorWrapper.scrollTop;
        editor.focus({ preventScroll: true });
        const sel = window.getSelection();
        if (sel && !editor.contains(sel.anchorNode)) {
          const r = document.createRange();
          r.selectNodeContents(editor);
          r.collapse(false);
          sel.removeAllRanges();
          sel.addRange(r);
        }
        editorWrapper.scrollTop = prevTop;
      }
    });
    safeOn(btnUndo, 'click', undoEditorAction);
    safeOn(btnRedo, 'click', redoEditorAction);
    safeOn(btnUndoMobile, 'click', undoEditorAction);
    safeOn(btnRedoMobile, 'click', redoEditorAction);

    // Alternar Visão no Header e no Dock Mobile
    safeOn(btnToggleView, 'click', toggleView);
    safeOn(btnToggleViewMobile, 'click', toggleView);
    setupDesktopColumnResizers();
    window.addEventListener('resize', () => {
      syncDesktopTopbarToggle();
      if (isDesktopWorkspace()) {
        applyDesktopColWidths(desktopCols.left, desktopCols.right, { save: false });
      }
    });

    // Sub-abas do Saldo (Balanço | Gráfico Mensal)
    dashboardTabButtons.forEach((btn) => {
      safeOn(btn, 'click', () => {
        switchDashboardTab(btn.dataset.dashboardTab);
      });
    });

    safeOn(monthlyChartSvg, 'click', (e) => {
      const hit = e.target.closest('[data-chart-note-id]');
      if (!hit) return;
      chartSelectedNoteId = hit.getAttribute('data-chart-note-id');
      renderMonthlyChart();
    });

    safeOn(chartMonthsList, 'click', (e) => {
      const row = e.target.closest('[data-chart-note-id]');
      if (!row) return;
      chartSelectedNoteId = row.getAttribute('data-chart-note-id');
      renderMonthlyChart();
    });

    safeOn(btnChartOpenNote, 'click', () => {
      if (!chartSelectedNoteId) return;
      switchNote(chartSelectedNoteId);
      switchDashboardTab('balance');
    });

    // Acordeão dos cards no Balanço do Mês
    safeOn(cardsList, 'click', (e) => {
      const headerBtn = e.target.closest('.category-card-header');
      if (!headerBtn) return;
      const card = headerBtn.closest('.category-card');
      const key = headerBtn.getAttribute('data-sec-key');
      if (!card || !key) return;
      const nowCollapsed = card.classList.toggle('collapsed');
      headerBtn.setAttribute('aria-expanded', String(!nowCollapsed));
      if (nowCollapsed) {
        collapsedCardSections.add(key);
      } else {
        collapsedCardSections.delete(key);
      }
    });

    // Botões do Header
    safeOn(btnMenu, 'click', openDrawer);
    safeOn(btnCloseDrawer, 'click', closeDrawer);
    safeOn(drawerOverlay, 'click', closeDrawer);

    safeOn(btnMore, 'click', (e) => {
      e.stopPropagation();
      toggleQuickMenu();
    });

    document.addEventListener('click', (e) => {
      if (quickMenuDropdown && !quickMenuDropdown.contains(e.target) && !btnMore.contains(e.target)) {
        closeQuickMenu();
      }
    });

    // Ações Rápidas do Topo Dropdown
    safeOn(qmenuNewNote, 'click', () => {
      closeQuickMenu();
      openModalNewNote();
    });

    safeOn(qmenuDuplicate, 'click', () => {
      closeQuickMenu();
      openModalDuplicate();
    });

    safeOn(qmenuCopy, 'click', () => {
      closeQuickMenu();
      copyCleanText();
    });

    safeOn(qmenuExportMd, 'click', () => {
      closeQuickMenu();
      exportCurrentMarkdown();
    });

    safeOn(qmenuImportMd, 'click', () => {
      closeQuickMenu();
      if (fileInputMarkdown) fileInputMarkdown.click();
    });

    safeOn(qmenuExport, 'click', () => {
      closeQuickMenu();
      exportBackupJSON();
    });

    safeOn(qmenuImport, 'click', () => {
      closeQuickMenu();
      if (fileInputBackup) fileInputBackup.click();
    });

    // Ações do Drawer
    safeOn(btnNewNoteDrawer, 'click', openModalNewNote);

    safeOn(fileInputBackup, 'change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importBackupJSON(e.target.files[0]);
        e.target.value = '';
      }
    });

    safeOn(fileInputMarkdown, 'change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        importMarkdownFiles(e.target.files);
        e.target.value = '';
      }
    });

    // Modal Nova Nota
    function openModalNewNote() {
      closeDrawer();
      if (inputNewNoteTitle) inputNewNoteTitle.value = '';
      if (modalNewNote) modalNewNote.classList.remove('hidden');
      setTimeout(() => {
        if (inputNewNoteTitle) inputNewNoteTitle.focus();
      }, 80);
    }

    safeOn(btnCancelNewNote, 'click', () => {
      if (modalNewNote) modalNewNote.classList.add('hidden');
    });

    safeOn(modalNewNote, 'click', (e) => {
      if (e.target === modalNewNote) modalNewNote.classList.add('hidden');
    });

    safeOn(btnConfirmNewNote, 'click', () => {
      const title = inputNewNoteTitle ? inputNewNoteTitle.value.trim() : '';
      if (!title) return;
      if (modalNewNote) modalNewNote.classList.add('hidden');
      createNewNote(title);
    });

    safeOn(inputNewNoteTitle, 'keydown', (e) => {
      if (e.key === 'Enter' && btnConfirmNewNote) btnConfirmNewNote.click();
    });

    // Modal Duplicar Mês
    function openModalDuplicate() {
      closeDrawer();
      const active = getActiveNote();
      if (inputDupTitle) inputDupTitle.value = active ? 'Cópia ' + active.title : '';
      if (modalDuplicate) modalDuplicate.classList.remove('hidden');
      setTimeout(() => {
        if (inputDupTitle) inputDupTitle.focus();
      }, 80);
    }

    safeOn(btnCancelDup, 'click', () => {
      if (modalDuplicate) modalDuplicate.classList.add('hidden');
    });

    safeOn(modalDuplicate, 'click', (e) => {
      if (e.target === modalDuplicate) modalDuplicate.classList.add('hidden');
    });

    safeOn(btnConfirmDup, 'click', () => {
      const title = inputDupTitle ? inputDupTitle.value.trim() : '';
      const mode = document.querySelector('input[name="dupMode"]:checked')?.value || 'keepHeadersOnly';
      if (modalDuplicate) modalDuplicate.classList.add('hidden');
      duplicateCurrentNote(title, mode);
    });

    safeOn(inputDupTitle, 'keydown', (e) => {
      if (e.key === 'Enter' && btnConfirmDup) btnConfirmDup.click();
    });

    // Armazenamento Local (.md dentro de Configurações) & Perfil Local
    safeOn(btnPickLocalFolder, 'click', pickLocalFolder);
    safeOn(btnReconnectLocalFolder, 'click', reconnectLocalFolder);
    safeOn(btnChangeFolderFromPrompt, 'click', pickLocalFolder);
    safeOn(btnUnlinkFolderFromPrompt, 'click', unlinkLocalFolder);
    safeOn(btnSyncLocalFolder, 'click', async () => {
      await syncWithLocalFolder({ interactive: true, initialLoad: false });
      if (folderState === 'connected') {
        updateFolderUI();
        showToast('Pasta local sincronizada!');
      }
    });
    safeOn(btnChangeLocalFolder, 'click', pickLocalFolder);
    safeOn(btnUnlinkLocalFolder, 'click', unlinkLocalFolder);
    safeOn(btnFallbackImportMd, 'click', () => {
      closeSettingsModal();
      if (fileInputMarkdown) fileInputMarkdown.click();
    });
    safeOn(btnFallbackExportMd, 'click', () => {
      closeSettingsModal();
      exportCurrentMarkdown();
    });

    safeOn(btnOpenUserProfile, 'click', openUserProfileModal);
    safeOn(btnCloseProfileModal, 'click', closeUserProfileModal);
    safeOn(modalUserProfile, 'click', (e) => {
      if (e.target === modalUserProfile) closeUserProfileModal();
    });
    safeOn(btnSaveProfile, 'click', handleSaveProfile);
    safeOn(inputProfileUsername, 'keydown', (e) => {
      if (e.key === 'Enter') handleSaveProfile();
    });
    setupPresetGrid(profileAvatarPresets, (avatar) => {
      selectedProfileAvatar = avatar;
      renderAvatarElement(profileCurrentAvatar, avatar);
    });

    safeOn(btnOpenSettings, 'click', openSettingsModal);
    safeOn(btnCloseSettingsModal, 'click', closeSettingsModal);
    safeOn(modalSettings, 'click', (e) => {
      if (e.target === modalSettings) closeSettingsModal();
    });
    settingsTabButtons.forEach((btn) => {
      safeOn(btn, 'click', () => {
        switchSettingsTab(btn.dataset.settingsTab);
      });
    });
    themeButtons.forEach((btn) => {
      safeOn(btn, 'click', () => {
        applyTheme(btn.dataset.themeChoice, { save: true, notify: true });
      });
    });
    noteBgButtons.forEach((btn) => {
      safeOn(btn, 'click', () => {
        applyNoteBackground(btn.dataset.noteBgChoice, { save: true, notify: true });
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      closeQuickMenu();
      closeDrawer();
      closeUserProfileModal();
      closeSettingsModal();
      closeDialogModal(false);
      if (modalNewNote) modalNewNote.classList.add('hidden');
      if (modalDuplicate) modalDuplicate.classList.add('hidden');
    });
  }

  // --- Aparência (OLED / Cinza Discord / Claro) ---

  const THEME_CONFIG = {
    dark: {
      themeColor: '#000000',
      colorScheme: 'only dark',
      supported: 'dark',
      toast: 'Modo Escuro OLED ativado'
    },
    graphite: {
      themeColor: '#16171A',
      colorScheme: 'only dark',
      supported: 'dark',
      toast: 'Modo Grafite ativado'
    },
    dim: {
      themeColor: '#2B2D31',
      colorScheme: 'only dark',
      supported: 'dark',
      toast: 'Modo Escuro ativado'
    },
    duo: {
      themeColor: '#09090B',
      colorScheme: 'only light',
      supported: 'light',
      toast: 'Modo Contraste ativado'
    },
    light: {
      themeColor: '#F1F3F5',
      colorScheme: 'only light',
      supported: 'light',
      toast: 'Modo Claro ativado'
    }
  };

  const NOTE_BG_CONFIG = {
    auto: 'Fundo das notas: Do tema',
    dark: 'Fundo das notas: OLED',
    graphite: 'Fundo das notas: Grafite',
    dim: 'Fundo das notas: Escuro',
    light: 'Fundo das notas: Claro'
  };

  function getSavedNoteBackground() {
    try {
      const saved = localStorage.getItem(NOTE_BG_STORAGE_KEY);
      return NOTE_BG_CONFIG[saved] ? saved : 'auto';
    } catch (e) {
      return 'auto';
    }
  }

  function applyNoteBackground(choice, { save = false, notify = false } = {}) {
    const activeChoice = NOTE_BG_CONFIG[choice] ? choice : 'auto';
    if (activeChoice === 'auto') {
      delete document.documentElement.dataset.noteBg;
    } else {
      document.documentElement.dataset.noteBg = activeChoice;
    }

    noteBgButtons.forEach((btn) => {
      const isSelected = btn.dataset.noteBgChoice === activeChoice;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });

    if (save) {
      try {
        localStorage.setItem(NOTE_BG_STORAGE_KEY, activeChoice);
      } catch (e) {}
    }

    if (samsungDarkHint) {
      const activeTheme = getSavedTheme();
      samsungDarkHint.classList.toggle(
        'hidden',
        !((activeTheme === 'light' || activeTheme === 'duo' || activeChoice === 'light') && isSamsungForcedDark())
      );
    }

    if (notify) {
      showToast(NOTE_BG_CONFIG[activeChoice]);
    }
  }

  function isSamsungForcedDark() {
    const isSamsung = /SamsungBrowser/i.test(navigator.userAgent);
    const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return isSamsung && systemDark;
  }

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return THEME_CONFIG[saved] ? saved : 'dark';
    } catch (e) {
      return 'dark';
    }
  }

  function applyTheme(theme, { save = false, notify = false } = {}) {
    const activeTheme = THEME_CONFIG[theme] ? theme : 'dark';
    const cfg = THEME_CONFIG[activeTheme];

    if (activeTheme === 'dark') {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = activeTheme;
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    const supportedMeta = document.querySelector('meta[name="supported-color-schemes"]');
    if (themeColorMeta) themeColorMeta.setAttribute('content', cfg.themeColor);
    if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', cfg.colorScheme);
    if (supportedMeta) supportedMeta.setAttribute('content', cfg.supported);

    themeButtons.forEach((btn) => {
      const isSelected = btn.dataset.themeChoice === activeTheme;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });

    if (samsungDarkHint) {
      samsungDarkHint.classList.toggle(
        'hidden',
        !((activeTheme === 'light' || activeTheme === 'duo' || getSavedNoteBackground() === 'light') && isSamsungForcedDark())
      );
    }

    if (save) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, activeTheme);
      } catch (e) {}
    }

    if (notify) {
      showToast(cfg.toast);
    }
  }

  function switchSettingsTab(tabName) {
    const target = tabName === 'manual' ? 'manual' : 'appearance';
    settingsTabButtons.forEach((btn) => {
      const active = btn.dataset.settingsTab === target;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (settingsTabAppearance) settingsTabAppearance.classList.toggle('hidden', target !== 'appearance');
    if (settingsTabManual) settingsTabManual.classList.toggle('hidden', target !== 'manual');
  }

  function openSettingsModal() {
    closeDrawer();
    updateFolderUI();
    applyTheme(getSavedTheme(), { save: false });
    applyNoteBackground(getSavedNoteBackground(), { save: false });
    switchSettingsTab('appearance');
    if (modalSettings) modalSettings.classList.remove('hidden');
  }

  function closeSettingsModal() {
    if (modalSettings) modalSettings.classList.add('hidden');
  }

  // --- Registro do Service Worker (PWA 100% Off-line) ---

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js', { updateViaCache: 'none' })
          .then((reg) => {
            console.log('Capri Service Worker ativo com escopo:', reg.scope);
            reg.update();
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') {
                reg.update();
              }
            });
          })
          .catch((err) => {
            console.log('Falha ao registrar Service Worker:', err);
          });
      });
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    }
  }

  // --- Inicialização do App ---

  function hideLoadingScreen() {
    const loadingEl = document.getElementById('capriLoadingScreen');
    if (!loadingEl || loadingEl.classList.contains('fade-out')) return;
    loadingEl.classList.add('fade-out');
    setTimeout(() => {
      loadingEl.style.display = 'none';
    }, 320);
  }

  function init() {
    const bootStart = Date.now();
    applyTheme(getSavedTheme(), { save: false });
    applyNoteBackground(getSavedNoteBackground(), { save: false });
    loadDesktopColWidths();
    loadNotesFromStorage();
    setupEvents();
    registerServiceWorker();

    // Ativa a nota atual
    switchNote(currentNoteId);
    syncDesktopTopbarToggle();

    // Garante que a tela de loading não fique travada mesmo se IndexedDB demorar
    const maxSplashTimer = setTimeout(hideLoadingScreen, 1600);

    // Inicializa cofre local em pasta (.md) e perfil offline
    Promise.resolve(initLocalVault()).finally(() => {
      const elapsed = Date.now() - bootStart;
      const remaining = Math.max(0, 920 - elapsed);
      setTimeout(() => {
        clearTimeout(maxSplashTimer);
        hideLoadingScreen();
      }, remaining);
    });
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
