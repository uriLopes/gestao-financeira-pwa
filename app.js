// app.js - Capri Engine
// Minimalist PWA Personal Finance (Samsung Notes OLED style)

(function () {
  'use strict';

  // --- Constantes e Configurações ---
  const STORAGE_KEY = 'financas_notes_v1';
  const ACTIVE_NOTE_KEY = 'financas_active_note_id';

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

  // --- Elementos do DOM ---
  const editor = document.getElementById('editor');
  const currentNoteTitle = document.getElementById('currentNoteTitle');

  // Visões
  const editorView = document.getElementById('editorView');
  const cardsView = document.getElementById('cardsView');
  const btnToggleView = document.getElementById('btnToggleView');
  const iconCards = document.getElementById('iconCards');
  const iconEditor = document.getElementById('iconEditor');

  // Cards Dashboard
  const heroBalanceValue = document.getElementById('heroBalanceValue');
  const heroIncome = document.getElementById('heroIncome');
  const heroExpense = document.getElementById('heroExpense');
  const heroMonthBadge = document.getElementById('heroMonthBadge');
  const cardsList = document.getElementById('cardsList');

  // Drawer
  const btnMenu = document.getElementById('btnMenu');
  const drawer = document.getElementById('drawer');
  const drawerOverlay = document.getElementById('drawerOverlay');
  const btnCloseDrawer = document.getElementById('btnCloseDrawer');
  const notesList = document.getElementById('notesList');
  const btnNewNoteDrawer = document.getElementById('btnNewNoteDrawer');
  const fileInputBackup = document.getElementById('fileInputBackup');

  // Top quick dropdown
  const btnMore = document.getElementById('btnMore');
  const quickMenuDropdown = document.getElementById('quickMenuDropdown');
  const qmenuNewNote = document.getElementById('qmenuNewNote');
  const qmenuDuplicate = document.getElementById('qmenuDuplicate');
  const qmenuCopy = document.getElementById('qmenuCopy');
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

  // Auth & Cloud Elements (Google / Capri Cloud)
  const authLoggedOut = document.getElementById('authLoggedOut');
  const authLoggedIn = document.getElementById('authLoggedIn');
  const btnKimiGoogleAuth = document.getElementById('btnKimiGoogleAuth');
  const btnOpenUserProfile = document.getElementById('btnOpenUserProfile');
  const drawerUserAvatar = document.getElementById('drawerUserAvatar');
  const drawerUserName = document.getElementById('drawerUserName');

  // Stepper Google Connect (3 Etapas)
  const modalGoogleConnect = document.getElementById('modalGoogleConnect');
  const stepIndicator1 = document.getElementById('stepIndicator1');
  const stepIndicator2 = document.getElementById('stepIndicator2');
  const stepIndicator3 = document.getElementById('stepIndicator3');
  const stepLine1 = document.getElementById('stepLine1');
  const stepLine2 = document.getElementById('stepLine2');
  const googleStep1 = document.getElementById('googleStep1');
  const googleStep2 = document.getElementById('googleStep2');
  const googleStep3 = document.getElementById('googleStep3');
  const inputGoogleEmail = document.getElementById('inputGoogleEmail');
  const btnCancelGoogleModal = document.getElementById('btnCancelGoogleModal');
  const btnStep1Next = document.getElementById('btnStep1Next');
  const inputGooglePin = document.getElementById('inputGooglePin');
  const btnStep2Back = document.getElementById('btnStep2Back');
  const btnStep2Next = document.getElementById('btnStep2Next');
  const step3AvatarPreview = document.getElementById('step3AvatarPreview');
  const step3AvatarPresets = document.getElementById('step3AvatarPresets');
  const fileAvatarStep3 = document.getElementById('fileAvatarStep3');
  const inputStep3Username = document.getElementById('inputStep3Username');
  const btnStep3Back = document.getElementById('btnStep3Back');
  const btnConfirmGoogleModal = document.getElementById('btnConfirmGoogleModal');
  const googleAuthError = document.getElementById('googleAuthError');

  // Modal Perfil do Usuário
  const modalUserProfile = document.getElementById('modalUserProfile');
  const profileCurrentAvatar = document.getElementById('profileCurrentAvatar');
  const profileConnectedEmail = document.getElementById('profileConnectedEmail');
  const inputProfileUsername = document.getElementById('inputProfileUsername');
  const profileAvatarPresets = document.getElementById('profileAvatarPresets');
  const fileAvatarProfile = document.getElementById('fileAvatarProfile');
  const profileMsgError = document.getElementById('profileMsgError');
  const btnSaveProfile = document.getElementById('btnSaveProfile');
  const btnSignOutProfile = document.getElementById('btnSignOutProfile');
  const btnCloseProfileModal = document.getElementById('btnCloseProfileModal');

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
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2400);
  }

  // --- Parser de Números e Linhas ---

  function parseNumberFromLine(line) {
    const trimmed = line.trim();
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
        currentSec = {
          lineIndex: i,
          rawName: headerMatch[1].trim(),
          cleanName: capitalizeWords(headerMatch[1].trim()),
          total: 0,
          items: []
        };
        sections.push(currentSec);
      } else if (currentSec) {
        const val = parseNumberFromLine(line);
        if (val !== null) {
          currentSec.total += val;
          const cleanDesc = line.replace(/^\s*•\s*/, '').replace(/[:\s][^:]*$/, '').trim();
          currentSec.items.push({
            desc: cleanDesc || 'Item',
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
    let totalDespesas = 0;
    let totalGeral = 0;

    for (const s of sections) {
      totalGeral += s.total;
      const norm = s.cleanName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (norm === 'recebido' || norm === 'receita' || norm === 'receitas' || norm === 'entradas') {
        hasRecebido = true;
        totalRecebido += s.total;
      } else {
        totalDespesas += s.total;
      }
    }

    const saldoLiquido = totalRecebido - totalDespesas;

    return {
      text: processedText,
      selStart: newSelStart,
      selEnd: newSelEnd,
      sections,
      summary: {
        totalGeral,
        hasRecebido,
        totalRecebido,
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
    // Atualiza Dashboard em Cards
    updateCardsView(parsedData);
  }

  function updateCardsView(parsedData) {
    const sum = parsedData.summary;
    const activeNote = getActiveNote();
    heroMonthBadge.textContent = activeNote ? activeNote.title : '';

    if (sum.hasRecebido) {
      heroBalanceValue.textContent = `R$ ${formatBRL(sum.saldoLiquido)}`;
      heroBalanceValue.className = `hero-value ${sum.saldoLiquido >= 0 ? 'positive' : 'negative'}`;
      heroIncome.textContent = `R$ ${formatBRL(sum.totalRecebido)}`;
      heroExpense.textContent = `R$ ${formatBRL(sum.totalDespesas)}`;
    } else {
      heroBalanceValue.textContent = `R$ ${formatBRL(sum.totalGeral)}`;
      heroBalanceValue.className = 'hero-value';
      heroIncome.textContent = 'R$ 0,00';
      heroExpense.textContent = `R$ ${formatBRL(sum.totalGeral)}`;
    }

    // Renderiza cada seção como um Card
    if (!parsedData.sections.length) {
      cardsList.innerHTML = `
        <div class="category-card" style="text-align: center; color: var(--text-dim); padding: 24px;">
          Nenhuma seção criada ainda.<br>Volte ao editor e digite <code>//nome</code> para começar.
        </div>
      `;
      return;
    }

    const totalDespesas = sum.totalDespesas > 0 ? sum.totalDespesas : 1;

    const cardsHTML = parsedData.sections.map((sec) => {
      const norm = sec.cleanName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const isIncome = norm === 'recebido' || norm === 'receita' || norm === 'receitas' || norm === 'entradas';
      const pct = isIncome ? 100 : Math.min(100, Math.round((sec.total / totalDespesas) * 100));

      const itemsRows = sec.items.map((it) => `
        <div class="category-item-row">
          <span class="category-item-desc">• ${escapeHTML(it.desc)}</span>
          <span class="category-item-val">R$ ${formatBRL(it.val)}</span>
        </div>
      `).join('');

      return `
        <div class="category-card">
          <div class="category-card-header">
            <span class="category-title">${escapeHTML(sec.cleanName)}</span>
            <span class="category-total">${isIncome ? '+' : ''}R$ ${formatBRL(sec.total)}</span>
          </div>
          <div class="category-progress-bar">
            <div class="category-progress-fill" style="width: ${pct}%; ${isIncome ? 'background-color: var(--accent-blue);' : ''}"></div>
          </div>
          <div class="category-items-list">
            ${itemsRows || '<div style="font-size: 12px; color: var(--text-dim);">Sem lançamentos</div>'}
          </div>
        </div>
      `;
    }).join('');

    cardsList.innerHTML = cardsHTML;
  }

  // --- Manipulação do Editor (Teclado e Comandos) ---

  function handleEditorInput() {
    if (isUpdatingFromParser) return;

    const raw = editor.value;
    const selStart = editor.selectionStart;
    const selEnd = editor.selectionEnd;

    const parsed = processDocument(raw, selStart, selEnd);

    if (parsed.text !== raw) {
      isUpdatingFromParser = true;
      editor.value = parsed.text;
      editor.setSelectionRange(parsed.selStart, parsed.selEnd);
      isUpdatingFromParser = false;
    }

    updateUI(parsed);
    saveCurrentNoteDebounced();
  }

  function handleEditorKeyDown(e) {
    const text = editor.value;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;

    // Encontra a linha atual
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = text.indexOf('\n', start);
    if (lineEnd === -1) lineEnd = text.length;
    const currentLine = text.substring(lineStart, lineEnd);

    // 1. Comando // seguido de nome ao pressionar ENTER ou ESPAÇO
    if (e.key === 'Enter' || e.key === ' ') {
      const slashMatch = currentLine.match(/^\/\/\s*(.+)$/);
      if (slashMatch) {
        e.preventDefault();
        const secName = capitalizeWords(slashMatch[1]);
        const headerText = `-> ${secName} (R$: 0,00)`;

        if (e.key === 'Enter') {
          // Transforma e já adiciona nova linha com bullet •
          const replacement = headerText + '\n• ';
          replaceTextRange(lineStart, lineEnd, replacement, lineStart + replacement.length);
        } else {
          // Espaço: transforma a linha e posiciona o cursor no fim
          replaceTextRange(lineStart, lineEnd, headerText, lineStart + headerText.length);
        }
        handleEditorInput();
        return;
      }
    }

    // 2. Comportamento inteligente de ENTER
    if (e.key === 'Enter') {
      const trimmedLine = currentLine.trim();

      // Caso A: Linha com apenas o bullet vazio '•' -> apaga o marcador e pula linha limpa
      if (trimmedLine === '•') {
        e.preventDefault();
        replaceTextRange(lineStart, lineEnd, '\n', lineStart + 1);
        handleEditorInput();
        return;
      }

      // Caso B: Linha que é um cabeçalho (-> ...) ou já tem bullet (• ...) -> insere • na próxima linha
      if (currentLine.startsWith('->') || currentLine.startsWith('•')) {
        e.preventDefault();
        const insertBullet = '\n• ';
        replaceTextRange(start, end, insertBullet, start + insertBullet.length);
        handleEditorInput();
        return;
      }
    }

    // 3. Comportamento inteligente de BACKSPACE em bullet vazio
    if (e.key === 'Backspace' && start === end) {
      if (currentLine === '• ' && start === lineStart + 2) {
        e.preventDefault();
        replaceTextRange(lineStart, lineEnd, '', lineStart);
        handleEditorInput();
        return;
      }
    }
  }

  function replaceTextRange(from, to, newText, newCursorPos) {
    const text = editor.value;
    const before = text.substring(0, from);
    const after = text.substring(to);
    editor.value = before + newText + after;
    editor.setSelectionRange(newCursorPos, newCursorPos);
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
    } else {
      // Limpa qualquer resquício de anotações fictícias antigas na primeira nota
      notes.forEach((n) => {
        if (n.content && (n.content.includes('Rendimentos CDB') || n.content.includes('Salário Líquido') || n.content.includes('Recebido (R$: 5.350,00)'))) {
          n.content = '';
        }
      });
      saveNotesToStorageLocalOnly();
    }

    const savedActiveId = localStorage.getItem(ACTIVE_NOTE_KEY);
    const found = notes.find((n) => n.id === savedActiveId);
    currentNoteId = found ? found.id : notes[0].id;
  }

  function saveNotesToStorageLocalOnly() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error('Erro ao salvar notas no localStorage:', e);
    }
  }

  function saveNotesToStorage() {
    saveNotesToStorageLocalOnly();
    syncNotesToCloudDebounced();
  }

  // --- Serviço de Nuvem e Autenticação (Capri Cloud: Email + PIN) ---
  const AUTH_STORAGE_KEY = 'capri_auth_session';
  const PROD_API_ORIGIN = 'https://capri-app-production.up.railway.app';
  const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? PROD_API_ORIGIN
    : '';
  let authSession = null;
  let cloudSaveTimer = null;
  let lastCloudUpdatedAt = 0;
  let isPushingCloud = false;
  let isFetchingCloud = false;

  function setSyncStatus(state, text) {
    // Mantida para compatibilidade de logs/estado sem depender de elemento removido do drawer
    if (state === 'offline') {
      console.warn('[Capri Sync]', text);
    }
  }

  function getStoredAuthSession() {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  }

  function saveAuthSession(session) {
    authSession = session;
    if (session) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }

  function renderAvatarElement(element, avatar) {
    if (!element) return;
    if (!avatar) {
      element.innerHTML = '👤';
      return;
    }
    if (avatar.startsWith('data:image/') || avatar.startsWith('assets/') || avatar.startsWith('http')) {
      element.innerHTML = `<img src="${avatar}" alt="Avatar">`;
    } else {
      element.innerHTML = avatar;
    }
  }

  function updateAuthUI(session) {
    if (session && session.token) {
      if (authLoggedOut) authLoggedOut.classList.add('hidden');
      if (authLoggedIn) authLoggedIn.classList.remove('hidden');
      const displayName = session.username || (session.email ? session.email.split('@')[0] : 'Usuário');
      if (drawerUserName) drawerUserName.textContent = displayName;
      renderAvatarElement(drawerUserAvatar, session.avatar || 'assets/avatars/avatar-1.jpg');
    } else {
      if (authLoggedIn) authLoggedIn.classList.add('hidden');
      if (authLoggedOut) authLoggedOut.classList.remove('hidden');
    }
  }

  // --- Sequência do Modal Google / Gmail (3 Etapas) ---
  let currentGoogleStep = 1;
  let selectedStep3Avatar = 'assets/avatars/avatar-1.jpg';
  let selectedProfileAvatar = 'assets/avatars/avatar-1.jpg';

  function setGoogleStep(step) {
    currentGoogleStep = step;
    if (googleAuthError) googleAuthError.classList.add('hidden');

    if (googleStep1) googleStep1.classList.toggle('hidden', step !== 1);
    if (googleStep2) googleStep2.classList.toggle('hidden', step !== 2);
    if (googleStep3) googleStep3.classList.toggle('hidden', step !== 3);

    if (stepIndicator1) {
      stepIndicator1.className = `step-dot ${step === 1 ? 'active' : (step > 1 ? 'completed' : '')}`;
    }
    if (stepLine1) {
      stepLine1.className = `step-line ${step >= 2 ? 'active' : ''}`;
    }
    if (stepIndicator2) {
      stepIndicator2.className = `step-dot ${step === 2 ? 'active' : (step > 2 ? 'completed' : '')}`;
    }
    if (stepLine2) {
      stepLine2.className = `step-line ${step >= 3 ? 'active' : ''}`;
    }
    if (stepIndicator3) {
      stepIndicator3.className = `step-dot ${step === 3 ? 'active' : ''}`;
    }

    if (step === 1) {
      setTimeout(() => inputGoogleEmail && inputGoogleEmail.focus(), 80);
    } else if (step === 2) {
      setTimeout(() => inputGooglePin && inputGooglePin.focus(), 80);
    } else if (step === 3) {
      if (inputGoogleEmail && inputStep3Username && !inputStep3Username.value) {
        const emailVal = inputGoogleEmail.value.trim();
        const prefix = emailVal.split('@')[0] || 'Usuário';
        inputStep3Username.value = prefix.charAt(0).toUpperCase() + prefix.slice(1);
      }
      setTimeout(() => inputStep3Username && inputStep3Username.focus(), 80);
    }
  }

  function openGoogleModal() {
    closeDrawer();
    if (modalGoogleConnect) {
      modalGoogleConnect.classList.remove('hidden');
      if (inputGoogleEmail) inputGoogleEmail.value = '';
      if (inputGooglePin) inputGooglePin.value = '';
      if (inputStep3Username) inputStep3Username.value = '';
      selectedStep3Avatar = 'assets/avatars/avatar-1.jpg';
      renderAvatarElement(step3AvatarPreview, selectedStep3Avatar);
      if (step3AvatarPresets) {
        step3AvatarPresets.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.getAttribute('data-avatar') === selectedStep3Avatar);
        });
      }
      setGoogleStep(1);
    }
  }

  function closeGoogleModal() {
    if (modalGoogleConnect) modalGoogleConnect.classList.add('hidden');
  }

  function handleStep1Next() {
    const email = inputGoogleEmail ? inputGoogleEmail.value.trim() : '';
    if (!email || !email.includes('@') || !email.includes('.')) {
      if (googleAuthError) {
        googleAuthError.textContent = 'Informe um e-mail válido do Gmail.';
        googleAuthError.classList.remove('hidden');
      }
      return;
    }
    setGoogleStep(2);
  }

  function handleStep2Next() {
    const pin = inputGooglePin ? inputGooglePin.value.trim() : '';
    if (!pin || pin.length < 4) {
      if (googleAuthError) {
        googleAuthError.textContent = 'Digite seu PIN de 4 números.';
        googleAuthError.classList.remove('hidden');
      }
      return;
    }
    setGoogleStep(3);
  }

  async function handleGoogleConnectSubmit() {
    const email = inputGoogleEmail ? inputGoogleEmail.value.trim() : '';
    const pin = inputGooglePin ? inputGooglePin.value.trim() : '';
    const username = inputStep3Username ? inputStep3Username.value.trim() : (email.split('@')[0] || 'Usuário');
    const avatar = selectedStep3Avatar || 'assets/avatars/avatar-1.jpg';

    if (!email || !email.includes('@')) {
      setGoogleStep(1);
      if (googleAuthError) {
        googleAuthError.textContent = 'Informe um e-mail válido.';
        googleAuthError.classList.remove('hidden');
      }
      return;
    }

    if (!pin || pin.length < 4) {
      setGoogleStep(2);
      if (googleAuthError) {
        googleAuthError.textContent = 'Digite seu PIN de 4 números.';
        googleAuthError.classList.remove('hidden');
      }
      return;
    }

    if (btnConfirmGoogleModal) {
      btnConfirmGoogleModal.disabled = true;
      btnConfirmGoogleModal.textContent = 'Conectando...';
    }

    try {
      const res = await fetch(`${API_BASE}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, pin, username, avatar })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (googleAuthError) {
          googleAuthError.textContent = data.error || 'Erro ao conectar.';
          googleAuthError.classList.remove('hidden');
        }
        return;
      }

      saveAuthSession({
        email: data.email,
        token: data.token,
        username: data.username || username,
        avatar: data.avatar || avatar,
        provider: 'google'
      });
      updateAuthUI(authSession);
      closeGoogleModal();
      showToast(data.message || `Bem-vindo, ${data.username || username}!`);

      await fetchCloudNotesOnLogin();
    } catch (err) {
      if (googleAuthError) {
        googleAuthError.textContent = 'Servidor indisponível no momento.';
        googleAuthError.classList.remove('hidden');
      }
    } finally {
      if (btnConfirmGoogleModal) {
        btnConfirmGoogleModal.disabled = false;
        btnConfirmGoogleModal.textContent = 'Concluir';
      }
    }
  }

  // --- Modal Perfil do Usuário ---
  function openUserProfileModal() {
    closeDrawer();
    if (!authSession) return;
    if (modalUserProfile) {
      selectedProfileAvatar = authSession.avatar || 'assets/avatars/avatar-1.jpg';
      if (profileConnectedEmail) profileConnectedEmail.textContent = authSession.email || '';
      if (inputProfileUsername) inputProfileUsername.value = authSession.username || authSession.email.split('@')[0] || '';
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
  }

  function closeUserProfileModal() {
    if (modalUserProfile) modalUserProfile.classList.add('hidden');
  }

  async function handleSaveProfile() {
    if (!authSession || !authSession.token) return;
    const newUsername = inputProfileUsername ? inputProfileUsername.value.trim() : '';
    if (!newUsername) {
      if (profileMsgError) {
        profileMsgError.textContent = 'Informe um nome de usuário válido.';
        profileMsgError.classList.remove('hidden');
      }
      return;
    }

    if (btnSaveProfile) {
      btnSaveProfile.disabled = true;
      btnSaveProfile.textContent = 'Salvando...';
    }

    try {
      const res = await fetch(`${API_BASE}/api/auth/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authSession.token}`
        },
        body: JSON.stringify({
          username: newUsername,
          avatar: selectedProfileAvatar
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (profileMsgError) {
          profileMsgError.textContent = data.error || 'Erro ao salvar perfil.';
          profileMsgError.classList.remove('hidden');
        }
        return;
      }

      authSession.username = data.username || newUsername;
      authSession.avatar = data.avatar || selectedProfileAvatar;
      saveAuthSession(authSession);
      updateAuthUI(authSession);
      closeUserProfileModal();
      showToast('Perfil atualizado com sucesso!');
    } catch (err) {
      if (profileMsgError) {
        profileMsgError.textContent = 'Erro ao conectar ao servidor.';
        profileMsgError.classList.remove('hidden');
      }
    } finally {
      if (btnSaveProfile) {
        btnSaveProfile.disabled = false;
        btnSaveProfile.textContent = 'Salvar Alterações';
      }
    }
  }

  function setupAvatarUpload(fileInput, onAvatarLoaded) {
    if (!fileInput) return;
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Por favor, selecione um arquivo de imagem.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target.result;
        onAvatarLoaded(dataUrl);
      };
      reader.readAsDataURL(file);
    });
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

  function applyNotesToUI() {
    if (!Array.isArray(notes) || notes.length === 0) return;
    const found = notes.find((n) => n.id === currentNoteId);
    currentNoteId = found ? found.id : notes[0].id;
    const active = getActiveNote();
    if (active) {
      currentNoteTitle.textContent = active.title;
      if (editor.value !== active.content) {
        const cursorPos = editor.selectionStart;
        editor.value = active.content;
        try { editor.setSelectionRange(cursorPos, cursorPos); } catch (e) {}
      }
      const parsed = processDocument(active.content, 0, 0);
      updateUI(parsed);
    }
    renderDrawerNotesList();
  }

  async function fetchCloudNotesOnLogin(options = {}) {
    const initialSync = options.initialSync !== false;
    if (!authSession || !authSession.token || isFetchingCloud) return;
    if (!initialSync && (cloudSaveTimer || saveDebounceTimer || isPushingCloud)) return;

    isFetchingCloud = true;
    setSyncStatus('syncing', 'Buscando notas...');
    try {
      const res = await fetch(`${API_BASE}/api/notes`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authSession.token}`
        }
      });

      if (res.status === 401) {
        saveAuthSession(null);
        updateAuthUI(null);
        showToast('Sessão expirada. Entre novamente para sincronizar.');
        return;
      }

      const data = await res.json();
      if (res.ok && data.ok && Array.isArray(data.notes)) {
        if (data.notes.length > 0) {
          if (!initialSync) {
            if (data.updatedAt && data.updatedAt <= lastCloudUpdatedAt) return;
            notes = data.notes;
            lastCloudUpdatedAt = data.updatedAt || Date.now();
            saveNotesToStorageLocalOnly();
            applyNotesToUI();
          } else {
            const localHasOnlyEmptyDefault = notes.length === 1 && (!notes[0].content || !notes[0].content.trim());
            if (localHasOnlyEmptyDefault) {
              notes = data.notes;
              lastCloudUpdatedAt = data.updatedAt || Date.now();
              saveNotesToStorageLocalOnly();
              applyNotesToUI();
            } else {
              const mergedMap = new Map();
              data.notes.forEach((cn) => mergedMap.set(cn.id, cn));
              let localAddedOrNewer = false;
              notes.forEach((ln) => {
                if (!ln.content || !ln.content.trim()) return;
                const existing = mergedMap.get(ln.id);
                if (!existing || (ln.updatedAt || 0) > (existing.updatedAt || 0)) {
                  mergedMap.set(ln.id, ln);
                  localAddedOrNewer = true;
                }
              });
              notes = Array.from(mergedMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              if (notes.length === 0) notes = data.notes;
              lastCloudUpdatedAt = data.updatedAt || Date.now();
              saveNotesToStorageLocalOnly();
              applyNotesToUI();
              if (localAddedOrNewer) {
                await pushNotesToCloud();
              }
            }
          }
          setSyncStatus('synced', 'Notas carregadas da nuvem');
        } else if (initialSync && notes.some((n) => n.content && n.content.trim())) {
          await pushNotesToCloud();
        }
      }
    } catch (err) {
      console.warn('Erro ao carregar notas da nuvem:', err);
      setSyncStatus('offline', 'Off-line (usando notas locais)');
    } finally {
      isFetchingCloud = false;
    }
  }

  async function pushNotesToCloud() {
    if (!authSession || !authSession.token) return;
    isPushingCloud = true;
    setSyncStatus('syncing', 'Salvando na nuvem...');
    try {
      const res = await fetch(`${API_BASE}/api/notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authSession.token}`
        },
        body: JSON.stringify({ notes })
      });

      if (res.status === 401) {
        saveAuthSession(null);
        updateAuthUI(null);
        showToast('Sessão expirada. Entre novamente para sincronizar.');
        return;
      }

      const data = await res.json();
      if (res.ok && data.ok) {
        lastCloudUpdatedAt = data.savedAt || Date.now();
        setSyncStatus('synced', 'Sincronizado na nuvem');
      } else {
        setSyncStatus('offline', 'Erro ao salvar na nuvem');
      }
    } catch (err) {
      setSyncStatus('offline', 'Off-line (salvo local)');
    } finally {
      isPushingCloud = false;
    }
  }

  function syncNotesToCloudDebounced() {
    if (!authSession || !authSession.token) return;
    clearTimeout(cloudSaveTimer);
    setSyncStatus('syncing', 'Salvando...');
    cloudSaveTimer = setTimeout(() => {
      cloudSaveTimer = null;
      pushNotesToCloud();
    }, 600);
  }

  function handleSignOut() {
    closeUserProfileModal();
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
    lastCloudUpdatedAt = 0;
    saveAuthSession(null);
    updateAuthUI(null);
    showToast('Desconectado. Suas notas continuam salvas no dispositivo.');
  }

  function initCloudSession() {
    authSession = getStoredAuthSession();
    updateAuthUI(authSession);
    if (authSession && authSession.token) {
      fetchCloudNotesOnLogin({ initialSync: true });
    }

    window.addEventListener('focus', () => {
      if (authSession && authSession.token) {
        fetchCloudNotesOnLogin({ initialSync: false });
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && authSession && authSession.token) {
        fetchCloudNotesOnLogin({ initialSync: false });
      }
    });
    window.addEventListener('online', () => {
      if (authSession && authSession.token) {
        fetchCloudNotesOnLogin({ initialSync: true });
      }
    });
    setInterval(() => {
      if (!document.hidden && authSession && authSession.token) {
        fetchCloudNotesOnLogin({ initialSync: false });
      }
    }, 15000);
  }

  let saveDebounceTimer = null;
  function saveCurrentNoteDebounced() {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveDebounceTimer = null;
      const active = getActiveNote();
      if (active) {
        active.content = editor.value;
        active.updatedAt = Date.now();
        saveNotesToStorage();
        renderDrawerNotesList();
      }
    }, 250);
  }

  function getActiveNote() {
    return notes.find((n) => n.id === currentNoteId);
  }

  function switchNote(noteId) {
    currentNoteId = noteId;
    localStorage.setItem(ACTIVE_NOTE_KEY, currentNoteId);
    const active = getActiveNote();
    if (!active) return;

    currentNoteTitle.textContent = active.title;
    editor.value = active.content;

    // Processa inicialmente
    const parsed = processDocument(active.content, 0, 0);
    editor.value = parsed.text;
    updateUI(parsed);

    renderDrawerNotesList();
    closeDrawer();
    closeQuickMenu();
  }

  function renderDrawerNotesList() {
    notesList.innerHTML = '';
    notes.forEach((note) => {
      const item = document.createElement('div');
      item.className = `note-item ${note.id === currentNoteId ? 'active' : ''}`;

      // Extrai somatório rápido da nota
      const parsed = processDocument(note.content, 0, 0);
      const sumText = parsed.summary.hasRecebido
        ? `Saldo: R$ ${formatBRL(parsed.summary.saldoLiquido)}`
        : `Total: R$ ${formatBRL(parsed.summary.totalGeral)}`;

      item.innerHTML = `
        <div class="note-item-info">
          <span class="note-item-title">${escapeHTML(note.title)}</span>
          <span class="note-item-sub">${sumText}</span>
        </div>
        ${
          notes.length > 1
            ? `<button class="note-item-del" title="Excluir Nota" data-id="${note.id}">&times;</button>`
            : ''
        }
      `;

      item.addEventListener('click', (e) => {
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

  function createNewNote(title) {
    const cleanTitle = title.trim() || 'Nova Nota';
    const newNote = {
      id: 'note_' + Date.now(),
      title: cleanTitle,
      content: '',
      updatedAt: Date.now()
    };

    notes.unshift(newNote);
    saveNotesToStorage();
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

    const newNote = {
      id: 'note_' + Date.now(),
      title: newTitle.trim() || 'Cópia ' + current.title,
      content: duplicatedContent || current.content,
      updatedAt: Date.now()
    };

    notes.unshift(newNote);
    saveNotesToStorage();
    switchNote(newNote.id);
    showToast(`Mês duplicado como "${newNote.title}"!`);
  }

  function deleteNote(noteId) {
    if (notes.length <= 1) {
      showToast('Não é possível excluir a única nota existente.');
      return;
    }
    const note = notes.find((n) => n.id === noteId);
    if (!confirm(`Deseja realmente excluir a nota "${note ? note.title : ''}"?`)) return;

    notes = notes.filter((n) => n.id !== noteId);
    saveNotesToStorage();

    if (currentNoteId === noteId) {
      switchNote(notes[0].id);
    } else {
      renderDrawerNotesList();
    }
    showToast('Nota excluída.');
  }

  function copyCleanText() {
    const text = editor.value;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        showToast('Texto limpo copiado para a área de transferência!');
      })
      .catch(() => {
        showToast('Erro ao copiar texto.');
      });
  }

  // --- Backup e Restauração JSON ---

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
    reader.onload = function (e) {
      try {
        const imported = JSON.parse(e.target.result);
        if (!Array.isArray(imported)) {
          throw new Error('Formato inválido.');
        }
        if (confirm(`Importar ${imported.length} nota(s) do arquivo? Seus dados atuais serão substituídos pelo backup.`)) {
          notes = imported;
          saveNotesToStorage();
          switchNote(notes[0].id);
          showToast('Backup restaurado com sucesso!');
        }
      } catch (err) {
        alert('Erro ao importar arquivo JSON: formato inválido.');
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

  function toggleView() {
    if (currentView === 'editor') {
      currentView = 'cards';
      editorView.classList.remove('active');
      cardsView.classList.add('active');
      iconCards.classList.add('hidden');
      iconEditor.classList.remove('hidden');
      // Processa e atualiza cards
      const parsed = processDocument(editor.value, 0, 0);
      updateCardsView(parsed);
    } else {
      currentView = 'editor';
      cardsView.classList.remove('active');
      editorView.classList.add('active');
      iconEditor.classList.add('hidden');
      iconCards.classList.remove('hidden');
      editor.focus();
    }
  }

  function safeOn(el, event, handler) {
    if (el) {
      el.addEventListener(event, handler);
    }
  }

  // --- Registro de Eventos da Interface ---

  function setupEvents() {
    // Editor
    safeOn(editor, 'input', handleEditorInput);
    safeOn(editor, 'keydown', handleEditorKeyDown);

    // Alternar Visão no Header
    safeOn(btnToggleView, 'click', toggleView);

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

    safeOn(btnConfirmDup, 'click', () => {
      const title = inputDupTitle ? inputDupTitle.value.trim() : '';
      const mode = document.querySelector('input[name="dupMode"]:checked')?.value || 'keepHeadersOnly';
      if (modalDuplicate) modalDuplicate.classList.add('hidden');
      duplicateCurrentNote(title, mode);
    });

    safeOn(inputDupTitle, 'keydown', (e) => {
      if (e.key === 'Enter' && btnConfirmDup) btnConfirmDup.click();
    });

    // Autenticação Google / Gmail (3 Etapas) & Perfil
    safeOn(btnKimiGoogleAuth, 'click', openGoogleModal);
    safeOn(btnCancelGoogleModal, 'click', closeGoogleModal);
    safeOn(btnStep1Next, 'click', handleStep1Next);
    safeOn(inputGoogleEmail, 'keydown', (e) => {
      if (e.key === 'Enter') handleStep1Next();
    });

    safeOn(btnStep2Back, 'click', () => setGoogleStep(1));
    safeOn(btnStep2Next, 'click', handleStep2Next);
    safeOn(inputGooglePin, 'keydown', (e) => {
      if (e.key === 'Enter') handleStep2Next();
    });

    safeOn(btnStep3Back, 'click', () => setGoogleStep(2));
    safeOn(btnConfirmGoogleModal, 'click', handleGoogleConnectSubmit);
    safeOn(inputStep3Username, 'keydown', (e) => {
      if (e.key === 'Enter') handleGoogleConnectSubmit();
    });

    setupPresetGrid(step3AvatarPresets, (avatar) => {
      selectedStep3Avatar = avatar;
      renderAvatarElement(step3AvatarPreview, avatar);
    });
    setupAvatarUpload(fileAvatarStep3, (dataUrl) => {
      selectedStep3Avatar = dataUrl;
      renderAvatarElement(step3AvatarPreview, dataUrl);
      if (step3AvatarPresets) {
        step3AvatarPresets.querySelectorAll('.avatar-choice-btn').forEach((b) => b.classList.remove('active'));
      }
    });

    // Perfil do Usuário (aberto ao clicar no nome/ícone no hambúrguer)
    safeOn(btnOpenUserProfile, 'click', openUserProfileModal);
    safeOn(btnCloseProfileModal, 'click', closeUserProfileModal);
    safeOn(btnSaveProfile, 'click', handleSaveProfile);
    safeOn(btnSignOutProfile, 'click', handleSignOut);
    setupPresetGrid(profileAvatarPresets, (avatar) => {
      selectedProfileAvatar = avatar;
      renderAvatarElement(profileCurrentAvatar, avatar);
    });
    setupAvatarUpload(fileAvatarProfile, (dataUrl) => {
      selectedProfileAvatar = dataUrl;
      renderAvatarElement(profileCurrentAvatar, dataUrl);
      if (profileAvatarPresets) {
        profileAvatarPresets.querySelectorAll('.avatar-choice-btn').forEach((b) => b.classList.remove('active'));
      }
    });
  }

  // --- Registro do Service Worker (PWA 100% Off-line) ---

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            console.log('Capri Service Worker ativo com escopo:', reg.scope);
            reg.update();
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

  function init() {
    loadNotesFromStorage();
    setupEvents();
    registerServiceWorker();

    // Ativa a nota atual
    switchNote(currentNoteId);

    // Inicializa sessão de nuvem Capri
    initCloudSession();
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
