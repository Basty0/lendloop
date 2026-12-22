import type { Id } from "../../convex/_generated/dataModel";

export type PublicTool = {
  _id: Id<"tools">;
  name: string;
  category: string;
};

export type AuthenticatedTool = {
  _id: Id<"tools">;
  name: string;
  category: string;
  condition: string;
  shortDescription: string;
  ownerId: Id<"users">;
  ownerName: string;
  trustedLender: boolean;
  availability: "available" | "on_loan";
  createdAt: number;
  updatedAt: number;
};

export type OwnedTool = {
  _id: Id<"tools">;
  ownerId: Id<"users">;
  name: string;
  category: string;
  condition: string;
  shortDescription: string;
  createdAt: number;
  updatedAt: number;
};

export type AutomationEventView = {
  _id: string;
  message: string;
  status: string;
  type: string;
  createdAt: number;
};

export type LoanView = {
  _id: Id<"loans">;
  toolId: Id<"tools">;
  ownerId: Id<"users">;
  borrowerId: Id<"users">;
  startDate: string;
  endDate: string;
  status: string;
  toolName: string;
  toolCategory: string;
  automationEvents: AutomationEventView[];
};

export type UserView = {
  _id: Id<"users">;
  clerkId: string;
  email?: string;
  name?: string;
  role: "admin" | "user";
  trustedLender: boolean;
};
