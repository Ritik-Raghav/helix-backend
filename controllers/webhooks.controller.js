import { receiveHurdleEvent } from "../services/hurdleWebhook.service.js";
import { receivePayPalEvent } from "../services/paypalWebhook.service.js";

export async function postHurdleWebhook(req, res) {
  const { duplicate } = await receiveHurdleEvent(req.body);
  res.status(200).json({ received: true, duplicate });
}

export async function postPayPalWebhook(req, res) {
  await receivePayPalEvent(req.body);
  res.status(200).json({ received: true });
}
