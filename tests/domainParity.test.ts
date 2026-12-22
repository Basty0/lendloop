import { describe, expect, it } from "vitest";
import * as libMachine from "../lib/domain/loanStateMachine";
import * as convexMachine from "../convex/lib/loanStateMachine";
import {
  buildBodyPayload,
  buildGetPayload,
  REPLAY_WINDOW_MS as libWindow,
  signHmacSha256 as libSign,
  timingSafeEqual as libEq,
} from "../lib/security/hmac";
import {
  buildBodyPayload as cBody,
  buildGetPayload as cGet,
  REPLAY_WINDOW_MS as convexWindow,
  signHmacSha256 as convexSign,
  timingSafeEqual as convexEq,
} from "../convex/lib/hmac";

describe("domain parity (lib ↔ convex)", () => {
  it("keeps loan state machines aligned", () => {
    expect(convexMachine.LOAN_STATUSES).toEqual(libMachine.LOAN_STATUSES);
    expect(convexMachine.LOAN_TRANSITIONS).toEqual(libMachine.LOAN_TRANSITIONS);
    expect(convexMachine.LOAN_TRANSITION_ACTORS).toEqual(
      libMachine.LOAN_TRANSITION_ACTORS,
    );
    expect(
      convexMachine.assertLoanTransition("pending", "approved", "owner"),
    ).toEqual(libMachine.assertLoanTransition("pending", "approved", "owner"));
  });

  it("keeps HMAC helpers behaviorally identical", async () => {
    expect(convexWindow).toBe(libWindow);
    expect(cBody(1, "{}")).toBe(buildBodyPayload(1, "{}"));
    expect(cGet(1, "get", "/x")).toBe(buildGetPayload(1, "GET", "/x"));
    expect(convexEq("aa", "aa")).toBe(libEq("aa", "aa"));

    const secret = "parity-secret";
    const payload = buildBodyPayload(Date.now(), '{"ok":true}');
    const a = await libSign(secret, payload);
    const b = await convexSign(secret, payload);
    expect(a).toBe(b);
  });
});
