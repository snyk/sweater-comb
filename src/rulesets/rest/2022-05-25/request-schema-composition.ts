import { isDeepStrictEqual } from "util";
import { jsonPointerHelpers } from "@useoptic/json-pointer-helpers";
import {
  ExternalRule,
  OpenAPIDocument,
  RuleRunner,
} from "@useoptic/rulesets-base";

export const requestPropertyRemovalRuleName = "request property removal";
export const requiredRequestPropertiesRuleName =
  "prevent adding a required request property";

function isRelaxedRequestBranch(
  name: string | undefined,
  pointer: string,
  before: OpenAPIDocument,
  after: OpenAPIDocument,
): boolean {
  const removed = name === requestPropertyRemovalRuleName;
  if (!removed && name !== requiredRequestPropertiesRuleName) return false;

  const path = jsonPointerHelpers.decode(pointer);
  return path.some((keyword, index) => {
    if (
      removed ? keyword !== "oneOf" && keyword !== "allOf" : keyword !== "anyOf"
    ) {
      return false;
    }

    // Widening a subschema under an exclusive or negated schema can
    // narrow the set of accepted requests.
    const ancestors = path.slice(0, index);
    if (
      !/^\d+$/.test(path[index + 1]) ||
      ancestors.some(
        (segment, position) =>
          (segment === "oneOf" && /^\d+$/.test(path[position + 1])) ||
          (segment === "not" && path[position - 1] !== "properties"),
      )
    ) {
      return false;
    }

    const schemaPath = jsonPointerHelpers.compile(ancestors);
    const oldSchema = jsonPointerHelpers.tryGet(before, schemaPath);
    const newSchema = jsonPointerHelpers.tryGet(after, schemaPath);
    if (
      !oldSchema.match ||
      !newSchema.match ||
      !oldSchema.value ||
      !newSchema.value
    ) {
      return false;
    }

    const { anyOf: newBranches, ...newConstraints } = newSchema.value;
    if (!Array.isArray(newBranches) || newBranches.length === 0) return false;

    // Optic uses the composition keyword in each branch's field paths.
    // A pure switch to anyOf retains every previously accepted request.
    const { oneOf, allOf, ...otherConstraints } = oldSchema.value;
    if (oneOf !== undefined && allOf !== undefined) return false;
    const oldKeyword = oneOf !== undefined ? "oneOf" : "allOf";
    return (
      (!removed || keyword === oldKeyword) &&
      isDeepStrictEqual(oneOf ?? allOf, newBranches) &&
      isDeepStrictEqual(otherConstraints, newConstraints)
    );
  });
}

// Optic's individual property callbacks do not receive both specifications.
export function withRequestSchemaCompatibility(
  rules: ConstructorParameters<typeof RuleRunner>[0],
): ExternalRule {
  const runner = new RuleRunner(rules);
  return {
    type: "external-rule",
    async runRules(inputs) {
      const results = await runner.runRulesWithFacts(inputs);
      return results.filter(
        (result) =>
          result.passed ||
          !isRelaxedRequestBranch(
            result.name,
            result.change.location.jsonPath,
            inputs.currentJsonLike,
            inputs.nextJsonLike,
          ),
      );
    },
    async runRulesV2(inputs) {
      const results = await runner.runRules(inputs);
      return results.filter(
        (result) =>
          result.passed ||
          !isRelaxedRequestBranch(
            result.name,
            result.location.jsonPath,
            inputs.fromSpec,
            inputs.toSpec,
          ),
      );
    },
  };
}
