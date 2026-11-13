import "dotenv/config";
import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Development practitioners must not be created in production.");
  process.exit(1);
}

const prisma = new PrismaClient();

const WEEKDAYS = [1, 2, 3, 4, 5];
const hours = (from, to) => ({ startMinute: from * 60, endMinute: to * 60 });

const PRACTITIONERS = [
  {
    email: "amelia.hart@dev.helixa.local",
    fullName: "Dr Amelia Hart",
    role: "CLINICIAN",
    title: "Medical Doctor",
    timezone: "Europe/London",
    profile: {
      bio: "Amelia leads HELIXA's medical consultations. She reviews your blood test, scan and ring data with you and turns them into a clear plan for energy, metabolic health and healthy ageing.",
      qualifications: "MBBS, MRCGP · Diploma in Lifestyle Medicine",
      specialties: ["Preventive medicine", "Metabolic health", "Healthy ageing"],
      languages: ["English", "French"],
    },
    windows: [...WEEKDAYS.map((weekday) => ({ weekday, ...hours(9, 17) })), { weekday: 6, ...hours(10, 13) }],
  },
  {
    email: "arjun.menon@dev.helixa.local",
    fullName: "Vaidya Arjun Menon",
    role: "PRACTITIONER",
    title: "Ayurvedic Practitioner",
    timezone: "Europe/London",
    profile: {
      bio: "Arjun brings twenty years of classical Ayurveda to your Sacred Vitality™ programme: your constitution, daily rhythm, digestion and sleep, in a calm conversation.",
      qualifications: "BAMS · MD (Ayurveda)",
      specialties: ["Constitution assessment", "Digestion", "Sleep and stress"],
      languages: ["English", "Hindi", "Malayalam"],
    },
    windows: WEEKDAYS.map((weekday) => ({ weekday, ...hours(8, 16) })),
  },
];

for (const { windows, timezone, profile, ...staff } of PRACTITIONERS) {
  const details = { ...profile, timezone, publicProfile: true };
  const user = await prisma.staffUser.upsert({
    where: { email: staff.email },
    update: { fullName: staff.fullName, title: staff.title, role: staff.role, active: true, ...details },
    create: { ...staff, ...details },
  });
  await prisma.$transaction([
    prisma.practitionerAvailability.deleteMany({ where: { staffId: user.id } }),
    prisma.practitionerAvailability.createMany({ data: windows.map((window) => ({ ...window, timezone, staffId: user.id })) }),
  ]);
  console.log(`  ✓ ${staff.fullName} (${staff.role}), ${windows.length} weekly windows`);
}

await prisma.$disconnect();
