import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  httpAction,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { insertAutomationEvent } from "./lib/automationHelpers";
import {
  buildBodyPayload,
  buildGetPayload,
  SIGNATURE_HEADER,
  signHmacSha256,
  TIMESTAMP_HEADER,
  verifySignedRequest,
} from "./lib/hmac";
import {
  isValidIdempotencyKey,
  notificationIdempotencyKey,
} from "./lib/idempotency";
import { overdueReminderIdempotencyKey, todayDateOnly } from "./lib/dates";
import { requireUser } from "./lib/rbac";
import type { Id } from "./_generated/dataModel";

function getAutomationSecret(): string {
  const secret = process.env.LENDLOOP_HMAC_SECRET;
  if (!secret) {
    throw new Error("LENDLOOP_HMAC_SECRET is not configured.");
  }
  return secret;
}

function getN8nWebhookUrl(): string | null {
  return process.env.N8N_REQUEST_WEBHOOK_URL ?? null;
}

/** Internal: load minimal loan notification payload (no unnecessary PII). */
export const getLoanNotificationPayload = internalQuery({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      return null;
    }
    const tool = await ctx.db.get(loan.toolId);
    return {
      loanId: loan._id,
      toolId: loan.toolId,
      toolName: tool?.name ?? "tool",
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
    };
  },
});

export const notifyLoanStatusChange = internalAction({
  args: {
    loanId: v.id("loans"),
    previousStatus: v.union(v.string(), v.null()),
    newStatus: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ sent: boolean; reason?: string; status?: number }> => {
    const webhookUrl = getN8nWebhookUrl();
    const payloadDoc: {
      loanId: string;
      toolId: string;
      toolName: string;
      status: string;
      startDate: string;
      endDate: string;
    } | null = await ctx.runQuery(internal.automation.getLoanNotificationPayload, {
      loanId: args.loanId,
    });
    if (!payloadDoc) {
      return { sent: false, reason: "loan_not_found" };
    }

    const bodyObject: Record<string, unknown> = {
      event: "loan.status_changed",
      loanId: payloadDoc.loanId,
      toolName: payloadDoc.toolName,
      previousStatus: args.previousStatus,
      status: args.newStatus,
      startDate: payloadDoc.startDate,
      endDate: payloadDoc.endDate,
    };
    const rawBody: string = JSON.stringify(bodyObject);

    await ctx.runMutation(internal.automation.recordAutomationEvent, {
      loanId: args.loanId,
      type: "request_notification_dispatch",
      status: webhookUrl ? "queued" : "skipped_no_webhook",
      message: webhookUrl
        ? `Notification queued for status ${args.newStatus}`
        : `Notification skipped (N8N_REQUEST_WEBHOOK_URL unset) for status ${args.newStatus}`,
      idempotencyKey: notificationIdempotencyKey(
        args.loanId,
        args.newStatus,
        "dispatch",
      ),
      metadata: { previousStatus: args.previousStatus },
    });

    if (!webhookUrl) {
      return { sent: false, reason: "webhook_unset" };
    }

    const secret = getAutomationSecret();
    const timestamp = Date.now().toString();
    const signature = await signHmacSha256(secret, buildBodyPayload(timestamp, rawBody));

    const response: Response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [TIMESTAMP_HEADER]: timestamp,
        [SIGNATURE_HEADER]: signature,
      },
      body: rawBody,
    });

    await ctx.runMutation(internal.automation.recordAutomationEvent, {
      loanId: args.loanId,
      type: "request_notification_http",
      status: response.ok ? "sent" : "failed",
      message: response.ok
        ? `Request notification sent (${args.newStatus})`
        : `Request notification failed with HTTP ${response.status}`,
      idempotencyKey: notificationIdempotencyKey(
        args.loanId,
        args.newStatus,
        `http:${response.status}`,
      ),
      metadata: { httpStatus: response.status },
    });

    return { sent: response.ok, status: response.status };
  },
});

export const recordAutomationEvent = internalMutation({
  args: {
    loanId: v.optional(v.id("loans")),
    type: v.string(),
    status: v.string(),
    message: v.string(),
    idempotencyKey: v.string(),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    return await insertAutomationEvent(ctx, args);
  },
});

/** Authenticated app write-back helper (n8n uses the HTTP endpoint). */
export const recordNotificationStatus = mutation({
  args: {
    loanId: v.id("loans"),
    status: v.string(),
    message: v.string(),
    idempotencyKey: v.string(),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await insertAutomationEvent(ctx, {
      loanId: args.loanId,
      type: "request_notification_ack",
      status: args.status,
      message: args.message,
      idempotencyKey: args.idempotencyKey,
    });
  },
});

export const listRecentForLoan = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .collect();
    return events.sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
  },
});

export const listOverdueLoansInternal = internalQuery({
  args: { asOf: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const asOf = args.asOf ?? todayDateOnly();
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = approved.filter((loan) => loan.endDate < asOf);

    return await Promise.all(
      overdue.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        return {
          loanId: loan._id,
          toolName: tool?.name ?? "tool",
          endDate: loan.endDate,
          startDate: loan.startDate,
          status: loan.status,
        };
      }),
    );
  },
});

export const recordReminderStatusInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    status: v.string(),
    message: v.string(),
    idempotencyKey: v.string(),
    day: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const day = args.day ?? todayDateOnly();
    const key =
      args.idempotencyKey || overdueReminderIdempotencyKey(args.loanId, day);

    return await insertAutomationEvent(ctx, {
      loanId: args.loanId,
      type: "overdue_reminder",
      status: args.status,
      message: args.message,
      idempotencyKey: key,
      metadata: { day },
    });
  },
});

export const handleOverdueLoansHttp = httpAction(async (ctx, request) => {
  try {
    const secret = getAutomationSecret();
    const url = new URL(request.url);
    const path = url.pathname;
    const timestamp = request.headers.get(TIMESTAMP_HEADER);
    const signature = request.headers.get(SIGNATURE_HEADER);
    const payload = buildGetPayload(timestamp ?? "", "GET", path);

    const verified = await verifySignedRequest({
      secret,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload,
    });

    if (!verified.ok) {
      return new Response(JSON.stringify({ error: verified.reason }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const loans = await ctx.runQuery(internal.automation.listOverdueLoansInternal, {});
    return new Response(JSON.stringify({ loans }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "error" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
});

export const handleReminderStatusHttp = httpAction(async (ctx, request) => {
  try {
    const secret = getAutomationSecret();
    const rawBody = await request.text();
    const timestamp = request.headers.get(TIMESTAMP_HEADER);
    const signature = request.headers.get(SIGNATURE_HEADER);
    const payload = buildBodyPayload(timestamp ?? "", rawBody);

    const verified = await verifySignedRequest({
      secret,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload,
    });

    if (!verified.ok) {
      return new Response(JSON.stringify({ error: verified.reason }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(rawBody) as {
      loanId: string;
      status: string;
      message: string;
      idempotencyKey: string;
      day?: string;
    };

    if (!body.loanId || !body.status || !body.message || !body.idempotencyKey) {
      return new Response(JSON.stringify({ error: "invalid_body" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!isValidIdempotencyKey(body.idempotencyKey)) {
      return new Response(JSON.stringify({ error: "invalid_idempotency_key" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const result = await ctx.runMutation(internal.automation.recordReminderStatusInternal, {
      loanId: body.loanId as Id<"loans">,
      status: body.status,
      message: body.message,
      idempotencyKey: body.idempotencyKey,
      day: body.day,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "error" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
});

export const handleNotificationAckHttp = httpAction(async (ctx, request) => {
  try {
    const secret = getAutomationSecret();
    const rawBody = await request.text();
    const timestamp = request.headers.get(TIMESTAMP_HEADER);
    const signature = request.headers.get(SIGNATURE_HEADER);

    const verified = await verifySignedRequest({
      secret,
      timestampHeader: timestamp,
      signatureHeader: signature,
      payload: buildBodyPayload(timestamp ?? "", rawBody),
    });

    if (!verified.ok) {
      return new Response(JSON.stringify({ error: verified.reason }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(rawBody) as {
      loanId: string;
      status: string;
      message: string;
      idempotencyKey: string;
    };

    const result = await ctx.runMutation(internal.automation.recordAutomationEvent, {
      loanId: body.loanId as Id<"loans">,
      type: "request_notification_ack",
      status: body.status,
      message: body.message,
      idempotencyKey: body.idempotencyKey,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "error" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
});
