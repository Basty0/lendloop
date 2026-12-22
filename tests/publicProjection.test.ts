import { describe, expect, it } from "vitest";

/**
 * Documents the public catalog data-minimization contract.
 * The Convex query `tools.listPublicAvailable` must project only these fields.
 */
type PublicToolProjection = {
  _id: string;
  name: string;
  category: string;
};

function projectPublicTool(raw: Record<string, unknown>): PublicToolProjection {
  return {
    _id: String(raw._id),
    name: String(raw.name),
    category: String(raw.category),
  };
}

describe("public tool projection (data minimization)", () => {
  it("strips owner PII and internal fields", () => {
    const projected = projectPublicTool({
      _id: "tools_1",
      name: "Drill",
      category: "power tools",
      ownerId: "users_secret",
      ownerEmail: "neighbor@example.com",
      ownerName: "Alex",
      condition: "good",
      shortDescription: "18V cordless",
    });

    expect(projected).toEqual({
      _id: "tools_1",
      name: "Drill",
      category: "power tools",
    });
    expect(Object.keys(projected).sort()).toEqual(["_id", "category", "name"]);
  });
});
