const express = require('express');
const db = require('../config/db');
const config = require('../config/config');
const authMiddleware = require('../middleware/auth');
const { addPoints } = require('../utils/pointsUtils');

const router = express.Router();

router.post('/sign-in', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const today = new Date().toISOString().split('T')[0];
        
        const [users] = await db.query('SELECT last_sign_in, points FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const user = users[0];
        
        if (user.last_sign_in && user.last_sign_in.toISOString().split('T')[0] === today) {
            return res.status(400).json({ error: '今日已签到' });
        }
        
        const pointsEarned = config.dailySignInPoints;
        await addPoints(userId, pointsEarned, 'sign_in', '每日签到');
        
        await db.query('UPDATE users SET last_sign_in = ? WHERE id = ?', [today, userId]);
        
        res.json({
            message: '签到成功',
            pointsEarned,
            totalPoints: user.points + pointsEarned
        });
    } catch (err) {
        console.error('签到错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.get('/sign-in/status', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const today = new Date().toISOString().split('T')[0];
        
        const [users] = await db.query('SELECT last_sign_in, points FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const user = users[0];
        const hasSignedToday = user.last_sign_in && user.last_sign_in.toISOString().split('T')[0] === today;
        
        res.json({
            hasSignedToday,
            lastSignIn: user.last_sign_in,
            totalPoints: user.points
        });
    } catch (err) {
        console.error('查询签到状态错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.get('/history', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        
        const [count] = await db.query(
            'SELECT COUNT(*) as total FROM points_history WHERE user_id = ?',
            [userId]
        );
        
        const [history] = await db.query(
            `SELECT id, type, points, description, created_at 
             FROM points_history 
             WHERE user_id = ? 
             ORDER BY created_at DESC 
             LIMIT ? OFFSET ?`,
            [userId, limit, offset]
        );
        
        res.json({
            data: history,
            total: count[0].total,
            page,
            limit,
            totalPages: Math.ceil(count[0].total / limit)
        });
    } catch (err) {
        console.error('查询积分流水错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

module.exports = router;
