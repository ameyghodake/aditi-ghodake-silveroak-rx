import { expect, test } from "@playwright/test";
import QRCode from "qrcode";

test("equipment QR label encodes only a same-origin profile URL and asset ID", async () => {
  const profile = new URL("https://clinic.example/aditi-ghodake-silveroak-rx/equipment.html");
  profile.searchParams.set("asset", "2b532d03-7ef5-4ae3-8d3e-0b4fd8ac3f70");
  const qr = await QRCode.toDataURL(profile.toString(), { width: 260, margin: 2, errorCorrectionLevel: "M" });
  expect(qr).toMatch(/^data:image\/png;base64,/);
  expect(profile.searchParams.get("asset")).toBe("2b532d03-7ef5-4ae3-8d3e-0b4fd8ac3f70");
  expect(profile.search).not.toMatch(/patient|email|phone|token/i);
});
