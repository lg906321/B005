const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const config = require('../config/config');

const router = express.Router();

router.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: '用户名和密码不能为空' });
        }
        
        if (username.length < 3 || username.length > 50) {
            return res.status(400).json({ error: '用户名长度应在3-50个字符之间' });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ error: '密码长度至少为6个字符' });
        }
        
        const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existing.length > 0) {
            return res.status(400).json({ error: '用户名已存在' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashedPassword]
        );
        
        res.status(201).json({ message: '注册成功', userId: result.insertId });
    } catch (err) {
        console.error('注册错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: '用户名和密码不能为空' });
        }
        
        const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
        if (users.length === 0) {
            return res.status(400).json({ error: '用户名或密码错误' });
        }
        
        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);
        
        if (!isMatch) {
            return res.status(400).json({ error: '用户名或密码错误' });
        }
        
        const token = jwt.sign(
            { userId: user.id, username: user.username },
            config.jwtSecret,
            { expiresIn: config.jwtExpiresIn }
        );
        
        req.session.token = token;
        
        res.json({ 
            message: '登录成功', 
            token,
            user: {
                id: user.id,
                username: user.username,
                points: user.points
            }
        });
    } catch (err) {
        console.error('登录错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ message: '已退出登录' });
});

module.exports = router;
