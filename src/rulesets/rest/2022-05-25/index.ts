import { responseHeaderRules } from "./header-rules";
import { lifecycleRuleset } from "./lifecycle-rules";
import {
  operationRulesCompiled,
  operationRulesResource,
} from "./operation-rules";
import { propertyRulesCompiled, propertyRulesResource } from "./property-rules";
import { specificationRules } from "./specification-rules";
import {
  statusCodesRules,
  jsonApiContentTypeRule,
  resourceObjectRules,
  paginationRules,
  doNotAllowDeleteOrPostIdForSingleton,
  compoundDocuments,
} from "./json-api-rules";
import { spectralRuleset } from "./spectral";
import { withRequestSchemaCompatibility } from "./request-schema-composition";

//
const resourceRulesDefinitions = [
  responseHeaderRules,
  lifecycleRuleset,
  operationRulesResource,
  propertyRulesResource,
  specificationRules,
  statusCodesRules,
  jsonApiContentTypeRule,
  resourceObjectRules,
  paginationRules,
  doNotAllowDeleteOrPostIdForSingleton,
  compoundDocuments,
  spectralRuleset,
];

const compiledRulesDefinitions = [
  responseHeaderRules,
  operationRulesCompiled,
  propertyRulesCompiled,
  specificationRules,
  statusCodesRules,
  jsonApiContentTypeRule,
  resourceObjectRules,
  paginationRules,
  doNotAllowDeleteOrPostIdForSingleton,
  compoundDocuments,
  spectralRuleset,
];

export const resourceRules = [
  withRequestSchemaCompatibility(resourceRulesDefinitions),
];

export const compiledRules = [
  withRequestSchemaCompatibility(compiledRulesDefinitions),
];
