export function toAddress(address) {
  if (!address) return null;
  return {
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    region: address.region,
    postcode: address.postcode,
    countryCode: address.countryCode,
    accessNotes: address.accessNotes,
  };
}
