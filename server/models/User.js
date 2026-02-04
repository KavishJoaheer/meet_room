const db = require('../config/database');

/**
 * User model. Do not expose password_hash in any API response;
 * use toSafe() when returning user data to clients.
 */
class User {
  /**
   * Returns a safe user object for API responses (id, email, name, role).
   * Never includes password_hash.
   */
  static toSafe(user) {
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || 'user'
    };
  }

  static async create(userData) {
    const { email, name, password_hash, role = 'user' } = userData;
    const result = await db.query(
      'INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email, name, password_hash, role]
    );
    return result.rows[0];
  }

  static async getById(id) {
    const result = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows[0];
  }

  static async getByEmail(email) {
    console.log('[User.getByEmail] Looking up email:', email);
    try {
      const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      console.log('[User.getByEmail] Query result:', result.rows.length > 0 ? 'Found user' : 'No user found');
      if (result.rows.length > 0) {
        const user = result.rows[0];
        console.log('[User.getByEmail] User details:', {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          hasPasswordHash: !!user.password_hash,
          passwordHashLength: user.password_hash ? user.password_hash.length : 0
        });
      }
      return result.rows[0];
    } catch (error) {
      console.error('[User.getByEmail] Database error:', error.message);
      console.error('[User.getByEmail] Error stack:', error.stack);
      throw error;
    }
  }

  static async getAll() {
    const result = await db.query(
      'SELECT id, email, name, role, created_at, updated_at FROM users ORDER BY name'
    );
    return result.rows;
  }

  static async getOrCreate(email, name) {
    let user = await this.getByEmail(email);
    if (!user) {
      user = await this.create({ email, name, password_hash: null });
    }
    return user;
  }
}

module.exports = User;
