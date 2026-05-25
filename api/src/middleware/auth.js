const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' }
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.sub,
      tenantId: decoded.tenant_id,
      role: decoded.role
    };
    req.userId = decoded.sub;
    req.tenantId = decoded.tenant_id;

    // Set PostgreSQL session variables for RLS
    req.db = require('../utils/db');
    req.db.pool.query('SET app.tenant_id = $1', [decoded.tenant_id]);
    req.db.pool.query('SET app.user_id = $1', [decoded.sub]);

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'Access token expired' }
      });
    }
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Invalid access token' }
    });
  }
}

function roleMiddleware(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied' }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'You do not have permission to perform this action' }
      });
    }

    next();
  };
}

// Optional auth - sets req.user if token present but doesn't require it
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.sub,
      tenantId: decoded.tenant_id,
      role: decoded.role
    };
    req.userId = decoded.sub;
    req.tenantId = decoded.tenant_id;
  } catch (err) {
    // Token invalid - continue without user
  }

  next();
}

module.exports = { authMiddleware, roleMiddleware, optionalAuth, JWT_SECRET };