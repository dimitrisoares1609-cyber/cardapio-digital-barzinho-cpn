import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db/pool.js';
import { requireAuth, signToken } from '../middlewares/auth.js';
import { disconnectAdminSockets } from '../realtime/socket.js';
import { validate } from '../middlewares/validate.js';
import { accountBody, gestaoSetupBody, loginBody, passwordBody } from '../schemas.js';
import { HttpError } from '../utils/http-error.js';

const router = Router();

// Limita tentativas de login por IP para dificultar ataques de força bruta
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) =>
    res.status(429).json({
      error: { code: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas de login. Tente novamente em alguns minutos.' },
    }),
});

router.post('/login', loginLimiter, validate(loginBody), async (req, res) => {
  const { email, password, remember, area } = req.valid.body;
  const { rows } = await query('SELECT * FROM admins WHERE email = $1', [email]);
  const admin = rows[0];

  // Mesma mensagem para e-mail inexistente e senha errada (não revela quais e-mails existem)
  const ok = admin && (area !== 'gestao' || admin.role === 'gestao') && (await bcrypt.compare(password, admin.password_hash));
  if (!ok) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos');
  }

  const token = signToken(admin, { remember });
  res.json({
    token,
    admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
  });
});

// Gestão: já existe a conta do dono? (a tela mostra o login ou o primeiro acesso)
router.get('/gestao', async (_req, res) => {
  const { rows } = await query("SELECT 1 FROM admins WHERE role = 'gestao' LIMIT 1");
  res.json({ configurada: rows.length > 0 });
});

// Primeiro acesso da gestão: cria o login do dono. Só funciona uma vez e exige o painel logado.
router.post('/gestao', requireAuth, loginLimiter, validate(gestaoSetupBody), async (req, res) => {
  const { email, password } = req.valid.body;
  const exists = await query("SELECT 1 FROM admins WHERE role = 'gestao' LIMIT 1");
  if (exists.rows.length) throw new HttpError(409, 'ALREADY_CONFIGURED', 'O login da gestão já foi criado. Use a tela de login.');
  const taken = await query('SELECT 1 FROM admins WHERE email = $1', [email]);
  if (taken.rows.length) throw new HttpError(409, 'EMAIL_IN_USE', 'Esse e-mail já é usado no painel', [{ field: 'email', message: 'Esse e-mail já é usado no painel. Use outro.' }]);
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    "INSERT INTO admins (name, email, password_hash, role) VALUES ('Gestão', $1, $2, 'gestao') RETURNING id, name, email, role",
    [email, hash],
  );
  res.status(201).json({ token: signToken(rows[0], { remember: true }), admin: rows[0] });
});

// Troca a senha do admin logado. As sessões abertas em outros aparelhos são encerradas.
router.post('/password', requireAuth, loginLimiter, validate(passwordBody), async (req, res) => {
  const { currentPassword, newPassword } = req.valid.body;
  const { rows } = await query('SELECT * FROM admins WHERE id = $1', [req.admin.id]);
  const admin = rows[0];
  if (!admin || !(await bcrypt.compare(currentPassword, admin.password_hash))) {
    throw new HttpError(400, 'INVALID_PASSWORD', 'Senha atual incorreta', [{ field: 'currentPassword', message: 'Senha atual incorreta' }]);
  }

  const hash = await bcrypt.hash(newPassword, 12);
  // Arredonda para o segundo seguinte: o token novo (emitido agora) continua válido e os antigos caem
  await query("UPDATE admins SET password_hash = $1, password_changed_at = date_trunc('second', now()) WHERE id = $2", [hash, admin.id]);
  disconnectAdminSockets(admin.id);
  res.json({ token: signToken(admin, { remember: req.admin.rem }), admin: { id: admin.id, name: admin.name, email: admin.email } });
});

// Minha conta: troca o e-mail de login e/ou a senha. Trocar a senha encerra as sessões dos outros aparelhos.
router.post('/account', requireAuth, loginLimiter, validate(accountBody), async (req, res) => {
  const { currentPassword, email, newPassword } = req.valid.body;
  const { rows } = await query('SELECT * FROM admins WHERE id = $1', [req.admin.id]);
  const admin = rows[0];
  if (!admin || !(await bcrypt.compare(currentPassword, admin.password_hash))) {
    throw new HttpError(400, 'INVALID_PASSWORD', 'Senha atual incorreta', [{ field: 'currentPassword', message: 'Senha atual incorreta' }]);
  }
  if (email !== admin.email) {
    const taken = await query('SELECT 1 FROM admins WHERE email = $1 AND id <> $2', [email, admin.id]);
    if (taken.rows.length) throw new HttpError(409, 'EMAIL_IN_USE', 'Esse e-mail já é usado por outra conta', [{ field: 'email', message: 'Esse e-mail já é usado por outra conta' }]);
  }

  if (newPassword) {
    const hash = await bcrypt.hash(newPassword, 12);
    await query("UPDATE admins SET email = $1, password_hash = $2, password_changed_at = date_trunc('second', now()) WHERE id = $3", [email, hash, admin.id]);
    disconnectAdminSockets(admin.id);
  } else {
    await query('UPDATE admins SET email = $1 WHERE id = $2', [email, admin.id]);
  }
  const updated = { id: admin.id, name: admin.name, email };
  res.json({ token: signToken(updated, { remember: req.admin.rem }), admin: updated, passwordChanged: !!newPassword });
});

// Renova o login de quem está usando o painel: a tela aberta no bar não cai no meio do expediente.
// Aparelho largado sem uso continua expirando sozinho (12h depois do último uso).
router.post('/refresh', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id, name, email FROM admins WHERE id = $1', [req.admin.id]);
  if (!rows[0]) throw new HttpError(401, 'UNAUTHORIZED', 'Sessão inválida');
  res.json({ token: signToken(rows[0], { remember: req.admin.rem }), admin: rows[0] });
});

router.get('/me', requireAuth, (req, res) => {
  const { id, name, email, exp } = req.admin;
  res.json({ admin: { id, name, email }, expiresAt: new Date(exp * 1000).toISOString() });
});

export default router;
