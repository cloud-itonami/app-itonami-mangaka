export const REPO_FULL_NAME = "cloud-itonami/app-itonami-mangaka" as const;
export const ONTOLOGY_RID = "ri.ontology.main.ontology.cloud-itonami-app-itonami-mangaka-v1" as const;
export const ONTOLOGY_NAMESPACE = "cloud.itonami.mangakaaimangapipeline" as const;
export const ONTOLOGY_API_NAME = "cloudItonamiAppItonamiMangaka" as const;
export const ONTOLOGY_DISPLAY_NAME = "Mangaka AI Manga Pipeline Ontology" as const;
export const ONTOLOGY_SUMMARY = "Ontology for AI-generated manga publishing, human reworking, and storyboard EDN round-trip within the mangaka pipeline." as const;
export const INTERFACE_API_NAME = "DomainGovernedArtifact" as const;
export const SDK_PACKAGE_NAME = "@itonami/mangaka-ai-manga-pipeline-osdk/1" as const;
export const GREEN_CROSS_ADR = "ADR-2608130100" as const;
export const CREDENTIAL_CARDS_ADR = "ADR-0093" as const;
export const RESERVED_YATAVERSE_PORT = 8788 as const;

export const EXECUTION_MODES = ["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const GOVERNANCE_STATUSES = ["admitted", "passed", "recorded", "blocked"] as const;
export type GovernanceStatus = (typeof GOVERNANCE_STATUSES)[number];

export const OBJECT_TYPE_PRIMARY_KEYS = {
  "MangaPage": "entityId",
  "StoryboardEdn": "entityId",
  "CharacterGraph": "entityId",
  "ExpressionProfile": "entityId",
  "ComfyGatewayJob": "entityId",
  "QualityGapRecord": "entityId"
} as const;
export const ACTION_BINDINGS = {
  "publish-manga-page": {
    "objectType": "MangaPage",
    "primaryKey": "entityId"
  },
  "revise-storyboard": {
    "objectType": "StoryboardEdn",
    "primaryKey": "entityId"
  },
  "dispatch-comfy-job": {
    "objectType": "ComfyGatewayJob",
    "primaryKey": "entityId"
  },
  "resolve-quality-gap": {
    "objectType": "QualityGapRecord",
    "primaryKey": "entityId"
  },
  "approve-storyboard": {
    "objectType": "StoryboardEdn",
    "primaryKey": "entityId"
  }
} as const;
export type ActionApiName = keyof typeof ACTION_BINDINGS;
