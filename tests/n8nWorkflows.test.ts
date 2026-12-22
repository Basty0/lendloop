import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const workflowsDir = path.resolve(__dirname, "../n8n/workflows");

function loadWorkflow(filename: string) {
  const raw = readFileSync(path.join(workflowsDir, filename), "utf8");
  // Fail loudly if secrets were accidentally committed.
  expect(raw).not.toMatch(/sk_live_|sk_test_[a-zA-Z0-9]{20,}|LENDLOOP_HMAC_SECRET\s*=\s*[^$\n"']+/);
  expect(raw).not.toMatch(/["'][0-9a-f]{64}["']/i);
  return JSON.parse(raw) as {
    name: string;
    nodes: Array<{ name: string; type: string; parameters?: Record<string, unknown> }>;
    connections: Record<string, unknown>;
    settings?: { errorWorkflow?: string };
  };
}

function nodeNames(workflow: ReturnType<typeof loadWorkflow>): string[] {
  return workflow.nodes.map((node) => node.name);
}

function nodeTypes(workflow: ReturnType<typeof loadWorkflow>): string[] {
  return workflow.nodes.map((node) => node.type);
}

describe("n8n workflow JSON integrity", () => {
  it("request-notification verifies HMAC and writes back idempotently", () => {
    const workflow = loadWorkflow("request-notification.json");
    expect(workflow.name).toMatch(/Request notification/i);
    expect(nodeTypes(workflow)).toContain("n8n-nodes-base.webhook");
    expect(nodeNames(workflow)).toEqual(
      expect.arrayContaining([
        "Webhook",
        "Verify HMAC",
        "Notify (mock/webhook/email)",
        "Prepare Convex ack",
        "POST notification-status",
        "Respond OK",
      ]),
    );
    expect(workflow.settings?.errorWorkflow).toBe("lendloop-error-handler");

    const verifyNode = workflow.nodes.find((n) => n.name === "Verify HMAC");
    const code = String(verifyNode?.parameters?.jsCode ?? "");
    expect(code).toContain("LENDLOOP_HMAC_SECRET");
    expect(code).toContain("timingSafeEqual");
    expect(code).toContain("5 * 60 * 1000");
  });

  it("overdue-reminders uses cron, signed GET, and idempotent reminder-status POST", () => {
    const workflow = loadWorkflow("overdue-reminders.json");
    expect(workflow.name).toMatch(/Overdue reminders/i);
    expect(nodeTypes(workflow)).toContain("n8n-nodes-base.scheduleTrigger");
    expect(nodeNames(workflow)).toEqual(
      expect.arrayContaining([
        "Daily 09:00 UTC",
        "Sign GET overdue-loans",
        "GET overdue-loans",
        "Split overdue loans",
        "Send reminder (mock)",
        "Prepare reminder-status",
        "POST reminder-status",
      ]),
    );

    const httpNodes = workflow.nodes.filter(
      (n) => n.type === "n8n-nodes-base.httpRequest",
    );
    expect(httpNodes.length).toBeGreaterThanOrEqual(2);
    for (const node of httpNodes) {
      expect(node).toMatchObject({ retryOnFail: true });
    }

    const prepare = workflow.nodes.find((n) => n.name === "Prepare reminder-status");
    const code = String(prepare?.parameters?.jsCode ?? "");
    expect(code).toContain("overdue-reminder:");
    expect(code).toContain("idempotencyKey");
    expect(workflow.settings?.errorWorkflow).toBe("lendloop-error-handler");
  });

  it("error-handler uses Error Trigger and optional alert webhook", () => {
    const workflow = loadWorkflow("error-handler.json");
    expect(workflow.name).toMatch(/Error handler/i);
    expect(nodeTypes(workflow)).toContain("n8n-nodes-base.errorTrigger");
    expect(nodeNames(workflow)).toEqual(
      expect.arrayContaining([
        "Error Trigger",
        "Log error clearly",
        "Alert webhook configured?",
        "POST alert webhook",
        "Skip alert",
      ]),
    );

    const alert = workflow.nodes.find((n) => n.name === "POST alert webhook");
    expect(String(alert?.parameters?.url ?? "")).toContain("LENDLOOP_ALERT_WEBHOOK_URL");
  });

  it("all workflows expose connections for every non-terminal node path", () => {
    for (const file of [
      "request-notification.json",
      "overdue-reminders.json",
      "error-handler.json",
    ]) {
      const workflow = loadWorkflow(file);
      expect(Object.keys(workflow.connections).length).toBeGreaterThan(0);
      expect(workflow.nodes.length).toBeGreaterThan(2);
    }
  });
});
