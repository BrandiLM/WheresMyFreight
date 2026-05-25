const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const db = require('../utils/db');
const { JWT_SECRET, authMiddleware } = require('../middleware/auth');

// Register
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('first_name').trim().notEmpty(),
  body('last_name').trim().notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const { email, password, first_name, last_name, company_name, role = 'customer', tenant_id } = req.body;

    // Check if user exists
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: { code: 'USER_EXISTS', message: 'Email already registered' } });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const id = uuidv4();

    await db.query(
      `INSERT INTO users (id, email, password_hash, role, first_name, last_name, company_name, tenant_id, email_verified, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, true)`,
      [id, email, password_hash, role, first_name, last_name, company_name, tenant_id || null]
    );

    const accessToken = jwt.sign(
      { sub: id, tenant_id: tenant_id || null, role },
      JWT_SECRET,
      { expiresIn: '15m' }
    );
    const refreshToken = jwt.sign({ sub: id }, JWT_SECRET, { expiresIn: '7d' });

    // Store refresh token
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
      [id, hashedToken]
    );

    res.status(201).json({
      success: true,
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: { id, email, first_name, last_name, role, company_name }
      }
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Registration failed' } });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid credentials' } });
    }

    const { email, password } = req.body;

    const result = await db.query('SELECT * FROM users WHERE email = $1 AND is_active = true', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }

    // Update last login
    await db.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    const accessToken = jwt.sign(
      { sub: user.id, tenant_id: user.tenant_id, role: user.role },
      JWT_SECRET,
      { expiresIn: '15m' }
    );
    const refreshToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '7d' });

    // Store refresh token
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address) VALUES ($1, $2, NOW() + INTERVAL '7 days', $3, $4)`,
      [user.id, hashedToken, req.get('user-agent'), req.ip]
    );

    res.json({
      success: true,
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user.id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
          role: user.role,
          company_name: user.company_name,
          tenant_id: user.tenant_id
        }
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Login failed' } });
  }
});

// Refresh token
router.post('/refresh', async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_TOKEN', message: 'Refresh token required' } });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid refresh token' } });
    }

    const userResult = await db.query('SELECT * FROM users WHERE id = $1 AND is_active = true', [decoded.sub]);
    if (userResult.rows.length === 0) {
      return res.status(401).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const user = userResult.rows[0];
    const accessToken = jwt.sign(
      { sub: user.id, tenant_id: user.tenant_id, role: user.role },
      JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.json({ success: true, data: { access_token: accessToken } });
  } catch (err) {
    console.error('Refresh error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Token refresh failed' } });
  }
});

// Logout
router.post('/logout', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM refresh_tokens WHERE user_id = $1', [req.userId]);
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Logout failed' } });
  }
});

// Get current user
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, email, first_name, last_name, role, company_name, tenant_id, phone, avatar_url, created_at
       FROM users WHERE id = $1`,
      [req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to get user' } });
  }
});

// Forgot password
router.post('/forgot-password', [body('email').isEmail().normalizeEmail()], async (req, res) => {
  try {
    const { email } = req.body;
    const user = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (user.rows.length === 0) {
      // Don't reveal if user exists
      return res.json({ success: true, data: { message: 'If email exists, reset instructions will be sent' } });
    }

    const token = uuidv4();
    const hashedToken = await bcrypt.hash(token, 10);
    await db.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [user.rows[0].id, hashedToken]
    );

    // In production, send email with reset link
    console.log(`Password reset token for ${email}: ${token}`);

    res.json({ success: true, data: { message: 'If email exists, reset instructions will be sent' } });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Request failed' } });
  }
});

// Reset password
router.post('/reset-password', [
  body('token').notEmpty(),
  body('password').isLength({ min: 8 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } });
    }

    const { token, password } = req.body;
    const resetTokens = await db.query(
      `SELECT user_id FROM password_reset_tokens WHERE expires_at > NOW() AND used_at IS NULL ORDER BY created_at DESC LIMIT 1`
    );

    if (resetTokens.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid or expired reset token' } });
    }

    const userId = resetTokens.rows[0].user_id;
    const password_hash = await bcrypt.hash(password, 12);
    await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [password_hash, userId]);
    await db.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1', [userId]);

    res.json({ success: true, data: { message: 'Password reset successful' } });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Password reset failed' } });
  }
});

module.exports = router;