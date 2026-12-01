// server.js - Servidor Capri PWA com API de autenticação (Email + PIN) e Sincronização em Nuvem
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const NOTES_DIR = path.join(DATA_DIR, 'notes');

// Garante que os diretórios de dados existam
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(NOTES_DIR)) fs.mkdirSync(NOTES_DIR, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify({}), 'utf-8');

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function loadUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
  } catch (e) {
    return {};
  }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
}

function hashPin(email, pin) {
  return crypto.createHash('sha256').update(email.toLowerCase().trim() + ':' + String(pin).trim() + ':capri_salt_2026').digest('hex');
}

function getUserFile(email) {
  const safeId = crypto.createHash('md5').update(email.toLowerCase().trim()).digest('hex');
  return path.join(NOTES_DIR, `${safeId}.json`);
}

function getUserByToken(token) {
  if (!token) return null;
  const users = loadUsers();
  for (const email in users) {
    if (users[email].token === token) {
      return { email, ...users[email] };
    }
  }
  return null;
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload muito grande'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-auth-token',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  // Tratamento de CORS Pre-flight (OPTIONS)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-auth-token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
    });
    return res.end();
  }

  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // ==========================================
  // ROTAS DE API (/api/...)
  // ==========================================
  if (pathname.startsWith('/api/')) {
    // 1. Healthcheck
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, app: 'Capri', timestamp: Date.now() });
    }

    // 2. Autenticação Google + PIN (Entrar com o Google)
    if (pathname === '/api/auth/google' && req.method === 'POST') {
      try {
        const { email, pin, username, avatar } = await parseBody(req);
        if (!email || typeof email !== 'string' || !email.includes('@')) {
          return sendJson(res, 400, { ok: false, error: 'Digite um e-mail válido.' });
        }
        if (!pin || String(pin).trim().length < 4) {
          return sendJson(res, 400, { ok: false, error: 'O PIN deve ter no mínimo 4 números.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const pinString = String(pin).trim();
        const computedHash = hashPin(normalizedEmail, pinString);

        const users = loadUsers();
        let isNew = false;
        const token = crypto.randomBytes(32).toString('hex');

        if (!users[normalizedEmail]) {
          isNew = true;
          users[normalizedEmail] = {
            provider: 'google',
            pinHash: computedHash,
            token,
            username: (username || normalizedEmail.split('@')[0]).trim().slice(0, 30),
            avatar: avatar || '👤',
            createdAt: Date.now(),
            lastLoginAt: Date.now()
          };
        } else {
          // Se o usuário já cadastrou PIN, valida o PIN
          if (users[normalizedEmail].pinHash && users[normalizedEmail].pinHash !== computedHash) {
            return sendJson(res, 401, { ok: false, error: 'PIN incorreto. Verifique os 4 números digitados.' });
          }
          users[normalizedEmail].pinHash = computedHash;
          users[normalizedEmail].token = token;
          users[normalizedEmail].lastLoginAt = Date.now();
          if (username) users[normalizedEmail].username = username.trim().slice(0, 30);
          if (avatar) users[normalizedEmail].avatar = avatar;
        }
        saveUsers(users);

        return sendJson(res, 200, {
          ok: true,
          isNew,
          token,
          email: normalizedEmail,
          username: users[normalizedEmail].username || normalizedEmail.split('@')[0],
          avatar: users[normalizedEmail].avatar || '👤',
          message: isNew ? 'Conta criada e conectada com sucesso!' : 'Login realizado com sucesso!'
        });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message || 'Erro no servidor' });
      }
    }

    // 3. Autenticação (Login ou Criação automática via Email + PIN)
    if (pathname === '/api/auth' && req.method === 'POST') {
      try {
        const { email, pin, username, avatar } = await parseBody(req);
        if (!email || typeof email !== 'string' || !email.includes('@')) {
          return sendJson(res, 400, { ok: false, error: 'Digite um e-mail válido.' });
        }
        if (!pin || String(pin).trim().length < 4) {
          return sendJson(res, 400, { ok: false, error: 'O PIN deve ter no mínimo 4 números.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const pinString = String(pin).trim();
        const computedHash = hashPin(normalizedEmail, pinString);

        const users = loadUsers();
        let isNew = false;
        let token = '';

        if (!users[normalizedEmail]) {
          // Novo usuário: cadastra na hora
          isNew = true;
          token = crypto.randomBytes(32).toString('hex');
          users[normalizedEmail] = {
            pinHash: computedHash,
            token,
            username: (username || normalizedEmail.split('@')[0]).trim().slice(0, 30),
            avatar: avatar || '👤',
            createdAt: Date.now(),
            lastLoginAt: Date.now()
          };
          saveUsers(users);
        } else {
          // Usuário existente: verifica hash do PIN
          if (users[normalizedEmail].pinHash !== computedHash) {
            return sendJson(res, 401, { ok: false, error: 'PIN incorreto para este e-mail. Verifique os números.' });
          }
          token = crypto.randomBytes(32).toString('hex');
          users[normalizedEmail].token = token;
          users[normalizedEmail].lastLoginAt = Date.now();
          if (username) users[normalizedEmail].username = username.trim().slice(0, 30);
          if (avatar) users[normalizedEmail].avatar = avatar;
          saveUsers(users);
        }

        return sendJson(res, 200, {
          ok: true,
          isNew,
          token,
          email: normalizedEmail,
          username: users[normalizedEmail].username || normalizedEmail.split('@')[0],
          avatar: users[normalizedEmail].avatar || '👤',
          message: isNew ? 'Conta criada com sucesso!' : 'Login realizado com sucesso!'
        });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message || 'Erro no servidor' });
      }
    }
// Extrai Token de autorização para as rotas protegidas
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || req.headers['x-auth-token'] || '';
    const user = getUserByToken(token);

    if (!user) {
      return sendJson(res, 401, { ok: false, error: 'Sessão expirada ou não autenticada. Faça login novamente.' });
    }

    // 3. Obter notas do usuário (GET /api/notes)
    // Atualizar perfil do usuário (Nome de usuário e Ícone)
    if (pathname === '/api/auth/profile' && (req.method === 'POST' || req.method === 'PATCH')) {
      try {
        const { username, avatar } = await parseBody(req);
        const users = loadUsers();
        if (users[user.email]) {
          if (username && typeof username === 'string') {
            users[user.email].username = username.trim().slice(0, 30);
          }
          if (avatar && typeof avatar === 'string') {
            users[user.email].avatar = avatar;
          }
          saveUsers(users);
        }
        return sendJson(res, 200, {
          ok: true,
          username: users[user.email]?.username || user.email.split('@')[0],
          avatar: users[user.email]?.avatar || '👤',
          message: 'Perfil atualizado com sucesso!'
        });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'Erro ao atualizar perfil.' });
      }
    }

    if (pathname === '/api/notes' && req.method === 'GET') {
      const userFile = getUserFile(user.email);
      if (!fs.existsSync(userFile)) {
        return sendJson(res, 200, { ok: true, notes: [], updatedAt: 0 });
      }
      try {
        const fileContent = fs.readFileSync(userFile, 'utf-8');
        const data = JSON.parse(fileContent);
        return sendJson(res, 200, { ok: true, notes: data.notes || [], updatedAt: data.updatedAt || 0 });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'Erro ao ler notas salvas.' });
      }
    }

    // 4. Salvar notas do usuário (POST /api/notes)
    if (pathname === '/api/notes' && req.method === 'POST') {
      try {
        const { notes } = await parseBody(req);
        if (!Array.isArray(notes)) {
          return sendJson(res, 400, { ok: false, error: 'Formato inválido de notas.' });
        }
        const userFile = getUserFile(user.email);
        const record = {
          email: user.email,
          updatedAt: Date.now(),
          notes
        };
        fs.writeFileSync(userFile, JSON.stringify(record, null, 2), 'utf-8');
        return sendJson(res, 200, { ok: true, savedAt: record.updatedAt, count: notes.length });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'Erro ao salvar notas.' });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Endpoint de API não encontrado.' });
  }

  // ==========================================
  // ARQUIVOS ESTÁTICOS DO PWA
  // ==========================================
  let reqPath = decodeURI(pathname);
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

  const filePath = path.join(PUBLIC_DIR, reqPath);

  // Previne path traversal
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
      return res.end('404 Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Service-Worker-Allowed': '/'
    });

    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n======================================================`);
  console.log(`🚀 Capri PWA com Nuvem ativo em: http://localhost:${PORT}`);
  console.log(`📱 Acesso na rede local: http://192.168.29.7:${PORT}`);
  console.log(`======================================================\n`);
});
