<!-- Auto-generated from osdk/ontology.mts + osdk/ontology.oac.kotoba. Do not hand-edit. -->
# cloud-itonami/app-itonami-mangaka — Palantir OSDK & Kotoba OaC

- **Ontology RID**: `ri.ontology.main.ontology.cloud-itonami-app-itonami-mangaka-v1`
- **Display Name**: Mangaka AI Manga Publishing Ontology
- **Verification State**: `hypothesis`
- **Canonical Interface**: `gov.DomainGovernedArtifact` (zero local interface duplication)
- **Canonical Parent Target**: `oac.SekaiShushuDomain`
- **Cross-Ontology Links (2)**: `mangakaAiPublishingToRepositoryAnchor` -> `gov.RepositoryAnchor`, `mangakaAiPublishingToCanonicalParent` -> `oac.SekaiShushuDomain`
- **Indexed Markdown Artifacts**: 34 (`osdk/docs-manifest.oac.kotoba`)

## Local ObjectTypes (6)
- `MangaWork` (PK: `entityId`) — A published or in-progress manga work authored by the mangaka AI pipeline, tracked through its lifecycle from generation to human rework.
- `MangaPage` (PK: `entityId`) — A single page within a manga work, stored as R2 blob with associated komawari layout geometry.
- `StoryboardArtifact` (PK: `entityId`) — An EDN storyboard export that feeds back into the mangaka pipeline as input for the next generation cycle.
- `CharacterGraph` (PK: `entityId`) — A knowledge graph of characters within a manga work, analyzed for expression consistency and narrative coherence.
- `StyleRecipe` (PK: `entityId`) — A ComfyUI recipe or style definition from the recipe ledger, governing the visual style of generated manga pages.
- `PerceptionAxis` (PK: `entityId`) — A QA/perception axis from the kami-mangaka-qa registry, used to evaluate manga page quality through delegated facade.
