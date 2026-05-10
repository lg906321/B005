const express = require('express');
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');
const { addPoints } = require('../utils/pointsUtils');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        
        const [tasks] = await db.query(`
            SELECT t.*, 
                   COALESCE(ut.status, 'in_progress') as user_status,
                   ut.completed_at
            FROM tasks t
            LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = ?
            WHERE t.is_active = TRUE
            ORDER BY t.id
        `, [userId]);
        
        res.json(tasks);
    } catch (err) {
        console.error('获取任务列表错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.post('/:taskId/complete', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const taskId = parseInt(req.params.taskId);
        
        const [tasks] = await db.query('SELECT * FROM tasks WHERE id = ? AND is_active = TRUE', [taskId]);
        if (tasks.length === 0) {
            return res.status(404).json({ error: '任务不存在或已下架' });
        }
        
        const task = tasks[0];
        
        const [existing] = await db.query(
            'SELECT * FROM user_tasks WHERE user_id = ? AND task_id = ?',
            [userId, taskId]
        );
        
        if (existing.length > 0 && existing[0].status === 'completed') {
            return res.status(400).json({ error: '该任务已完成' });
        }
        
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();
            
            if (existing.length === 0) {
                await connection.query(
                    'INSERT INTO user_tasks (user_id, task_id, status, completed_at) VALUES (?, ?, "completed", NOW())',
                    [userId, taskId]
                );
            } else {
                await connection.query(
                    'UPDATE user_tasks SET status = "completed", completed_at = NOW() WHERE user_id = ? AND task_id = ?',
                    [userId, taskId]
                );
            }
            
            const [userResult] = await connection.query('SELECT points FROM users WHERE id = ?', [userId]);
            const currentPoints = userResult[0].points;
            
            await connection.query(
                'INSERT INTO points_history (user_id, type, points, description) VALUES (?, ?, ?, ?)',
                [userId, 'task', task.points_reward, `完成任务：${task.name}`]
            );
            
            await connection.query(
                'UPDATE users SET points = points + ? WHERE id = ?',
                [task.points_reward, userId]
            );
            
            await connection.commit();
            
            res.json({
                message: '任务完成',
                pointsEarned: task.points_reward,
                totalPoints: currentPoints + task.points_reward
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('完成任务错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

router.get('/my', authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        
        const [userTasks] = await db.query(`
            SELECT ut.*, t.name as task_name, t.description as task_description, t.points_reward
            FROM user_tasks ut
            JOIN tasks t ON ut.task_id = t.id
            WHERE ut.user_id = ?
            ORDER BY ut.completed_at DESC, ut.created_at DESC
        `, [userId]);
        
        res.json(userTasks);
    } catch (err) {
        console.error('获取我的任务错误:', err);
        res.status(500).json({ error: '服务器错误' });
    }
});

module.exports = router;
