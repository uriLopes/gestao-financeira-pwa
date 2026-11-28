// app.js - Capri Engine
// Minimalist PWA Personal Finance (Samsung Notes OLED style)

(function () {
  'use strict';

  // --- Constantes e Configurações ---
  const STORAGE_KEY = 'financas_notes_v1';
  const ACTIVE_NOTE_KEY = 'financas_active_note_id';

  // Template inicial caso o usuário abra pela primeira vez
  const DEFAULT_INITIAL_NOTE = {
    id: 'note_' + Date.now(),
    title: 'Nov. 2026',
    content: `-> Recebido (R$: 5.350,00)
• Salário Líquido: 5.000,00
• Rendimentos CDB: 350,00

-> Gastos Essenciais (R$: 2.600,00)
• Aluguel: 1.400,00
• Supermercado: 850,00
• Internet e Celular: 120,00
• Conta de Luz: 230,00

-> Lazer e Estilo de Vida (R$: 225,00)
• Restaurante fim de semana: 180,00
• Cinema: 45,00

-> Reserva e Investimentos (R$: 1.000,00)
• Aporte Tesouro Selic: 1.000,00`,
    updatedAt: Date.now()
  };

  // --- Estado da Aplicação ---
  let notes = [];
  let currentNoteId = null;
  let isUpdatingFromParser = false; // Evita loop de eventos no input
  let undoHistory = [];
  let currentView = 'editor'; // 'editor' | 'cards'

  // --- Elementos do DOM ---
  const editor = document.getElementById('editor');
  const currentNoteTitle = document.getElementById('currentNoteTitle');
  const summaryContent = document.getElementById('summaryContent');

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
  const btnDuplicateNote = document.getElementById('btnDuplicateNote');
  const btnCopyClean = document.getElementById('btnCopyClean');
  const btnClearCurrent = document.getElementById('btnClearCurrent');
  const btnExportBackup = document.getElementById('btnExportBackup');
  const btnImportBackup = document.getElementById('btnImportBackup');
  const fileInputBackup = document.getElementById('fileInputBackup');

  // Top quick dropdown
  const btnMore = document.getElementById('btnMore');
  const quickMenuDropdown = document.getElementById('quickMenuDropdown');
  const qmenuNewNote = document.getElementById('qmenuNewNote');
  const qmenuDuplicate = document.getElementById('qmenuDuplicate');
  const qmenuCopy = document.getElementById('qmenuCopy');
  const qmenuExport = document.getElementById('qmenuExport');

  // Modais
  const modalNewNote = document.getElementById('modalNewNote');
  const inputNewNoteTitle = document.getElementById('inputNewNoteTitle');
  const btnCancelNewNote = document.getElementById('btnCancelNewNote');
  const btnConfirmNewNote = document.getElementById('btnConfirmNewNote');

  const modalDuplicate = document.getElementById('modalDuplicate');
  const inputDupTitle = document.getElementById('inputDupTitle');
  const btnCancelDup = document.getElementById('btnCancelDup');
  const btnConfirmDup = document.getElementById('btnConfirmDup');

  // Auth & Cloud Elements (Google / Firebase)
  const authLoggedOut = document.getElementById('authLoggedOut');
  const authLoggedIn = document.getElementById('authLoggedIn');
  const btnGoogleSignIn = document.getElementById('btnGoogleSignIn');
  const btnSignOut = document.getElementById('btnSignOut');
  const userAvatar = document.getElementById('userAvatar');
  const userName = document.getElementById('userName');
  const userEmail = document.getElementById('userEmail');
  const syncDot = document.getElementById('syncDot');
  const syncText = document.getElementById('syncText');
  const authOfflineText = document.getElementById('authOfflineText');

  // Modal Firebase Setup
  const modalFirebaseSetup = document.getElementById('modalFirebaseSetup');
  const inputFirebaseConfig = document.getElementById('inputFirebaseConfig');
  const btnCancelFirebaseSetup = document.getElementById('btnCancelFirebaseSetup');
  const btnSaveFirebaseSetup = document.getElementById('btnSaveFirebaseSetup');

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
    const sum = parsedData.summary;

    // Atualiza barra de rodapé
    if (sum.hasRecebido) {
      const saldoClass = sum.saldoLiquido >= 0 ? 'positive' : 'negative';
      summaryContent.innerHTML = `
        <div class="summary-item">
          <span class="summary-label">Recebido</span>
          <span class="summary-value income">R$ ${formatBRL(sum.totalRecebido)}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Despesas</span>
          <span class="summary-value expense">R$ ${formatBRL(sum.totalDespesas)}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Saldo</span>
          <span class="summary-value ${saldoClass}">R$ ${formatBRL(sum.saldoLiquido)}</span>
        </div>
      `;
    } else {
      summaryContent.innerHTML = `
        <div class="summary-item">
          <span class="summary-label">Total de Gastos</span>
          <span class="summary-value expense">R$ ${formatBRL(sum.totalGeral)}</span>
        </div>
      `;
    }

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

  // --- Serviço de Nuvem e Autenticação (Firebase Google Auth + Firestore) ---
  let currentUser = null;
  let isFirebaseReady = false;
  let firestoreDb = null;
  let cloudSyncUnsubscribe = null;
  let cloudSaveTimer = null;
  let lastLocalSaveTime = 0;

  function getStoredFirebaseConfig() {
    try {
      const stored = localStorage.getItem('capri_firebase_config');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {}
    return window.FIREBASE_CONFIG || null;
  }

  function isConfigValid(cfg) {
    return (
      cfg &&
      cfg.apiKey &&
      typeof cfg.apiKey === 'string' &&
      !cfg.apiKey.includes('SUA_API_KEY') &&
      !cfg.apiKey.includes('EXEMPLO') &&
      cfg.projectId &&
      !cfg.projectId.includes('seu-projeto')
    );
  }

  function initFirebase() {
    if (typeof firebase === 'undefined') {
      console.log('[Capri Cloud] Firebase SDK aguardando inicialização.');
      return;
    }

    const cfg = getStoredFirebaseConfig();
    if (!isConfigValid(cfg)) {
      updateAuthUI(null);
      return;
    }

    try {
      if (!firebase.apps || !firebase.apps.length) {
        firebase.initializeApp(cfg);
      }

      firestoreDb = firebase.firestore();
      firestoreDb.enablePersistence({ synchronizeTabs: true }).catch(() => {});

      firebase.auth().onAuthStateChanged((user) => {
        handleAuthStateChanged(user);
      });

      isFirebaseReady = true;
      console.log('[Capri Cloud] Firebase conectado com sucesso!');
    } catch (err) {
      console.warn('[Capri Cloud] Falha ao inicializar Firebase:', err);
    }
  }

  function handleAuthStateChanged(user) {
    currentUser = user;
    updateAuthUI(user);

    if (user) {
      startCloudSync(user);
      showToast(`Conectado como ${user.displayName || user.email}!`);
    } else {
      stopCloudSync();
    }
  }

  function updateAuthUI(user) {
    if (user) {
      if (authLoggedOut) authLoggedOut.classList.add('hidden');
      if (authLoggedIn) authLoggedIn.classList.remove('hidden');
      if (userAvatar) userAvatar.src = user.photoURL || 'assets/icon-192.png';
      if (userName) userName.textContent = user.displayName || 'Usuário Google';
      if (userEmail) userEmail.textContent = user.email || '';
      setSyncStatus('synced', 'Sincronizado na nuvem');
    } else {
      if (authLoggedIn) authLoggedIn.classList.add('hidden');
      if (authLoggedOut) authLoggedOut.classList.remove('hidden');
      if (authOfflineText) {
        const cfg = getStoredFirebaseConfig();
        authOfflineText.textContent = isConfigValid(cfg) ? 'Modo local (desconectado)' : 'Modo local (off-line)';
      }
    }
  }

  function setSyncStatus(state, text) {
    if (syncDot) {
      syncDot.className = `sync-dot ${state}`;
    }
    if (syncText) {
      syncText.textContent = text;
    }
  }

  function startCloudSync(user) {
    if (!firestoreDb || !user) return;

    if (cloudSyncUnsubscribe) {
      cloudSyncUnsubscribe();
    }

    setSyncStatus('syncing', 'Conectando à nuvem...');

    const userDocRef = firestoreDb.collection('capri_users').doc(user.uid);

    cloudSyncUnsubscribe = userDocRef.onSnapshot(
      (doc) => {
        if (doc.exists) {
          const data = doc.data();
          if (data && Array.isArray(data.notes) && data.notes.length > 0) {
            if (!data.updatedAt || data.updatedAt > lastLocalSaveTime) {
              notes = data.notes;
              saveNotesToStorageLocalOnly();
              const found = notes.find((n) => n.id === currentNoteId);
              currentNoteId = found ? found.id : notes[0].id;
              const active = getActiveNote();
              if (active) {
                currentNoteTitle.textContent = active.title;
                editor.value = active.content;
                const parsed = processDocument(active.content, 0, 0);
                updateUI(parsed);
              }
              renderDrawerNotesList();
            }
          }
        } else {
          uploadNotesToCloudDirect(userDocRef);
        }
        setSyncStatus('synced', 'Sincronizado na nuvem');
      },
      (err) => {
        console.warn('[Capri Cloud] Erro no listener Firestore:', err);
        setSyncStatus('offline', 'Modo off-line');
      }
    );
  }

  function stopCloudSync() {
    if (cloudSyncUnsubscribe) {
      cloudSyncUnsubscribe();
      cloudSyncUnsubscribe = null;
    }
  }

  function uploadNotesToCloudDirect(docRef) {
    if (!docRef || !notes) return;
    docRef
      .set(
        {
          notes: notes,
          updatedAt: Date.now(),
          userEmail: currentUser ? currentUser.email : '',
          userName: currentUser ? currentUser.displayName : ''
        },
        { merge: true }
      )
      .catch((err) => {
        console.warn('[Capri Cloud] Falha ao enviar notas iniciais:', err);
      });
  }

  function syncNotesToCloudDebounced() {
    if (!currentUser || !firestoreDb) return;

    setSyncStatus('syncing', 'Sincronizando...');
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      const docRef = firestoreDb.collection('capri_users').doc(currentUser.uid);
      const now = Date.now();
      lastLocalSaveTime = now;
      docRef
        .set(
          {
            notes: notes,
            updatedAt: now,
            userEmail: currentUser.email || '',
            userName: currentUser.displayName || ''
          },
          { merge: true }
        )
        .then(() => {
          setSyncStatus('synced', 'Sincronizado na nuvem');
        })
        .catch((err) => {
          console.warn('[Capri Cloud] Erro ao sincronizar notas:', err);
          setSyncStatus('offline', 'Off-line (salvo local)');
        });
    }, 600);
  }

  function handleGoogleSignIn() {
    const cfg = getStoredFirebaseConfig();
    if (!isConfigValid(cfg)) {
      openModalFirebaseSetup();
      return;
    }

    if (!isFirebaseReady) {
      initFirebase();
    }

    if (typeof firebase === 'undefined' || !firebase.auth) {
      showToast('Firebase indisponível no momento.');
      return;
    }

    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    firebase
      .auth()
      .signInWithPopup(provider)
      .catch((err) => {
        console.warn('Popup falhou ou bloqueado, tentando redirect:', err);
        if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
          firebase
            .auth()
            .signInWithRedirect(provider)
            .catch((e) => {
              alert('Não foi possível autenticar com o Google: ' + e.message);
            });
        } else if (err.code !== 'auth/popup-closed-by-user') {
          alert('Erro ao entrar com Google: ' + err.message);
        }
      });
  }

  function handleSignOut() {
    if (typeof firebase !== 'undefined' && firebase.auth) {
      firebase
        .auth()
        .signOut()
        .then(() => {
          showToast('Desconectado. Suas notas continuam salvas no dispositivo.');
        });
    }
  }

  function openModalFirebaseSetup() {
    closeDrawer();
    if (inputFirebaseConfig) {
      const stored = localStorage.getItem('capri_firebase_config');
      inputFirebaseConfig.value = stored || '';
    }
    if (modalFirebaseSetup) {
      modalFirebaseSetup.classList.remove('hidden');
    }
  }

  function handleSaveFirebaseSetup() {
    const raw = inputFirebaseConfig.value.trim();
    if (!raw) {
      alert('Por favor, informe suas credenciais do Firebase.');
      return;
    }

    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      const apiKey = (raw.match(/apiKey:\s*["']([^"']+)["']/) || [])[1];
      const authDomain = (raw.match(/authDomain:\s*["']([^"']+)["']/) || [])[1];
      const projectId = (raw.match(/projectId:\s*["']([^"']+)["']/) || [])[1];
      const storageBucket = (raw.match(/storageBucket:\s*["']([^"']+)["']/) || [])[1];
      const appId = (raw.match(/appId:\s*["']([^"']+)["']/) || [])[1];

      if (apiKey && projectId) {
        parsed = { apiKey, authDomain, projectId, storageBucket, appId };
      }
    }

    if (!parsed || !parsed.apiKey) {
      alert('Formato inválido. Copie o objeto firebaseConfig do Console do Firebase.');
      return;
    }

    localStorage.setItem('capri_firebase_config', JSON.stringify(parsed));
    if (modalFirebaseSetup) modalFirebaseSetup.classList.add('hidden');
    showToast('Configuração salva! Conectando...');
    initFirebase();
    setTimeout(() => {
      handleGoogleSignIn();
    }, 400);
  }

  let saveDebounceTimer = null;
  function saveCurrentNoteDebounced() {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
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

    // Clique no Resumo do Rodapé (alterna para Cards Dashboard)
    safeOn(summaryContent, 'click', () => {
      toggleView();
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

    // Ações do Drawer
    safeOn(btnNewNoteDrawer, 'click', openModalNewNote);
    safeOn(btnDuplicateNote, 'click', openModalDuplicate);
    safeOn(btnCopyClean, 'click', copyCleanText);

    safeOn(btnClearCurrent, 'click', () => {
      if (confirm('Deseja limpar todos os lançamentos desta nota? Os cabeçalhos das seções serão mantidos.')) {
        const lines = editor.value.split('\n');
        const preserved = lines.filter((l) => l.startsWith('->'));
        editor.value = preserved.join('\n\n• ');
        handleEditorInput();
        closeDrawer();
        showToast('Lançamentos limpos.');
      }
    });

    safeOn(btnExportBackup, 'click', exportBackupJSON);
    safeOn(btnImportBackup, 'click', () => {
      if (fileInputBackup) fileInputBackup.click();
    });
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

    // Autenticação Google & Nuvem (Firebase)
    safeOn(btnGoogleSignIn, 'click', handleGoogleSignIn);
    safeOn(btnSignOut, 'click', handleSignOut);

    // Modal Firebase Setup
    safeOn(btnCancelFirebaseSetup, 'click', () => {
      if (modalFirebaseSetup) modalFirebaseSetup.classList.add('hidden');
    });
    safeOn(btnSaveFirebaseSetup, 'click', handleSaveFirebaseSetup);
  }

  // --- Registro do Service Worker (PWA 100% Off-line) ---

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            console.log('Capri Service Worker ativo com escopo:', reg.scope);
          })
          .catch((err) => {
            console.log('Falha ao registrar Service Worker:', err);
          });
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

    // Inicializa Firebase se configurado
    initFirebase();
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
