/**
 * Smoke test: server must be running (npm start / npm run dev).
 * Usage: node scripts/check-api.js
 * Optional full check (records + admin routes): set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD
 */

const BASE = process.env.BASE_URL || "http://127.0.0.1:5000";

const results = [];

async function request(method, path, { headers = {}, body } = {}) {
  const url = `${BASE.replace(/\/$/, "")}${path}`;
  const opts = { method, headers: { ...headers } };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  let data;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { _raw: text };
  }
  return { status: res.status, data };
}

function ok(name, pass, detail = "") {
  results.push({ name, pass, detail });
  const mark = pass ? "OK " : "FAIL";
  console.log(`  [${mark}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  console.log(`API check against ${BASE}\n`);

  const { status: hStatus, data: hData } = await request("GET", "/health");
  ok(
    "GET /health",
    hStatus === 200 && hData?.success === true,
    `status ${hStatus}`,
  );

  const email = `smoke_${Date.now()}@example.com`;
  const password = "smokepass1";

  const { status: regStatus, data: regData } = await request(
    "POST",
    "/api/auth/register",
    {
      body: { name: "Smoke User", email, password },
    },
  );
  const viewerToken = regData?.data?.token;
  ok(
    "POST /api/auth/register",
    regStatus === 201 && Boolean(viewerToken),
    `status ${regStatus}`,
  );

  const { status: dashStatus } = await request("GET", "/api/dashboard/summary", {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  ok(
    "GET /api/dashboard/summary (viewer token)",
    dashStatus === 200,
    `status ${dashStatus}`,
  );

  const { status: rec403 } = await request("GET", "/api/records", {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  ok(
    "GET /api/records (viewer → expect 403)",
    rec403 === 403,
    `status ${rec403}`,
  );

  const { status: users403 } = await request("GET", "/api/auth/users", {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  ok(
    "GET /api/auth/users (viewer → expect 403)",
    users403 === 403,
    `status ${users403}`,
  );

  const { status: loginStatus, data: loginData } = await request(
    "POST",
    "/api/auth/login",
    { body: { email, password } },
  );
  ok(
    "POST /api/auth/login",
    loginStatus === 200 && Boolean(loginData?.data?.token),
    `status ${loginStatus}`,
  );

  const { status: notFound } = await request("GET", "/api/does-not-exist");
  ok("GET unknown route (expect 404)", notFound === 404, `status ${notFound}`);

  const adminEmail = process.env.SMOKE_ADMIN_EMAIL;
  const adminPassword = process.env.SMOKE_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.log(
      "\n  (Optional) Set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD to test admin/analyst record routes.",
    );
  } else {
    console.log("\n  --- Admin smoke (env credentials) ---\n");

    const { status: aLogin, data: aData } = await request(
      "POST",
      "/api/auth/login",
      { body: { email: adminEmail, password: adminPassword } },
    );
    const adminToken = aData?.data?.token;
    const authz = { Authorization: `Bearer ${adminToken}` };
    ok(
      "POST /api/auth/login (admin)",
      aLogin === 200 && Boolean(adminToken),
      `status ${aLogin}`,
    );

    if (!adminToken) {
      console.log("\nAborting admin tests (login failed).");
    } else {
      const { status: usersStatus } = await request("GET", "/api/auth/users", {
        headers: authz,
      });
      ok("GET /api/auth/users (admin)", usersStatus === 200, `status ${usersStatus}`);

      const today = new Date().toISOString().slice(0, 10);
      const { status: createStatus, data: createData } = await request(
        "POST",
        "/api/records",
        {
          headers: authz,
          body: {
            amount: 42.5,
            type: "income",
            category: "SmokeTest",
            date: today,
            note: "api check",
          },
        },
      );
      const recordId = createData?.data?._id || createData?.data?.id;
      ok(
        "POST /api/records",
        createStatus === 201 && Boolean(recordId),
        `status ${createStatus}`,
      );

      const { status: listStatus } = await request("GET", "/api/records", {
        headers: authz,
      });
      ok("GET /api/records", listStatus === 200, `status ${listStatus}`);

      if (recordId) {
        const { status: oneStatus } = await request(
          "GET",
          `/api/records/${recordId}`,
          { headers: authz },
        );
        ok(
          "GET /api/records/:id",
          oneStatus === 200,
          `status ${oneStatus}`,
        );

        const { status: patchStatus } = await request(
          "PATCH",
          `/api/records/${recordId}`,
          {
            headers: authz,
            body: { note: "updated by smoke test" },
          },
        );
        ok("PATCH /api/records/:id", patchStatus === 200, `status ${patchStatus}`);

        const { status: delStatus } = await request(
          "DELETE",
          `/api/records/${recordId}`,
          { headers: authz },
        );
        ok(
          "DELETE /api/records/:id",
          delStatus === 200,
          `status ${delStatus}`,
        );
      }
    }
  }

  const failed = results.filter((r) => !r.pass).length;
  console.log(
    `\nDone: ${results.length - failed}/${results.length} checks passed.`,
  );
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Check failed:", err.message);
  console.error(
    "Is the server running? Try: npm run dev\n",
  );
  process.exit(1);
});
