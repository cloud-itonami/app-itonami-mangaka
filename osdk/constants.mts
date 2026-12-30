export const REPO_FULL_NAME = "cloud-itonami/app-itonami-mangaka" as const;
export const ONTOLOGY_RID = "ri.ontology.main.ontology.cloud-itonami-app-itonami-mangaka-v1" as const;
export const ONTOLOGY_NAMESPACE = "cloud.itonami.mangakaaipublishing" as const;
export const ONTOLOGY_API_NAME = "cloudItonamiAppItonamiMangaka" as const;
export const ONTOLOGY_DISPLAY_NAME = "Mangaka AI Manga Publishing Ontology" as const;
export const ONTOLOGY_SUMMARY = "Governed ontology for AI-generated manga publishing, reworking, and storyboard pipeline orchestration within the itonami cloud platform." as const;
export const INTERFACE_API_NAME = "gov.DomainGovernedArtifact" as const;
export const CROSS_ONTOLOGY_MODE = true as const;
export const ONTOLOGY_VERIFICATION_STATE = "hypothesis" as const;
export const CANONICAL_PARENT_OBJECT = "oac.SekaiShushuDomain" as const;
export const CANONICAL_PARENT_INTERFACE = "gov.DomainGovernedArtifact" as const;
export const IMPORTED_ONTOLOGY_REFS = ["west-manifest.governance-core (gov.DomainGovernedArtifact, gov.RepositoryAnchor)","itonami.oac.keisan.shushu (oac.SekaiShushuDomain)"] as const;
export const CROSS_ONTOLOGY_LINKS = [
  {
    "apiName": "mangakaAiPublishingToRepositoryAnchor",
    "fromObject": "MangaWork",
    "targetObject": "gov.RepositoryAnchor",
    "targetOntology": "west-manifest.governance-core",
    "foreignKey": "repositoryAnchorId"
  },
  {
    "apiName": "mangakaAiPublishingToCanonicalParent",
    "fromObject": "MangaWork",
    "targetObject": "oac.SekaiShushuDomain",
    "targetOntology": "itonami.oac.keisan.shushu",
    "foreignKey": "canonicalTargetId"
  }
] as const;
export const MD_DOCS_INDEXED = 34 as const;
export const SDK_PACKAGE_NAME = "@itonami/mangaka-ai-publishing-osdk/1" as const;
export const GREEN_CROSS_ADR = "ADR-2608130100" as const;
export const CREDENTIAL_CARDS_ADR = "ADR-0093" as const;
export const RESERVED_YATAVERSE_PORT = 8788 as const;

export const EXECUTION_MODES = ["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const GOVERNANCE_STATUSES = ["admitted", "passed", "recorded", "blocked"] as const;
export type GovernanceStatus = (typeof GOVERNANCE_STATUSES)[number];

export const OBJECT_TYPE_PRIMARY_KEYS = {
  "MangaWork": "entityId",
  "MangaPage": "entityId",
  "StoryboardArtifact": "entityId",
  "CharacterGraph": "entityId",
  "StyleRecipe": "entityId",
  "PerceptionAxis": "entityId",
  "MangaLocale": "entityId",
  "MangaChapter": "entityId",
  "MangaLine": "entityId",
  "MangaLineTranslation": "entityId",
  "MangaTerm": "entityId",
  "MangaChapterEdition": "entityId"
} as const;
export const ACTION_BINDINGS = {
  "publish-manga-work": {
    "objectType": "MangaWork",
    "primaryKey": "entityId"
  },
  "rework-manga-page": {
    "objectType": "MangaPage",
    "primaryKey": "entityId"
  },
  "approve-storyboard-artifact": {
    "objectType": "StoryboardArtifact",
    "primaryKey": "entityId"
  },
  "activate-style-recipe": {
    "objectType": "StyleRecipe",
    "primaryKey": "entityId"
  },
  "evaluate-perception-axis": {
    "objectType": "PerceptionAxis",
    "primaryKey": "entityId"
  },
  "publish-manga-chapter-edition": {
    "objectType": "MangaChapterEdition",
    "primaryKey": "entityId"
  }
} as const;
export type ActionApiName = keyof typeof ACTION_BINDINGS;
