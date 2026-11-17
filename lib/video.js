import { randomUUID } from "node:crypto";
import {
  ChimeSDKMeetingsClient,
  CreateAttendeeCommand,
  CreateMeetingCommand,
  DeleteMeetingCommand,
  GetMeetingCommand,
} from "@aws-sdk/client-chime-sdk-meetings";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const MAX_ATTENDEES = 4;

const unavailable = () =>
  new AppError(503, "VIDEO_UNAVAILABLE", "The video service isn't available just now. Please try again, or ask to be called by phone.");

let chime;
const chimeClient = () =>
  (chime ??= new ChimeSDKMeetingsClient({
    region: env.CHIME_REGION,
    ...(env.AWS_ACCESS_KEY_ID ? { credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY } } : {}),
  }));

const isGone = (error) => error?.name === "NotFoundException" || error?.name === "BadRequestException";

async function callChime(command) {
  try {
    return await chimeClient().send(command);
  } catch (error) {
    if (isGone(error)) throw error;
    console.error(`[video] Chime ${command.constructor.name} failed: ${error.name} ${error.message}`);
    throw unavailable();
  }
}

const meetingFor = (meeting) => ({
  MeetingId: meeting.MeetingId,
  ExternalMeetingId: meeting.ExternalMeetingId,
  MediaRegion: meeting.MediaRegion,
  MediaPlacement: meeting.MediaPlacement,
  MeetingFeatures: meeting.MeetingFeatures,
});

const attendeeFor = (attendee) => ({
  AttendeeId: attendee.AttendeeId,
  ExternalUserId: attendee.ExternalUserId,
  JoinToken: attendee.JoinToken,
});

async function createMeeting(consultationId) {
  const { Meeting } = await callChime(
    new CreateMeetingCommand({
      ClientRequestToken: randomUUID(),
      ExternalMeetingId: consultationId,
      MediaRegion: env.CHIME_MEDIA_REGION,
      MeetingFeatures: { Attendee: { MaxCount: MAX_ATTENDEES } },
    }),
  );
  return Meeting;
}

async function attend(meetingId, externalUserId) {
  const [{ Meeting }, { Attendee }] = await Promise.all([
    callChime(new GetMeetingCommand({ MeetingId: meetingId })),
    callChime(new CreateAttendeeCommand({ MeetingId: meetingId, ExternalUserId: externalUserId })),
  ]);
  return { roomId: meetingId, credentials: { provider: "chime", roomId: meetingId, meeting: meetingFor(Meeting), attendee: attendeeFor(Attendee) } };
}

const providers = {
  dev: {
    async join({ roomId }) {
      const room = roomId ?? `dev-${randomUUID()}`;
      return { roomId: room, credentials: { provider: "dev", roomId: room } };
    },
    async end() {},
  },
  chime: {
    async join({ consultationId, roomId, externalUserId }) {
      if (roomId) {
        try {
          return await attend(roomId, externalUserId);
        } catch (error) {
          if (!isGone(error)) throw error;
        }
      }
      const meeting = await createMeeting(consultationId);
      return attend(meeting.MeetingId, externalUserId);
    },
    async end(roomId) {
      try {
        await chimeClient().send(new DeleteMeetingCommand({ MeetingId: roomId }));
      } catch (error) {
        if (!isGone(error)) console.error(`[video] Chime DeleteMeeting failed: ${error.name} ${error.message}`);
      }
    },
  },
};

export const videoProviderName = () => env.VIDEO_PROVIDER;

export const joinVideoRoom = ({ consultationId, roomId, role, userId }) =>
  providers[env.VIDEO_PROVIDER].join({ consultationId, roomId, externalUserId: `${role}-${userId}` });

export const endVideoRoom = (provider, roomId) => (providers[provider] && roomId ? providers[provider].end(roomId) : Promise.resolve());
