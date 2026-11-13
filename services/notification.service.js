import prisma from "../lib/prisma.js";
import { sendEmail } from "../lib/mailer.js";

export async function notifyGuest(guest, { category, type, title, deepLink, payload, email }) {
  await prisma.notification.create({
    data: { guestId: guest.id, category, type, title, deepLink, payload },
  });
  if (email) await sendEmail({ to: guest.email, ...email });
}
