import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace publishMangaChapterEdition {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    canonicalTargetId: {
      displayName: 'CanonicalTargetId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    chapterId: {
      displayName: 'ChapterId';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    contentSha256: {
      displayName: 'ContentSha256';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    createdAt: {
      displayName: 'CreatedAt';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    egressPermitted: {
      displayName: 'EgressPermitted';
      multiplicity: false;
      nullable: false;
      type: 'boolean';
    };
    entityId: {
      displayName: 'EntityId';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    executionMode: {
      displayName: 'ExecutionMode';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    governanceStatus: {
      displayName: 'GovernanceStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    languageTag: {
      displayName: 'LanguageTag';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    manifestCid: {
      displayName: 'ManifestCid';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    publishedAt: {
      displayName: 'PublishedAt';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    updatedAt: {
      displayName: 'UpdatedAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    validationDigest: {
      displayName: 'ValidationDigest';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
  };

  /**
   * Publish the checked pages of one chapter in one of the languages defined in locales.mts.
   */
  export interface Params {
    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly chapterId: ActionParam.PrimitiveType<'string'>;

    readonly contentSha256: ActionParam.PrimitiveType<'string'>;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly languageTag: ActionParam.PrimitiveType<'string'>;

    readonly manifestCid: ActionParam.PrimitiveType<'string'>;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly publishedAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Publish the checked pages of one chapter in one of the languages defined in locales.mts.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: publishMangaChapterEdition.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<publishMangaChapterEdition.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Publish the checked pages of one chapter in one of the languages defined in locales.mts.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"string">} chapterId
 * @param {ActionParam.PrimitiveType<"string">} contentSha256
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"string">} languageTag
 * @param {ActionParam.PrimitiveType<"string">} manifestCid
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"timestamp">} publishedAt
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface publishMangaChapterEdition extends ActionDefinition<publishMangaChapterEdition.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'publishMangaChapterEdition';
    description: 'Publish the checked pages of one chapter in one of the languages defined in locales.mts.';
    displayName: 'Publish Manga Chapter Edition';
    modifiedEntities: {
      MangaChapterEdition: {
        created: true;
        modified: false;
      };
    };
    parameters: publishMangaChapterEdition.ParamsDefinition;
    rid: 'ri.action.publish-manga-chapter-edition';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'publish-manga-chapter-edition';

    signatures: publishMangaChapterEdition.Signatures;
  };
  apiName: 'publishMangaChapterEdition';
  type: 'action';
  unsanitizedApiName: 'publish-manga-chapter-edition';
  osdkMetadata: typeof $osdkMetadata;
}

export const publishMangaChapterEdition: publishMangaChapterEdition = {
  apiName: 'publishMangaChapterEdition',
  type: 'action',
  unsanitizedApiName: 'publish-manga-chapter-edition',
  osdkMetadata: $osdkMetadata,
};
