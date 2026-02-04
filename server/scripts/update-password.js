/**
 * Utility script to update a user's password hash in the database
 * 
 * Usage: node server/scripts/update-password.js <email> <new-password>
 * Example: node server/scripts/update-password.js admin@gmail.com "password 123"
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/database');

async function updatePassword(email, newPassword) {
  try {
    console.log(`\n[UPDATE PASSWORD] Starting password update for: ${email}`);
    
    // Check if user exists
    const userResult = await db.query('SELECT id, email, name FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      console.error(`❌ User not found: ${email}`);
      process.exit(1);
    }
    
    const user = userResult.rows[0];
    console.log(`✅ User found: ${user.name} (ID: ${user.id})`);
    
    // Generate new password hash
    console.log(`\n[UPDATE PASSWORD] Generating new password hash...`);
    console.log(`[UPDATE PASSWORD] Password length: ${newPassword.length}`);
    console.log(`[UPDATE PASSWORD] Password contains space: ${newPassword.includes(' ')}`);
    
    const passwordHash = await bcrypt.hash(newPassword, 10);
    console.log(`✅ Password hash generated (length: ${passwordHash.length})`);
    console.log(`[UPDATE PASSWORD] Hash preview: ${passwordHash.substring(0, 30)}...`);
    
    // Update database
    console.log(`\n[UPDATE PASSWORD] Updating database...`);
    await db.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE email = $2',
      [passwordHash, email]
    );
    
    console.log(`✅ Password updated successfully!`);
    console.log(`\n[UPDATE PASSWORD] You can now login with:`);
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${JSON.stringify(newPassword)}`);
    
    // Verify the hash works
    console.log(`\n[UPDATE PASSWORD] Verifying hash...`);
    const verifyResult = await bcrypt.compare(newPassword, passwordHash);
    if (verifyResult) {
      console.log(`✅ Hash verification successful!`);
    } else {
      console.error(`❌ Hash verification failed! This should not happen.`);
    }
    
    process.exit(0);
  } catch (error) {
    console.error(`\n❌ Error updating password:`, error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Get command line arguments
const email = process.argv[2];
const newPassword = process.argv[3];

if (!email || !newPassword) {
  console.error('Usage: node server/scripts/update-password.js <email> <new-password>');
  console.error('Example: node server/scripts/update-password.js admin@gmail.com "password 123"');
  process.exit(1);
}

updatePassword(email, newPassword);
