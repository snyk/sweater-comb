import { OpenAPIV3 } from "@useoptic/openapi-utilities";
import { RuleRunner, TestHelpers } from "@useoptic/rulesets-base";
import { compiledRules, resourceRules } from "..";
import { context } from "./fixtures";

const branch = (key: string): OpenAPIV3.SchemaObject => ({
  type: "object",
  properties: { [key]: { type: "string" } },
  required: [key],
});

function spec(
  position: "request" | "response",
  schema: OpenAPIV3.SchemaObject,
): OpenAPIV3.Document {
  const content = { "application/json": { schema } };
  return {
    ...TestHelpers.createEmptySpec(),
    paths: {
      "/example": {
        post: {
          requestBody: position === "request" ? { content } : undefined,
          responses: {
            "200": {
              description: "OK",
              content: position === "response" ? content : undefined,
            },
          },
        },
      },
    },
  };
}

const branches = [branch("x"), branch("y")];

describe.each([
  ["resource", new RuleRunner(resourceRules)] as const,
  ["compiled", new RuleRunner(compiledRules)] as const,
])("%s request schema composition", (_, runner) => {
  const failures = async (
    fromSpec: OpenAPIV3.Document,
    toSpec: OpenAPIV3.Document,
  ) => {
    const results = await runner.runRules({
      fromSpec,
      toSpec,
      context,
      diffs: [],
    });
    return results.filter((result) => !result.passed).map(({ name }) => name);
  };

  test.each(["oneOf", "allOf"] as const)(
    "accepts requests when %s becomes anyOf with unchanged branches",
    async (keyword) => {
      const names = await failures(
        spec("request", { [keyword]: branches }),
        spec("request", { anyOf: branches }),
      );
      expect(names).not.toContain("request property removal");
      expect(names).not.toContain("prevent adding a required request property");
    },
  );

  test("accepts a relaxation under an existing request property", async () => {
    const names = await failures(
      spec("request", {
        type: "object",
        properties: { payload: { oneOf: branches } },
      }),
      spec("request", {
        type: "object",
        properties: { payload: { anyOf: branches } },
      }),
    );
    expect(names).not.toContain("request property removal");
    expect(names).not.toContain("prevent adding a required request property");
  });

  test("still checks composition under a newly required request property", async () => {
    const names = await failures(
      spec("request", { type: "object", properties: {} }),
      spec("request", {
        type: "object",
        required: ["payload"],
        properties: { payload: { anyOf: branches } },
      }),
    );
    expect(names).toContain("prevent adding a required request property");
  });

  test("still checks request branches that changed", async () => {
    const names = await failures(
      spec("request", { oneOf: branches }),
      spec("request", { anyOf: [branch("x"), branch("z")] }),
    );
    expect(names).toContain("request property removal");
    expect(names).toContain("prevent adding a required request property");
  });

  test("still checks a widening inside an enclosing oneOf", async () => {
    const names = await failures(
      spec("request", { oneOf: [{ oneOf: branches }, branch("z")] }),
      spec("request", { oneOf: [{ anyOf: branches }, branch("z")] }),
    );
    expect(names).toContain("request property removal");
    expect(names).toContain("prevent adding a required request property");
  });

  test("still checks a narrowing request", async () => {
    const names = await failures(
      spec("request", { anyOf: branches }),
      spec("request", { oneOf: branches }),
    );
    expect(names).toContain("request property removal");
  });

  test("still checks a widened response", async () => {
    const names = await failures(
      spec("response", { oneOf: branches }),
      spec("response", { anyOf: branches }),
    );
    expect(names).toContain("response property removal");
  });
});
