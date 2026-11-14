import prisma from "../lib/prisma.js";
import { deleteObject, getObject, isPublicKey, publicUrl, putPublicObject, storageDescription } from "../lib/storage.js";
import { photoKeyFor } from "../services/practitioner.service.js";

const counts = { moved: 0, failed: 0 };

console.log(`Moving encrypted practitioner photos to public/ on ${storageDescription()}`);
const staff = await prisma.staffUser.findMany({
  where: { photoKey: { not: null } },
  select: { id: true, fullName: true, photoKey: true, photoMimeType: true },
});

for (const person of staff.filter((row) => !isPublicKey(row.photoKey))) {
  try {
    const bytes = await getObject(person.photoKey);
    const key = photoKeyFor(person.id, person.photoMimeType);
    await putPublicObject(key, bytes, person.photoMimeType);
    const { count } = await prisma.staffUser.updateMany({
      where: { id: person.id, photoKey: person.photoKey },
      data: { photoKey: key, photoUpdatedAt: new Date() },
    });
    if (!count) throw new Error("the photo changed while moving it; run the script again");
    await deleteObject(person.photoKey).catch(() => {});
    counts.moved += 1;
    console.log(`  ${person.fullName}: ${publicUrl(key) ?? key}`);
  } catch (error) {
    counts.failed += 1;
    console.error(`  failed ${person.fullName}: ${error.message}`);
  }
}

console.log(`Done: ${counts.moved} moved, ${staff.length - counts.moved - counts.failed} already public or skipped, ${counts.failed} failed.`);
await prisma.$disconnect();
if (counts.failed) process.exitCode = 1;
