const jwt = require('jsonwebtoken');
const config = require('../config/config');

const authMiddleware = (req, res, next) => {
    const token = req.headers['authorization']?.replace('Bearer ', '') || req.query.token || req.session.token;
    
    if (!token) {
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ error: '未登录' });
        }
        return res.redirect('/login');
    }
    
    try {
        const decoded = jwt.verify(token, config.jwtSecret);
        req.userId = decoded.userId;
        req.username = decoded.username;
        next();
    } catch (err) {
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ error: 'token无效或已过期' });
        }
        return res.redirect('/login');
    }
};

module.exports = authMiddleware;
