import prisma from "../lib/prisma.js";
import { endVideoRoom, joinVideoRoom, videoProviderName } from "../lib/video.js";

const currentRoom = (consultation) => (consultation.videoProvider === videoProviderName() ? consultation.videoRoomId : null);

export async function joinConsultationVideo(consultation, role, userId) {
  const roomId = currentRoom(consultation);
  const joined = await joinVideoRoom({ consultationId: consultation.id, roomId, role, userId });
  if (joined.roomId === roomId) return joined.credentials;

  const { count } = await prisma.consultation.updateMany({
    where: { id: consultation.id, videoRoomId: consultation.videoRoomId },
    data: { videoRoomId: joined.roomId, videoProvider: videoProviderName() },
  });
  if (count) return joined.credentials;

  await endVideoRoom(videoProviderName(), joined.roomId);
  const latest = await prisma.consultation.findUniqueOrThrow({
    where: { id: consultation.id },
    select: { id: true, videoRoomId: true, videoProvider: true },
  });
  return (await joinVideoRoom({ consultationId: latest.id, roomId: currentRoom(latest), role, userId })).credentials;
}

export async function endConsultationVideo(consultation) {
  if (!consultation.videoRoomId) return;
  await endVideoRoom(consultation.videoProvider, consultation.videoRoomId);
}
