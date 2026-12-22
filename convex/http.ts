import { httpRouter } from "convex/server";
import {
  handleNotificationAckHttp,
  handleOverdueLoansHttp,
  handleReminderStatusHttp,
} from "./automation";

const http = httpRouter();

http.route({
  path: "/api/automation/overdue-loans",
  method: "GET",
  handler: handleOverdueLoansHttp,
});

http.route({
  path: "/api/automation/reminder-status",
  method: "POST",
  handler: handleReminderStatusHttp,
});

http.route({
  path: "/api/automation/notification-status",
  method: "POST",
  handler: handleNotificationAckHttp,
});

export default http;
