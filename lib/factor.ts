import { TOTP, Secret } from "otpauth";
import QRCode from "qrcode";
import { check, digest, token, type Query } from "./storage";
export function authenticator(secret: string, email = "") {
  return new TOTP({
    issuer: "Insight HR",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  });
}
export async function setup(
  q: Query,
  org: string,
  person: string,
  email: string,
) {
  const secret = new Secret({ size: 20 }).base32;
  await q(
    "INSERT INTO factors VALUES(?,?,?,'no',0,'') ON CONFLICT(org,person) DO UPDATE SET secret=excluded.secret WHERE factors.enabled='no'",
    [org, person, secret],
  );
  const qr = await QRCode.toDataURL(authenticator(secret, email).toString(), {
    width: 210,
    margin: 1,
  });
  return { qr, secret };
}
export async function confirm(
  q: Query,
  org: string,
  person: string,
  code: unknown,
  enrolling = false,
) {
  const [factor] = await q("SELECT * FROM factors WHERE org=? AND person=?", [
    org,
    person,
  ]);
  check(
    factor && typeof code === "string",
    "Enter your authenticator code.",
    400,
  );
  if (!enrolling && factor.recovery && digest(code) === factor.recovery) {
    await q("DELETE FROM factors WHERE org=? AND person=?", [org, person]);
    return;
  }
  const at = Date.now();
  const delta = authenticator(factor.secret).validate({
    token: code,
    window: 1,
    timestamp: at,
  });
  const step = Math.floor(at / 30000) + (delta || 0);
  check(
    delta !== null && step > Number(factor.laststep),
    "Use a new six-digit code from your authenticator.",
    400,
  );
  const recovery = enrolling ? token().slice(0, 24) : undefined;
  await q(
    "UPDATE factors SET enabled='yes',laststep=?,recovery=? WHERE org=? AND person=?",
    [String(step), recovery ? digest(recovery) : factor.recovery, org, person],
  );
  return recovery;
}
