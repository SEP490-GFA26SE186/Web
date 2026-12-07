// payOS gia cho E2E: BE goi qua PAYOS_BASE_URL (SDK @payos/node), trinh duyet mo trang checkout gia
// co nut "Thanh toán" / "Hủy". Thanh toan -> gui webhook co chu ky that (HMAC checksumKey) toi BE
// roi chuyen ve returnUrl, giong payOS sandbox nhung khong can quet VietQR.
import http from "node:http";
import crypto from "node:crypto";
import { E2E, apiUrl } from "./config.mjs";

const links = new Map(); // orderCode -> link

/** Chu ky webhook: giong createSignatureFromObj cua SDK (key sap xep, noi key=value bang &). */
export const signData = (data, key = E2E.payos.checksumKey) => {
  const query = Object.keys(data)
    .sort()
    .map((k) => `${k}=${data[k] ?? ""}`)
    .join("&");
  return crypto.createHmac("sha256", key).update(query).digest("hex");
};

const send = (res, status, body, type = "application/json") => {
  res.writeHead(status, { "Content-Type": type });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
};
const ok = (res, data) => send(res, 200, { code: "00", desc: "success", data });
const readBody = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });

const view = (l) => ({
  id: l.paymentLinkId,
  orderCode: l.orderCode,
  amount: l.amount,
  amountPaid: l.status === "PAID" ? l.amount : 0,
  amountRemaining: l.status === "PAID" ? 0 : l.amount,
  status: l.status,
  createdAt: l.createdAt,
  transactions: l.status === "PAID" ? [{ reference: l.reference, amount: l.amount }] : [],
  cancellationReason: null,
  canceledAt: null,
});

export async function sendWebhook(l) {
  const data = {
    orderCode: l.orderCode,
    amount: l.amount,
    description: l.description,
    accountNumber: "0000000000",
    reference: l.reference,
    transactionDateTime: new Date().toISOString().slice(0, 19).replace("T", " "),
    currency: "VND",
    paymentLinkId: l.paymentLinkId,
    code: "00",
    desc: "success",
  };
  const res = await fetch(`${apiUrl}/payments/payos/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "00", desc: "success", success: true, data, signature: signData(data) }),
  });
  return res.status;
}

const checkoutPage = (l) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>payOS (E2E)</title></head>
<body style="font-family:sans-serif;max-width:420px;margin:40px auto">
<h1>Cổng thanh toán payOS (giả lập E2E)</h1>
<p>Mã đơn: <b data-testid="order-code">${l.orderCode}</b></p>
<p>Số tiền: <b data-testid="amount">${l.amount}</b> VND</p>
<p>Nội dung: ${l.description}</p>
<form method="post" action="/checkout/${l.orderCode}/pay"><button type="submit">Thanh toán</button></form>
<form method="post" action="/checkout/${l.orderCode}/cancel"><button type="submit">Hủy thanh toán</button></form>
</body></html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${E2E.payosPort}`);
  const parts = url.pathname.split("/").filter(Boolean);
  try {
    // --- API cho SDK ---
    if (req.method === "POST" && url.pathname === "/v2/payment-requests") {
      const b = await readBody(req);
      const l = {
        paymentLinkId: crypto.randomUUID().replace(/-/g, ""),
        orderCode: Number(b.orderCode),
        amount: Number(b.amount),
        description: b.description,
        returnUrl: b.returnUrl,
        cancelUrl: b.cancelUrl,
        status: "PENDING",
        reference: `E2E${b.orderCode}`,
        createdAt: new Date().toISOString(),
      };
      links.set(l.orderCode, l);
      return ok(res, {
        bin: "970422",
        accountNumber: "0000000000",
        accountName: "STORYWEAVER E2E",
        amount: l.amount,
        description: l.description,
        orderCode: l.orderCode,
        currency: "VND",
        paymentLinkId: l.paymentLinkId,
        status: l.status,
        checkoutUrl: `http://localhost:${E2E.payosPort}/checkout/${l.orderCode}`,
        qrCode: "e2e",
      });
    }
    if (parts[0] === "v2" && parts[1] === "payment-requests" && parts[2]) {
      const l = links.get(Number(parts[2])) ?? [...links.values()].find((x) => x.paymentLinkId === parts[2]);
      if (!l) return send(res, 200, { code: "101", desc: "Không tìm thấy đơn", data: null });
      if (req.method === "POST" && parts[3] === "cancel") l.status = "CANCELLED";
      return ok(res, view(l));
    }

    // --- Trang checkout cho trinh duyet ---
    if (parts[0] === "checkout" && parts[1]) {
      const l = links.get(Number(parts[1]));
      if (!l) return send(res, 404, "Không tìm thấy đơn", "text/plain; charset=utf-8");
      if (req.method === "GET") return send(res, 200, checkoutPage(l), "text/html; charset=utf-8");
      if (req.method === "POST" && parts[2] === "pay") {
        l.status = "PAID";
        await sendWebhook(l);
        res.writeHead(303, { Location: l.returnUrl });
        return res.end();
      }
      if (req.method === "POST" && parts[2] === "cancel") {
        l.status = "CANCELLED";
        res.writeHead(303, { Location: l.cancelUrl });
        return res.end();
      }
    }

    // --- Dieu khien tu test ---
    if (url.pathname === "/__e2e/links") return send(res, 200, [...links.values()]);
    if (req.method === "POST" && parts[0] === "__e2e" && parts[1] === "webhook" && parts[2]) {
      const l = links.get(Number(parts[2]));
      if (!l) return send(res, 404, { error: "not found" });
      return send(res, 200, { status: await sendWebhook(l) });
    }
    if (url.pathname === "/health") return send(res, 200, { ok: true });
    send(res, 404, { code: "404", desc: "not found", data: null });
  } catch (e) {
    send(res, 500, { code: "500", desc: e.message, data: null });
  }
});

server.listen(E2E.payosPort, () => console.log(`[fake-payos] http://localhost:${E2E.payosPort}`));
