/**
 * Diagnostic script to check nfc_events table schema
 * Run with: node scripts/check-nfc-schema.js
 */

const db = require('../config/database');

async function checkSchema() {
  try {
    console.log('🔍 Checking nfc_events table schema...\n');

    // Check if table exists
    const tableCheck = await db.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'nfc_events'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ Table nfc_events does not exist!');
      return;
    }
    console.log('✅ Table nfc_events exists\n');

    // Get column information
    const columns = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'nfc_events'
      ORDER BY ordinal_position;
    `);

    console.log('📋 Column schema:');
    console.log('─'.repeat(60));
    columns.rows.forEach(col => {
      console.log(`  ${col.column_name.padEnd(20)} ${col.data_type.padEnd(20)} nullable: ${col.is_nullable}`);
    });
    console.log('─'.repeat(60));
    console.log();

    // Check for foreign key constraints
    const fkCheck = await db.query(`
      SELECT
        tc.constraint_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = 'nfc_events';
    `);

    if (fkCheck.rows.length > 0) {
      console.log('🔗 Foreign key constraints:');
      fkCheck.rows.forEach(fk => {
        console.log(`  ${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}`);
      });
      console.log();
    }

    // Check row count
    const count = await db.query('SELECT COUNT(*) as count FROM nfc_events');
    console.log(`📊 Total rows in nfc_events: ${count.rows[0].count}\n`);

    // Check if booking_id column exists
    const bookingIdExists = columns.rows.some(col => col.column_name === 'booking_id');
    if (!bookingIdExists) {
      console.log('❌ Column "booking_id" NOT FOUND!');
      console.log('   Available columns:', columns.rows.map(c => c.column_name).join(', '));
    } else {
      console.log('✅ Column "booking_id" exists');
    }

    // Test insert (will be rolled back)
    console.log('\n🧪 Testing insert (will rollback)...');
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const testResult = await client.query(`
        INSERT INTO nfc_events (room_id, user_id, booking_id, event_type, nfc_tag_id)
        VALUES (1, 1, 1, 'check_in', 'TEST_TAG')
        RETURNING *;
      `);
      console.log('✅ Test insert successful:', testResult.rows[0]);
      await client.query('ROLLBACK');
      console.log('✅ Test insert rolled back\n');
    } catch (testError) {
      await client.query('ROLLBACK');
      console.log('❌ Test insert failed:', testError.message);
      console.log('   Error code:', testError.code);
      console.log('   Error detail:', testError.detail);
      console.log('   Error hint:', testError.hint);
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('❌ Error checking schema:', error);
  } finally {
    await db.end();
  }
}

checkSchema();
