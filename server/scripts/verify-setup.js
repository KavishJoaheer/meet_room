const db = require('../config/database');

async function verifySetup() {
  try {
    console.log('Verifying database setup...\n');

    // Check database connection
    const connectionTest = await db.query('SELECT NOW()');
    console.log('✓ Database connection: OK');
    console.log(`  Server time: ${connectionTest.rows[0].now}\n`);

    // Check tables
    const tables = ['users', 'rooms', 'bookings', 'nfc_events'];
    for (const table of tables) {
      const result = await db.query(
        `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = $1`,
        [table]
      );
      if (result.rows[0].count === '1') {
        console.log(`✓ Table '${table}': EXISTS`);
      } else {
        console.log(`✗ Table '${table}': MISSING`);
      }
    }

    // Check default rooms
    const roomsResult = await db.query('SELECT COUNT(*) FROM rooms');
    const roomCount = parseInt(roomsResult.rows[0].count);
    console.log(`\n✓ Default rooms: ${roomCount} rooms configured`);

    if (roomCount > 0) {
      const rooms = await db.query('SELECT name, nfc_tag_id, capacity FROM rooms ORDER BY name');
      console.log('\n  Room Details:');
      rooms.rows.forEach(room => {
        console.log(`    - ${room.name} (NFC: ${room.nfc_tag_id}, Capacity: ${room.capacity})`);
      });
    }

    // Check indexes
    const indexesResult = await db.query(`
      SELECT COUNT(*) FROM pg_indexes 
      WHERE tablename IN ('bookings', 'rooms', 'nfc_events')
    `);
    console.log(`\n✓ Database indexes: ${indexesResult.rows[0].count} indexes found`);

    console.log('\n✅ Setup verification complete!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Setup verification failed:');
    console.error(error.message);
    process.exit(1);
  }
}

verifySetup();
