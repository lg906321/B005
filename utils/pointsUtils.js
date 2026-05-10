const db = require('../config/db');

const addPoints = async (userId, points, type, description) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        
        await connection.query('UPDATE users SET points = points + ? WHERE id = ?', [points, userId]);
        await connection.query(
            'INSERT INTO points_history (user_id, type, points, description) VALUES (?, ?, ?, ?)',
            [userId, type, points, description]
        );
        
        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

module.exports = {
    addPoints
};
