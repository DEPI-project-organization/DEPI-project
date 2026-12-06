import { pool } from '../../src/config/database.js';
import { hashPassword } from '../../src/utils/password.js';

function requireSeedPassword(name) {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

async function seed() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const studentPasswordHash = await hashPassword(requireSeedPassword('SEED_STUDENT_PASSWORD'));
    const adminPasswordHash = await hashPassword(requireSeedPassword('SEED_ADMIN_PASSWORD'));

    const { rows: studentRows } = await client.query(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'student')
        ON CONFLICT (email) DO NOTHING
        RETURNING id
      `,
      ['أحمد محمد', 'student@university.com', studentPasswordHash]
    );

    const { rows: adminRows } = await client.query(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'admin')
        ON CONFLICT (email) DO NOTHING
        RETURNING id
      `,
      ['مسؤول النظام', 'admin@university.com', adminPasswordHash]
    );

    let studentId;
    let adminId;

    if (studentRows.length > 0) {
      studentId = studentRows[0].id;
    } else {
      const { rows } = await client.query('SELECT id FROM users WHERE email = $1', [
        'student@university.com',
      ]);
      studentId = rows[0].id;
    }

    if (adminRows.length > 0) {
      adminId = adminRows[0].id;
    } else {
      const { rows } = await client.query('SELECT id FROM users WHERE email = $1', [
        'admin@university.com',
      ]);
      adminId = rows[0].id;
    }

    const rooms = [
      { name: 'قاعة المحاضرات الكبرى', capacity: 120, features: 'عارضات عرض، نظام صوت، تكييف' },
      { name: 'قاعة الاجتماعات A', capacity: 20, features: 'طاولة اجتماعات، شاشة، سبورة ذكية' },
      { name: 'معمل الحاسب', capacity: 40, features: '40 جهاز حاسب، إنترنت، تكييف' },
    ];

    for (const room of rooms) {
      await client.query(
        `
          INSERT INTO rooms (name, capacity, features)
          VALUES ($1, $2, $3)
          ON CONFLICT (name) DO NOTHING
        `,
        [room.name, room.capacity, room.features]
      );
    }

    const { rows: roomRows } = await client.query('SELECT id, name FROM rooms ORDER BY id');
    const roomByName = new Map(roomRows.map((room) => [room.name, room.id]));

    const { rows: existingReports } = await client.query(
      'SELECT COUNT(*)::int AS count FROM reports WHERE user_id = $1',
      [studentId]
    );

    if (existingReports[0].count === 0) {
      const { rows: reportRows } = await client.query(
        `
          INSERT INTO reports (user_id, type, location, description, image_url, status, reject_reason)
          VALUES
            ($1, 'ac', 'المبنى A - قاعة 3', 'المكيف متوقف منذ أمس ولا يعمل', NULL, 'in_progress', NULL),
            ($1, 'furniture', 'المكتبة المركزية', 'أرجل كرسي مكسورة وغير آمنة للجلوس', NULL, 'done', NULL),
            ($1, 'electricity', 'قاعة الاجتماعات A', 'نقطة كهرباء إضافية تحتاج تركيب', NULL, 'new', NULL),
            ($1, 'internet', 'معمل الحاسب', 'سرعة الإنترنت منخفضة جداً في المعمل', NULL, 'rejected', 'المشكلة خارج نطاق صيانة الجامعة')
          RETURNING id, status
        `,
        [studentId]
      );

      const doneReport = reportRows.find((row) => row.status === 'done');

      if (doneReport) {
        await client.query(
          `
            INSERT INTO report_ratings (report_id, user_id, stars, comment)
            VALUES ($1, $2, 4, 'تم الإصلاح بسرعة ممتازة')
          `,
          [doneReport.id, studentId]
        );
      }

      const inProgressReport = reportRows.find((row) => row.status === 'in_progress');

      if (inProgressReport) {
        await client.query(
          `
            INSERT INTO report_comments (report_id, user_id, text)
            VALUES ($1, $2, 'تم إرسال فريق الصيانة للمعاينة')
          `,
          [inProgressReport.id, adminId]
        );
      }
    }

    const { rows: existingBookings } = await client.query(
      'SELECT COUNT(*)::int AS count FROM bookings WHERE user_id = $1',
      [studentId]
    );

    if (existingBookings[0].count === 0) {
      const hallId = roomByName.get('قاعة المحاضرات الكبرى');
      const meetingId = roomByName.get('قاعة الاجتماعات A');
      const labId = roomByName.get('معمل الحاسب');

      await client.query(
        `
          INSERT INTO bookings (room_id, user_id, date, start_time, end_time, reason, status, reject_reason)
          VALUES
            ($1, $2, CURRENT_DATE + 3, '10:00', '12:00', 'عرض مشروع التخرج', 'pending', NULL),
            ($3, $2, CURRENT_DATE + 5, '08:00', '10:00', 'اجتماع نادي البرمجة', 'approved', NULL),
            ($4, $2, CURRENT_DATE + 1, '14:00', '16:00', 'ورشة تدريبية', 'rejected', 'القاعة محجوزة بالفعل في هذا الموعد')
        `,
        [hallId, studentId, meetingId, labId]
      );
    }

    const { rows: existingAnnouncements } = await client.query(
      'SELECT COUNT(*)::int AS count FROM announcements WHERE user_id = $1',
      [studentId]
    );

    if (existingAnnouncements[0].count === 0) {
      await client.query(
        `
          INSERT INTO announcements (user_id, kind, title, body, contact, status, reject_reason)
          VALUES
            ($1, 'event', 'حفلة التخرج', 'السبت 8 مساءً في المسرح الرئيسي', NULL, 'approved', NULL),
            ($1, 'decision', 'تعديل مواعيد المكتبة', 'تفتح المكتبة من 8 صباحاً حتى 6 مساءً اعتباراً من الأسبوع القادم', NULL, 'approved', NULL),
            ($1, 'lost', 'هاتف مفقود في المكتبة', 'هاتف أيفون أسود فقد قرب المكتبة المركزية', '010xxxxxxx', 'pending', NULL),
            ($1, 'found', 'مفتاح سيارة عُثر عليه', 'مفتاح سيارة موجود في مكتب الأمن بالدور الأول', '010xxxxxxx', 'pending', NULL)
        `,
        [studentId]
      );
    }

    const { rows: existingNotifications } = await client.query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1',
      [studentId]
    );

    if (existingNotifications[0].count === 0) {
      await client.query(
        `
          INSERT INTO notifications (user_id, text, link, is_read)
          VALUES
            ($1, 'تم استلام بلاغك الجديد وسيتم مراجعته قريباً', '/student/reports', FALSE),
            ($1, 'تمت الموافقة على حجز قاعة الاجتماعات A', '/student/bookings', TRUE)
        `,
        [studentId]
      );
    }

    await client.query('COMMIT');
    console.log('Seed completed successfully.');
    console.log('Test accounts:');
    console.log('  Student: student@university.com (password: SEED_STUDENT_PASSWORD in .env)');
    console.log('  Admin:   admin@university.com (password: SEED_ADMIN_PASSWORD in .env)');
  } catch (error) {
    await client.query('ROLLBACK');
    throw new Error(`Seed failed: ${error.message}`, { cause: error });
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
