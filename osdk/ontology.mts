import {
  defineCreateObjectAction,
  defineInterface,
  defineLink,
  defineObject,
  defineSharedPropertyType,
} from "@osdk/maker";

const str = () => ({ type: "string" as const });
const int = () => ({ type: "integer" as const });
const dbl = () => ({ type: "double" as const });
const bool = () => ({ type: "boolean" as const });
const ts = () => ({ type: "timestamp" as const });

const oneOf = (values: readonly string[]) => ({
  type: "oneOf" as const,
  oneOf: values.map((value) => ({
    label: value,
    value: { type: "string" as const, string: value },
  })),
});

const reqStr = () => ({ customParameterType: "string" as const, required: true });
const reqInt = () => ({ customParameterType: "integer" as const, required: true });
const reqDbl = () => ({ customParameterType: "double" as const, required: true });
const reqBool = () => ({ customParameterType: "boolean" as const, required: true });
const reqTs = () => ({ customParameterType: "timestamp" as const, required: true });
const reqChoice = (values: readonly string[]) => ({
  customParameterType: "string" as const,
  required: true,
  allowedValues: oneOf(values),
});

export const sptValidationDigest = defineSharedPropertyType({
  apiName: "validationDigest",
  displayName: "Validation Digest",
  type: "string",
  description: "SHA-256 digest binding VALIDATE_ONLY admission to VALIDATE_AND_EXECUTE.",
});
export const sptExecutionMode = defineSharedPropertyType({
  apiName: "executionMode",
  displayName: "Execution Mode",
  type: "string",
  description: "Palantir OSDK governed execution mode.",
});
export const sptEgressPermitted = defineSharedPropertyType({
  apiName: "egressPermitted",
  displayName: "Egress Permitted",
  type: "boolean",
  description: "Green-Cross ADR-2608130100 egress posture (false by default).",
});
export const sptGovernanceStatus = defineSharedPropertyType({
  apiName: "governanceStatus",
  displayName: "Governance Status",
  type: "string",
  description: "Fail-closed OSDK governance state.",
});

export const domainGovernedArtifact = defineInterface({
  apiName: "DomainGovernedArtifact",
  displayName: "DomainGovernedArtifact",
  description: "Common governed interface for cloud-itonami/app-itonami-mangaka under ADR-2608130100 and ADR-0093.",
  properties: {
    validationDigest: sptValidationDigest,
    executionMode: sptExecutionMode,
    egressPermitted: sptEgressPermitted,
    governanceStatus: sptGovernanceStatus,
  },
});

const interfaceMapping = [
  {
    implements: domainGovernedArtifact,
    propertyMapping: [
      { interfaceProperty: "validationDigest", mapsTo: "validationDigest" },
      { interfaceProperty: "executionMode", mapsTo: "executionMode" },
      { interfaceProperty: "egressPermitted", mapsTo: "egressPermitted" },
      { interfaceProperty: "governanceStatus", mapsTo: "governanceStatus" },
    ],
  },
];

export const objMangaPage = defineObject({
  apiName: "MangaPage",
  displayName: "Manga Page",
  pluralDisplayName: "Manga Pages",
  description: "A published manga page stored as a R2 blob with D1 work-row metadata.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    cid: str(),
    pageNumber: int(),
    publishedAt: ts(),
    isPublished: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objStoryboardEdn = defineObject({
  apiName: "StoryboardEdn",
  displayName: "Storyboard EDN",
  pluralDisplayName: "Storyboard EDNs",
  description: "A storyboard written in EDN format that feeds back into the mangaka pipeline as input.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    sourcePageCid: str(),
    revisionCount: int(),
    isApproved: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objCharacterGraph = defineObject({
  apiName: "CharacterGraph",
  displayName: "Character Graph",
  pluralDisplayName: "Character Graphs",
  description: "A graph representation of characters and their relationships used in AI generation.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    nodeCount: int(),
    edgeCount: int(),
    lastAnalyzedAt: ts(),
    isActive: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objExpressionProfile = defineObject({
  apiName: "ExpressionProfile",
  displayName: "Expression Profile",
  pluralDisplayName: "Expression Profiles",
  description: "An analysis profile capturing facial expressions and emotional states for AI rendering.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    expressionLabel: str(),
    intensityScore: dbl(),
    analyzedAt: ts(),
    isPerceptuallyValid: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objComfyGatewayJob = defineObject({
  apiName: "ComfyGatewayJob",
  displayName: "ComfyUI Gateway Job",
  pluralDisplayName: "ComfyUI Gateway Jobs",
  description: "A job dispatched to the ComfyUI gateway for AI image generation.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    workflowId: str(),
    gpuFleetNode: str(),
    dispatchedAt: ts(),
    isCompleted: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objQualityGapRecord = defineObject({
  apiName: "QualityGapRecord",
  displayName: "Quality Gap Record",
  pluralDisplayName: "Quality Gap Records",
  description: "A record identifying quality gaps detected during the manga generation pipeline.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    gapCategory: str(),
    severityScore: dbl(),
    detectedAt: ts(),
    isResolved: bool(),
    validationDigest: str(),
    executionMode: str(),
    egressPermitted: bool(),
    governanceStatus: str(),
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const linkPageHasStoryboard = defineLink({
  apiName: "pageHasStoryboard",
  one: {
    object: objMangaPage,
    metadata: {
      apiName: "storyboards",
      displayName: "storyboards",
      pluralDisplayName: "storyboards",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objStoryboardEdn,
    metadata: {
      apiName: "sourcePage",
      displayName: "sourcePage",
      pluralDisplayName: "sourcePage",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkCharacterGraphInfluencesPage = defineLink({
  apiName: "characterGraphInfluencesPage",
  one: {
    object: objCharacterGraph,
    metadata: {
      apiName: "generatedPages",
      displayName: "generatedPages",
      pluralDisplayName: "generatedPages",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaPage,
    metadata: {
      apiName: "influencingGraph",
      displayName: "influencingGraph",
      pluralDisplayName: "influencingGraph",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkExpressionProfileBelongsToCharacter = defineLink({
  apiName: "expressionProfileBelongsToCharacter",
  one: {
    object: objExpressionProfile,
    metadata: {
      apiName: "expressionProfiles",
      displayName: "expressionProfiles",
      pluralDisplayName: "expressionProfiles",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objCharacterGraph,
    metadata: {
      apiName: "characterNode",
      displayName: "characterNode",
      pluralDisplayName: "characterNode",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkComfyJobProducesPage = defineLink({
  apiName: "comfyJobProducesPage",
  one: {
    object: objComfyGatewayJob,
    metadata: {
      apiName: "producedPages",
      displayName: "producedPages",
      pluralDisplayName: "producedPages",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaPage,
    metadata: {
      apiName: "originatingJob",
      displayName: "originatingJob",
      pluralDisplayName: "originatingJob",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkQualityGapDetectedOnPage = defineLink({
  apiName: "qualityGapDetectedOnPage",
  one: {
    object: objQualityGapRecord,
    metadata: {
      apiName: "qualityGaps",
      displayName: "qualityGaps",
      pluralDisplayName: "qualityGaps",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaPage,
    metadata: {
      apiName: "affectedPage",
      displayName: "affectedPage",
      pluralDisplayName: "affectedPage",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const actionPublishMangaPage = defineCreateObjectAction({
  objectType: objMangaPage,
  apiName: "publish-manga-page",
  displayName: "Publish Manga Page",
  description: "Publishes a manga page to the public reader by setting isPublished to true and recording the publishedAt timestamp.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    cid: reqStr(),
    pageNumber: reqInt(),
    publishedAt: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionReviseStoryboard = defineCreateObjectAction({
  objectType: objStoryboardEdn,
  apiName: "revise-storyboard",
  displayName: "Revise Storyboard",
  description: "Increments the revisionCount on a storyboard EDN record after human reworking of an AI-generated page.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    sourcePageCid: reqStr(),
    revisionCount: reqInt(),
    isApproved: reqBool(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionDispatchComfyJob = defineCreateObjectAction({
  objectType: objComfyGatewayJob,
  apiName: "dispatch-comfy-job",
  displayName: "Dispatch ComfyUI Job",
  description: "Dispatches a new ComfyUI gateway job to the GPU fleet for AI manga image generation.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    workflowId: reqStr(),
    gpuFleetNode: reqStr(),
    dispatchedAt: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionResolveQualityGap = defineCreateObjectAction({
  objectType: objQualityGapRecord,
  apiName: "resolve-quality-gap",
  displayName: "Resolve Quality Gap",
  description: "Marks a detected quality gap as resolved after corrective action has been taken.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    gapCategory: reqStr(),
    severityScore: reqDbl(),
    detectedAt: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionApproveStoryboard = defineCreateObjectAction({
  objectType: objStoryboardEdn,
  apiName: "approve-storyboard",
  displayName: "Approve Storyboard",
  description: "Approves a storyboard EDN for ingestion back into the mangaka generation pipeline.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    sourcePageCid: reqStr(),
    revisionCount: reqInt(),
    isApproved: reqBool(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});
