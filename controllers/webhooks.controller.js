import { receiveHurdleEvent } from "../services/hurdleWebhook.service.js";

export async function postHurdleWebhook(req, res) {
  const { duplicate } = await receiveHurdleEvent(req.body);
  res.status(200).json({ received: true, duplicate });
}
