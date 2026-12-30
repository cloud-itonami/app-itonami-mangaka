import {
  type InterfaceType,
  type ObjectType,
  OntologyEntityTypeEnum,
  defineCreateObjectAction,
  defineLink,
  defineObject,
  importOntologyEntity,
  importSharedPropertyType,
} from "@osdk/maker";
import { DEFINITION } from "./locales.mts";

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

// Canonical SharedPropertyTypes imported from com-junkawasaki/west-manifest governance-core (zero local duplication)
export const sptValidationDigest = importSharedPropertyType({
  apiName: "validationDigest",
  packageName: "gov",
  typeHint: "string",
});
export const sptExecutionMode = importSharedPropertyType({
  apiName: "executionMode",
  packageName: "gov",
  typeHint: "string",
});
export const sptEgressPermitted = importSharedPropertyType({
  apiName: "egressPermitted",
  packageName: "gov",
  typeHint: "boolean",
});
export const sptGovernanceStatus = importSharedPropertyType({
  apiName: "governanceStatus",
  packageName: "gov",
  typeHint: "string",
});

// Canonical InterfaceType imported from west-manifest.governance-core
export const extDomainGovernedArtifact = {
  __type: OntologyEntityTypeEnum.INTERFACE_TYPE,
  apiName: "gov.DomainGovernedArtifact",
  displayMetadata: {
    displayName: "DomainGovernedArtifact",
    description: "Canonical governed artifact interface imported from west-manifest governance-core.",
  },
  status: { type: "active" as const },
  extendsInterfaces: [],
  links: [],
  propertiesV2: {
    "gov.validationDigest": { required: true, sharedPropertyType: sptValidationDigest },
    "gov.executionMode": { required: true, sharedPropertyType: sptExecutionMode },
    "gov.egressPermitted": { required: true, sharedPropertyType: sptEgressPermitted },
    "gov.governanceStatus": { required: true, sharedPropertyType: sptGovernanceStatus },
  },
  propertiesV3: {
    "gov.validationDigest": { required: true, sharedPropertyType: sptValidationDigest },
    "gov.executionMode": { required: true, sharedPropertyType: sptExecutionMode },
    "gov.egressPermitted": { required: true, sharedPropertyType: sptEgressPermitted },
    "gov.governanceStatus": { required: true, sharedPropertyType: sptGovernanceStatus },
  },
} as const;
importOntologyEntity(extDomainGovernedArtifact as unknown as Parameters<typeof importOntologyEntity>[0]);

// Canonical parent ObjectTypes imported for cross-ontology defineLink
export const extRepositoryAnchor = {
  __type: OntologyEntityTypeEnum.OBJECT_TYPE,
  apiName: "gov.RepositoryAnchor",
  displayName: "Repository Anchor",
  pluralDisplayName: "Repository Anchors",
  primaryKeyPropertyApiName: "repoId",
  titlePropertyApiName: "repoId",
  properties: [
    { apiName: "repoId", type: "string", displayName: "Repository ID" },
    { apiName: "org", type: "string", displayName: "Owned Organization" },
    { apiName: "verificationState", type: "string", displayName: "Verification State" },
  ],
} as const;
importOntologyEntity(extRepositoryAnchor as unknown as Parameters<typeof importOntologyEntity>[0]);

export const extCanonicalParent = {
  __type: OntologyEntityTypeEnum.OBJECT_TYPE,
  apiName: "oac.SekaiShushuDomain",
  displayName: "Sekai Shushu Domain",
  pluralDisplayName: "Sekai Shushu Domains",
  primaryKeyPropertyApiName: "domainId",
  titlePropertyApiName: "domainId",
  properties: [
    { apiName: "domainId", type: "string", displayName: "Canonical Parent ID" },
    { apiName: "canonicalCode", type: "string", displayName: "Canonical Code" },
  ],
} as const;
importOntologyEntity(extCanonicalParent as unknown as Parameters<typeof importOntologyEntity>[0]);

const interfaceMapping = [
  {
    implements: extDomainGovernedArtifact as unknown as InterfaceType,
    propertyMapping: [
      { interfaceProperty: "gov.validationDigest", mapsTo: "validationDigest" },
      { interfaceProperty: "gov.executionMode", mapsTo: "executionMode" },
      { interfaceProperty: "gov.egressPermitted", mapsTo: "egressPermitted" },
      { interfaceProperty: "gov.governanceStatus", mapsTo: "governanceStatus" },
    ],
  },
];

export const objMangaWork = defineObject({
  apiName: "MangaWork",
  displayName: "Manga Work",
  pluralDisplayName: "Manga Works",
  description: "A published or in-progress manga work authored by the mangaka AI pipeline, tracked through its lifecycle from generation to human rework.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    title: str(),
    seriesName: str(),
    publicationStatus: str(),
    generationTimestamp: ts(),
    reworkCount: int(),
    isPublished: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaPage = defineObject({
  apiName: "MangaPage",
  displayName: "Manga Page",
  pluralDisplayName: "Manga Pages",
  description: "A single page within a manga work, stored as R2 blob with associated komawari layout geometry.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    pageOrder: int(),
    blobCid: str(),
    komawariLayoutId: str(),
    renderQualityScore: dbl(),
    isReworked: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objStoryboardArtifact = defineObject({
  apiName: "StoryboardArtifact",
  displayName: "Storyboard Artifact",
  pluralDisplayName: "Storyboard Artifacts",
  description: "An EDN storyboard export that feeds back into the mangaka pipeline as input for the next generation cycle.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    sourceWorkId: str(),
    ednContent: str(),
    pipelineInputTimestamp: ts(),
    revisionCount: int(),
    isApproved: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objCharacterGraph = defineObject({
  apiName: "CharacterGraph",
  displayName: "Character Graph",
  pluralDisplayName: "Character Graphs",
  description: "A knowledge graph of characters within a manga work, analyzed for expression consistency and narrative coherence.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    workId: str(),
    characterCount: int(),
    expressionConsistencyScore: dbl(),
    lastAnalyzedTimestamp: ts(),
    hasDrift: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objStyleRecipe = defineObject({
  apiName: "StyleRecipe",
  displayName: "Style Recipe",
  pluralDisplayName: "Style Recipes",
  description: "A ComfyUI recipe or style definition from the recipe ledger, governing the visual style of generated manga pages.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    recipeName: str(),
    styleRegistryId: str(),
    comfyGatewayEndpoint: str(),
    qualityGapScore: dbl(),
    isActive: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objPerceptionAxis = defineObject({
  apiName: "PerceptionAxis",
  displayName: "Perception Axis",
  pluralDisplayName: "Perception Axises",
  description: "A QA/perception axis from the kami-mangaka-qa registry, used to evaluate manga page quality through delegated facade.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    axisName: str(),
    thresholdScore: dbl(),
    lastEvaluatedTimestamp: ts(),
    isDelegated: bool(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

// Chapters, their lines and the languages they are read in (AWAI-4883). The instances of MangaLocale and MangaTerm
// are in locales.mts, chapters and lines in serial/series/chapters, translations in serial/series/translations.
export const objMangaLocale = defineObject({
  apiName: "MangaLocale",
  displayName: "Manga Locale",
  pluralDisplayName: "Manga Locales",
  description: "A language the manga can be read in: its BCP 47 tag, URL path, lettering and place in the fallback order. Exactly one is the default.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    languageTag: str(),
    ownName: str(),
    urlPath: str(),
    isOffered: bool(),
    isDefault: bool(),
    fallbackRank: int(),
    letteringDirection: str(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaChapter = defineObject({
  apiName: "MangaChapter",
  displayName: "Manga Chapter",
  pluralDisplayName: "Manga Chapters",
  description: "One chapter of a manga work, written in the default language.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    workId: str(),
    chapterNumber: int(),
    title: str(),
    logline: str(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaLine = defineObject({
  apiName: "MangaLine",
  displayName: "Manga Line",
  pluralDisplayName: "Manga Lines",
  description: "One piece of text on a page: a title, a balloon, a caption or a sound effect, named by page, panel and place.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    chapterId: str(),
    lineKind: str(),
    pageNumber: int(),
    panelNumber: int(),
    speakerId: str(),
    sourceText: str(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaLineTranslation = defineObject({
  apiName: "MangaLineTranslation",
  displayName: "Manga Line Translation",
  pluralDisplayName: "Manga Line Translations",
  description: "The wording of one line in one language, with the digest of the source text it was made from.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    lineId: str(),
    languageTag: str(),
    translatedText: str(),
    sourceTextSha256: str(),
    translationSource: str(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaTerm = defineObject({
  apiName: "MangaTerm",
  displayName: "Manga Term",
  pluralDisplayName: "Manga Terms",
  description: "A name or word that is the same in every chapter of a language.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    languageTag: str(),
    termText: str(),
    usageNote: str(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const objMangaChapterEdition = defineObject({
  apiName: "MangaChapterEdition",
  displayName: "Manga Chapter Edition",
  pluralDisplayName: "Manga Chapter Editions",
  description: "The published pages of one chapter in one language. The default edition always exists; any other is optional and never holds the default one back.",
  primaryKeyPropertyApiName: "entityId",
  titlePropertyApiName: "entityId",
  implementsInterfaces: interfaceMapping,
  properties: {
    entityId: str(),
    chapterId: str(),
    languageTag: str(),
    contentSha256: str(),
    manifestCid: str(),
    publishedAt: ts(),
    repositoryAnchorId: str(),
    canonicalTargetId: str(),
    ontologyVerificationState: str(),
    validationDigest: { type: "string" as const, sharedPropertyType: sptValidationDigest },
    executionMode: { type: "string" as const, sharedPropertyType: sptExecutionMode },
    egressPermitted: { type: "boolean" as const, sharedPropertyType: sptEgressPermitted },
    governanceStatus: { type: "string" as const, sharedPropertyType: sptGovernanceStatus },
    createdAt: ts(),
    updatedAt: ts(),
  },
});

export const linkContainsMangaPage = defineLink({
  apiName: "containsMangaPage",
  one: {
    object: objMangaWork,
    metadata: {
      apiName: "pages",
      displayName: "pages",
      pluralDisplayName: "pages",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaPage,
    metadata: {
      apiName: "parentWork",
      displayName: "parentWork",
      pluralDisplayName: "parentWork",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkDerivesStoryboard = defineLink({
  apiName: "derivesStoryboard",
  one: {
    object: objMangaWork,
    metadata: {
      apiName: "storyboards",
      displayName: "storyboards",
      pluralDisplayName: "storyboards",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objStoryboardArtifact,
    metadata: {
      apiName: "sourceWork",
      displayName: "sourceWork",
      pluralDisplayName: "sourceWork",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkAnalyzesCharacterGraph = defineLink({
  apiName: "analyzesCharacterGraph",
  one: {
    object: objMangaWork,
    metadata: {
      apiName: "characterGraphs",
      displayName: "characterGraphs",
      pluralDisplayName: "characterGraphs",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objCharacterGraph,
    metadata: {
      apiName: "analyzedWork",
      displayName: "analyzedWork",
      pluralDisplayName: "analyzedWork",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkAppliesStyleRecipe = defineLink({
  apiName: "appliesStyleRecipe",
  one: {
    object: objMangaPage,
    metadata: {
      apiName: "appliedRecipes",
      displayName: "appliedRecipes",
      pluralDisplayName: "appliedRecipes",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objStyleRecipe,
    metadata: {
      apiName: "appliedToPages",
      displayName: "appliedToPages",
      pluralDisplayName: "appliedToPages",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkEvaluatesPerceptionAxis = defineLink({
  apiName: "evaluatesPerceptionAxis",
  one: {
    object: objMangaPage,
    metadata: {
      apiName: "evaluatedAxes",
      displayName: "evaluatedAxes",
      pluralDisplayName: "evaluatedAxes",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objPerceptionAxis,
    metadata: {
      apiName: "evaluatesPages",
      displayName: "evaluatesPages",
      pluralDisplayName: "evaluatesPages",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "entityId",
});

export const linkWorkHasChapter = defineLink({
  apiName: "mangaWorkHasChapter",
  one: {
    object: objMangaWork,
    metadata: {
      apiName: "chapters",
      displayName: "chapters",
      pluralDisplayName: "chapters",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaChapter,
    metadata: {
      apiName: "work",
      displayName: "work",
      pluralDisplayName: "work",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "workId",
});

export const linkChapterHasLine = defineLink({
  apiName: "mangaChapterHasLine",
  one: {
    object: objMangaChapter,
    metadata: {
      apiName: "lines",
      displayName: "lines",
      pluralDisplayName: "lines",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaLine,
    metadata: {
      apiName: "chapter",
      displayName: "chapter",
      pluralDisplayName: "chapter",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "chapterId",
});

export const linkLineHasTranslation = defineLink({
  apiName: "mangaLineHasTranslation",
  one: {
    object: objMangaLine,
    metadata: {
      apiName: "translations",
      displayName: "translations",
      pluralDisplayName: "translations",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaLineTranslation,
    metadata: {
      apiName: "line",
      displayName: "line",
      pluralDisplayName: "line",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "lineId",
});

export const linkLocaleHasTranslation = defineLink({
  apiName: "mangaLocaleHasTranslation",
  one: {
    object: objMangaLocale,
    metadata: {
      apiName: "lineTranslations",
      displayName: "lineTranslations",
      pluralDisplayName: "lineTranslations",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaLineTranslation,
    metadata: {
      apiName: "locale",
      displayName: "locale",
      pluralDisplayName: "locale",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "languageTag",
});

export const linkChapterHasEdition = defineLink({
  apiName: "mangaChapterHasEdition",
  one: {
    object: objMangaChapter,
    metadata: {
      apiName: "editions",
      displayName: "editions",
      pluralDisplayName: "editions",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaChapterEdition,
    metadata: {
      apiName: "chapterOfEdition",
      displayName: "chapterOfEdition",
      pluralDisplayName: "chapterOfEdition",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "chapterId",
});

export const linkLocaleHasEdition = defineLink({
  apiName: "mangaLocaleHasEdition",
  one: {
    object: objMangaLocale,
    metadata: {
      apiName: "chapterEditions",
      displayName: "chapterEditions",
      pluralDisplayName: "chapterEditions",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaChapterEdition,
    metadata: {
      apiName: "localeOfEdition",
      displayName: "localeOfEdition",
      pluralDisplayName: "localeOfEdition",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "languageTag",
});

export const linkToRepositoryAnchor = defineLink({
  apiName: "mangakaAiPublishingToRepositoryAnchor",
  one: {
    object: extRepositoryAnchor as unknown as ObjectType,
    metadata: {
      apiName: "mangakaAiPublishingGovernedRecords",
      displayName: "mangakaAiPublishingGovernedRecords",
      pluralDisplayName: "mangakaAiPublishingGovernedRecords",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaWork,
    metadata: {
      apiName: "repositoryAnchor",
      displayName: "repositoryAnchor",
      pluralDisplayName: "repositoryAnchor",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "repositoryAnchorId",
});

export const linkToCanonicalParent = defineLink({
  apiName: "mangakaAiPublishingToCanonicalParent",
  one: {
    object: extCanonicalParent as unknown as ObjectType,
    metadata: {
      apiName: "mangakaAiPublishingDomainItems",
      displayName: "mangakaAiPublishingDomainItems",
      pluralDisplayName: "mangakaAiPublishingDomainItems",
      visibility: "NORMAL",
    },
  },
  toMany: {
    object: objMangaWork,
    metadata: {
      apiName: "canonicalDomain",
      displayName: "canonicalDomain",
      pluralDisplayName: "canonicalDomain",
      visibility: "NORMAL",
    },
  },
  manyForeignKeyProperty: "canonicalTargetId",
});

export const actionPublishMangaWork = defineCreateObjectAction({
  objectType: objMangaWork,
  apiName: "publish-manga-work",
  displayName: "Publish Manga Work",
  description: "Transition a manga work from draft to published state, making its pages readable via the public reader at mangaka.itonami.cloud.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    title: reqStr(),
    seriesName: reqStr(),
    publicationStatus: reqStr(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionReworkMangaPage = defineCreateObjectAction({
  objectType: objMangaPage,
  apiName: "rework-manga-page",
  displayName: "Rework Manga Page",
  description: "Mark a published manga page as reworked by a human artist, incrementing the rework count on the parent work.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    pageOrder: reqInt(),
    blobCid: reqStr(),
    komawariLayoutId: reqStr(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionApproveStoryboardArtifact = defineCreateObjectAction({
  objectType: objStoryboardArtifact,
  apiName: "approve-storyboard-artifact",
  displayName: "Approve Storyboard Artifact",
  description: "Approve a storyboard EDN artifact for ingestion back into the mangaka generation pipeline.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    sourceWorkId: reqStr(),
    ednContent: reqStr(),
    pipelineInputTimestamp: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionActivateStyleRecipe = defineCreateObjectAction({
  objectType: objStyleRecipe,
  apiName: "activate-style-recipe",
  displayName: "Activate Style Recipe",
  description: "Activate a style recipe from the recipe ledger for use in the ComfyUI gateway pipeline.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    recipeName: reqStr(),
    styleRegistryId: reqStr(),
    comfyGatewayEndpoint: reqStr(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionEvaluatePerceptionAxis = defineCreateObjectAction({
  objectType: objPerceptionAxis,
  apiName: "evaluate-perception-axis",
  displayName: "Evaluate Perception Axis",
  description: "Trigger a delegated QA evaluation of a perception axis against manga page content.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    axisName: reqStr(),
    thresholdScore: reqDbl(),
    lastEvaluatedTimestamp: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});

export const actionPublishMangaChapterEdition = defineCreateObjectAction({
  objectType: objMangaChapterEdition,
  apiName: "publish-manga-chapter-edition",
  displayName: "Publish Manga Chapter Edition",
  description: "Publish the checked pages of one chapter in one of the languages defined in locales.mts.",
  status: "active",
  parameterConfiguration: {
    entityId: reqStr(),
    chapterId: reqStr(),
    languageTag: reqChoice(DEFINITION.locales.map((l) => l.tag)),
    contentSha256: reqStr(),
    manifestCid: reqStr(),
    publishedAt: reqTs(),
    egressPermitted: reqBool(),
    executionMode: reqChoice(["VALIDATE_ONLY", "VALIDATE_AND_EXECUTE"]),
    validationDigest: reqStr(),
    governanceStatus: reqChoice(["admitted", "passed", "recorded", "blocked"]),
    createdAt: reqTs(),
  },
});
