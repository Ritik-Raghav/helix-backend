import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

const providers = {
  dev: {
    async createRoom() {
      return `dev-${randomUUID()}`;
    },
    async createJoinCredentials({ roomId }) {
      return { provider: "dev", roomId, applicationId: null, token: null };
    },
  },
};

const active = () => providers[env.VIDEO_PROVIDER];

export const videoProviderName = () => env.VIDEO_PROVIDER;
export const createVideoRoom = (consultationId) => active().createRoom(consultationId);
export const createJoinCredentials = (options) => active().createJoinCredentials(options);
