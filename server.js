// =====================================================
// TCLOUD v6 - BACKEND - HETZNER CLOUD
// Cloudzy-Style Dashboard Compatible
// Plans: Starter, Basic, Standard, Pro, Business, Enterprise, Max
// Billing: Per Hour, Capped Monthly, Hetzner +50%
// Admin: admin / Mikkymouses (frontend only)
// =====================================================
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// NEVER put token in code. Set in Render -> Environment -> HETZNER_TOKEN
const TOKEN = process.env.HETZNER_TOKEN;
const PORT = process.env.PORT || 10000;

// ===== TCLOUD PLAN -> HETZNER SERVER TYPE - REAL MAP =====
const PLAN_MAP = {
  "Starter":    "cpx02", // 1 vCPU, 1 GB, 20 GB NVMe - Hetzner €6.49/mo - Tcloud $10.71/mo - $0.017/hr
  "Basic":      "cpx12", // 1 vCPU, 2 GB, 40 GB NVMe - Hetzner €11.99/mo - Tcloud $19.79/mo - $0.032/hr
  "Standard":   "cpx22", // 2 vCPU, 4 GB, 80 GB NVMe - Hetzner €19.99/mo - Tcloud $32.99/mo - $0.053/hr
  "Pro":        "cpx32", // 4 vCPU, 8 GB, 160 GB NVMe - Hetzner €30.49/mo - Tcloud $50.31/mo - $0.081/hr
  "Business":   "cpx42", // 8 vCPU, 16 GB, 320 GB NVMe - Hetzner €59.49/mo - Tcloud $98.16/mo - $0.157/hr
  "Enterprise": "cpx52", // 12 vCPU, 24 GB, 480 GB NVMe - Hetzner €85.49/mo - Tcloud $141.06/mo - $0.226/hr
  "Max":        "cpx62", // 16 vCPU, 32 GB, 640 GB NVMe - Hetzner €110.99/mo - Tcloud $183.14/mo - $0.293/hr
};

// Old plan names - for backwards compat if user still has old site
const LEGACY_MAP = {
  "512 MB": "cpx02", "1 GB": "cpx12", "2 GB": "cpx22",
  "4 GB": "cpx32", "8 GB": "cpx42", "12 GB": "cpx52",
  "16 GB": "cpx52", "24 GB": "cpx52", "32 GB": "cpx62", "64 GB": "cpx62"
};

const PLAN_PRICING = {
  "Starter": { hetznerMonthly: 6.49, hetznerHourly: 0.0104, tcloudMonthly: 9.74, tcloudHourly: 0.0156, usdMonthly: 10.71, usdHourly: 0.017 },
  "Basic": { hetznerMonthly: 11.99, hetznerHourly: 0.0192, tcloudMonthly: 17.99, tcloudHourly: 0.0288, usdMonthly: 19.79, usdHourly: 0.032 },
  "Standard": { hetznerMonthly: 19.99, hetznerHourly: 0.0320, tcloudMonthly: 29.99, tcloudHourly: 0.0481, usdMonthly: 32.99, usdHourly: 0.053 },
  "Pro": { hetznerMonthly: 30.49, hetznerHourly: 0.0489, tcloudMonthly: 45.74, tcloudHourly: 0.0733, usdMonthly: 50.31, usdHourly: 0.081 },
  "Business": { hetznerMonthly: 59.49, hetznerHourly: 0.0953, tcloudMonthly: 89.24, tcloudHourly: 0.1430, usdMonthly: 98.16, usdHourly: 0.157 },
  "Enterprise": { hetznerMonthly: 85.49, hetznerHourly: 0.1370, tcloudMonthly: 128.24, tcloudHourly: 0.2055, usdMonthly: 141.06, usdHourly: 0.226 },
  "Max": { hetznerMonthly: 110.99, hetznerHourly: 0.1779, tcloudMonthly: 166.49, tcloudHourly: 0.2668, usdMonthly: 183.14, usdHourly: 0.293 },
};

function getServerType(planName) {
  return PLAN_MAP[planName] || LEGACY_MAP[planName] || "cpx22";
}

function getImage(os) {
  if (!os) return "ubuntu-24.04";
  const o = os.toLowerCase();
  if (o.includes("debian")) return "debian-12";
  if (o.includes("alma")) return "alma-9";
  if (o.includes("rocky")) return "rocky-9";
  if (o.includes("windows")) return "windows-2022";
  return "ubuntu-24.04";
}

function cleanName(name) {
  return (name || "tcloud").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/--+/g, "-").slice(0, 50);
}

// ===== HEALTH CHECK - Frontend calls this =====
app.get("/", (req, res) => {
  res.send("Tcloud Backend v6 is LIVE ✅ - Hetzner +50% - Per Hour");
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    version: "v6-cloudzy",
    hetzner_connected: !!TOKEN,
    plans: Object.keys(PLAN_MAP),
    billing: "per-hour-capped-monthly",
    timestamp: new Date().toISOString()
  });
});

// ===== GET ALL PLANS - Frontend can fetch this =====
app.get("/plans", (req, res) => {
  res.json({ plans: PLAN_PRICING, note: "Tcloud = Hetzner +50%, per hour capped monthly" });
});

// ===== CREATE SERVER - REAL HETZNER =====
app.post("/create-server", async (req, res) => {
  try {
    const { username, plan, location, os } = req.body;
    console.log(`[CREATE] User: ${username} Plan: ${plan} Location: ${location} OS: ${os}`);

    if (!TOKEN) {
      return res.json({ error: "HETZNER_TOKEN not set in Render. Go to Render -> Environment -> Add HETZNER_TOKEN" });
    }
    if (!plan) return res.json({ error: "Plan is required" });

    const serverType = getServerType(plan);
    const image = getImage(os);
    const serverName = cleanName(`${username || "user"}-${plan}-${Date.now()}`);

    const r = await fetch("https://api.hetzner.cloud/v1/servers", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: serverName,
        server_type: serverType,
        image: image,
        location: location || "fsn1",
        start_after_create: true,
        labels: { owner: cleanName(username || "user"), tcloud_plan: cleanName(plan) }
      })
    });

    const j = await r.json();

    if (!j.server) {
      const msg = j.error ? j.error.message : "Hetzner failed";
      console.log("[HETZNER ERROR]", msg);
      // Common errors: No balance, No payment method, Location full
      return res.json({ error: msg + " — Check Hetzner Billing: Add Card + €20+ Credit" });
    }

    const pricing = PLAN_PRICING[plan] || PLAN_PRICING["Standard"];

    return res.json({
      success: true,
      ip: j.server.public_net.ipv4.ip,
      ipv6: j.server.public_net.ipv6.ip,
      password: j.server.root_password,
      id: j.server.id,
      name: j.server.name,
      status: "Running",
      plan: plan,
      hetzner_type: serverType,
      location: location || "fsn1",
      os: os || "Ubuntu 24.04",
      billing: {
        usdHourly: pricing.usdHourly,
        usdMonthly: pricing.usdMonthly,
        hetznerMonthly: pricing.hetznerMonthly,
        note: "Charged per hour, capped at monthly. Stop to pause billing."
      }
    });
  } catch (e) {
    console.log("[CREATE ERROR]", e.message);
    return res.json({ error: e.message });
  }
});

// ===== DELETE SERVER - Stops billing immediately =====
app.post("/delete-server", async (req, res) => {
  try {
    const { id } = req.body;
    if (!TOKEN) return res.json({ error: "HETZNER_TOKEN not set" });
    if (!id) return res.json({ error: "Server id required" });

    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${TOKEN}` }
    });
    const j = await r.json();
    console.log(`[DELETE] Server ${id} deleted`);
    return res.json({ ok: true, message: "Server deleted, billing stopped", hetzner: j });
  } catch (e) {
    return res.json({ error: e.message });
  }
});

// ===== REBOOT SERVER - Cloudzy Reboot button =====
app.post("/reboot-server", async (req, res) => {
  try {
    const { id } = req.body;
    if (!TOKEN) return res.json({ error: "HETZNER_TOKEN not set" });
    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${id}/actions/reboot`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    const j = await r.json();
    return res.json({ ok: true, message: "Rebooting...", action: j.action });
  } catch (e) { return res.json({ error: e.message }); }
});

// ===== POWER OFF / POWER ON - Stop / Start button =====
app.post("/poweroff-server", async (req, res) => {
  try {
    const { id } = req.body;
    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${id}/actions/poweroff`, {
      method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({})
    });
    const j = await r.json();
    return res.json({ ok: true, message: "Server powered off - Billing paused in Tcloud", action: j.action });
  } catch (e) { return res.json({ error: e.message }); }
});

app.post("/poweron-server", async (req, res) => {
  try {
    const { id } = req.body;
    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${id}/actions/poweron`, {
      method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({})
    });
    const j = await r.json();
    return res.json({ ok: true, message: "Server powered on - Billing resumed", action: j.action });
  } catch (e) { return res.json({ error: e.message }); }
});

// ===== REINSTALL - Cloudzy Reinstall button =====
app.post("/reinstall-server", async (req, res) => {
  try {
    const { id, os } = req.body;
    if (!TOKEN) return res.json({ error: "HETZNER_TOKEN not set" });
    const image = getImage(os);
    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${id}/actions/rebuild`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ image })
    });
    const j = await r.json();
    // New root password is returned in rebuild action
    return res.json({ ok: true, message: "Reinstalling with " + image + " - Old data wiped", root_password: j.root_password, action: j.action });
  } catch (e) { return res.json({ error: e.message }); }
});

// ===== GET SERVER STATUS - For Usage page =====
app.get("/server/:id", async (req, res) => {
  try {
    if (!TOKEN) return res.json({ error: "HETZNER_TOKEN not set" });
    const r = await fetch(`https://api.hetzner.cloud/v1/servers/${req.params.id}`, {
      headers: { Authorization: `Bearer ${TOKEN}` }
    });
    const j = await r.json();
    if (!j.server) return res.json({ error: "Server not found" });
    return res.json({
      id: j.server.id,
      name: j.server.name,
      status: j.server.status,
      ip: j.server.public_net.ipv4.ip,
      location: j.server.datacenter.name,
      server_type: j.server.server_type.name,
      image: j.server.image.name,
      created: j.server.created,
      outgoing_traffic: j.server.outgoing_traffic,
      ingoing_traffic: j.server.ingoing_traffic,
      included_traffic: j.server.included_traffic
    });
  } catch (e) { return res.json({ error: e.message }); }
});

// ===== LIST ALL SERVERS - For Admin Dashboard =====
app.get("/servers", async (req, res) => {
  try {
    if (!TOKEN) return res.json({ error: "HETZNER_TOKEN not set" });
    const r = await fetch(`https://api.hetzner.cloud/v1/servers?per_page=50`, {
      headers: { Authorization: `Bearer ${TOKEN}` }
    });
    const j = await r.json();
    return res.json({ servers: j.servers || [], total: (j.servers || []).length });
  } catch (e) { return res.json({ error: e.message }); }
});

app.listen(PORT, () => {
  console.log(`✅ Tcloud Backend v6 LIVE on port ${PORT}`);
  console.log(`   Hetzner Token: ${TOKEN ? "SET ✅" : "NOT SET ❌ - Add in Render Env"}`);
  console.log(`   Plans: ${Object.keys(PLAN_MAP).join(", ")}`);
});
