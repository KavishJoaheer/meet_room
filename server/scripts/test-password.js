/**
 * Utility script to test if a password matches a user's stored hash
 * 
 * Usage: node server/scripts/test-password.js <email> <password-to-test>
 * Example: node server/scripts/test-password.js admin@gmail.com "password 123"
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/database');

async function testPassword(email, passwordToTest) {
  try {
    console.log(`\n[TEST PASSWORD] Testing password for: ${email}`);
    
    // Get user and password hash
    const userResult = await db.query(
      'SELECT id, email, name, password_hash FROM users WHERE email = $1',
      [email]
    );
    
    if (userResult.rows.length === 0) {
      console.error(`❌ User not found: ${email}`);
      process.exit(1);
    }
    
    const user = userResult.rows[0];
    console.log(`✅ User found: ${user.name} (ID: ${user.id})`);
    
    if (!user.password_hash) {
      console.error(`❌ User has no password hash set`);
      process.exit(1);
    }
    
    console.log(`\n[TEST PASSWORD] Stored hash length: ${user.password_hash.length}`);
    console.log(`[TEST PASSWORD] Stored hash preview: ${user.password_hash.substring(0, 30)}...`);
    
    console.log(`\n[TEST PASSWORD] Testing password...`);
    console.log(`[TEST PASSWORD] Password to test: ${JSON.stringify(passwordToTest)}`);
    console.log(`[TEST PASSWORD] Password length: ${passwordToTest.length}`);
    console.log(`[TEST PASSWORD] Password contains space: ${passwordToTest.includes(' ')}`);
    
    const isValid = await bcrypt.compare(passwordToTest, user.password_hash);
    
    console.log(`\n${isValid ? '✅' : '❌'} Password match: ${isValid}`);
    
    if (isValid) {
      console.log(`\n✅ The password "${passwordToTest}" matches the stored hash!`);
    } else {
      console.log(`\n❌ The password "${passwordToTest}" does NOT match the stored hash.`);
      console.log(`\n💡 To update the password, run:`);
      console.log(`   node server/scripts/update-password.js ${email} "${passwordToTest}"`);
    }
    
    process.exit(isValid ? 0 : 1);
  } catch (error) {
    console.error(`\n❌ Error testing password:`, error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Get command line arguments
const email = process.argv[2];
const passwordToTest = process.argv[3];

if (!email || !passwordToTest) {
  console.error('Usage: node server/scripts/test-password.js <email> <password-to-test>');
  console.error('Example: node server/scripts/test-password.js admin@gmail.com "password 123"');
  process.exit(1);
}

testPassword(email, passwordToTest);
