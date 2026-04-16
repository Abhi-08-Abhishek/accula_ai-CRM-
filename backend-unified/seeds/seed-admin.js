// seed-admin.js - Seed default admin user
import prisma from '../src/utils/prisma.js';
import { hashPassword } from '../src/common/utils/hashUtils.js';

const defaultAdmin = {
    email: 'admin@finbook.com',
    password: 'Admin@123',
    name: 'Super Admin',
    role: 'SuperAdmin',
    isActive: true,
};

async function seedAdmin() {
    console.log('🌱 Seeding admin user...\n');

    try {
        // Check if admin already exists
        const existingAdmin = await prisma.admin.findUnique({
            where: { email: defaultAdmin.email },
        });

        if (existingAdmin) {
            console.log(`  ℹ️  Admin "${defaultAdmin.email}" already exists`);
            return;
        }

        // Hash password
        const hashedPassword = await hashPassword(defaultAdmin.password);

        // Create admin
        const admin = await prisma.admin.create({
            data: {
                email: defaultAdmin.email,
                password: hashedPassword,
                name: defaultAdmin.name,
                role: defaultAdmin.role,
                isActive: defaultAdmin.isActive,
            },
        });

        console.log(`  ✅ Created admin: ${admin.email}`);
        console.log(`\n📋 Admin Credentials:`);
        console.log(`   Email:    ${defaultAdmin.email}`);
        console.log(`   Password: ${defaultAdmin.password}`);
        console.log(`   Role:     ${defaultAdmin.role}`);

    } catch (error) {
        console.error('❌ Failed to seed admin:', error.message);
    }
}

seedAdmin()
    .catch((error) => {
        console.error('❌ Seed failed:', error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
