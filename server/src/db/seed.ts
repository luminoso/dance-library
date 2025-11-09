import { getDb } from './connection';

/**
 * Seed script to populate the database with initial test data
 */
async function seedDatabase() {
    const db = getDb();

    console.log('🌱 Starting database seeding...');

    try {
        // Create admin user
        const adminId = 'u1-admin';
        await db.run(
            `INSERT OR REPLACE INTO users (id, firebase_uid, name, email, status, role, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [adminId, 'firebase-admin-uid', 'Admin User', 'admin@example.com', 'approved', 'admin', new Date().toISOString()]
        );
        console.log('✅ Created admin user');

        // Create test users
        await db.run(
            `INSERT OR REPLACE INTO users (id, firebase_uid, name, email, status, role, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ['u2-pending', 'firebase-pending-uid', 'Pending User', 'pending@example.com', 'pending', 'user', new Date().toISOString()]
        );
        console.log('✅ Created pending user');

        // Create sample videos
        const sampleVideos = [
            {
                id: 'v1',
                youtubeVideoId: 'dQw4w9WgXcQ',
                danceName: 'Salsa',
                date: '2024-01-15',
                videoLength: 180,
                classLevel: 'Beginner',
                event: null,
                description: 'Basic salsa steps and timing',
                moves: [
                    { name: 'Basic Step', timestamp: 10 },
                    { name: 'Right Turn', timestamp: 45 },
                    { name: 'Cross Body Lead', timestamp: 90 }
                ]
            },
            {
                id: 'v2',
                youtubeVideoId: 'jNQXAC9IVRw',
                danceName: 'Bachata',
                date: '2024-02-20',
                videoLength: 240,
                classLevel: 'Intermediate',
                event: null,
                description: 'Bachata footwork and styling',
                moves: [
                    { name: 'Basic Step', timestamp: 15 },
                    { name: 'Side Step', timestamp: 60 },
                    { name: 'Turn Pattern', timestamp: 120 }
                ]
            },
            {
                id: 'v3',
                youtubeVideoId: 'kJQP7kiw5Fk',
                danceName: 'Kizomba',
                date: '2024-03-10',
                videoLength: 300,
                classLevel: 'Advanced',
                event: 'Spring Festival 2024',
                description: 'Kizomba connection and musicality',
                moves: [
                    { name: 'Basic Walk', timestamp: 20 },
                    { name: 'Saida', timestamp: 80 },
                    { name: 'Tarraxinha', timestamp: 150 }
                ]
            },
            {
                id: 'v4',
                youtubeVideoId: '9bZkp7q19f0',
                danceName: 'Salsa',
                date: '2024-04-05',
                videoLength: 210,
                classLevel: 'Intermediate',
                event: null,
                description: 'Salsa shine patterns',
                moves: [
                    { name: 'Basic Step', timestamp: 5 },
                    { name: 'Suzy Q', timestamp: 50 },
                    { name: 'Mambo', timestamp: 100 }
                ]
            },
            {
                id: 'v5',
                youtubeVideoId: 'hT_nvWreIhg',
                danceName: 'Bachata',
                date: '2024-05-12',
                videoLength: 195,
                classLevel: 'Beginner',
                event: null,
                description: 'Introduction to bachata sensual',
                moves: [
                    { name: 'Basic Step', timestamp: 10 },
                    { name: 'Body Wave', timestamp: 70 },
                    { name: 'Head Roll', timestamp: 130 }
                ]
            }
        ];

        for (const video of sampleVideos) {
            // Insert video
            await db.run(
                `INSERT OR REPLACE INTO dance_videos (
                    id, youtube_video_id, dance_name, date, video_length,
                    class_level, event, description, uploaded_by, date_added
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    video.id,
                    video.youtubeVideoId,
                    video.danceName,
                    video.date,
                    video.videoLength,
                    video.classLevel,
                    video.event,
                    video.description,
                    adminId, // uploaded_by
                    new Date().toISOString()
                ]
            );

            // Insert moves
            for (const move of video.moves) {
                const moveId = `${video.id}-m${move.timestamp}`;
                await db.run(
                    `INSERT OR REPLACE INTO dance_moves (id, video_id, name, timestamp)
                     VALUES (?, ?, ?, ?)`,
                    [moveId, video.id, move.name, move.timestamp]
                );
            }
        }
        console.log(`✅ Created ${sampleVideos.length} sample videos with moves`);

        // Create audit log entries
        const auditEntries = [
            {
                id: 'a1',
                timestamp: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
                userName: 'Admin User',
                action: 'Uploaded video for dance: Salsa.'
            },
            {
                id: 'a2',
                timestamp: new Date(Date.now() - 43200000).toISOString(), // 12 hours ago
                userName: 'Admin User',
                action: 'New user registration: Pending User (pending@example.com)'
            },
            {
                id: 'a3',
                timestamp: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
                userName: 'Admin User',
                action: 'Uploaded video for dance: Bachata.'
            }
        ];

        for (const entry of auditEntries) {
            await db.run(
                `INSERT OR REPLACE INTO audit_log (id, timestamp, user_name, action)
                 VALUES (?, ?, ?, ?)`,
                [entry.id, entry.timestamp, entry.userName, entry.action]
            );
        }
        console.log(`✅ Created ${auditEntries.length} audit log entries`);

        console.log('🎉 Database seeding completed successfully!');
        console.log('\n📝 Test credentials:');
        console.log('   Admin: admin@example.com (auto-logged in dev mode)');
        console.log('   Pending: pending@example.com\n');

    } catch (error) {
        console.error('❌ Error seeding database:', error);
        throw error;
    }
}

// Run the seed function if this file is executed directly
if (require.main === module) {
    seedDatabase()
        .then(() => {
            console.log('Seed completed');
            process.exit(0);
        })
        .catch((error) => {
            console.error('Seed failed:', error);
            process.exit(1);
        });
}

export { seedDatabase };
