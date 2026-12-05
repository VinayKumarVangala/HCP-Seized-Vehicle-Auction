// SMS delivery for the citizen portal (docs/FEATv3.md §6.3). The department plugs in its SMS
// gateway through SMS_WEBHOOK_URL; development logs the text instead of sending it.
import { config, isProduction } from "../config.js"

/** Whether one-time codes can be delivered at all */
export const smsAvailable = (): boolean =>
  Boolean(config.SMS_WEBHOOK_URL) || !isProduction

/** True when codes are only written to the server log (development without a gateway) */
export const smsDevMode = (): boolean =>
  !config.SMS_WEBHOOK_URL && !isProduction

export async function sendSms(mobile: string, message: string): Promise<void> {
  if (!config.SMS_WEBHOOK_URL) {
    if (isProduction) throw new Error("SMS gateway is not configured")
    console.info(`[sms:dev] to ******${mobile.slice(-4)}: ${message}`)
    return
  }
  const res = await fetch(config.SMS_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(config.SMS_WEBHOOK_TOKEN
        ? { Authorization: `Bearer ${config.SMS_WEBHOOK_TOKEN}` }
        : {}),
    },
    body: JSON.stringify({ to: `+91${mobile}`, message }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`SMS gateway answered ${res.status}`)
}
