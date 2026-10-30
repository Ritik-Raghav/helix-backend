import { parsePhoneNumberFromString } from "libphonenumber-js/max";

export function toE164(phone) {
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.isValid() ? parsed.number : null;
}
